import {
  Client,
  GatewayIntentBits,
  Events,
  Collection,
  EmbedBuilder,
  Colors,
} from 'discord.js';
import type {
  ChatInputCommandInteraction,
  ModalSubmitInteraction,
} from 'discord.js';
import { logger } from '../lib/logger.js';
import { loadDb, saveDb } from './db.js';
import { initRegistry, syncCommands } from './commandRegistry.js';
import type { BotCommand } from './commandRegistry.js';
import { getInviteCache } from './inviteCache.js';
import { startDropLoop, getPendingDrop, claimDrop } from './dropManager.js';
import { allCommands } from './allCommands.js';

// Base intents (non-privileged)
const BASE_INTENTS = [
  GatewayIntentBits.Guilds,
  GatewayIntentBits.GuildInvites,
  GatewayIntentBits.GuildMessages,
];

// Privileged intents — must be enabled in Discord Developer Portal
// Bot settings → Privileged Gateway Intents → Server Members Intent
const PRIVILEGED_INTENTS = [GatewayIntentBits.GuildMembers];

function createClient(withPrivileged: boolean): Client {
  return new Client({
    intents: withPrivileged ? [...BASE_INTENTS, ...PRIVILEGED_INTENTS] : BASE_INTENTS,
  });
}

function attachEvents(client: Client, withMembersIntent: boolean): void {
  const commandMap = new Collection<string, BotCommand>();
  for (const cmd of allCommands) {
    commandMap.set(cmd.data.name, cmd);
  }

  // ── Ready ───────────────────────────────────────────────────────────────
  client.once(Events.ClientReady, async c => {
    logger.info({ tag: c.user.tag, membersIntent: withMembersIntent }, 'Discord bot ready');

    try {
      await syncCommands(c.user.id);
      logger.info('Slash commands synced');
    } catch (err) {
      logger.error({ err }, 'Failed to sync slash commands');
    }

    // Cache invites for all guilds
    const cache = getInviteCache();
    for (const guild of c.guilds.cache.values()) {
      try {
        const invites = await guild.invites.fetch();
        cache.set(guild.id, new Map(invites.map(i => [i.code, i.uses ?? 0])));
      } catch {
        /* no invite permission */
      }
    }

    // Resume drop if it was active before restart
    const db = loadDb();
    if (db.settings.dropActive && db.dropStock.length > 0) {
      startDropLoop(c);
      logger.info('Resumed drop loop');
    }
  });

  // ── Interactions ─────────────────────────────────────────────────────────
  client.on(Events.InteractionCreate, async interaction => {
    // Slash commands
    if (interaction.isChatInputCommand()) {
      const cmd = commandMap.get(interaction.commandName);
      if (!cmd) return;
      try {
        await cmd.execute(interaction as ChatInputCommandInteraction);
      } catch (err) {
        logger.error({ err, cmd: interaction.commandName }, 'Command error');
        const payload = {
          embeds: [
            new EmbedBuilder()
              .setColor(Colors.Red)
              .setDescription('❌ An error occurred running this command.'),
          ],
          ephemeral: true,
        };
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(payload).catch(() => {});
        } else {
          await interaction.reply(payload).catch(() => {});
        }
      }
      return;
    }

    // Modals
    if (interaction.isModalSubmit()) {
      const id = interaction.customId;
      if (id.startsWith('addstock:')) {
        const cmd = commandMap.get('addstock');
        await cmd?.handleModal?.(interaction as ModalSubmitInteraction);
      } else if (id === 'adddropstock') {
        const cmd = commandMap.get('adddropstock');
        await cmd?.handleModal?.(interaction as ModalSubmitInteraction);
      }
      return;
    }

    // Buttons
    if (interaction.isButton()) {
      if (interaction.customId.startsWith('drop_claim:')) {
        const dropId = interaction.customId.split(':')[1]!;
        const item = getPendingDrop(dropId);

        if (!item) {
          await interaction.reply({
            content: '❌ This drop has already been claimed!',
            ephemeral: true,
          });
          return;
        }

        claimDrop(dropId);
        await interaction.update({ components: [] });

        let dmSent = true;
        try {
          await interaction.user.send({
            embeds: [
              new EmbedBuilder()
                .setColor(Colors.Gold)
                .setTitle('🎁 Drop Claimed!')
                .setDescription(`\`\`\`${item}\`\`\``)
                .setFooter({ text: 'Keep this safe — do not share it.' })
                .setTimestamp(),
            ],
          });
        } catch {
          dmSent = false;
        }

        if (dmSent) {
          await interaction.followUp({
            content: `✅ ${interaction.user} claimed the drop! Check your DMs.`,
          });
        } else {
          // DMs closed — post item ephemerally and announce publicly
          await interaction.followUp({
            embeds: [
              new EmbedBuilder()
                .setColor(Colors.Gold)
                .setDescription(`\`\`\`${item}\`\`\``)
                .setFooter({ text: 'Enable DMs to receive future drops privately.' }),
            ],
            ephemeral: true,
          });
          await interaction.channel?.send({
            content: `✅ ${interaction.user} claimed the drop!`,
          });
        }
      }
    }
  });

  // ── Invite tracking (requires GuildMembers privileged intent) ─────────────
  const cache = getInviteCache();

  client.on(Events.InviteCreate, invite => {
    if (!invite.guild) return;
    const g = cache.get(invite.guild.id) ?? new Map<string, number>();
    g.set(invite.code, invite.uses ?? 0);
    cache.set(invite.guild.id, g);
  });

  client.on(Events.InviteDelete, invite => {
    if (!invite.guild) return;
    cache.get(invite.guild.id)?.delete(invite.code);
  });

  if (withMembersIntent) {
    client.on(Events.GuildMemberAdd, async member => {
      const guildId = member.guild.id;
      const oldCache = cache.get(guildId) ?? new Map<string, number>();

      try {
        const newInvites = await member.guild.invites.fetch();
        cache.set(guildId, new Map(newInvites.map(i => [i.code, i.uses ?? 0])));

        const used = newInvites.find(
          inv => (inv.uses ?? 0) > (oldCache.get(inv.code) ?? 0)
        );

        if (used?.inviterId) {
          const db = loadDb();
          if (!db.invites[guildId]) db.invites[guildId] = {};
          if (!db.joins[guildId]) db.joins[guildId] = {};
          db.invites[guildId][used.inviterId] =
            (db.invites[guildId][used.inviterId] ?? 0) + 1;
          db.joins[guildId][member.id] = (db.joins[guildId][member.id] ?? 0) + 1;
          saveDb(db);
        }
      } catch {
        /* no invite permission */
      }
    });
  }

  client.on(Events.GuildCreate, async guild => {
    try {
      const invites = await guild.invites.fetch();
      cache.set(guild.id, new Map(invites.map(i => [i.code, i.uses ?? 0])));
    } catch {
      /* ignore */
    }
  });
}

export function startBot(): void {
  const token = process.env['DISCORD_TOKEN'];
  if (!token) {
    logger.warn('DISCORD_TOKEN not set — Discord bot will not start');
    return;
  }

  initRegistry(allCommands, token);

  // Try with privileged intents first; fall back to base intents if denied
  function tryLogin(withPrivileged: boolean): void {
    const client = createClient(withPrivileged);
    attachEvents(client, withPrivileged);

    client.login(token).catch((err: Error) => {
      if (withPrivileged && err.message?.includes('disallowed intents')) {
        logger.warn(
          'GuildMembers intent not enabled in Developer Portal — ' +
          'starting without it (invite/join tracking disabled). ' +
          'Enable "Server Members Intent" at discord.com/developers/applications to fix.'
        );
        tryLogin(false);
      } else {
        logger.error({ err }, 'Discord login failed');
      }
    });
  }

  tryLogin(true);
}

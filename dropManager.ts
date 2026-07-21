import type { Client } from 'discord.js';
import {
  EmbedBuilder,
  Colors,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  TextChannel,
} from 'discord.js';
import { loadDb, saveDb, generateId, formatDuration as _fmt } from './db.js';

// Re-export for use in dropstatus.ts
export { formatDuration } from './db.js';

let dropTimer: NodeJS.Timeout | null = null;
const pendingDrops = new Map<string, string>(); // dropId -> item

export function startDropLoop(client: Client): void {
  if (dropTimer) clearInterval(dropTimer);
  const db = loadDb();
  const intervalMs = db.settings.dropIntervalMs || 3600000;
  dropTimer = setInterval(() => {
    void runDrop(client);
  }, intervalMs);
}

export function stopDropLoop(): void {
  if (dropTimer) {
    clearInterval(dropTimer);
    dropTimer = null;
  }
}

export function isDropRunning(): boolean {
  return dropTimer !== null;
}

export function getPendingDrop(dropId: string): string | undefined {
  return pendingDrops.get(dropId);
}

export function claimDrop(dropId: string): void {
  pendingDrops.delete(dropId);
}

async function runDrop(client: Client): Promise<void> {
  const db = loadDb();

  if (!db.settings.dropActive) {
    stopDropLoop();
    return;
  }

  if (db.dropStock.length === 0) {
    stopDropLoop();
    db.settings.dropActive = false;
    saveDb(db);
    return;
  }

  const item = db.dropStock.shift()!;
  const dropId = generateId();
  pendingDrops.set(dropId, item);
  saveDb(db);

  const button = new ButtonBuilder()
    .setCustomId(`drop_claim:${dropId}`)
    .setLabel('🎁 Claim')
    .setStyle(ButtonStyle.Success);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(button);

  const embed = new EmbedBuilder()
    .setColor(Colors.Gold)
    .setTitle('🎰 Free Drop!')
    .setDescription('An account has been dropped! Be the first to claim it.')
    .setFooter({ text: `Generator • ${db.dropStock.length} items remaining` })
    .setTimestamp();

  for (const [guildId, channels] of Object.entries(db.channels)) {
    if (!channels.dropChannel) continue;
    try {
      const guild = client.guilds.cache.get(guildId);
      if (!guild) continue;
      const ch = guild.channels.cache.get(channels.dropChannel) as TextChannel | undefined;
      if (!ch) continue;
      await ch.send({ embeds: [embed], components: [row] });
    } catch {
      /* ignore */
    }
  }
}

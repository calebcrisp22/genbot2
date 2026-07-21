import { EmbedBuilder, Colors } from 'discord.js';

export function successEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(Colors.Green).setDescription(`✅ ${description}`);
}

export function errorEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(Colors.Red).setDescription(`❌ ${description}`);
}

export function infoEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(0x5865f2).setDescription(description);
}

export function warningEmbed(description: string): EmbedBuilder {
  return new EmbedBuilder().setColor(Colors.Yellow).setDescription(`⚠️ ${description}`);
}

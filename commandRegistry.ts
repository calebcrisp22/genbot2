import type { ChatInputCommandInteraction, ModalSubmitInteraction } from 'discord.js';
import { REST, Routes } from 'discord.js';

export interface BotCommand {
  data: { name: string; toJSON(): unknown };
  execute(interaction: ChatInputCommandInteraction): Promise<void>;
  handleModal?(interaction: ModalSubmitInteraction): Promise<void>;
}

let _commands: BotCommand[] = [];
let _token = '';

export function initRegistry(commands: BotCommand[], token: string): void {
  _commands = commands;
  _token = token;
}

export function getCommands(): BotCommand[] {
  return _commands;
}

export async function syncCommands(clientId: string): Promise<void> {
  const rest = new REST().setToken(_token);
  await rest.put(Routes.applicationCommands(clientId), {
    body: _commands.map(c => c.data.toJSON()),
  });
}

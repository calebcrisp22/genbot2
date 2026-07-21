import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const DATA_DIR = join(process.cwd(), 'data');
const DB_PATH = join(DATA_DIR, 'db.json');

export interface Subscription {
  type: string;
  expiresAt: number; // ms timestamp, 0 = permanent
  grantedBy: string;
}

export interface VouchEntry {
  id: string;
  userId: string;
  username: string;
  text: string;
  timestamp: number;
  guildId: string;
}

export interface GuildChannels {
  genChannel?: string;
  dropChannel?: string;
}

export interface BotSettings {
  ownerId: string;
  dropActive: boolean;
  dropIntervalMs: number;
  dropCooldownMs: number;
  lastDropTime: number;
  messages: Record<string, string>;
  genImage?: string; // optional image URL for generate embed
}

export interface Database {
  stock: Record<string, string[]>;
  dropStock: string[];
  subscriptions: Record<string, Subscription>;
  channels: Record<string, GuildChannels>;
  cooldownMs: Record<string, number>;
  userCooldowns: Record<string, number>;
  dropUserCooldowns: Record<string, number>;
  vouches: VouchEntry[];
  invites: Record<string, Record<string, number>>;
  joins: Record<string, Record<string, number>>;
  settings: BotSettings;
}

const defaultDb: Database = {
  stock: { Free: [], Premium: [] },
  dropStock: [],
  subscriptions: {},
  channels: {},
  cooldownMs: { Free: 3600000, Premium: 0 },
  userCooldowns: {},
  dropUserCooldowns: {},
  vouches: [],
  invites: {},
  joins: {},
  settings: {
    ownerId: '',
    dropActive: false,
    dropIntervalMs: 3600000,
    dropCooldownMs: 0,
    lastDropTime: 0,
    messages: {},
  },
};

export function loadDb(): Database {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!existsSync(DB_PATH)) {
    writeFileSync(DB_PATH, JSON.stringify(defaultDb, null, 2));
    return JSON.parse(JSON.stringify(defaultDb)) as Database;
  }
  try {
    const raw = readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Database;
    return {
      ...defaultDb,
      ...parsed,
      settings: { ...defaultDb.settings, ...parsed.settings },
    };
  } catch {
    return JSON.parse(JSON.stringify(defaultDb)) as Database;
  }
}

export function saveDb(db: Database): void {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
  writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

export function hasActiveSub(db: Database, userId: string): boolean {
  const sub = db.subscriptions[userId];
  if (!sub) return false;
  if (sub.expiresAt === 0) return true;
  return sub.expiresAt > Date.now();
}

export function formatDuration(ms: number): string {
  if (ms <= 0) return '0s';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (seconds || parts.length === 0) parts.push(`${seconds}s`);
  return parts.join(' ');
}

export function formatDurationLong(ms: number): string {
  if (ms <= 0) return '0d 0h 0m 0s';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${days}d ${hours}h ${minutes}m ${seconds}s`;
}

export function parseDuration(str: string): number {
  let ms = 0;
  const matches = str.matchAll(/(\d+)([dhms])/g);
  for (const match of matches) {
    const num = parseInt(match[1] ?? '0');
    switch (match[2]) {
      case 'd': ms += num * 86400000; break;
      case 'h': ms += num * 3600000; break;
      case 'm': ms += num * 60000; break;
      case 's': ms += num * 1000; break;
    }
  }
  return ms;
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
}

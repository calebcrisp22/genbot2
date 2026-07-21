// Shared invite cache: guildId -> (inviteCode -> uses count)
const cache = new Map<string, Map<string, number>>();

export function getInviteCache(): Map<string, Map<string, number>> {
  return cache;
}

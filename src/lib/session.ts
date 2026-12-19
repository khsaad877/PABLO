import type { LocalSession } from '@/types/game';

const SESSION_KEY = 'pablo_session_v1';

export function generatePlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `p_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
  }
  const random = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `p_${stamp}_${random}`;
}

export function saveLocalSession(session: LocalSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota / private-mode errors gracefully
  }
}

export function getLocalSession(): LocalSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalSession>;
    if (
      typeof parsed.playerId === 'string' &&
      typeof parsed.playerName === 'string' &&
      typeof parsed.roomCode === 'string' &&
      parsed.playerId.trim() &&
      parsed.roomCode.trim()
    ) {
      return {
        playerId: parsed.playerId,
        playerName: parsed.playerName,
        roomCode: parsed.roomCode.toUpperCase(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearLocalSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

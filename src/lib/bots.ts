import { SKIP_VOTE, getLivingPlayers, getLivingPlayersByRole } from './gameEngine.ts';
import { isGangRole, normalizeGameMode } from './roles.ts';
import type {
  ChatMessage,
  ConArtistAction,
  GameMode,
  Player,
  RoomDoc,
} from '../types/game.ts';

export const CLASSIC_BOT_NAMES = [
  'فيصل',
  'خالد',
  'نواف',
  'طارق',
  'عبدالله',
  'مشعل',
  'فهد',
  'سعد',
  'تركي',
  'نايف',
  'سلطان',
  'بندر',
  'راشد',
  'ماجد',
  'وليد',
  'سلمان',
];

export const GIRLS_BOT_NAMES = [
  'نورة',
  'سارة',
  'ريم',
  'لمى',
  'جود',
  'دانة',
  'شهد',
  'مها',
  'لين',
  'غلا',
  'رغد',
  'أريج',
  'تولين',
  'ليان',
  'ميلاف',
  'هيا',
];

export function generateBotId(): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `bot_${Date.now().toString(36)}_${rand}`;
}

export function pickNextBotName(
  mode: GameMode | undefined | null,
  existingPlayers: Record<string, Player>,
  rng: () => number = Math.random
): string {
  const pool = normalizeGameMode(mode) === 'girls' ? GIRLS_BOT_NAMES : CLASSIC_BOT_NAMES;
  const used = new Set(Object.values(existingPlayers).map((p) => p.name.trim().toLowerCase()));
  const available = pool.filter((name) => !used.has(name.toLowerCase()));

  if (available.length > 0) {
    return available[Math.floor(rng() * available.length)];
  }

  for (let n = 2; n <= 99; n++) {
    const base = pool[n % pool.length];
    const candidate = `${base} ${n}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
  return `بوت ${Date.now().toString().slice(-3)}`;
}

function pickRandom<T>(items: T[], rng: () => number = Math.random): T | null {
  if (items.length === 0) return null;
  return items[Math.floor(rng() * items.length)];
}

export type BotNightDecision =
  | { type: 'pablo'; targetId: string }
  | { type: 'right_hand'; targetId: string }
  | { type: 'doctor'; targetId: string }
  | { type: 'detective'; targetId: string }
  | { type: 'con_artist'; action: ConArtistAction }
  | null;

/**
 * Pure decision helper for a living AI bot during the Night phase.
 * Strictly obeys every game rule (no gang friendly-fire, Double Pablo sync,
 * no consecutive Right Hand silence, Doctor once-per-game self-protect, etc.).
 */
export function decideBotNightAction(
  room: RoomDoc,
  bot: Player,
  rng: () => number = Math.random
): BotNightDecision {
  if (room.status !== 'night' || !bot.isAlive || !bot.role || bot.role === 'citizen') {
    return null;
  }

  const living = getLivingPlayers(room.players);
  const actions = room.nightActions;

  if (bot.role === 'pablo') {
    const nonGangTargets = living.filter((p) => !isGangRole(p.role));
    if (nonGangTargets.length === 0) return null;

    // In Double Pablo mode, agree with partner Pablo's valid target if they already picked one!
    const otherLivingPablos = getLivingPlayersByRole(room.players, 'pablo').filter(
      (p) => p.id !== bot.id
    );
    for (const partner of otherLivingPablos) {
      const partnerTargetId = actions.pabloTargets[partner.id];
      if (
        partnerTargetId &&
        nonGangTargets.some((t) => t.id === partnerTargetId)
      ) {
        return { type: 'pablo', targetId: partnerTargetId };
      }
    }

    // Avoid wasting Right Hand's silence if Right Hand already submitted
    const preferredTargets = actions.rightHandTarget
      ? nonGangTargets.filter((t) => t.id !== actions.rightHandTarget)
      : nonGangTargets;

    const chosen = pickRandom(preferredTargets.length > 0 ? preferredTargets : nonGangTargets, rng);
    return chosen ? { type: 'pablo', targetId: chosen.id } : null;
  }

  if (bot.role === 'right_hand') {
    if (actions.rightHandSubmitted) return null;
    const validTargets = living.filter(
      (p) => p.id !== bot.id && p.id !== room.lastSilencedPlayerId
    );
    if (validTargets.length === 0) return null;

    const pabloTargets = new Set(Object.values(actions.pabloTargets));
    // Prefer silencing a non-gang player whom Pablo is NOT already targeting
    const smartTargets = validTargets.filter(
      (p) => !isGangRole(p.role) && !pabloTargets.has(p.id)
    );
    const nonGangFallback = validTargets.filter((p) => !isGangRole(p.role));

    const pool =
      smartTargets.length > 0
        ? smartTargets
        : nonGangFallback.length > 0
          ? nonGangFallback
          : validTargets;

    const chosen = pickRandom(pool, rng);
    return chosen ? { type: 'right_hand', targetId: chosen.id } : null;
  }

  if (bot.role === 'doctor') {
    if (actions.doctorSubmitted) return null;
    const validTargets = living.filter((p) => {
      if (p.id === bot.id && bot.hasUsedSelfProtect) return false;
      return true;
    });
    if (validTargets.length === 0) return null;

    // Preserve once-per-game self-protect most of the time (~20% chance to self-protect)
    const others = validTargets.filter((p) => p.id !== bot.id);
    if (others.length > 0 && rng() > 0.2) {
      const chosen = pickRandom(others, rng);
      return chosen ? { type: 'doctor', targetId: chosen.id } : null;
    }

    const chosen = pickRandom(validTargets, rng);
    return chosen ? { type: 'doctor', targetId: chosen.id } : null;
  }

  if (bot.role === 'detective') {
    if (actions.detectiveSubmitted) return null;
    const checkedIds = new Set((bot.detectiveNotes ?? []).map((n) => n.targetId));
    const eligible = living.filter((p) => p.id !== bot.id);
    if (eligible.length === 0) return null;

    const unchecked = eligible.filter((p) => !checkedIds.has(p.id));
    const chosen = pickRandom(unchecked.length > 0 ? unchecked : eligible, rng);
    return chosen ? { type: 'detective', targetId: chosen.id } : null;
  }

  if (bot.role === 'con_artist') {
    if (actions.conArtistSubmitted) return null;
    const others = living.filter((p) => p.id !== bot.id);
    if (others.length === 0) {
      return { type: 'con_artist', action: { mode: 'skip' } };
    }

    const roll = rng();
    if (roll < 0.12) {
      return { type: 'con_artist', action: { mode: 'skip' } };
    }

    if (roll < 0.56 || others.length < 2) {
      const targetA = pickRandom(others, rng);
      if (!targetA) return { type: 'con_artist', action: { mode: 'skip' } };
      return {
        type: 'con_artist',
        action: { mode: 'swap_self', targetA: targetA.id },
      };
    }

    const targetA = pickRandom(others, rng);
    const remaining = others.filter((p) => p.id !== targetA?.id);
    const targetB = pickRandom(remaining, rng);
    if (!targetA || !targetB) {
      return { type: 'con_artist', action: { mode: 'skip' } };
    }
    return {
      type: 'con_artist',
      action: { mode: 'swap_others', targetA: targetA.id, targetB: targetB.id },
    };
  }

  return null;
}

/**
 * Pure decision helper for a living AI bot during the Voting phase.
 * Uses Detective findings, Gang alignment, recent chat suspicion, and current vote tally.
 */
export function decideBotVote(
  room: RoomDoc,
  bot: Player,
  recentMessages: ChatMessage[] = [],
  rng: () => number = Math.random
): string {
  const living = getLivingPlayers(room.players);
  const others = living.filter((p) => p.id !== bot.id);
  if (others.length === 0) return SKIP_VOTE;

  // 1. Detective / Scout: always vote for a confirmed living Gang member!
  if (bot.role === 'detective' && bot.detectiveNotes?.length) {
    const confirmedGang = bot.detectiveNotes.find(
      (n) => n.isGang && room.players[n.targetId]?.isAlive && n.targetId !== bot.id
    );
    if (confirmedGang) {
      return confirmedGang.targetId;
    }
  }

  // Filter out teammates if bot is Gang, or confirmed innocents if bot is Detective
  const innocentIds = new Set(
    (bot.detectiveNotes ?? []).filter((n) => !n.isGang).map((n) => n.targetId)
  );

  let candidates = others;
  if (isGangRole(bot.role)) {
    const nonGang = others.filter((p) => !isGangRole(p.role));
    if (nonGang.length > 0) candidates = nonGang;
  } else if (innocentIds.size > 0) {
    const suspiciousPool = others.filter((p) => !innocentIds.has(p.id));
    if (suspiciousPool.length > 0) candidates = suspiciousPool;
  }

  // Slight chance to Skip on Round 1 if uncertain
  if (room.round === 1 && rng() < 0.16) {
    return SKIP_VOTE;
  }

  // Score candidates based on existing votes (bandwagon/pressure) + recent chat mentions
  const voteCounts: Record<string, number> = {};
  for (const [voterId, targetId] of Object.entries(room.votes)) {
    if (room.players[voterId]?.isAlive && targetId !== SKIP_VOTE) {
      voteCounts[targetId] = (voteCounts[targetId] ?? 0) + 1;
    }
  }

  const recentUserText = recentMessages
    .filter((m) => m.type === 'user')
    .slice(-15)
    .map((m) => m.text)
    .join(' ');

  const weighted: Array<{ id: string; weight: number }> = candidates.map((c) => {
    let weight = 1;
    if (voteCounts[c.id]) {
      weight += voteCounts[c.id] * 1.5;
    }
    if (recentUserText.includes(c.name)) {
      weight += 0.9;
    }
    return { id: c.id, weight };
  });

  const totalWeight = weighted.reduce((acc, item) => acc + item.weight, 0);
  let threshold = rng() * totalWeight;
  for (const item of weighted) {
    threshold -= item.weight;
    if (threshold <= 0) {
      return item.id;
    }
  }

  return weighted[0]?.id ?? SKIP_VOTE;
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * Computes consistent per-bot TTS pitch and rate matching the active mode:
 * - Classic / Men's Mode: lower pitch (0.75 - 0.95) for a natural male voice feel
 * - Girls Mode: slightly higher pitch (1.05 - 1.25) for a natural female voice feel
 */
export function getBotVoiceProfile(
  botId: string,
  botName: string,
  mode: GameMode
): { pitch: number; rate: number } {
  const hash = stableHash(`${botId}:${botName}`);
  const pitchRatio = (hash % 100) / 100;
  const rateRatio = ((hash >> 7) % 100) / 100;

  if (mode === 'girls') {
    const pitch = Number((1.05 + pitchRatio * 0.2).toFixed(2));
    const rate = Number((0.98 + rateRatio * 0.1).toFixed(2));
    return { pitch, rate };
  }

  const pitch = Number((0.75 + pitchRatio * 0.2).toFixed(2));
  const rate = Number((0.95 + rateRatio * 0.1).toFixed(2));
  return { pitch, rate };
}

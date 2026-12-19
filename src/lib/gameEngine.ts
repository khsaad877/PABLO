import {
  getModeCopy,
  getRoleDefinition,
  getRoleTeam,
  isGangRole,
  normalizeGameMode,
} from './roles.ts';
import type {
  CommunicationPermissions,
  GameMode,
  GameSettings,
  NightActions,
  NightReport,
  Player,
  RoleType,
  RoomDoc,
  VoteReport,
  WinnerType,
} from '../types/game.ts';

export const SKIP_VOTE = 'SKIP';
export const MAX_PLAYERS = 16;

export const DEFAULT_SETTINGS: GameSettings = {
  discussionSeconds: 120,
  nightSeconds: 50,
  votingSeconds: 45,
  enableDoctor: true,
  enableDetective: true,
  enableConArtist: true,
  doublePablo: false,
  revealRoleOnElimination: true,
};

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function validatePlayerName(raw: string): { valid: boolean; name: string; error?: string } {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (!name) {
    return { valid: false, name: '', error: 'يرجى كتابة اسمك قبل المتابعة.' };
  }
  if (name.length < 2) {
    return { valid: false, name, error: 'يجب أن يتكون الاسم من حرفين على الأقل.' };
  }
  if (name.length > 20) {
    return { valid: false, name, error: 'الاسم طويل جداً (الحد الأقصى 20 حرفاً).' };
  }
  return { valid: true, name };
}

export function hasDuplicatePlayerName(
  players: Record<string, Player>,
  candidateName: string,
  ignorePlayerId?: string
): boolean {
  const normalized = candidateName.trim().toLowerCase();
  return Object.values(players).some(
    (p) => p.id !== ignorePlayerId && p.name.trim().toLowerCase() === normalized
  );
}

/**
 * Computes the minimum players required for a fair start given current settings:
 * - Always includes Pablo (1 or 2 if Double Pablo) + 1 Right Hand.
 * - Requires livingNonGang > livingGang at game start so Gang doesn't win immediately.
 * - Also guarantees room for all toggled special roles.
 */
export function getMinimumPlayers(settings: GameSettings): number {
  const pabloCount = settings.doublePablo ? 2 : 1;
  const rightHandCount = 1;
  const gangCount = pabloCount + rightHandCount;
  const specialNonGangCount =
    (settings.enableDoctor ? 1 : 0) +
    (settings.enableDetective ? 1 : 0) +
    (settings.enableConArtist ? 1 : 0);

  return Math.max(gangCount * 2 + 1, gangCount + specialNonGangCount);
}

export function buildRolePool(playerCount: number, settings: GameSettings): RoleType[] {
  const minPlayers = getMinimumPlayers(settings);
  if (playerCount < minPlayers) {
    throw new Error(`الحد الأدنى لبدء اللعبة بهذه الإعدادات هو ${minPlayers} لاعبين.`);
  }

  const roles: RoleType[] = [];
  const pabloCount = settings.doublePablo ? 2 : 1;
  for (let i = 0; i < pabloCount; i++) {
    roles.push('pablo');
  }
  roles.push('right_hand');

  if (settings.enableDoctor) roles.push('doctor');
  if (settings.enableDetective) roles.push('detective');
  if (settings.enableConArtist) roles.push('con_artist');

  while (roles.length < playerCount) {
    roles.push('citizen');
  }

  return roles;
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function assignRolesToPlayers(
  players: Record<string, Player>,
  settings: GameSettings,
  rng: () => number = Math.random
): Record<string, Player> {
  const playerList = Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt);
  const rolePool = shuffleArray(buildRolePool(playerList.length, settings), rng);

  const updated: Record<string, Player> = {};
  playerList.forEach((player, idx) => {
    const role = rolePool[idx];
    updated[player.id] = {
      ...player,
      isAlive: true,
      role,
      initialRole: role,
      team: getRoleTeam(role),
      hasUsedSelfProtect: false,
      promotedFromRightHand: false,
      eliminatedRound: null,
      eliminatedBy: null,
      detectiveNotes: [],
    };
  });

  return updated;
}

export function createEmptyNightActions(resolvedRound = 0): NightActions {
  return {
    pabloTargets: {},
    pabloConfirmed: {},
    gangQuickSignal: null,
    rightHandTarget: null,
    rightHandSubmitted: false,
    doctorTarget: null,
    doctorSubmitted: false,
    detectiveTarget: null,
    detectiveSubmitted: false,
    conArtistAction: null,
    conArtistSubmitted: false,
    resolvedRound,
  };
}

export function getSortedPlayers(players: Record<string, Player>): Player[] {
  return Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt);
}

export function getLivingPlayers(players: Record<string, Player>): Player[] {
  return getSortedPlayers(players).filter((p) => p.isAlive);
}

export function getLivingPlayersByRole(players: Record<string, Player>, role: RoleType): Player[] {
  return getLivingPlayers(players).filter((p) => p.role === role);
}

/**
 * Promotes a living Right Hand to Pablo if all Pablos have been eliminated.
 */
export function applyRightHandPromotion(players: Record<string, Player>): {
  players: Record<string, Player>;
  promotedPlayerId: string | null;
} {
  const livingPablos = getLivingPlayersByRole(players, 'pablo');
  if (livingPablos.length > 0) {
    return { players, promotedPlayerId: null };
  }

  const livingRightHands = getLivingPlayersByRole(players, 'right_hand');
  if (livingRightHands.length === 0) {
    return { players, promotedPlayerId: null };
  }

  const candidate = livingRightHands[0];
  const updated: Record<string, Player> = {
    ...players,
    [candidate.id]: {
      ...candidate,
      role: 'pablo',
      team: 'gang',
      promotedFromRightHand: true,
    },
  };

  return { players: updated, promotedPlayerId: candidate.id };
}

/**
 * Win Conditions:
 * - Town wins when all gang members (all Pablos + Right Hand) are eliminated.
 * - Pablo's Gang wins when living gang members >= living non-gang members.
 */
export function checkWinCondition(
  players: Record<string, Player>,
  mode?: GameMode | null
): {
  winner: WinnerType | null;
  winReason: string | null;
} {
  const copy = getModeCopy(mode);
  const living = getLivingPlayers(players);
  const livingGang = living.filter((p) => isGangRole(p.role));
  const livingNonGang = living.filter((p) => !isGangRole(p.role));

  if (livingGang.length === 0) {
    return {
      winner: 'town',
      winReason: copy.townWinReason,
    };
  }

  if (livingGang.length >= livingNonGang.length) {
    return {
      winner: 'gang',
      winReason: copy.gangWinReason,
    };
  }

  return { winner: null, winReason: null };
}

/**
 * Checks if all living active night roles have submitted their actions so Night can resolve early.
 */
export function areAllNightActionsSubmitted(room: RoomDoc): boolean {
  if (room.status !== 'night') return false;
  const actions = room.nightActions;

  // 1. Living Pablo(s)
  const livingPablos = getLivingPlayersByRole(room.players, 'pablo');
  if (livingPablos.length === 1) {
    const pid = livingPablos[0].id;
    if (!actions.pabloConfirmed[pid] || !actions.pabloTargets[pid]) {
      return false;
    }
  } else if (livingPablos.length >= 2) {
    const firstTarget = actions.pabloTargets[livingPablos[0].id];
    if (!firstTarget) return false;
    const allAgreedAndConfirmed = livingPablos.every(
      (p) => actions.pabloConfirmed[p.id] && actions.pabloTargets[p.id] === firstTarget
    );
    if (!allAgreedAndConfirmed) return false;
  }

  // 2. Living Right Hand
  const livingRightHands = getLivingPlayersByRole(room.players, 'right_hand');
  if (livingRightHands.length > 0 && !actions.rightHandSubmitted) {
    return false;
  }

  // 3. Living Doctor
  const livingDoctors = getLivingPlayersByRole(room.players, 'doctor');
  if (livingDoctors.length > 0 && !actions.doctorSubmitted) {
    return false;
  }

  // 4. Living Detective
  const livingDetectives = getLivingPlayersByRole(room.players, 'detective');
  if (livingDetectives.length > 0 && !actions.detectiveSubmitted) {
    return false;
  }

  // 5. Living Con Artist
  const livingConArtists = getLivingPlayersByRole(room.players, 'con_artist');
  if (livingConArtists.length > 0 && !actions.conArtistSubmitted) {
    return false;
  }

  return true;
}

export function haveAllLivingPlayersVoted(room: RoomDoc): boolean {
  if (room.status !== 'voting') return false;
  const living = getLivingPlayers(room.players);
  if (living.length === 0) return false;
  return living.every((p) => Boolean(room.votes[p.id]));
}

export interface SystemAnnouncement {
  text: string;
  type: 'system' | 'alert' | 'elimination' | 'silence' | 'win';
}

export interface NightResolutionOutput {
  players: Record<string, Player>;
  status: 'day' | 'ended';
  lastSilencedPlayerId: string | null;
  currentSilencedPlayerId: string | null;
  lastNightReport: NightReport;
  winner: WinnerType | null;
  winReason: string | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  nightActions: NightActions;
  announcements: SystemAnnouncement[];
}

function selectPabloFinalTarget(
  players: Record<string, Player>,
  actions: NightActions
): string | null {
  const livingPablos = getLivingPlayersByRole(players, 'pablo');
  if (livingPablos.length === 0) return null;

  const validPicks = livingPablos
    .map((p) => ({
      pabloId: p.id,
      targetId: actions.pabloTargets[p.id],
      confirmed: Boolean(actions.pabloConfirmed[p.id]),
    }))
    .filter((entry) => {
      if (!entry.targetId) return false;
      const target = players[entry.targetId];
      return Boolean(target && target.isAlive && !isGangRole(target.role));
    });

  if (validPicks.length === 0) return null;
  if (validPicks.length === 1) return validPicks[0].targetId;

  // Check consensus first
  if (validPicks[0].targetId === validPicks[1].targetId) {
    return validPicks[0].targetId;
  }

  // If timer expired without consensus, prefer the confirmed pick, else first Pablo by join order
  const confirmedOnly = validPicks.filter((e) => e.confirmed);
  if (confirmedOnly.length === 1) return confirmedOnly[0].targetId;
  return validPicks[0].targetId;
}

/**
 * Atomically resolves all Night actions:
 * 1. Kill target (Pablo / Double Pablo)
 * 2. Protection (Doctor, enforcing once-per-game self-protect)
 * 3. Elimination vs Doctor Save
 * 4. Silence (Right Hand, enforcing no consecutive silence & wasted silence if victim dies)
 * 5. Con Artist silent role swap (swap_self or swap_others) without public announcement
 * 6. Right Hand promotion check (if no living Pablo remains)
 * 7. Win condition check
 */
export function resolveNight(room: RoomDoc, nowMs: number = Date.now()): NightResolutionOutput {
  const players: Record<string, Player> = {};
  for (const [id, p] of Object.entries(room.players)) {
    players[id] = { ...p, detectiveNotes: [...(p.detectiveNotes ?? [])] };
  }

  const actions = room.nightActions;

  // 1. Pablo kill target
  const killTargetId = selectPabloFinalTarget(players, actions);

  // 2. Doctor protection
  const livingDoctor = getLivingPlayersByRole(players, 'doctor')[0] ?? null;
  let doctorProtectId: string | null = null;
  if (livingDoctor && actions.doctorTarget) {
    const candidate = players[actions.doctorTarget];
    if (candidate && candidate.isAlive) {
      if (candidate.id === livingDoctor.id) {
        if (!livingDoctor.hasUsedSelfProtect) {
          doctorProtectId = candidate.id;
          players[livingDoctor.id] = {
            ...players[livingDoctor.id],
            hasUsedSelfProtect: true,
          };
        }
      } else {
        doctorProtectId = candidate.id;
      }
    }
  }

  // 3. Resolve elimination vs Doctor save
  let eliminatedPlayerId: string | null = null;
  let eliminatedPlayerName: string | null = null;
  let eliminatedPlayerRole: RoleType | null = null;
  let savedByDoctor = false;

  if (killTargetId && players[killTargetId]?.isAlive) {
    if (doctorProtectId === killTargetId) {
      savedByDoctor = true;
    } else {
      const victim = players[killTargetId];
      players[killTargetId] = {
        ...victim,
        isAlive: false,
        eliminatedRound: room.round,
        eliminatedBy: 'night',
      };
      eliminatedPlayerId = victim.id;
      eliminatedPlayerName = victim.name;
      eliminatedPlayerRole = victim.role;
    }
  }

  // 4. Right Hand silence
  const livingRightHand = getLivingPlayersByRole(room.players, 'right_hand')[0] ?? null;
  let silencedPlayerId: string | null = null;
  let silencedPlayerName: string | null = null;
  let silenceWasted = false;

  if (livingRightHand && actions.rightHandTarget) {
    const targetBeforeNight = room.players[actions.rightHandTarget];
    const isValidTarget =
      Boolean(targetBeforeNight) &&
      targetBeforeNight.isAlive &&
      targetBeforeNight.id !== livingRightHand.id &&
      targetBeforeNight.id !== room.lastSilencedPlayerId;

    if (isValidTarget) {
      if (actions.rightHandTarget === eliminatedPlayerId) {
        // Pablo eliminated the same player (and Doctor did not save) -> silence is wasted
        silenceWasted = true;
        silencedPlayerId = null;
      } else if (players[actions.rightHandTarget]?.isAlive) {
        silencedPlayerId = actions.rightHandTarget;
        silencedPlayerName = players[actions.rightHandTarget].name;
      }
    }
  }

  // 5. Con Artist silent role swap (applies atomically with zero public announcement)
  const nightConArtist = getLivingPlayersByRole(room.players, 'con_artist')[0] ?? null;
  if (
    nightConArtist &&
    players[nightConArtist.id]?.isAlive &&
    actions.conArtistAction &&
    actions.conArtistAction.mode !== 'skip'
  ) {
    const swap = actions.conArtistAction;
    if (swap.mode === 'swap_self' && swap.targetA) {
      const targetA = players[swap.targetA];
      const selfPlayer = players[nightConArtist.id];
      if (targetA && targetA.isAlive && targetA.id !== selfPlayer.id && targetA.role && selfPlayer.role) {
        const selfNewRole = targetA.role;
        const targetNewRole = selfPlayer.role; // 'con_artist'
        players[selfPlayer.id] = {
          ...selfPlayer,
          role: selfNewRole,
          team: getRoleTeam(selfNewRole),
        };
        players[targetA.id] = {
          ...targetA,
          role: targetNewRole,
          team: getRoleTeam(targetNewRole),
        };
      }
    } else if (swap.mode === 'swap_others' && swap.targetA && swap.targetB) {
      const targetA = players[swap.targetA];
      const targetB = players[swap.targetB];
      if (
        targetA &&
        targetB &&
        targetA.isAlive &&
        targetB.isAlive &&
        targetA.id !== targetB.id &&
        targetA.id !== nightConArtist.id &&
        targetB.id !== nightConArtist.id &&
        targetA.role &&
        targetB.role
      ) {
        const roleA = targetA.role;
        const roleB = targetB.role;
        players[targetA.id] = {
          ...targetA,
          role: roleB,
          team: getRoleTeam(roleB),
        };
        players[targetB.id] = {
          ...targetB,
          role: roleA,
          team: getRoleTeam(roleA),
        };
      }
    }
  }

  // 6. Right Hand promotion check
  const promoted = applyRightHandPromotion(players);
  const finalPlayers = promoted.players;
  const mode = normalizeGameMode(room.mode);
  const copy = getModeCopy(mode);

  // 7. Win conditions
  const { winner, winReason } = checkWinCondition(finalPlayers, mode);

  // 8. Build announcements
  const announcements: SystemAnnouncement[] = [];
  if (eliminatedPlayerId && eliminatedPlayerName) {
    const roleSuffix =
      room.settings.revealRoleOnElimination && eliminatedPlayerRole
        ? mode === 'girls'
          ? ` (كان دورها: ${getRoleDefinition(eliminatedPlayerRole, mode).nameAr})`
          : ` (كان دوره: ${getRoleDefinition(eliminatedPlayerRole, mode).nameAr})`
        : '';
    announcements.push({
      type: 'elimination',
      text: `☀️ أشرق الصباح: تمت تصفية ${eliminatedPlayerName}${roleSuffix}.`,
    });
  } else if (savedByDoctor) {
    announcements.push({
      type: 'system',
      text: copy.doctorSavedAnnouncement,
    });
  } else {
    announcements.push({
      type: 'system',
      text: '☀️ أشرق الصباح: مرّت ليلة هادئة دون أي تصفية.',
    });
  }

  if (silencedPlayerId && silencedPlayerName && !winner) {
    announcements.push({
      type: 'silence',
      text:
        mode === 'girls'
          ? `🔇 تم إسكات ${silencedPlayerName} من قِبل غندورة لهذه الجولة! ممنوع تتكلم أو تكتب.`
          : `🔇 تم إسكات ${silencedPlayerName} لهذه الجولة! ممنوع يتكلم أو يكتب.`,
    });
  }

  if (winner && winReason) {
    announcements.push({
      type: 'win',
      text:
        winner === 'town'
          ? `🏆 ${copy.townWinTitle} ${winReason}`
          : `👑 ${copy.gangWinTitle} ${winReason}`,
    });
  }

  const report: NightReport = {
    round: room.round,
    eliminatedPlayerId,
    eliminatedPlayerName,
    eliminatedPlayerRole: room.settings.revealRoleOnElimination ? eliminatedPlayerRole : null,
    savedByDoctor,
    silencedPlayerId: winner ? null : silencedPlayerId,
    silencedPlayerName: winner ? null : silencedPlayerName,
    silenceWasted,
  };

  return {
    players: finalPlayers,
    status: winner ? 'ended' : 'day',
    lastSilencedPlayerId: silencedPlayerId,
    currentSilencedPlayerId: winner ? null : silencedPlayerId,
    lastNightReport: report,
    winner,
    winReason,
    phaseStartedAt: nowMs,
    phaseEndsAt: winner ? nowMs : nowMs + room.settings.discussionSeconds * 1000,
    nightActions: createEmptyNightActions(room.round),
    announcements,
  };
}

export interface VoteResolutionOutput {
  players: Record<string, Player>;
  status: 'night' | 'ended';
  round: number;
  currentSilencedPlayerId: null;
  lastVoteReport: VoteReport;
  winner: WinnerType | null;
  winReason: string | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  votes: Record<string, string>;
  voteResolvedRound: number;
  nightActions: NightActions;
  announcements: SystemAnnouncement[];
}

/**
 * Resolves Day Voting:
 * - Living players (including silenced player) vote for a living suspect OR 'SKIP'.
 * - Highest voted player is eliminated.
 * - Tie or SKIP majority -> nobody eliminated.
 * - Checks Right Hand promotion & Win Conditions.
 */
export function resolveVoting(room: RoomDoc, nowMs: number = Date.now()): VoteResolutionOutput {
  const players: Record<string, Player> = {};
  for (const [id, p] of Object.entries(room.players)) {
    players[id] = { ...p, detectiveNotes: [...(p.detectiveNotes ?? [])] };
  }

  const tally: Record<string, number> = {};
  for (const [voterId, choice] of Object.entries(room.votes)) {
    const voter = players[voterId];
    if (!voter || !voter.isAlive) continue;
    if (choice === SKIP_VOTE) {
      tally[SKIP_VOTE] = (tally[SKIP_VOTE] ?? 0) + 1;
    } else if (players[choice]?.isAlive) {
      tally[choice] = (tally[choice] ?? 0) + 1;
    }
  }

  let maxVotes = 0;
  for (const count of Object.values(tally)) {
    if (count > maxVotes) maxVotes = count;
  }

  const topChoices = Object.entries(tally)
    .filter(([, count]) => count === maxVotes && count > 0)
    .map(([choice]) => choice);

  let eliminatedPlayerId: string | null = null;
  let eliminatedPlayerName: string | null = null;
  let eliminatedPlayerRole: RoleType | null = null;
  let wasTie = false;
  let wasSkip = false;

  if (maxVotes === 0) {
    wasSkip = true;
  } else if (topChoices.length > 1) {
    wasTie = true;
  } else if (topChoices[0] === SKIP_VOTE) {
    wasSkip = true;
  } else {
    const targetId = topChoices[0];
    const target = players[targetId];
    if (target && target.isAlive) {
      players[targetId] = {
        ...target,
        isAlive: false,
        eliminatedRound: room.round,
        eliminatedBy: 'vote',
      };
      eliminatedPlayerId = target.id;
      eliminatedPlayerName = target.name;
      eliminatedPlayerRole = target.role;
    }
  }

  // Promote Right Hand if all Pablos are now eliminated
  const promoted = applyRightHandPromotion(players);
  const finalPlayers = promoted.players;
  const mode = normalizeGameMode(room.mode);
  const copy = getModeCopy(mode);

  // Win check
  const { winner, winReason } = checkWinCondition(finalPlayers, mode);

  const announcements: SystemAnnouncement[] = [];
  if (eliminatedPlayerId && eliminatedPlayerName) {
    const roleSuffix =
      room.settings.revealRoleOnElimination && eliminatedPlayerRole
        ? mode === 'girls'
          ? ` — كان دورها: ${getRoleDefinition(eliminatedPlayerRole, mode).nameAr}`
          : ` — كان دوره: ${getRoleDefinition(eliminatedPlayerRole, mode).nameAr}`
        : '';
    announcements.push({
      type: 'elimination',
      text: `⚖️ قرار المدينة: تم إقصاء ${eliminatedPlayerName} بالتصويت${roleSuffix}.`,
    });
  } else if (wasTie) {
    announcements.push({
      type: 'system',
      text: '⚖️ تعادل في الأصوات! لم يتم إقصاء أحد هذه الجولة.',
    });
  } else {
    announcements.push({
      type: 'system',
      text: '⏭️ اختارت المدينة التسكيب (Skip) — لم يتم إقصاء أحد هذه الجولة.',
    });
  }

  if (winner && winReason) {
    announcements.push({
      type: 'win',
      text:
        winner === 'town'
          ? `🏆 ${copy.townWinTitle} ${winReason}`
          : `👑 ${copy.gangWinTitle} ${winReason}`,
    });
  } else {
    announcements.push({
      type: 'alert',
      text: `🌙 حلّ الليل (الجولة ${room.round + 1}) — المايك والشات مغلقان خارج وقت الحوار.`,
    });
  }

  const report: VoteReport = {
    round: room.round,
    eliminatedPlayerId,
    eliminatedPlayerName,
    eliminatedPlayerRole: room.settings.revealRoleOnElimination ? eliminatedPlayerRole : null,
    wasTie,
    wasSkip,
    tally,
  };

  const nextRound = winner ? room.round : room.round + 1;

  return {
    players: finalPlayers,
    status: winner ? 'ended' : 'night',
    round: nextRound,
    currentSilencedPlayerId: null,
    lastVoteReport: report,
    winner,
    winReason,
    phaseStartedAt: nowMs,
    phaseEndsAt: winner ? nowMs : nowMs + room.settings.nightSeconds * 1000,
    votes: {},
    voteResolvedRound: room.round,
    nightActions: createEmptyNightActions(room.round),
    announcements,
  };
}

/**
 * Strict Phase & Silence Lock rules for Voice Mic and Real-Time Chat:
 * - Lobby & Post-Game Ended: OPEN for all players.
 * - Night & Voting: LOCKED for everyone ("المايك والشات مغلقان خارج وقت الحوار").
 * - Day Discussion: OPEN for living players EXCEPT the silenced player.
 * - Eliminated players: LOCKED (spectator mode only).
 */
export function getCommunicationPermissions(
  room: Pick<RoomDoc, 'status' | 'currentSilencedPlayerId' | 'mode'> | null,
  player: Pick<Player, 'id' | 'isAlive'> | null
): CommunicationPermissions {
  if (!room || !player) {
    return {
      canUseMic: false,
      canSendChat: false,
      lockReason: 'جاري الاتصال بالغرفة...',
      isSilencedLock: false,
      isEliminatedLock: false,
      isPhaseLock: true,
    };
  }

  if (room.status === 'lobby' || room.status === 'ended') {
    return {
      canUseMic: true,
      canSendChat: true,
      lockReason: null,
      isSilencedLock: false,
      isEliminatedLock: false,
      isPhaseLock: false,
    };
  }

  if (room.status === 'night' || room.status === 'voting') {
    return {
      canUseMic: false,
      canSendChat: false,
      lockReason: 'المايك والشات مغلقان خارج وقت الحوار',
      isSilencedLock: false,
      isEliminatedLock: false,
      isPhaseLock: true,
    };
  }

  // Day discussion phase
  if (!player.isAlive) {
    return {
      canUseMic: false,
      canSendChat: false,
      lockReason: 'تم إقصاؤك — أنت في وضع المشاهدة فقط (المايك والشات مغلقان)',
      isSilencedLock: false,
      isEliminatedLock: true,
      isPhaseLock: false,
    };
  }

  if (room.currentSilencedPlayerId === player.id) {
    return {
      canUseMic: false,
      canSendChat: false,
      lockReason:
        room.mode === 'girls'
          ? 'تم إسكاتك من قِبل غندورة لهذه الجولة! ممنوع الكلام أو الكتابة'
          : 'تم إسكاتك لهذه الجولة! ممنوع الكلام أو الكتابة',
      isSilencedLock: true,
      isEliminatedLock: false,
      isPhaseLock: false,
    };
  }

  return {
    canUseMic: true,
    canSendChat: true,
    lockReason: null,
    isSilencedLock: false,
    isEliminatedLock: false,
    isPhaseLock: false,
  };
}

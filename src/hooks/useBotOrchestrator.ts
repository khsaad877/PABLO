'use client';

import { useCallback, useEffect, useRef } from 'react';
import { decideBotNightAction, decideBotVote } from '@/lib/bots';
import {
  getCommunicationPermissions,
  getLivingPlayers,
  getLivingPlayersByRole,
} from '@/lib/gameEngine';
import { getModeCopy, getRoleDefinition, isGangRole, normalizeGameMode } from '@/lib/roles';
import {
  sendBotChatMessage,
  submitConArtistAction,
  submitDetectiveInvestigate,
  submitDoctorProtect,
  submitPabloTarget,
  submitRightHandSilence,
  submitVote,
  triggerNightResolution,
  triggerVoteResolution,
} from '@/lib/roomService';
import type { ChatMessage, Player, RoomDoc } from '@/types/game';

interface UseBotOrchestratorParams {
  room: RoomDoc | null;
  currentPlayerId: string | null;
  messages: ChatMessage[];
}

const MAX_MESSAGES_PER_BOT_PER_DAY = 5;
const PER_BOT_AMBIENT_COOLDOWN_MS = 12000;
const PER_BOT_REACTION_COOLDOWN_MS = 6500;
const GLOBAL_BOT_SPACING_MS = 3500;

function randomBetween(minMs: number, maxMs: number): number {
  return Math.floor(minMs + Math.random() * (maxMs - minMs));
}

function summarizeLastNightEvent(room: RoomDoc): string | null {
  const report = room.lastNightReport;
  if (!report || report.round !== room.round) return null;
  const copy = getModeCopy(room.mode);
  const parts: string[] = [];

  if (report.eliminatedPlayerName) {
    parts.push(`تمت تصفية ${report.eliminatedPlayerName} الليلة`);
  } else if (report.savedByDoctor) {
    parts.push(copy.doctorSavedHeadline);
  } else {
    parts.push('ليلة هادئة بدون تصفية');
  }

  if (report.silencedPlayerName) {
    parts.push(`تم إسكات ${report.silencedPlayerName} من قِبل ${copy.silencedByLabel}`);
  }
  return parts.join(' — ');
}

export function useBotOrchestrator({
  room,
  currentPlayerId,
  messages,
}: UseBotOrchestratorParams): void {
  const roomRef = useRef<RoomDoc | null>(room);
  const messagesRef = useRef<ChatMessage[]>(messages);
  roomRef.current = room;
  messagesRef.current = messages;

  const isHost = Boolean(room && currentPlayerId && room.hostId === currentPlayerId);
  const roomStatus = room?.status ?? null;
  const phaseKey = room ? `${room.code}:${room.status}:${room.round}:${room.phaseStartedAt}` : '';

  const scheduledNightKeysRef = useRef<Set<string>>(new Set());
  const scheduledVoteKeysRef = useRef<Set<string>>(new Set());
  const botDayCountRef = useRef<Map<string, number>>(new Map());
  const botLastSpokeAtRef = useRef<Map<string, number>>(new Map());
  const lastGlobalBotSpeakAtRef = useRef<number>(0);
  const lastChatActivityAtRef = useRef<number>(Date.now());
  const nextQuietThresholdMsRef = useRef<number>(6000);
  const inFlightBotsRef = useRef<Set<string>>(new Set());
  const handledHumanMsgIdsRef = useRef<Set<string>>(new Set());
  const activeTimersRef = useRef<Set<number>>(new Set());

  const clearTrackedTimers = useCallback(() => {
    activeTimersRef.current.forEach((id) => window.clearTimeout(id));
    activeTimersRef.current.clear();
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      activeTimersRef.current.delete(id);
      fn();
    }, delayMs);
    activeTimersRef.current.add(id);
    return id;
  }, []);

  // Reset per-phase guards and timers whenever the game phase/round changes
  useEffect(() => {
    clearTrackedTimers();
    scheduledNightKeysRef.current.clear();
    scheduledVoteKeysRef.current.clear();
    botDayCountRef.current.clear();
    botLastSpokeAtRef.current.clear();
    inFlightBotsRef.current.clear();
    handledHumanMsgIdsRef.current.clear();
    lastGlobalBotSpeakAtRef.current = 0;
    lastChatActivityAtRef.current = Date.now();
    // Initial reaction to Night results arrives after 5-7s of Day start
    nextQuietThresholdMsRef.current = randomBetween(5000, 7000);

    return () => {
      clearTrackedTimers();
    };
  }, [clearTrackedTimers, phaseKey]);

  // =========================================================================
  // 1. NIGHT PHASE AUTOMATION (Host-only, 2–4s natural delay)
  // =========================================================================
  useEffect(() => {
    if (!isHost || !room || room.status !== 'night') return;

    const livingBots = getLivingPlayers(room.players).filter((p) => p.isBot && p.role);
    const actions = room.nightActions;

    for (const bot of livingBots) {
      if (!bot.role || bot.role === 'citizen') continue;

      let needsAction = false;
      let syncSuffix = 'once';

      if (bot.role === 'pablo') {
        const myTarget = actions.pabloTargets[bot.id];
        const myConfirmed = Boolean(actions.pabloConfirmed[bot.id]);
        const otherPablos = getLivingPlayersByRole(room.players, 'pablo').filter(
          (p) => p.id !== bot.id
        );
        const partnerTarget = otherPablos
          .map((p) => actions.pabloTargets[p.id])
          .find((tid) =>
            Boolean(tid && room.players[tid]?.isAlive && !isGangRole(room.players[tid]?.role))
          );

        if (!myConfirmed || !myTarget) {
          needsAction = true;
          syncSuffix = partnerTarget ? `sync-${partnerTarget}` : 'initial';
        } else if (partnerTarget && myTarget !== partnerTarget) {
          needsAction = true;
          syncSuffix = `sync-${partnerTarget}`;
        }
      } else if (bot.role === 'right_hand' && !actions.rightHandSubmitted) {
        needsAction = true;
      } else if (bot.role === 'doctor' && !actions.doctorSubmitted) {
        needsAction = true;
      } else if (bot.role === 'detective' && !actions.detectiveSubmitted) {
        needsAction = true;
      } else if (bot.role === 'con_artist' && !actions.conArtistSubmitted) {
        needsAction = true;
      }

      if (!needsAction) continue;

      const opKey = `${phaseKey}:${bot.id}:${syncSuffix}`;
      if (scheduledNightKeysRef.current.has(opKey)) continue;
      scheduledNightKeysRef.current.add(opKey);

      const delay = randomBetween(2000, 4000);
      scheduleTimeout(() => {
        void (async () => {
          const latestRoom = roomRef.current;
          if (!latestRoom || latestRoom.status !== 'night' || latestRoom.round !== room.round) {
            return;
          }
          const latestBot = latestRoom.players[bot.id];
          if (!latestBot?.isBot || !latestBot.isAlive) return;

          const decision = decideBotNightAction(latestRoom, latestBot);
          if (!decision) return;

          try {
            let shouldResolve = false;
            if (decision.type === 'pablo') {
              const res = await submitPabloTarget(
                latestRoom.code,
                latestBot.id,
                decision.targetId,
                true
              );
              shouldResolve = res.shouldResolve;
            } else if (decision.type === 'right_hand') {
              const res = await submitRightHandSilence(
                latestRoom.code,
                latestBot.id,
                decision.targetId
              );
              shouldResolve = res.shouldResolve;
            } else if (decision.type === 'doctor') {
              const res = await submitDoctorProtect(
                latestRoom.code,
                latestBot.id,
                decision.targetId
              );
              shouldResolve = res.shouldResolve;
            } else if (decision.type === 'detective') {
              const res = await submitDetectiveInvestigate(
                latestRoom.code,
                latestBot.id,
                decision.targetId
              );
              shouldResolve = res.shouldResolve;
            } else if (decision.type === 'con_artist') {
              const res = await submitConArtistAction(
                latestRoom.code,
                latestBot.id,
                decision.action
              );
              shouldResolve = res.shouldResolve;
            }

            if (shouldResolve) {
              scheduleTimeout(() => {
                void triggerNightResolution(latestRoom.code, latestRoom.round);
              }, 1100);
            }
          } catch {
            // Ignore transient transaction race
          }
        })();
      }, delay);
    }
  }, [isHost, phaseKey, room, scheduleTimeout]);

  // =========================================================================
  // 2. DAY DISCUSSION CHAT AUTOMATION VIA /api/bot-chat (Host-only, strict locks)
  // =========================================================================
  const triggerBotChat = useCallback(async (botId: string, wasMentioned: boolean, isReaction: boolean) => {
    const latestRoom = roomRef.current;
    if (!latestRoom || latestRoom.status !== 'day') return;

    const bot = latestRoom.players[botId];
    if (!bot?.isBot || !bot.isAlive || !bot.role) return;

    // STRICT LOCK CHECK: never allow silenced, eliminated, or non-Day bot messages
    if (latestRoom.currentSilencedPlayerId === bot.id) return;
    if (!getCommunicationPermissions(latestRoom, bot).canSendChat) return;

    if (inFlightBotsRef.current.has(bot.id)) return;

    const now = Date.now();
    const sentCount = botDayCountRef.current.get(bot.id) ?? 0;
    if (sentCount >= MAX_MESSAGES_PER_BOT_PER_DAY) return;

    const lastSpoke = botLastSpokeAtRef.current.get(bot.id) ?? 0;
    const minCooldown = isReaction ? PER_BOT_REACTION_COOLDOWN_MS : PER_BOT_AMBIENT_COOLDOWN_MS;
    if (now - lastSpoke < minCooldown) return;
    if (!wasMentioned && now - lastGlobalBotSpeakAtRef.current < GLOBAL_BOT_SPACING_MS) return;

    inFlightBotsRef.current.add(bot.id);
    const snapshotPhaseStart = latestRoom.phaseStartedAt;
    const snapshotRound = latestRoom.round;

    try {
      const mode = normalizeGameMode(latestRoom.mode);
      const alivePlayers = getLivingPlayers(latestRoom.players).map((p) => p.name);
      const silencedPlayerName = latestRoom.currentSilencedPlayerId
        ? (latestRoom.players[latestRoom.currentSilencedPlayerId]?.name ?? null)
        : null;
      const lastEvent = summarizeLastNightEvent(latestRoom);

      const gangTeammates = isGangRole(bot.role)
        ? Object.values(latestRoom.players)
            .filter((p) => p.id !== bot.id && isGangRole(p.role))
            .map((mate) => ({
              name: mate.name,
              roleName: mate.role ? getRoleDefinition(mate.role, mode).nameAr : '',
              isAlive: mate.isAlive,
            }))
        : undefined;

      const recentMessages = messagesRef.current.slice(-12).map((m) => ({
        senderName: m.senderName,
        text: m.text,
        type: m.type,
      }));

      const res = await fetch('/api/bot-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botName: bot.name,
          role: bot.role,
          mode,
          phase: latestRoom.status,
          recentMessages,
          alivePlayers,
          silencedPlayer: silencedPlayerName,
          lastEvent,
          botMemory: {
            detectiveNotes: bot.role === 'detective' ? (bot.detectiveNotes ?? []) : undefined,
            gangTeammates,
            lastNightSummary: lastEvent,
            wasMentioned,
            round: latestRoom.round,
          },
        }),
      });

      if (!res.ok) return;
      const data = (await res.json()) as { reply?: string | null };
      if (!data.reply || !data.reply.trim()) return;

      // Re-verify live room state right before writing to Firestore (prevents late-phase leaks!)
      const currentRoom = roomRef.current;
      if (
        !currentRoom ||
        currentRoom.status !== 'day' ||
        currentRoom.round !== snapshotRound ||
        currentRoom.phaseStartedAt !== snapshotPhaseStart
      ) {
        return;
      }
      const currentBot = currentRoom.players[bot.id];
      if (
        !currentBot?.isBot ||
        !currentBot.isAlive ||
        currentRoom.currentSilencedPlayerId === currentBot.id ||
        !getCommunicationPermissions(currentRoom, currentBot).canSendChat
      ) {
        return;
      }

      const delivered = await sendBotChatMessage(currentRoom.code, currentBot.id, data.reply);
      if (delivered) {
        const ts = Date.now();
        botDayCountRef.current.set(currentBot.id, sentCount + 1);
        botLastSpokeAtRef.current.set(currentBot.id, ts);
        lastGlobalBotSpeakAtRef.current = ts;
        lastChatActivityAtRef.current = ts;
        nextQuietThresholdMsRef.current = randomBetween(12000, 15000);
      }
    } catch {
      // Fail gracefully if API key missing or network hiccups
    } finally {
      inFlightBotsRef.current.delete(bot.id);
    }
  }, []);

  // Day Trigger A: Immediate Reaction to ANY Human Chat Message (2–5s natural typing delay)
  // Prioritizes any bot mentioned by name; otherwise picks a relevant/random alive unsilenced bot!
  useEffect(() => {
    if (!isHost || !room || room.status !== 'day' || messages.length === 0) return;

    const latestMsg = messages[messages.length - 1];
    if (!latestMsg || latestMsg.type !== 'user') return;
    if (latestMsg.createdAt < room.phaseStartedAt) return;

    // Update quiet-chat tracker whenever ANY user/bot speaks during Day
    lastChatActivityAtRef.current = Math.max(lastChatActivityAtRef.current, latestMsg.createdAt);
    nextQuietThresholdMsRef.current = randomBetween(12000, 15000);

    if (handledHumanMsgIdsRef.current.has(latestMsg.id)) return;
    handledHumanMsgIdsRef.current.add(latestMsg.id);

    // Only auto-react to HUMAN messages (avoid infinite bot-to-bot loops!)
    const sender = room.players[latestMsg.senderId];
    if (sender?.isBot) return;

    const eligibleBots = getLivingPlayers(room.players).filter(
      (p) =>
        p.isBot &&
        p.role &&
        p.id !== latestMsg.senderId &&
        room.currentSilencedPlayerId !== p.id &&
        (botDayCountRef.current.get(p.id) ?? 0) < MAX_MESSAGES_PER_BOT_PER_DAY &&
        !inFlightBotsRef.current.has(p.id)
    );
    if (eligibleBots.length === 0) return;

    const mentionedBot = eligibleBots.find((b) => latestMsg.text.includes(b.name));

    let chosenBot: Player;
    if (mentionedBot) {
      chosenBot = mentionedBot;
    } else {
      // Pick a bot that hasn't spoken most recently so multiple bots chime in naturally
      const sortedByFreshness = [...eligibleBots].sort((a, b) => {
        const lastA = botLastSpokeAtRef.current.get(a.id) ?? 0;
        const lastB = botLastSpokeAtRef.current.get(b.id) ?? 0;
        if (lastA !== lastB) return lastA - lastB;
        return Math.random() - 0.5;
      });
      chosenBot = sortedByFreshness[0];
    }

    const delay = randomBetween(2000, 5000);
    scheduleTimeout(() => {
      void triggerBotChat(chosenBot.id, Boolean(mentionedBot), true);
    }, delay);
  }, [isHost, messages, room, scheduleTimeout, triggerBotChat]);

  // Day Trigger B: Proactive Chatter if Chat is Quiet for ~12–15s (or 5–7s right after Night ends)
  useEffect(() => {
    if (!isHost || roomStatus !== 'day') return;

    const interval = window.setInterval(() => {
      const latest = roomRef.current;
      if (!latest || latest.status !== 'day') return;

      // Do not initiate proactive messages in the final 4 seconds of Day
      if (latest.phaseEndsAt - Date.now() <= 4000) return;

      // Wait if any bot is currently generating a reply
      if (inFlightBotsRef.current.size > 0) return;

      const quietDuration = Date.now() - lastChatActivityAtRef.current;
      if (quietDuration < nextQuietThresholdMsRef.current) return;

      const eligible = getLivingPlayers(latest.players).filter(
        (p) =>
          p.isBot &&
          p.role &&
          latest.currentSilencedPlayerId !== p.id &&
          (botDayCountRef.current.get(p.id) ?? 0) < MAX_MESSAGES_PER_BOT_PER_DAY &&
          Date.now() - (botLastSpokeAtRef.current.get(p.id) ?? 0) >= PER_BOT_AMBIENT_COOLDOWN_MS
      );
      if (eligible.length === 0) return;

      // Prefer bots with fewest messages spoken so far (and Detective if they have a Gang finding!)
      eligible.sort((a, b) => {
        const aHasGangClue =
          a.role === 'detective' &&
          (a.detectiveNotes ?? []).some((n) => n.isGang && latest.players[n.targetId]?.isAlive)
            ? 1
            : 0;
        const bHasGangClue =
          b.role === 'detective' &&
          (b.detectiveNotes ?? []).some((n) => n.isGang && latest.players[n.targetId]?.isAlive)
            ? 1
            : 0;
        const ca = botDayCountRef.current.get(a.id) ?? 0;
        const cb = botDayCountRef.current.get(b.id) ?? 0;
        if (ca === 0 && aHasGangClue !== bHasGangClue) return bHasGangClue - aHasGangClue;
        if (ca !== cb) return ca - cb;
        return Math.random() - 0.5;
      });

      // Reset quiet clock right away so the interval doesn't double-fire while waiting for fetch
      lastChatActivityAtRef.current = Date.now();
      nextQuietThresholdMsRef.current = randomBetween(12000, 15000);

      void triggerBotChat(eligible[0].id, false, false);
    }, 1500);

    return () => {
      window.clearInterval(interval);
    };
  }, [isHost, phaseKey, roomStatus, triggerBotChat]);

  // =========================================================================
  // 3. VOTING PHASE AUTOMATION (Host-only)
  // =========================================================================
  useEffect(() => {
    if (!isHost || !room || room.status !== 'voting') return;

    const unvotedBots = getLivingPlayers(room.players).filter(
      (p) => p.isBot && !room.votes[p.id]
    );

    for (const bot of unvotedBots) {
      const voteKey = `${phaseKey}:${bot.id}`;
      if (scheduledVoteKeysRef.current.has(voteKey)) continue;
      scheduledVoteKeysRef.current.add(voteKey);

      const delay = randomBetween(1800, 4800);
      scheduleTimeout(() => {
        void (async () => {
          const latestRoom = roomRef.current;
          if (!latestRoom || latestRoom.status !== 'voting' || latestRoom.round !== room.round) {
            return;
          }
          const latestBot = latestRoom.players[bot.id];
          if (!latestBot?.isBot || !latestBot.isAlive || latestRoom.votes[latestBot.id]) return;

          const voteTarget = decideBotVote(latestRoom, latestBot, messagesRef.current);
          try {
            const res = await submitVote(latestRoom.code, latestBot.id, voteTarget);
            if (res.shouldResolve) {
              scheduleTimeout(() => {
                void triggerVoteResolution(latestRoom.code, latestRoom.round);
              }, 1100);
            }
          } catch {
            // Fail gracefully on transient vote resolution race
          }
        })();
      }, delay);
    }
  }, [isHost, phaseKey, room, scheduleTimeout]);
}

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

const MAX_MESSAGES_PER_BOT_PER_DAY = 6;
const PER_BOT_AMBIENT_COOLDOWN_MS = 11000;
const PER_BOT_REACTION_COOLDOWN_MS = 4500;
const GLOBAL_BOT_SPACING_MS = 2800;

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
  const nextQuietThresholdMsRef = useRef<number>(13000);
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
    nextQuietThresholdMsRef.current = randomBetween(12000, 15000);

    if (isHost && roomStatus) {
      console.log('[BOT] Phase transition detected on Host:', phaseKey);
    }

    return () => {
      clearTrackedTimers();
    };
  }, [clearTrackedTimers, isHost, phaseKey, roomStatus]);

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
      console.log(`[BOT] Scheduling night action for ${bot.name} (${bot.role}) in ${delay}ms`);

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

            console.log(`[BOT] Night action submitted for ${latestBot.name} (${decision.type})`, {
              shouldResolve,
            });

            if (shouldResolve) {
              scheduleTimeout(() => {
                void triggerNightResolution(latestRoom.code, latestRoom.round);
              }, 1100);
            }
          } catch (err) {
            console.log(`[BOT] Night action skipped/race for ${latestBot.name}:`, err);
          }
        })();
      }, delay);
    }
  }, [isHost, phaseKey, room, scheduleTimeout]);

  // =========================================================================
  // 2. DAY DISCUSSION CHAT AUTOMATION VIA /api/bot-chat (Host-only, strict locks)
  // =========================================================================
  const triggerBotChat = useCallback(
    async (
      botId: string,
      reason: 'opening' | 'reaction' | 'quiet',
      wasMentioned: boolean
    ) => {
      const latestRoom = roomRef.current;
      if (!latestRoom || latestRoom.status !== 'day') {
        console.log('[BOT] Chat skipped: room is not in day phase');
        return;
      }

      const bot = latestRoom.players[botId];
      if (!bot?.isBot || !bot.isAlive || !bot.role) {
        console.log('[BOT] Chat skipped: bot not alive or missing role', botId);
        return;
      }

      // STRICT LOCK CHECK: never allow silenced, eliminated, or non-Day bot messages
      if (latestRoom.currentSilencedPlayerId === bot.id) {
        console.log(`[BOT] Chat blocked: ${bot.name} is silenced this round`);
        return;
      }
      if (!getCommunicationPermissions(latestRoom, bot).canSendChat) {
        console.log(`[BOT] Chat blocked by communication permissions for ${bot.name}`);
        return;
      }

      if (inFlightBotsRef.current.has(bot.id)) {
        console.log(`[BOT] Chat skipped: ${bot.name} already has a request in flight`);
        return;
      }

      const now = Date.now();
      const sentCount = botDayCountRef.current.get(bot.id) ?? 0;
      if (sentCount >= MAX_MESSAGES_PER_BOT_PER_DAY) {
        console.log(`[BOT] Chat skipped: ${bot.name} reached day cap (${sentCount})`);
        return;
      }

      const lastSpoke = botLastSpokeAtRef.current.get(bot.id) ?? 0;
      const minCooldown =
        reason === 'opening'
          ? 0
          : reason === 'reaction'
            ? PER_BOT_REACTION_COOLDOWN_MS
            : PER_BOT_AMBIENT_COOLDOWN_MS;
      if (lastSpoke > 0 && now - lastSpoke < minCooldown) {
        console.log(`[BOT] Chat skipped: ${bot.name} on cooldown`);
        return;
      }
      if (
        reason === 'quiet' &&
        lastGlobalBotSpeakAtRef.current > 0 &&
        now - lastGlobalBotSpeakAtRef.current < GLOBAL_BOT_SPACING_MS
      ) {
        console.log(`[BOT] Chat skipped: global bot spacing active`);
        return;
      }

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

        console.log(`[BOT] Calling /api/bot-chat for ${bot.name} (${bot.role}) [reason=${reason}]`);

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

        const data = (await res.json().catch(() => ({}))) as {
          reply?: string | null;
          model?: string;
          fallback?: boolean;
          debugError?: string;
          error?: string;
        };

        console.log(`[BOT] /api/bot-chat response for ${bot.name}:`, {
          status: res.status,
          model: data.model,
          fallback: data.fallback,
          debugError: data.debugError ?? data.error ?? null,
          reply: data.reply,
        });

        if (!res.ok || !data.reply || !data.reply.trim()) return;

        // Re-verify live room state right before writing to Firestore (prevents late-phase leaks!)
        const currentRoom = roomRef.current;
        if (
          !currentRoom ||
          currentRoom.status !== 'day' ||
          currentRoom.round !== snapshotRound ||
          currentRoom.phaseStartedAt !== snapshotPhaseStart
        ) {
          console.log(`[BOT] Dropping reply for ${bot.name}: phase changed while generating`);
          return;
        }
        const currentBot = currentRoom.players[bot.id];
        if (
          !currentBot?.isBot ||
          !currentBot.isAlive ||
          currentRoom.currentSilencedPlayerId === currentBot.id ||
          !getCommunicationPermissions(currentRoom, currentBot).canSendChat
        ) {
          console.log(`[BOT] Dropping reply for ${bot.name}: bot locked/silenced/eliminated`);
          return;
        }

        const delivered = await sendBotChatMessage(currentRoom.code, currentBot.id, data.reply);
        console.log(`[BOT] Firestore chat write for ${currentBot.name}:`, {
          delivered,
          text: data.reply,
        });

        if (delivered) {
          const ts = Date.now();
          botDayCountRef.current.set(currentBot.id, sentCount + 1);
          botLastSpokeAtRef.current.set(currentBot.id, ts);
          lastGlobalBotSpeakAtRef.current = ts;
          lastChatActivityAtRef.current = ts;
          nextQuietThresholdMsRef.current = randomBetween(12000, 15000);
        }
      } catch (err) {
        console.log(`[BOT] Error generating/sending chat for ${bot.name}:`, err);
      } finally {
        inFlightBotsRef.current.delete(bot.id);
      }
    },
    []
  );

  // Helper to pick best eligible alive unsilenced bot
  const pickEligibleDayBot = useCallback((latest: RoomDoc): Player | null => {
    const eligible = getLivingPlayers(latest.players).filter(
      (p) =>
        p.isBot &&
        p.role &&
        latest.currentSilencedPlayerId !== p.id &&
        (botDayCountRef.current.get(p.id) ?? 0) < MAX_MESSAGES_PER_BOT_PER_DAY &&
        !inFlightBotsRef.current.has(p.id)
    );
    if (eligible.length === 0) return null;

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
    return eligible[0];
  }, []);

  // Day Trigger 0: GUARANTEED Opening Bot Message within 3–5 seconds of entering Day Discussion!
  useEffect(() => {
    if (!isHost || roomStatus !== 'day') return;

    const openingDelay = randomBetween(3000, 5000);
    console.log(`[BOT] Scheduling Day opening bot message in ${openingDelay}ms (${phaseKey})`);

    scheduleTimeout(() => {
      const latest = roomRef.current;
      if (!latest || latest.status !== 'day') return;
      const opener = pickEligibleDayBot(latest);
      if (!opener) {
        console.log('[BOT] No eligible unsilenced living bot available for Day opening');
        return;
      }
      console.log(`[BOT] Firing Day opening message for ${opener.name}`);
      void triggerBotChat(opener.id, 'opening', false);
    }, openingDelay);
  }, [isHost, phaseKey, pickEligibleDayBot, roomStatus, scheduleTimeout, triggerBotChat]);

  // Day Trigger A: Immediate Reaction to EVERY Human Chat Message (2–4s natural typing delay)
  useEffect(() => {
    if (!isHost || !room || room.status !== 'day' || messages.length === 0) return;

    // Scan recent messages from this Day phase so no human message is ever missed if a system banner arrives
    const recentPhaseUserMsgs = messages
      .slice(-8)
      .filter((m) => m.type === 'user' && m.createdAt >= room.phaseStartedAt - 1000);

    if (recentPhaseUserMsgs.length === 0) return;

    // Keep quiet-chat timer fresh whenever any user/bot speaks
    const newest = recentPhaseUserMsgs[recentPhaseUserMsgs.length - 1];
    if (newest.createdAt > lastChatActivityAtRef.current) {
      lastChatActivityAtRef.current = newest.createdAt;
      nextQuietThresholdMsRef.current = randomBetween(12000, 15000);
    }

    // Find the latest unhandled HUMAN message
    const unhandledHumanMsgs = recentPhaseUserMsgs.filter((m) => {
      if (handledHumanMsgIdsRef.current.has(m.id)) return false;
      const sender = room.players[m.senderId];
      return Boolean(sender && !sender.isBot);
    });

    if (unhandledHumanMsgs.length === 0) return;

    // Mark all current unhandled human messages as handled, and react to the newest one
    unhandledHumanMsgs.forEach((m) => handledHumanMsgIdsRef.current.add(m.id));
    const targetMsg = unhandledHumanMsgs[unhandledHumanMsgs.length - 1];

    const eligibleBots = getLivingPlayers(room.players).filter(
      (p) =>
        p.isBot &&
        p.role &&
        p.id !== targetMsg.senderId &&
        room.currentSilencedPlayerId !== p.id &&
        (botDayCountRef.current.get(p.id) ?? 0) < MAX_MESSAGES_PER_BOT_PER_DAY &&
        !inFlightBotsRef.current.has(p.id)
    );
    if (eligibleBots.length === 0) return;

    const mentionedBot = eligibleBots.find((b) => targetMsg.text.includes(b.name));
    let chosenBot: Player;
    if (mentionedBot) {
      chosenBot = mentionedBot;
    } else {
      const sortedByFreshness = [...eligibleBots].sort((a, b) => {
        const lastA = botLastSpokeAtRef.current.get(a.id) ?? 0;
        const lastB = botLastSpokeAtRef.current.get(b.id) ?? 0;
        if (lastA !== lastB) return lastA - lastB;
        return Math.random() - 0.5;
      });
      chosenBot = sortedByFreshness[0];
    }

    const delay = randomBetween(2000, 4000);
    console.log(
      `[BOT] Human message from "${targetMsg.senderName}" -> scheduling reply from ${chosenBot.name} in ${delay}ms (mentioned=${Boolean(mentionedBot)})`
    );

    scheduleTimeout(() => {
      void triggerBotChat(chosenBot.id, 'reaction', Boolean(mentionedBot));
    }, delay);
  }, [isHost, messages, room, scheduleTimeout, triggerBotChat]);

  // Day Trigger B: Proactive Chatter if Chat is Quiet for ~12–15 seconds
  useEffect(() => {
    if (!isHost || roomStatus !== 'day') return;

    const interval = window.setInterval(() => {
      const latest = roomRef.current;
      if (!latest || latest.status !== 'day') return;

      // Do not initiate proactive messages in the final 4 seconds of Day
      if (latest.phaseEndsAt - Date.now() <= 4000) return;
      if (inFlightBotsRef.current.size > 0) return;

      const quietDuration = Date.now() - lastChatActivityAtRef.current;
      if (quietDuration < nextQuietThresholdMsRef.current) return;

      const bot = pickEligibleDayBot(latest);
      if (!bot) return;

      const lastSpoke = botLastSpokeAtRef.current.get(bot.id) ?? 0;
      if (lastSpoke > 0 && Date.now() - lastSpoke < PER_BOT_AMBIENT_COOLDOWN_MS) return;

      lastChatActivityAtRef.current = Date.now();
      nextQuietThresholdMsRef.current = randomBetween(12000, 15000);

      console.log(
        `[BOT] Chat quiet for ${Math.round(quietDuration / 1000)}s -> triggering proactive chatter from ${bot.name}`
      );
      void triggerBotChat(bot.id, 'quiet', false);
    }, 1500);

    return () => {
      window.clearInterval(interval);
    };
  }, [isHost, phaseKey, pickEligibleDayBot, roomStatus, triggerBotChat]);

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

      const delay = randomBetween(1800, 4500);
      console.log(`[BOT] Scheduling vote for ${bot.name} in ${delay}ms`);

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
            console.log(`[BOT] Vote cast by ${latestBot.name} -> ${voteTarget}`, {
              shouldResolve: res.shouldResolve,
            });
            if (res.shouldResolve) {
              scheduleTimeout(() => {
                void triggerVoteResolution(latestRoom.code, latestRoom.round);
              }, 1100);
            }
          } catch (err) {
            console.log(`[BOT] Vote skipped/race for ${latestBot.name}:`, err);
          }
        })();
      }, delay);
    }
  }, [isHost, phaseKey, room, scheduleTimeout]);
}

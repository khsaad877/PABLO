'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getBotVoiceProfile } from '@/lib/bots';
import { normalizeGameMode } from '@/lib/roles';
import type { ChatMessage, GameMode, RoomDoc } from '@/types/game';

const BOT_VOICE_STORAGE_KEY = 'pablo_bot_voice_v1';
const MAX_QUEUED_SPEECH = 4;

const MALE_ARABIC_VOICE_HINTS = ['maged', 'tarik', 'naayf', 'hamed', 'fahed', 'shakir', 'bassel', 'male'];
const FEMALE_ARABIC_VOICE_HINTS = ['laila', 'mariam', 'zariyah', 'salma', 'hoda', 'rana', 'amina', 'female'];

interface QueuedSpeechItem {
  id: string;
  botId: string;
  botName: string;
  text: string;
  mode: GameMode;
}

export interface BotSpeechState {
  isBotVoiceEnabled: boolean;
  isSpeechSupported: boolean;
  speakingBotId: string | null;
  toggleBotVoice: () => void;
}

function selectArabicVoice(
  voices: SpeechSynthesisVoice[],
  mode: GameMode
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  const arabicVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ar'));
  if (arabicVoices.length === 0) return null;

  const hints = mode === 'girls' ? FEMALE_ARABIC_VOICE_HINTS : MALE_ARABIC_VOICE_HINTS;

  // 1. Prefer ar-SA matching gender hint
  const saGenderMatch = arabicVoices.find(
    (v) =>
      v.lang.toLowerCase().startsWith('ar-sa') &&
      hints.some((h) => v.name.toLowerCase().includes(h))
  );
  if (saGenderMatch) return saGenderMatch;

  // 2. Any ar-* voice matching gender hint
  const anyGenderMatch = arabicVoices.find((v) =>
    hints.some((h) => v.name.toLowerCase().includes(h))
  );
  if (anyGenderMatch) return anyGenderMatch;

  // 3. Any ar-SA voice
  const saVoice = arabicVoices.find((v) => v.lang.toLowerCase().startsWith('ar-sa'));
  if (saVoice) return saVoice;

  // 4. Any available Arabic voice (if none, caller falls back to browser default voice)
  return arabicVoices[0];
}

export function useBotSpeech({
  room,
  messages,
}: {
  room: RoomDoc | null;
  messages: ChatMessage[];
}): BotSpeechState {
  const [isBotVoiceEnabled, setIsBotVoiceEnabled] = useState(true);
  const [isSpeechSupported, setIsSpeechSupported] = useState(false);
  const [speakingBotId, setSpeakingBotId] = useState<string | null>(null);

  const enabledRef = useRef(true);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const queueRef = useRef<QueuedSpeechItem[]>([]);
  const spokenIdsRef = useRef<Set<string>>(new Set());
  const mountTimestampRef = useRef<number>(Date.now());
  const isSpeakingRef = useRef(false);
  const unlockedRef = useRef(false);
  const fallbackTimerRef = useRef<number | null>(null);
  const pauseTimerRef = useRef<number | null>(null);

  enabledRef.current = isBotVoiceEnabled;

  // Hydrate saved toggle preference, detect Web Speech API, and unlock on first user tap/click (Safari/Chrome)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const supported =
      'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';
    setIsSpeechSupported(supported);

    try {
      const saved = window.localStorage.getItem(BOT_VOICE_STORAGE_KEY);
      if (saved === 'false') {
        setIsBotVoiceEnabled(false);
        enabledRef.current = false;
      }
    } catch {
      // Ignore storage access errors
    }

    if (!supported) {
      console.log('[BOT] Web Speech API (speechSynthesis) not supported in this browser');
      return;
    }

    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);

    // Unlock Safari/Chrome speechSynthesis on the very first user gesture
    const unlockSpeech = () => {
      if (unlockedRef.current) return;
      unlockedRef.current = true;
      try {
        window.speechSynthesis.resume();
        const warmup = new SpeechSynthesisUtterance('');
        warmup.volume = 0;
        warmup.lang = 'ar-SA';
        window.speechSynthesis.speak(warmup);
        console.log('[BOT] TTS speechSynthesis unlocked on user gesture');
      } catch {
        // Ignore browser unlock quirks
      }
      window.removeEventListener('pointerdown', unlockSpeech);
      window.removeEventListener('touchstart', unlockSpeech);
      window.removeEventListener('click', unlockSpeech);
      window.removeEventListener('keydown', unlockSpeech);
    };

    window.addEventListener('pointerdown', unlockSpeech, { passive: true });
    window.addEventListener('touchstart', unlockSpeech, { passive: true });
    window.addEventListener('click', unlockSpeech, { passive: true });
    window.addEventListener('keydown', unlockSpeech, { passive: true });

    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
      window.removeEventListener('pointerdown', unlockSpeech);
      window.removeEventListener('touchstart', unlockSpeech);
      window.removeEventListener('click', unlockSpeech);
      window.removeEventListener('keydown', unlockSpeech);
    };
  }, []);

  const clearTimers = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  }, []);

  const stopAllSpeech = useCallback(() => {
    clearTimers();
    queueRef.current = [];
    isSpeakingRef.current = false;
    setSpeakingBotId(null);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
  }, [clearTimers]);

  const drainQueueRef = useRef<() => void>(() => undefined);

  const drainQueue = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!enabledRef.current) {
      stopAllSpeech();
      return;
    }
    if (isSpeakingRef.current) return;

    const next = queueRef.current.shift();
    if (!next) {
      setSpeakingBotId(null);
      return;
    }

    try {
      isSpeakingRef.current = true;
      setSpeakingBotId(next.botId);

      // Resume synthesis if Chrome/Safari paused it in the background
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utterance = new SpeechSynthesisUtterance(next.text);
      const voices =
        voicesRef.current.length > 0
          ? voicesRef.current
          : window.speechSynthesis.getVoices();
      voicesRef.current = voices;

      const selectedVoice = selectArabicVoice(voices, next.mode);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
        utterance.lang = selectedVoice.lang;
      } else {
        // Fallback cleanly to default voice with ar-SA hint if no Arabic voice is installed
        utterance.lang = 'ar-SA';
      }

      const profile = getBotVoiceProfile(next.botId, next.botName, next.mode);
      utterance.pitch = profile.pitch;
      utterance.rate = profile.rate;
      utterance.volume = 1;

      console.log(`[BOT] TTS speaking for ${next.botName}:`, {
        voice: selectedVoice?.name ?? 'default',
        lang: utterance.lang,
        pitch: profile.pitch,
        rate: profile.rate,
        text: next.text,
      });

      let settled = false;
      const finishCurrent = (reason: string) => {
        if (settled) return;
        settled = true;
        clearTimers();
        isSpeakingRef.current = false;
        setSpeakingBotId(null);
        console.log(`[BOT] TTS finished for ${next.botName} (${reason})`);

        if (enabledRef.current && queueRef.current.length > 0) {
          pauseTimerRef.current = window.setTimeout(() => {
            pauseTimerRef.current = null;
            drainQueueRef.current();
          }, 260);
        }
      };

      utterance.onstart = () => {
        setSpeakingBotId(next.botId);
      };
      utterance.onend = () => finishCurrent('end');
      utterance.onerror = (ev) => finishCurrent(`error:${ev.error ?? 'unknown'}`);

      const maxDurationMs = Math.min(18000, Math.max(5500, next.text.length * 145));
      fallbackTimerRef.current = window.setTimeout(() => finishCurrent('timeout'), maxDurationMs);

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.log('[BOT] TTS exception:', err);
      isSpeakingRef.current = false;
      setSpeakingBotId(null);
    }
  }, [clearTimers, stopAllSpeech]);

  drainQueueRef.current = drainQueue;

  // Cancel speech immediately if voice is muted OR phase leaves Day Discussion
  const roomStatus = room?.status ?? null;
  useEffect(() => {
    if (!isBotVoiceEnabled || (roomStatus && roomStatus !== 'day')) {
      stopAllSpeech();
    }
  }, [isBotVoiceEnabled, roomStatus, stopAllSpeech]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAllSpeech();
    };
  }, [stopAllSpeech]);

  // Watch incoming messages and enqueue new Bot Day Discussion messages for TTS
  useEffect(() => {
    if (!room) return;

    const mode = normalizeGameMode(room.mode);
    let enqueued = false;

    for (const msg of messages) {
      if (spokenIdsRef.current.has(msg.id)) continue;
      spokenIdsRef.current.add(msg.id);

      // Ignore historical messages sent before this client loaded the page
      if (msg.createdAt < mountTimestampRef.current - 1500) continue;

      if (!enabledRef.current || !isSpeechSupported) continue;
      if (room.status !== 'day') continue;
      if (msg.type !== 'user') continue;

      const sender = room.players[msg.senderId];
      if (!sender?.isBot || !sender.isAlive) continue;
      if (room.currentSilencedPlayerId === sender.id) continue;

      // Avoid speaking stale messages older than 15s
      if (Date.now() - msg.createdAt > 15000) continue;

      if (queueRef.current.length >= MAX_QUEUED_SPEECH) {
        queueRef.current.shift();
      }
      queueRef.current.push({
        id: msg.id,
        botId: sender.id,
        botName: sender.name,
        text: msg.text,
        mode,
      });
      console.log(`[BOT] TTS enqueued message from ${sender.name} (queue=${queueRef.current.length})`);
      enqueued = true;
    }

    if (enqueued) {
      drainQueue();
    }
  }, [drainQueue, isSpeechSupported, messages, room]);

  const toggleBotVoice = useCallback(() => {
    setIsBotVoiceEnabled((prev) => {
      const next = !prev;
      enabledRef.current = next;
      try {
        window.localStorage.setItem(BOT_VOICE_STORAGE_KEY, String(next));
      } catch {
        // Ignore
      }
      if (!next) {
        console.log('[BOT] Bot Voice muted by user');
        stopAllSpeech();
      } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        console.log('[BOT] Bot Voice enabled by user');
        unlockedRef.current = true;
        try {
          window.speechSynthesis.resume();
        } catch {
          // Ignore
        }
      }
      return next;
    });
  }, [stopAllSpeech]);

  return {
    isBotVoiceEnabled,
    isSpeechSupported,
    speakingBotId,
    toggleBotVoice,
  };
}

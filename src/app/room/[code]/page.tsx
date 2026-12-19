'use client';

import { use, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  BookOpen,
  DoorOpen,
  Loader2,
  LogOut,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PabloBrandLogo } from '@/components/PabloBrandLogo';
import { RulesModal } from '@/components/RulesModal';
import { FirebaseSetupBanner } from '@/components/FirebaseSetupBanner';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { useTheme } from '@/components/ThemeProvider';
import { SecretRoleCard } from '@/components/game/SecretRoleCard';
import { VideoGrid } from '@/components/game/VideoGrid';
import { ChatDrawer } from '@/components/game/ChatDrawer';
import { BottomControlBar } from '@/components/game/BottomControlBar';
import { LobbyView } from '@/components/game/LobbyView';
import { NightPhaseView } from '@/components/game/NightPhaseView';
import { DayPhaseView } from '@/components/game/DayPhaseView';
import { VotingPhaseView } from '@/components/game/VotingPhaseView';
import { GameEndedView } from '@/components/game/GameEndedView';
import { useWebRTCMesh } from '@/hooks/useWebRTCMesh';
import { useBotOrchestrator } from '@/hooks/useBotOrchestrator';
import { useBotSpeech } from '@/hooks/useBotSpeech';
import { isFirebaseConfigured } from '@/lib/firebase';
import {
  areAllNightActionsSubmitted,
  getCommunicationPermissions,
  getSortedPlayers,
  haveAllLivingPlayersVoted,
  normalizeRoomCode,
} from '@/lib/gameEngine';
import { normalizeGameMode } from '@/lib/roles';
import {
  addBotPlayer,
  hostSkipNight,
  joinRoom,
  kickPlayer,
  leaveRoom,
  resetRoomToLobby,
  sendChatMessage,
  sendGangQuickSignal,
  startGame,
  submitConArtistAction,
  submitDetectiveInvestigate,
  submitDoctorProtect,
  submitPabloTarget,
  submitRightHandSilence,
  submitVote,
  subscribeToMessages,
  subscribeToRoom,
  transitionDayToVoting,
  triggerNightResolution,
  triggerVoteResolution,
  updateRoomMode,
  updateRoomSettings,
} from '@/lib/roomService';
import {
  clearLocalSession,
  generatePlayerId,
  getLocalSession,
  saveLocalSession,
} from '@/lib/session';
import type { ChatMessage, ConArtistAction, GameMode, GameSettings, RoomDoc } from '@/types/game';

interface RoomPageProps {
  params: Promise<{ code: string }>;
}

export default function RoomPage({ params }: RoomPageProps) {
  const resolvedParams = use(params);
  const code = normalizeRoomCode(resolvedParams.code);
  const router = useRouter();
  const { setRoomModeOverride } = useTheme();

  const [playerId, setPlayerId] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(false);

  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [roomLoading, setRoomLoading] = useState(true);
  const [roomError, setRoomError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastSeenMessageCountRef = useRef(0);
  const initialMessagesSyncedRef = useRef(false);

  const [rulesOpen, setRulesOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Direct-URL quick join state
  const [quickJoinName, setQuickJoinName] = useState('');
  const [quickJoinBusy, setQuickJoinBusy] = useState(false);
  const [quickJoinError, setQuickJoinError] = useState<string | null>(null);

  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  // Restore local session (only token/name/roomCode in localStorage)
  useEffect(() => {
    const saved = getLocalSession();
    if (saved) {
      setPlayerId(saved.playerId);
      setQuickJoinName(saved.playerName);
    }
    setSessionReady(true);
  }, []);

  // Subscribe to Firestore Room document & Messages subcollection
  useEffect(() => {
    if (!code || !isFirebaseConfigured()) {
      setRoomLoading(false);
      return;
    }

    setRoomLoading(true);
    const unsubRoom = subscribeToRoom(
      code,
      (docData) => {
        setRoom(docData);
        setRoomLoading(false);
        if (!docData) {
          setRoomError('لم يتم العثور على هذه الغرفة أو تم إغلاقها.');
        } else {
          setRoomError(null);
        }
      },
      (err) => {
        setRoomLoading(false);
        setRoomError(err.message || 'تعذر الاتصال بـ Firebase Firestore.');
      }
    );

    const unsubMessages = subscribeToMessages(
      code,
      (list) => {
        setMessages(list);
      },
      () => {
        // Ignore transient chat subscription error
      }
    );

    return () => {
      unsubRoom();
      unsubMessages();
    };
  }, [code]);

  // Track unread chat count accurately
  useEffect(() => {
    if (!initialMessagesSyncedRef.current && messages.length > 0) {
      initialMessagesSyncedRef.current = true;
      lastSeenMessageCountRef.current = messages.length;
      setUnreadCount(0);
      return;
    }

    if (chatOpen) {
      lastSeenMessageCountRef.current = messages.length;
      setUnreadCount(0);
    } else if (messages.length > lastSeenMessageCountRef.current) {
      setUnreadCount(messages.length - lastSeenMessageCountRef.current);
    }
  }, [chatOpen, messages.length]);

  const roomMode = normalizeGameMode(room?.mode);

  // Automatically sync ThemeProvider's activeMode to this room's mode (so guests joining a Girls room
  // immediately see Girls Mode branding, roles, announcements, and the 4 Girls Mode themes)
  useEffect(() => {
    if (room) {
      setRoomModeOverride(normalizeGameMode(room.mode));
    }
    return () => {
      setRoomModeOverride(null);
    };
  }, [room, setRoomModeOverride]);

  const currentPlayer = useMemo(() => {
    if (!room || !playerId) return null;
    return room.players[playerId] ?? null;
  }, [playerId, room]);

  const sortedPlayers = useMemo(() => (room ? getSortedPlayers(room.players) : []), [room]);
  // Exclude AI bots from WebRTC signaling mesh so peers only connect to real human clients
  const humanPeerIds = useMemo(
    () => sortedPlayers.filter((p) => !p.isBot).map((p) => p.id),
    [sortedPlayers]
  );

  // Strict phase & silence permissions for Mic & Chat
  const permissions = useMemo(
    () => getCommunicationPermissions(room, currentPlayer),
    [currentPlayer, room]
  );

  // WebRTC multi-party Voice/Video mesh (only active once seated in the room)
  const rtc = useWebRTCMesh({
    roomCode: code,
    playerId: currentPlayer ? currentPlayer.id : null,
    peerIds: currentPlayer ? humanPeerIds : [],
    canUseMic: permissions.canUseMic,
  });

  // Host-only automated AI Bot controller (Night actions, Day Gemini chat, Voting)
  useBotOrchestrator({
    room,
    currentPlayerId: currentPlayer?.id ?? null,
    messages,
  });

  // Web Speech API TTS reader for incoming bot messages (all clients, individually toggleable)
  const botSpeech = useBotSpeech({
    room,
    messages,
  });

  // Merge WebRTC human speaker detection with active TTS speaking bot
  const mergedSpeakingMap = useMemo(() => {
    if (!botSpeech.speakingBotId) return rtc.speakingMap;
    return {
      ...rtc.speakingMap,
      [botSpeech.speakingBotId]: true,
    };
  }, [botSpeech.speakingBotId, rtc.speakingMap]);

  // Synchronized countdown ticker
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(interval);
  }, []);

  const remainingSeconds = useMemo(() => {
    if (!room || room.status === 'lobby' || room.status === 'ended') return 0;
    return Math.max(0, Math.ceil((room.phaseEndsAt - nowMs) / 1000));
  }, [nowMs, room]);

  // Idempotent automatic phase transitions (Host triggers immediately; living client fallback at -2.5s)
  const resolvingGuardRef = useRef<string>('');
  useEffect(() => {
    if (!room || !currentPlayer) return;
    if (room.status === 'lobby' || room.status === 'ended') {
      resolvingGuardRef.current = '';
      return;
    }

    const isHost = room.hostId === currentPlayer.id;
    const msPastEnd = nowMs - room.phaseEndsAt;
    const timerExpired = isHost ? msPastEnd >= 0 : msPastEnd >= 2500;

    if (room.status === 'night') {
      const allDone = areAllNightActionsSubmitted(room);
      const guardKey = `night-${room.round}-${room.phaseStartedAt}`;
      if ((allDone || timerExpired) && resolvingGuardRef.current !== guardKey) {
        resolvingGuardRef.current = guardKey;
        const delay = allDone && !timerExpired ? 1200 : 0;
        const timer = window.setTimeout(() => {
          void triggerNightResolution(room.code, room.round).catch(() => {
            resolvingGuardRef.current = '';
          });
        }, delay);
        return () => window.clearTimeout(timer);
      }
    }

    if (room.status === 'day' && timerExpired) {
      const guardKey = `day-${room.round}-${room.phaseStartedAt}`;
      if (resolvingGuardRef.current !== guardKey) {
        resolvingGuardRef.current = guardKey;
        void transitionDayToVoting(room.code, room.round).catch(() => {
          resolvingGuardRef.current = '';
        });
      }
    }

    if (room.status === 'voting') {
      const allVoted = haveAllLivingPlayersVoted(room);
      const guardKey = `vote-${room.round}-${room.phaseStartedAt}`;
      if ((allVoted || timerExpired) && resolvingGuardRef.current !== guardKey) {
        resolvingGuardRef.current = guardKey;
        const delay = allVoted && !timerExpired ? 1200 : 0;
        const timer = window.setTimeout(() => {
          void triggerVoteResolution(room.code, room.round).catch(() => {
            resolvingGuardRef.current = '';
          });
        }, delay);
        return () => window.clearTimeout(timer);
      }
    }
  }, [currentPlayer, nowMs, room]);

  // Direct-URL quick join handler
  const handleQuickJoin = async (e: FormEvent) => {
    e.preventDefault();
    setQuickJoinError(null);
    setQuickJoinBusy(true);
    try {
      const id = playerId ?? generatePlayerId();
      const joined = await joinRoom(code, quickJoinName, id);
      saveLocalSession({
        playerId: id,
        playerName: joined.players[id]?.name ?? quickJoinName.trim(),
        roomCode: joined.code,
      });
      setPlayerId(id);
    } catch (err) {
      setQuickJoinError(err instanceof Error ? err.message : 'تعذر الانضمام للغرفة.');
    } finally {
      setQuickJoinBusy(false);
    }
  };

  const handleConfirmLeave = useCallback(async () => {
    if (room && currentPlayer) {
      try {
        await leaveRoom(room.code, currentPlayer.id);
      } catch {
        // Ignore
      }
    }
    clearLocalSession();
    router.push('/');
  }, [currentPlayer, room, router]);

  // ---- Action Callbacks ----
  const handleUpdateSettings = useCallback(
    async (partial: Partial<GameSettings>) => {
      if (!room || !currentPlayer) return;
      await updateRoomSettings(room.code, currentPlayer.id, partial);
    },
    [currentPlayer, room]
  );

  const handleUpdateMode = useCallback(
    async (nextMode: GameMode) => {
      if (!room || !currentPlayer) return;
      await updateRoomMode(room.code, currentPlayer.id, nextMode);
    },
    [currentPlayer, room]
  );

  const handleAddBot = useCallback(async () => {
    if (!room || !currentPlayer) return;
    await addBotPlayer(room.code, currentPlayer.id);
  }, [currentPlayer, room]);

  const handleSkipNight = useCallback(async () => {
    if (!room || !currentPlayer) return;
    console.log('[BOT] Host clicked Skip Night (تخطي الليلة)');
    await hostSkipNight(room.code, currentPlayer.id);
  }, [currentPlayer, room]);

  const handleStartGame = useCallback(async () => {
    if (!room || !currentPlayer) return;
    await startGame(room.code, currentPlayer.id);
  }, [currentPlayer, room]);

  const handleKickPlayer = useCallback(
    async (targetId: string) => {
      if (!room || !currentPlayer) return;
      await kickPlayer(room.code, currentPlayer.id, targetId);
    },
    [currentPlayer, room]
  );

  const handlePabloAction = useCallback(
    async (targetId: string, confirm: boolean) => {
      if (!room || !currentPlayer) return;
      const res = await submitPabloTarget(room.code, currentPlayer.id, targetId, confirm);
      if (res.shouldResolve) {
        window.setTimeout(() => {
          void triggerNightResolution(room.code, res.round);
        }, 1000);
      }
    },
    [currentPlayer, room]
  );

  const handleGangSignal = useCallback(
    async (text: string, targetId?: string) => {
      if (!room || !currentPlayer) return;
      await sendGangQuickSignal(room.code, currentPlayer.id, text, targetId);
    },
    [currentPlayer, room]
  );

  const handleRightHandAction = useCallback(
    async (targetId: string) => {
      if (!room || !currentPlayer) return;
      const res = await submitRightHandSilence(room.code, currentPlayer.id, targetId);
      if (res.shouldResolve) {
        window.setTimeout(() => {
          void triggerNightResolution(room.code, res.round);
        }, 1000);
      }
    },
    [currentPlayer, room]
  );

  const handleDoctorAction = useCallback(
    async (targetId: string) => {
      if (!room || !currentPlayer) return;
      const res = await submitDoctorProtect(room.code, currentPlayer.id, targetId);
      if (res.shouldResolve) {
        window.setTimeout(() => {
          void triggerNightResolution(room.code, res.round);
        }, 1000);
      }
    },
    [currentPlayer, room]
  );

  const handleDetectiveAction = useCallback(
    async (targetId: string) => {
      if (!room || !currentPlayer) {
        throw new Error('غير متصل بالغرفة.');
      }
      const res = await submitDetectiveInvestigate(room.code, currentPlayer.id, targetId);
      if (res.shouldResolve) {
        window.setTimeout(() => {
          void triggerNightResolution(room.code, res.round);
        }, 1800);
      }
      return res.result;
    },
    [currentPlayer, room]
  );

  const handleConArtistAction = useCallback(
    async (action: ConArtistAction) => {
      if (!room || !currentPlayer) return;
      const res = await submitConArtistAction(room.code, currentPlayer.id, action);
      if (res.shouldResolve) {
        window.setTimeout(() => {
          void triggerNightResolution(room.code, res.round);
        }, 1000);
      }
    },
    [currentPlayer, room]
  );

  const handleEndDiscussionEarly = useCallback(async () => {
    if (!room) return;
    await transitionDayToVoting(room.code, room.round);
  }, [room]);

  const handleCastVote = useCallback(
    async (targetId: string) => {
      if (!room || !currentPlayer) return;
      const res = await submitVote(room.code, currentPlayer.id, targetId);
      if (res.shouldResolve) {
        window.setTimeout(() => {
          void triggerVoteResolution(room.code, res.round);
        }, 1000);
      }
    },
    [currentPlayer, room]
  );

  const handleReturnToLobby = useCallback(async () => {
    if (!room || !currentPlayer) return;
    await resetRoomToLobby(room.code, currentPlayer.id);
  }, [currentPlayer, room]);

  const handleSendChat = useCallback(
    async (text: string) => {
      if (!room || !currentPlayer) return;
      await sendChatMessage(room, currentPlayer.id, text);
    },
    [currentPlayer, room]
  );

  // ---- Loading / Missing Firebase / Not Found / Direct-URL Join States ----
  if (!isFirebaseConfigured()) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-4">
        <PabloBrandLogo size="hero" mode={roomMode} />
        <FirebaseSetupBanner />
        <button
          type="button"
          onClick={() => router.push('/')}
          className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] py-3 text-sm font-bold text-[var(--theme-text)]"
        >
          العودة للصفحة الرئيسية
        </button>
      </main>
    );
  }

  if (roomLoading || !sessionReady) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="h-9 w-9 animate-spin text-[var(--theme-accent)]" />
        <p className="text-sm font-bold text-[var(--theme-text)]">جاري الاتصال بغرفة {code}…</p>
      </main>
    );
  }

  if (roomError || !room) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="theme-alert-danger flex h-14 w-14 items-center justify-center rounded-2xl border">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="text-lg font-extrabold text-[var(--theme-text)]">تعذر الدخول إلى الغرفة</h1>
        <p className="text-xs text-[var(--theme-text-muted)]">
          {roomError ?? 'لم يتم العثور على غرفة بهذا الرمز.'}
        </p>
        <button
          type="button"
          onClick={() => {
            clearLocalSession();
            router.push('/');
          }}
          className="theme-btn-primary w-full rounded-2xl py-3 text-sm font-extrabold"
        >
          العودة إلى الصفحة الرئيسية
        </button>
      </main>
    );
  }

  // Player visited /room/[code] directly (or was kicked from lobby) -> show quick join card
  if (!currentPlayer) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-8">
        <PabloBrandLogo size="hero" mode={roomMode} />
        <section className="cartel-card rounded-3xl p-5">
          <div className="mb-4 text-center">
            <div className="text-xs text-[var(--theme-text-muted)]">الانضمام المباشر للغرفة</div>
            <div dir="ltr" className="font-mono text-2xl font-black tracking-[0.25em] text-[var(--theme-accent-soft)]">
              {room.code}
            </div>
          </div>

          {room.status !== 'lobby' ? (
            <div className="space-y-4 text-center">
              <div className="theme-alert-danger rounded-xl border p-3 text-xs font-bold">
                اللعبة بدأت بالفعل في هذه الغرفة ولا يمكن الانضمام الآن.
              </div>
              <button
                type="button"
                onClick={() => router.push('/')}
                className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] py-2.5 text-xs font-bold text-[var(--theme-text)]"
              >
                العودة للرئيسية
              </button>
            </div>
          ) : (
            <form onSubmit={handleQuickJoin} className="space-y-3.5">
              <div>
                <label
                  htmlFor="quickName"
                  className="mb-1.5 block text-xs font-bold text-[var(--theme-text)]"
                >
                  {roomMode === 'girls' ? 'اختاري اسمك للانضمام' : 'اختر اسمك للانضمام'}
                </label>
                <input
                  id="quickName"
                  type="text"
                  value={quickJoinName}
                  onChange={(e) => setQuickJoinName(e.target.value)}
                  maxLength={20}
                  placeholder="اكتب اسمك..."
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)] px-4 py-3 text-sm font-semibold text-[var(--theme-text)] outline-none focus:border-[var(--theme-accent)]"
                />
              </div>

              {quickJoinError && (
                <div className="theme-alert-danger rounded-xl border px-3 py-2 text-xs font-bold">
                  {quickJoinError}
                </div>
              )}

              <button
                type="submit"
                disabled={quickJoinBusy}
                className="theme-btn-accent flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold"
              >
                {quickJoinBusy ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                ) : (
                  <>
                    <DoorOpen className="h-4.5 w-4.5" />
                    <span>دخول الغرفة الآن</span>
                  </>
                )}
              </button>
            </form>
          )}
        </section>
      </main>
    );
  }

  const phaseBadge =
    room.status === 'lobby'
      ? { label: 'اللوبي', cls: 'border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-accent-soft)]' }
      : room.status === 'night'
        ? { label: `الليل • ج${room.round}`, cls: 'theme-alert-danger' }
        : room.status === 'day'
          ? { label: `الحوار • ج${room.round}`, cls: 'theme-alert-info' }
          : room.status === 'voting'
            ? { label: `التصويت • ج${room.round}`, cls: 'theme-alert-danger' }
            : { label: 'نهاية المباراة', cls: 'theme-alert-success' };

  return (
    <div className="min-h-dvh pb-36">
      {/* Sticky Compact Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--theme-border-accent)] bg-[var(--theme-bg)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <PabloBrandLogo size="compact" mode={roomMode} />

          <div className="flex items-center gap-1.5">
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${phaseBadge.cls}`}
            >
              {phaseBadge.label}
            </span>

            <span
              dir="ltr"
              className="hidden rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--theme-accent-soft)] sm:inline-block"
            >
              {room.code}
            </span>

            <button
              type="button"
              onClick={botSpeech.toggleBotVoice}
              className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2 text-[11px] font-bold transition ${
                botSpeech.isBotVoiceEnabled
                  ? 'theme-alert-success'
                  : 'border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)] hover:border-[var(--theme-border-accent)]'
              }`}
              title={
                botSpeech.isBotVoiceEnabled
                  ? 'أصوات البوتات: مفعّلة (اضغط للكتم)'
                  : 'أصوات البوتات: مكتومة (اضغط للتفعيل)'
              }
              aria-label="تبديل أصوات البوتات"
            >
              {botSpeech.isBotVoiceEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">أصوات البوتات</span>
            </button>

            <ThemeSwitcher variant="icon" mode={roomMode} />

            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] text-[var(--theme-accent)] transition hover:border-[var(--theme-border-accent)]"
              title="دليل الأدوار والتعليمات"
              aria-label="دليل الأدوار والتعليمات"
            >
              <BookOpen className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (room.status === 'lobby' || room.status === 'ended') {
                  void handleConfirmLeave();
                } else {
                  setLeaveConfirmOpen(true);
                }
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)] transition hover:border-[var(--theme-danger-border)] hover:text-[var(--theme-danger-text)]"
              title="مغادرة الغرفة"
              aria-label="مغادرة الغرفة"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Stack */}
      <main className="mx-auto max-w-3xl space-y-3.5 px-3 pt-3 sm:px-4">
        {/* Graceful Media Permission Notice */}
        {rtc.mediaNotice && (
          <div className="theme-alert-warning flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-[11px] font-semibold">
            <span>{rtc.mediaNotice}</span>
            <button
              type="button"
              onClick={rtc.dismissMediaNotice}
              className="rounded-lg p-1 hover:opacity-75"
              aria-label="إغلاق التنبيه"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Responsive Mobile-First WebRTC Video & Voice Strip / Grid */}
        <VideoGrid
          players={sortedPlayers}
          hostId={room.hostId}
          currentPlayerId={currentPlayer.id}
          silencedPlayerId={room.status === 'day' ? room.currentSilencedPlayerId : null}
          localStream={rtc.localStream}
          remoteStreams={rtc.remoteStreams}
          speakingMap={mergedSpeakingMap}
          isLocalMicOn={rtc.isMicEnabled}
          isLocalCamOn={rtc.isCamEnabled}
        />

        {/* In-Round Tap-to-Reveal Secret Role Card (always available during active rounds) */}
        {room.status !== 'lobby' && room.status !== 'ended' && (
          <SecretRoleCard
            key={`role-card-${room.round}`}
            player={currentPlayer}
            allPlayers={sortedPlayers}
            mode={roomMode}
          />
        )}

        {/* Phase-Specific Core Views */}
        {room.status === 'lobby' && (
          <LobbyView
            room={room}
            currentPlayerId={currentPlayer.id}
            isBotVoiceEnabled={botSpeech.isBotVoiceEnabled}
            onToggleBotVoice={botSpeech.toggleBotVoice}
            onUpdateSettings={handleUpdateSettings}
            onUpdateMode={handleUpdateMode}
            onAddBot={handleAddBot}
            onStartGame={handleStartGame}
            onKickPlayer={handleKickPlayer}
          />
        )}

        {room.status === 'night' && (
          <NightPhaseView
            key={`night-${room.round}-${room.phaseStartedAt}`}
            room={room}
            currentPlayer={currentPlayer}
            remainingSeconds={remainingSeconds}
            onSkipNight={handleSkipNight}
            onPabloAction={handlePabloAction}
            onGangSignal={handleGangSignal}
            onRightHandAction={handleRightHandAction}
            onDoctorAction={handleDoctorAction}
            onDetectiveAction={handleDetectiveAction}
            onConArtistAction={handleConArtistAction}
          />
        )}

        {room.status === 'day' && (
          <DayPhaseView
            room={room}
            currentPlayer={currentPlayer}
            remainingSeconds={remainingSeconds}
            onEndDiscussionEarly={handleEndDiscussionEarly}
          />
        )}

        {room.status === 'voting' && (
          <VotingPhaseView
            room={room}
            currentPlayer={currentPlayer}
            remainingSeconds={remainingSeconds}
            onCastVote={handleCastVote}
          />
        )}

        {room.status === 'ended' && (
          <GameEndedView
            room={room}
            currentPlayerId={currentPlayer.id}
            onReturnToLobby={handleReturnToLobby}
            onGoHome={() => {
              clearLocalSession();
              router.push('/');
            }}
          />
        )}
      </main>

      {/* Fixed Bottom Control Bar (Mic / Cam / Chat + Strict Phase Lock Indicator) */}
      <BottomControlBar
        permissions={permissions}
        isMicEnabled={rtc.isMicEnabled}
        isCamEnabled={rtc.isCamEnabled}
        isRequestingMedia={rtc.isRequestingMedia}
        unreadCount={unreadCount}
        onToggleMic={() => void rtc.toggleMic()}
        onToggleCamera={() => void rtc.toggleCamera()}
        onToggleChat={() => setChatOpen((prev) => !prev)}
      />

      {/* Real-Time Chat Drawer */}
      <ChatDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        messages={messages}
        currentPlayerId={currentPlayer.id}
        permissions={permissions}
        onSendMessage={handleSendChat}
      />

      {/* Rules Modal */}
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} mode={roomMode} />

      {/* Active Game Leave Confirmation Dialog */}
      {leaveConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="cartel-card w-full max-w-sm rounded-3xl p-5 text-center">
            <h3 className="text-base font-extrabold text-[var(--theme-text)]">مغادرة المباراة؟</h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--theme-text-muted)]">
              اللعبة قيد التشغيل حالياً. إذا غادرت الآن سيتم اعتبارك منسحباً من الجولة.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLeaveConfirmOpen(false)}
                className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] py-2.5 text-xs font-bold text-[var(--theme-text)]"
              >
                البقاء في اللعبة
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmLeave()}
                className="rounded-xl bg-[#B91C1C] py-2.5 text-xs font-extrabold text-white"
              >
                نعم، مغادرة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

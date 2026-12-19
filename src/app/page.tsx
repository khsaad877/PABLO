'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  DoorOpen,
  Loader2,
  PlusCircle,
  RotateCcw,
  Sparkles,
  Users,
} from 'lucide-react';
import { PabloBrandLogo } from '@/components/PabloBrandLogo';
import { RulesGuideContent, RulesModal } from '@/components/RulesModal';
import { FirebaseSetupBanner } from '@/components/FirebaseSetupBanner';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { isFirebaseConfigured } from '@/lib/firebase';
import { normalizeRoomCode } from '@/lib/gameEngine';
import { createRoom, joinRoom } from '@/lib/roomService';
import {
  clearLocalSession,
  generatePlayerId,
  getLocalSession,
  saveLocalSession,
} from '@/lib/session';
import type { LocalSession } from '@/types/game';

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [mode, setMode] = useState<'join' | 'create'>('create');
  const [displayName, setDisplayName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedSession, setSavedSession] = useState<LocalSession | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  useEffect(() => {
    const existing = getLocalSession();
    if (existing) {
      setSavedSession(existing);
      if (existing.playerName) {
        setDisplayName(existing.playerName);
      }
    }

    const inviteCode = searchParams.get('join');
    if (inviteCode) {
      setRoomCode(normalizeRoomCode(inviteCode));
      setMode('join');
    }
  }, [searchParams]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isFirebaseConfigured()) {
      setError('يرجى تهيئة مفاتيح Firebase في ملف .env.local أولاً للاتصال السحابي.');
      return;
    }

    setIsSubmitting(true);
    try {
      const existing = getLocalSession();
      const playerId = existing?.playerId ?? generatePlayerId();

      if (mode === 'create') {
        const room = await createRoom(displayName, playerId);
        saveLocalSession({
          playerId,
          playerName: room.players[playerId].name,
          roomCode: room.code,
        });
        router.push(`/room/${room.code}`);
      } else {
        const cleanCode = normalizeRoomCode(roomCode);
        const room = await joinRoom(cleanCode, displayName, playerId);
        saveLocalSession({
          playerId,
          playerName: room.players[playerId]?.name ?? displayName.trim(),
          roomCode: room.code,
        });
        router.push(`/room/${room.code}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع، حاول مجدداً.');
      setIsSubmitting(false);
    }
  };

  const handleRejoin = () => {
    if (!savedSession) return;
    router.push(`/room/${savedSession.roomCode}`);
  };

  const handleDismissSaved = () => {
    clearLocalSession();
    setSavedSession(null);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 pb-12 pt-8 sm:px-6">
      {/* Top quick-action bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--theme-border-accent)] bg-[var(--theme-bg-secondary)]/85 px-3 py-1 text-[11px] font-bold text-[var(--theme-accent-soft)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--theme-accent)]" />
          مزامنة سحابية + صوت وفيديو
        </span>
        <div className="flex items-center gap-2">
          <ThemeSwitcher variant="pill" />
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/90 px-3 py-1.5 text-xs font-bold text-[var(--theme-text)] transition hover:border-[var(--theme-border-accent)] hover:text-[var(--theme-accent-soft)]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[var(--theme-accent)]" />
            دليل الأدوار والتعليمات
          </button>
        </div>
      </div>

      {/* Hero Branding */}
      <section className="mb-6">
        <PabloBrandLogo size="hero" />
      </section>

      <div className="space-y-4">
        <FirebaseSetupBanner />

        {/* Rejoin Banner if active local session exists */}
        {savedSession && (
          <div className="cartel-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-accent-soft)]">
                <RotateCcw className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <div className="font-bold text-[var(--theme-text)]">
                  جلستك السابقة جاهزة ({savedSession.playerName})
                </div>
                <div className="text-[var(--theme-text-muted)]">
                  الغرفة:{' '}
                  <span className="font-mono font-bold text-[var(--theme-accent-soft)]" dir="ltr">
                    {savedSession.roomCode}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDismissSaved}
                className="rounded-lg border border-[var(--theme-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--theme-text-muted)] transition hover:text-[var(--theme-text)]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleRejoin}
                className="theme-btn-accent inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition hover:brightness-110"
              >
                <span>العودة للغرفة</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Create / Join Card */}
        <section className="cartel-card rounded-3xl p-5 sm:p-6">
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)]/90 p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
                mode === 'create'
                  ? 'theme-btn-primary shadow-md'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              <PlusCircle className="h-4 w-4" />
              <span>إنشاء غرفة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
                mode === 'join'
                  ? 'theme-btn-accent shadow-md'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              <DoorOpen className="h-4 w-4" />
              <span>انضمام لغرفة</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="displayName"
                className="mb-1.5 block text-xs font-bold text-[var(--theme-text)]"
              >
                اسمك في اللعبة
              </label>
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={20}
                placeholder="مثال: أبو فهد، سارة، المحقق..."
                autoComplete="nickname"
                className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)] px-4 py-3 text-sm font-semibold text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 outline-none transition focus:border-[var(--theme-accent)] focus:ring-2 focus:ring-[var(--theme-accent-bg)]"
              />
            </div>

            {mode === 'join' && (
              <div>
                <label
                  htmlFor="roomCode"
                  className="mb-1.5 block text-xs font-bold text-[var(--theme-text)]"
                >
                  رمز الغرفة (Room Code)
                </label>
                <input
                  id="roomCode"
                  type="text"
                  dir="ltr"
                  value={roomCode}
                  onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
                  maxLength={8}
                  placeholder="EX: P4BL09"
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)] px-4 py-3 text-center font-mono text-lg font-extrabold tracking-[0.3em] text-[var(--theme-accent-soft)] placeholder-[var(--theme-text-muted)]/45 outline-none transition focus:border-[var(--theme-accent)] focus:ring-2 focus:ring-[var(--theme-accent-bg)]"
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#B91C1C]/60 bg-[#3B1115]/80 px-3.5 py-2.5 text-xs font-bold text-[#FCA5A5]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold shadow-lg transition active:scale-[0.99] disabled:opacity-60 ${
                mode === 'create'
                  ? 'theme-btn-primary hover:brightness-110'
                  : 'theme-btn-accent hover:brightness-105'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  <span>جاري الاتصال بالسحابة...</span>
                </>
              ) : mode === 'create' ? (
                <>
                  <Users className="h-4.5 w-4.5" />
                  <span>إنشاء غرفة جديدة والانتقال للوبي</span>
                </>
              ) : (
                <>
                  <DoorOpen className="h-4.5 w-4.5" />
                  <span>دخول الغرفة الآن</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Home Page Instructions ("دليل الأدوار والتعليمات") — Directly accessible on Home */}
        <section className="cartel-card rounded-3xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-accent-soft)]">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[var(--theme-text)]">دليل الأدوار والتعليمات</h2>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  تعرّف على كل دور، فريقه، وقدراته الليلية قبل بدء الجولة
                </p>
              </div>
            </div>
          </div>

          <RulesGuideContent />
        </section>
      </div>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#C9A24B]" />
        </main>
      }
    >
      <HomeContent />
    </Suspense>
  );
}

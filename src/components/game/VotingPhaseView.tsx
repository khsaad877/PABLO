'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  Lock,
  Scale,
  SkipForward,
  Skull,
  Vote,
} from 'lucide-react';
import { SKIP_VOTE, getLivingPlayers } from '@/lib/gameEngine';
import { normalizeGameMode } from '@/lib/roles';
import type { Player, RoomDoc } from '@/types/game';

interface VotingPhaseViewProps {
  room: RoomDoc;
  currentPlayer: Player;
  remainingSeconds: number;
  onCastVote: (targetId: string) => Promise<void>;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function VotingPhaseView({
  room,
  currentPlayer,
  remainingSeconds,
  onCastVote,
}: VotingPhaseViewProps) {
  const mode = normalizeGameMode(room.mode);
  const isGirls = mode === 'girls';

  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const livingPlayers = useMemo(() => getLivingPlayers(room.players), [room.players]);
  const myVote = room.votes[currentPlayer.id] ?? null;
  const totalVotesCast = Object.keys(room.votes).filter((id) => room.players[id]?.isAlive).length;
  const isSilenced = room.currentSilencedPlayerId === currentPlayer.id;

  const tally = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [voterId, targetId] of Object.entries(room.votes)) {
      if (!room.players[voterId]?.isAlive) continue;
      counts[targetId] = (counts[targetId] ?? 0) + 1;
    }
    return counts;
  }, [room.players, room.votes]);

  const skipCount = tally[SKIP_VOTE] ?? 0;

  const handleVote = async (targetId: string) => {
    if (!currentPlayer.isAlive || submittingId) return;
    setSubmittingId(targetId);
    setError(null);
    try {
      await onCastVote(targetId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل صوتك.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Voting Header */}
      <section className="cartel-card-crimson rounded-3xl p-4 sm:p-5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="role-badge-pablo flex h-10 w-10 items-center justify-center rounded-xl border">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[var(--theme-text)]">
                محكمة المدينة — التصويت (الجولة {room.round})
              </h2>
              <p className="text-xs text-[var(--theme-text-muted)]">
                {isGirls
                  ? 'صوّتي لإقصاء مشتبه بها أو اختاري «تسكيب (Skip)». التعادل يعني لا إقصاء.'
                  : 'صوّت لإقصاء مشتبه به أو اختر «تسكيب (Skip)». التعادل يعني لا إقصاء.'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--theme-border-accent)] bg-[var(--theme-surface)] px-3.5 py-1.5 font-mono text-lg font-black text-[var(--theme-accent-soft)]">
            {formatTimer(remainingSeconds)}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--theme-danger-border)] bg-[var(--theme-surface)] px-3 py-2 text-[11px]">
          <span className="font-bold text-[var(--theme-text)]">
            تم التصويت: <strong className="text-[var(--theme-accent-soft)]">{totalVotesCast}</strong>{' '}
            من {livingPlayers.length} أحياء
          </span>
          <span className="inline-flex items-center gap-1 font-bold text-[var(--theme-danger-text)]">
            <Lock className="h-3 w-3" />
            المايك والشات مغلقان
          </span>
        </div>

        {isSilenced && currentPlayer.isAlive && (
          <div className="theme-alert-warning mt-2.5 rounded-xl border px-3 py-2 text-xs font-bold">
            {isGirls
              ? 'رغم الإسكات في وقت الحوار، يحق لكِ التصويت الآن بكامل حريتك!'
              : 'رغم الإسكات في وقت الحوار، يحق لك التصويت الآن بكامل حريتك!'}
          </div>
        )}
      </section>

      {!currentPlayer.isAlive && (
        <div className="cartel-card flex items-center gap-3 rounded-2xl p-4 text-xs text-[var(--theme-text-muted)]">
          <Skull className="h-5 w-5 shrink-0 text-[var(--theme-danger-text)]" />
          <span>
            {isGirls
              ? 'أنتِ في وضع المشاهدة فقط — تتابعين تصويت الأحياء مباشرة.'
              : 'أنت في وضع المشاهدة فقط — تتابع تصويت الأحياء مباشرة.'}
          </span>
        </div>
      )}

      {error && (
        <div className="theme-alert-danger rounded-xl border px-3.5 py-2.5 text-xs font-bold">
          {error}
        </div>
      )}

      {/* Suspects Ballot Grid */}
      <section className="cartel-card rounded-3xl p-4">
        <div className="mb-3 flex items-center gap-2 text-xs font-extrabold text-[var(--theme-accent-soft)]">
          <Vote className="h-4 w-4" />
          <span>{isGirls ? 'اختاري المشتبه بها للإقصاء:' : 'اختر المشتبه به للإقصاء:'}</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {livingPlayers.map((candidate) => {
            const votesForCandidate = tally[candidate.id] ?? 0;
            const isPicked = myVote === candidate.id;
            const isLoading = submittingId === candidate.id;

            return (
              <button
                key={candidate.id}
                type="button"
                disabled={!currentPlayer.isAlive || Boolean(submittingId)}
                onClick={() => void handleVote(candidate.id)}
                className={`relative flex flex-col justify-between rounded-2xl border p-3.5 text-right transition ${
                  isPicked
                    ? 'theme-alert-danger ring-1 ring-[#DC2626] shadow-md'
                    : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-danger-border)]'
                } disabled:cursor-default`}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span className="truncate text-sm font-extrabold text-[var(--theme-text)]">
                    {candidate.name}
                    {candidate.id === currentPlayer.id && (
                      <span className="mr-1 text-[10px] font-semibold text-[var(--theme-accent-soft)]">
                        ({isGirls ? 'أنتِ' : 'أنت'})
                      </span>
                    )}
                  </span>
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--theme-accent)]" />
                  ) : isPicked ? (
                    <Check className="h-4 w-4 shrink-0 text-[var(--theme-danger-text)]" />
                  ) : null}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-[var(--theme-text-muted)]">
                    الأصوات
                  </span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-xs font-black ${
                      votesForCandidate > 0
                        ? 'bg-[#B91C1C] text-white'
                        : 'bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)]'
                    }`}
                  >
                    {votesForCandidate}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Dedicated SKIP Button */}
        <button
          type="button"
          disabled={!currentPlayer.isAlive || Boolean(submittingId)}
          onClick={() => void handleVote(SKIP_VOTE)}
          className={`mt-3 flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 transition ${
            myVote === SKIP_VOTE
              ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-text)] shadow-md'
              : 'border-[var(--theme-border-accent)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
          } disabled:cursor-default`}
        >
          <div className="flex items-center gap-2.5">
            {submittingId === SKIP_VOTE ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin text-[var(--theme-accent)]" />
            ) : (
              <SkipForward className="h-4.5 w-4.5 text-[var(--theme-accent)]" />
            )}
            <div className="text-right">
              <div className="text-sm font-extrabold">تسكيب (Skip)</div>
              <div className="text-[11px] text-[var(--theme-text-muted)]">
                {isGirls ? 'عدم إقصاء أي لاعبة هذه الجولة' : 'عدم إقصاء أي لاعب هذه الجولة'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {myVote === SKIP_VOTE && <Check className="h-4 w-4 text-[var(--theme-accent)]" />}
            <span className="theme-btn-accent rounded-lg px-2.5 py-0.5 text-xs font-black">
              {skipCount}
            </span>
          </div>
        </button>
      </section>
    </div>
  );
}

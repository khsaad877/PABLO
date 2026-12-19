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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9A24B]/50 bg-[#8B1E24]/50 text-[#F3DA94]">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#F4EFE6]">
                محكمة المدينة — التصويت (الجولة {room.round})
              </h2>
              <p className="text-xs text-[#E5C0C3]">
                صوّت لإقصاء مشتبه به أو اختر «تسكيب (Skip)». التعادل يعني لا إقصاء.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#C9A24B]/50 bg-[#140B0D] px-3.5 py-1.5 font-mono text-lg font-black text-[#E5C878]">
            {formatTimer(remainingSeconds)}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B91C1C]/35 bg-[#160B0E]/80 px-3 py-2 text-[11px]">
          <span className="font-bold text-[#F4EFE6]">
            تم التصويت: <strong className="text-[#E5C878]">{totalVotesCast}</strong> من{' '}
            {livingPlayers.length} أحياء
          </span>
          <span className="inline-flex items-center gap-1 font-bold text-[#FCA5A5]">
            <Lock className="h-3 w-3" />
            المايك والشات مغلقان
          </span>
        </div>

        {isSilenced && currentPlayer.isAlive && (
          <div className="mt-2.5 rounded-xl border border-[#C9A24B]/45 bg-[#2A1D10]/90 px-3 py-2 text-xs font-bold text-[#FDE68A]">
            رغم الإسكات في وقت الحوار، يحق لك التصويت الآن بكامل حريتك!
          </div>
        )}
      </section>

      {!currentPlayer.isAlive && (
        <div className="cartel-card flex items-center gap-3 rounded-2xl p-4 text-xs text-[#9BA7B4]">
          <Skull className="h-5 w-5 shrink-0 text-[#F87171]" />
          <span>أنت في وضع المشاهدة فقط — تتابع تصويت الأحياء مباشرة.</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#F87171]/60 bg-[#3B1115] px-3.5 py-2.5 text-xs font-bold text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Suspects Ballot Grid */}
      <section className="cartel-card rounded-3xl p-4">
        <div className="mb-3 flex items-center gap-2 text-xs font-extrabold text-[#E5C878]">
          <Vote className="h-4 w-4" />
          <span>اختر المشتبه به للإقصاء:</span>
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
                    ? 'border-[#F87171] bg-gradient-to-b from-[#6B151B]/80 to-[#2D0F13]/95 shadow-md'
                    : 'border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] hover:border-[#B91C1C]/70'
                } disabled:cursor-default`}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span className="truncate text-sm font-extrabold text-[#F4EFE6]">
                    {candidate.name}
                    {candidate.id === currentPlayer.id && (
                      <span className="mr-1 text-[10px] font-semibold text-[#C9A24B]">(أنت)</span>
                    )}
                  </span>
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#E5C878]" />
                  ) : isPicked ? (
                    <Check className="h-4 w-4 shrink-0 text-[#FCA5A5]" />
                  ) : null}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-[#9BA7B4]">الأصوات</span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-xs font-black ${
                      votesForCandidate > 0
                        ? 'bg-[#B91C1C] text-[#F4EFE6]'
                        : 'bg-[#1D2836] text-[#8E9BA8]'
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
              : 'border-[var(--theme-border-accent)] bg-[var(--theme-input-bg)] text-[var(--theme-accent-soft)] hover:border-[var(--theme-accent)]'
          } disabled:cursor-default`}
        >
          <div className="flex items-center gap-2.5">
            {submittingId === SKIP_VOTE ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
            ) : (
              <SkipForward className="h-4.5 w-4.5" />
            )}
            <div className="text-right">
              <div className="text-sm font-extrabold">تسكيب (Skip)</div>
              <div className="text-[11px] text-[#B6C0CA]">عدم إقصاء أي لاعب هذه الجولة</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {myVote === SKIP_VOTE && <Check className="h-4 w-4 text-[#E5C878]" />}
            <span className="rounded-lg bg-[#C9A24B] px-2.5 py-0.5 text-xs font-black text-[#0E1318]">
              {skipCount}
            </span>
          </div>
        </button>
      </section>
    </div>
  );
}

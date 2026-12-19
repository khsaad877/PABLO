'use client';

import { useState } from 'react';
import {
  Crown,
  Home,
  Loader2,
  RotateCcw,
  Shuffle,
  Skull,
  Trophy,
} from 'lucide-react';
import { getSortedPlayers } from '@/lib/gameEngine';
import { getModeCopy, getRoleDefinition, normalizeGameMode } from '@/lib/roles';
import { RoleBadge } from '@/components/RoleBadge';
import type { RoomDoc } from '@/types/game';

interface GameEndedViewProps {
  room: RoomDoc;
  currentPlayerId: string;
  onReturnToLobby: () => Promise<void>;
  onGoHome: () => void;
}

export function GameEndedView({
  room,
  currentPlayerId,
  onReturnToLobby,
  onGoHome,
}: GameEndedViewProps) {
  const [resetting, setResetting] = useState(false);
  const mode = normalizeGameMode(room.mode);
  const isGirls = mode === 'girls';
  const copy = getModeCopy(mode);

  const isHost = room.hostId === currentPlayerId;
  const isTownWin = room.winner === 'town';
  const players = getSortedPlayers(room.players);

  const handleReset = async () => {
    setResetting(true);
    try {
      await onReturnToLobby();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Winner Hero Card */}
      <section
        className={`rounded-3xl border p-6 text-center shadow-2xl ${
          isTownWin ? 'cartel-card-emerald' : 'cartel-card-crimson'
        }`}
      >
        <div
          className={`mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border ${
            isTownWin ? 'theme-alert-success' : 'theme-alert-danger'
          }`}
        >
          {isTownWin ? <Trophy className="h-8 w-8" /> : <Crown className="h-8 w-8" />}
        </div>

        <h2 className="text-2xl font-black gold-shimmer-text">
          {isTownWin ? copy.townWinTitle : copy.gangWinTitle}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[var(--theme-text)]">
          {room.winReason}
        </p>
      </section>

      {/* Complete Role Reveal Roster (including secret Con Artist swaps!) */}
      <section className="cartel-card rounded-3xl p-4 sm:p-5">
        <h3 className="mb-3 text-sm font-extrabold text-[var(--theme-accent-soft)]">
          كشف جميع الأدوار السرية
        </h3>
        <div className="space-y-2">
          {players.map((p) => {
            const wasSwapped = Boolean(p.initialRole && p.role && p.initialRole !== p.role);
            return (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  {!p.isAlive ? (
                    <Skull className="h-4 w-4 shrink-0 text-[var(--theme-danger-text)]" />
                  ) : (
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#10B981]" />
                  )}
                  <div>
                    <div className="text-xs font-extrabold text-[var(--theme-text)]">
                      {p.name}
                      {p.id === currentPlayerId && (
                        <span className="mr-1 text-[10px] text-[var(--theme-accent-soft)]">
                          ({isGirls ? 'أنتِ' : 'أنت'})
                        </span>
                      )}
                    </div>
                    {wasSwapped && p.initialRole && p.role && (
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-[var(--theme-accent-soft)]">
                        <Shuffle className="h-3 w-3" />
                        <span>
                          {isGirls ? 'بدأت بدور' : 'بدأ بدور'}{' '}
                          {getRoleDefinition(p.initialRole, mode).nameAr} ←{' '}
                          {isGirls ? 'انتهت' : 'انتهى'} {getRoleDefinition(p.role, mode).nameAr}
                        </span>
                      </div>
                    )}
                    {p.promotedFromRightHand && (
                      <div className="mt-0.5 text-[10px] font-bold text-[var(--theme-danger-text)]">
                        {isGirls
                          ? 'ترقّت من غندورة إلى هالكوتي'
                          : 'ترقى من الذراع اليمين إلى بابلو'}
                      </div>
                    )}
                  </div>
                </div>

                {p.role && <RoleBadge role={p.role} mode={mode} />}
              </div>
            );
          })}
        </div>
      </section>

      {/* Actions */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        {isHost ? (
          <button
            type="button"
            disabled={resetting}
            onClick={() => void handleReset()}
            className="theme-btn-accent flex flex-1 items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold shadow-lg transition hover:brightness-105 disabled:opacity-50"
          >
            {resetting ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
            ) : (
              <>
                <RotateCcw className="h-4.5 w-4.5" />
                <span>العودة للوبي لمباراة جديدة</span>
              </>
            )}
          </button>
        ) : (
          <div className="cartel-card flex-1 rounded-2xl px-4 py-3.5 text-center text-xs font-bold text-[var(--theme-text)]">
            {isGirls ? 'بانتظار المضيفة لبدء جولة جديدة…' : 'بانتظار المضيف لبدء جولة جديدة…'}
          </div>
        )}

        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-5 py-3.5 text-xs font-bold text-[var(--theme-text)] transition hover:border-[var(--theme-border-accent)]"
        >
          <Home className="h-4 w-4 text-[var(--theme-accent)]" />
          <span>الصفحة الرئيسية</span>
        </button>
      </div>
    </div>
  );
}

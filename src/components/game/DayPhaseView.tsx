'use client';

import { useState } from 'react';
import {
  ArrowLeftCircle,
  HeartPulse,
  Loader2,
  MicOff,
  Skull,
  Sun,
  Users,
} from 'lucide-react';
import { getSortedPlayers } from '@/lib/gameEngine';
import { getModeCopy, normalizeGameMode } from '@/lib/roles';
import { RoleBadge } from '@/components/RoleBadge';
import type { Player, RoomDoc } from '@/types/game';

interface DayPhaseViewProps {
  room: RoomDoc;
  currentPlayer: Player;
  remainingSeconds: number;
  onEndDiscussionEarly: () => Promise<void>;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function DayPhaseView({
  room,
  currentPlayer,
  remainingSeconds,
  onEndDiscussionEarly,
}: DayPhaseViewProps) {
  const [ending, setEnding] = useState(false);
  const mode = normalizeGameMode(room.mode);
  const isGirls = mode === 'girls';
  const copy = getModeCopy(mode);

  const isHost = room.hostId === currentPlayer.id;
  const players = getSortedPlayers(room.players);
  const report = room.lastNightReport;
  const isMeSilenced = room.currentSilencedPlayerId === currentPlayer.id;

  const progressPct = Math.min(
    100,
    Math.max(0, (remainingSeconds / Math.max(1, room.settings.discussionSeconds)) * 100)
  );

  const handleEndEarly = async () => {
    setEnding(true);
    try {
      await onEndDiscussionEarly();
    } finally {
      setEnding(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Synchronized Discussion Timer Header */}
      <section className="cartel-card-day rounded-3xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="theme-alert-info flex h-10 w-10 items-center justify-center rounded-xl border">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[var(--theme-text)]">
                الحوار الصباحي — الجولة {room.round}
              </h2>
              <p className="text-xs text-[var(--theme-text-muted)]">
                {isGirls
                  ? 'المايك والشات مفتوحان للأحياء الآن — ناقشن الشكوك لكشف عصابة هالكوتي!'
                  : 'المايك والشات مفتوحان للأحياء الآن — ناقشوا الشكوك قبل التصويت!'}
              </p>
            </div>
          </div>

          <div
            className={`rounded-2xl border px-3.5 py-2 font-mono text-xl font-black ${
              remainingSeconds <= 15
                ? 'theme-alert-danger animate-pulse'
                : 'theme-alert-info'
            }`}
          >
            {formatTimer(remainingSeconds)}
          </div>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--theme-bg-secondary)]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              remainingSeconds <= 15
                ? 'bg-gradient-to-l from-[#EF4444] to-[#B91C1C]'
                : 'bg-gradient-to-l from-[#38BDF8] to-[#1D6E73]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </section>

      {/* Night Results Announcements */}
      {report && (
        <section className="space-y-2.5">
          {report.eliminatedPlayerId && report.eliminatedPlayerName ? (
            <div className="cartel-card-crimson flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <div className="theme-alert-danger flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border">
                  <Skull className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[var(--theme-danger-text)]">تقرير الصباح</div>
                  <div className="text-sm font-extrabold text-[var(--theme-text)]">
                    تمت تصفية {report.eliminatedPlayerName} هذه الليلة!
                  </div>
                </div>
              </div>
              {report.eliminatedPlayerRole && (
                <RoleBadge role={report.eliminatedPlayerRole} mode={mode} />
              )}
            </div>
          ) : report.savedByDoctor ? (
            <div className="cartel-card-emerald flex items-center gap-3 rounded-2xl p-4">
              <div className="theme-alert-success flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border">
                <HeartPulse className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-[var(--theme-success-text)]">إنقاذ بطولي!</div>
                <div className="text-sm font-extrabold text-[var(--theme-text)]">
                  {copy.doctorSavedHeadline}
                </div>
              </div>
            </div>
          ) : (
            <div className="cartel-card flex items-center gap-3 rounded-2xl p-4">
              <Sun className="h-5 w-5 shrink-0 text-[var(--theme-accent)]" />
              <div className="text-sm font-bold text-[var(--theme-text)]">
                مرّت ليلة هادئة دون أي ضحايا في المدينة.
              </div>
            </div>
          )}

          {/* Silenced Announcement */}
          {report.silencedPlayerId && report.silencedPlayerName && (
            <div className="theme-alert-warning flex items-center gap-3 rounded-2xl border p-4">
              <div className="theme-alert-danger flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
                <MicOff className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold">
                  {isGirls
                    ? `تم إسكات ${report.silencedPlayerName} من قِبل غندورة لهذه الجولة! ممنوع تتكلم أو تكتب`
                    : `تم إسكات ${report.silencedPlayerName} لهذه الجولة! ممنوع يتكلم أو يكتب`}
                </div>
                {isMeSilenced && (
                  <p className="mt-0.5 text-xs opacity-90">
                    {isGirls
                      ? 'أنتِ المُسكتة هذه الجولة — استمعي للنقاش وستتمكنين من التصويت عند فتح الصناديق.'
                      : 'أنت المُسكت هذه الجولة — استمع للنقاش وستتمكن من التصويت عند فتح الصناديق.'}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Citizens & Status Roster */}
      <section className="cartel-card rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--theme-accent-soft)]">
            <Users className="h-4 w-4" />
            <span>{isGirls ? 'المشاركات في المدينة' : 'سكان المدينة'}</span>
          </div>
          <span className="text-[11px] font-bold text-[var(--theme-text-muted)]">
            أحياء: {players.filter((p) => p.isAlive).length} / {players.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {players.map((p) => {
            const silenced = room.currentSilencedPlayerId === p.id;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                  !p.isAlive
                    ? 'border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] opacity-60'
                    : silenced
                      ? 'theme-alert-warning'
                      : 'border-[var(--theme-border)] bg-[var(--theme-surface)]'
                }`}
              >
                <span
                  className={`truncate text-xs font-bold ${
                    !p.isAlive
                      ? 'text-[var(--theme-text-muted)] line-through'
                      : 'text-[var(--theme-text)]'
                  }`}
                >
                  {p.name}
                </span>

                {!p.isAlive ? (
                  <span className="theme-alert-danger shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold">
                    {isGirls ? 'مُقصاة' : 'مُقصى'}
                  </span>
                ) : silenced ? (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#B91C1C] px-1.5 py-0.5 text-[10px] font-bold text-white">
                    <MicOff className="h-2.5 w-2.5" />
                    {isGirls ? 'مُسكتة' : 'مُسكت'}
                  </span>
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#10B981]" />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Host End Discussion Early Button */}
      {isHost && (
        <button
          type="button"
          disabled={ending}
          onClick={() => void handleEndEarly()}
          className="theme-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--theme-border-accent)] py-3.5 text-sm font-extrabold shadow-lg transition hover:brightness-110 disabled:opacity-50"
        >
          {ending ? (
            <Loader2 className="h-4.5 w-4.5 animate-spin" />
          ) : (
            <>
              <ArrowLeftCircle className="h-4.5 w-4.5" />
              <span>إنهاء الحوار والانتقال للتصويت الآن</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

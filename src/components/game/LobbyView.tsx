'use client';

import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  Loader2,
  Play,
  Settings2,
  Sliders,
  UserMinus,
  Users,
} from 'lucide-react';
import { getMinimumPlayers, getSortedPlayers } from '@/lib/gameEngine';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import type { GameSettings, RoomDoc } from '@/types/game';

interface LobbyViewProps {
  room: RoomDoc;
  currentPlayerId: string;
  onUpdateSettings: (partial: Partial<GameSettings>) => Promise<void>;
  onStartGame: () => Promise<void>;
  onKickPlayer: (targetId: string) => Promise<void>;
}

const TIMER_PRESETS = [60, 90, 120, 180];

export function LobbyView({
  room,
  currentPlayerId,
  onUpdateSettings,
  onStartGame,
  onKickPlayer,
}: LobbyViewProps) {
  const isHost = room.hostId === currentPlayerId;
  const players = getSortedPlayers(room.players);
  const minPlayers = getMinimumPlayers(room.settings);
  const canStart = players.length >= minPlayers;

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [customSeconds, setCustomSeconds] = useState(String(room.settings.discussionSeconds));
  const [starting, setStarting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      const url = `${window.location.origin}/?join=${room.code}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleApplySetting = async (partial: Partial<GameSettings>) => {
    if (!isHost) return;
    setActionError(null);
    try {
      await onUpdateSettings(partial);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تحديث الإعدادات.');
    }
  };

  const handleCustomTimerCommit = async () => {
    const parsed = Number(customSeconds);
    if (!Number.isFinite(parsed) || parsed < 30 || parsed > 600) {
      setActionError('مدة الحوار يجب أن تكون بين 30 و 600 ثانية.');
      return;
    }
    await handleApplySetting({ discussionSeconds: Math.round(parsed) });
  };

  const handleStart = async () => {
    setStarting(true);
    setActionError(null);
    try {
      await onStartGame();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر بدء المباراة.');
      setStarting(false);
    }
  };

  const pabloCount = room.settings.doublePablo ? 2 : 1;
  const specialTownCount =
    (room.settings.enableDoctor ? 1 : 0) +
    (room.settings.enableDetective ? 1 : 0) +
    (room.settings.enableConArtist ? 1 : 0);
  const citizenCount = Math.max(0, players.length - (pabloCount + 1 + specialTownCount));

  return (
    <div className="space-y-4">
      {/* Room Invite Banner */}
      <section className="cartel-card space-y-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[var(--theme-text-muted)]">رمز الغرفة (شاركه مع أصدقائك)</div>
            <div
              dir="ltr"
              className="mt-0.5 font-mono text-3xl font-black tracking-[0.25em] text-[var(--theme-accent-soft)]"
            >
              {room.code}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] px-3 py-2 text-xs font-bold text-[var(--theme-accent-soft)] transition hover:brightness-110"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedCode ? 'تم النسخ' : 'نسخ الكود'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)] px-3 py-2 text-xs font-bold text-[var(--theme-text)] transition hover:border-[var(--theme-border-accent)]"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Link2 className="h-3.5 w-3.5 text-[var(--theme-accent)]" />}
              <span>{copiedLink ? 'نُسخ الرابط' : 'رابط دعوة'}</span>
            </button>
          </div>
        </div>

        {/* Accessible Personal Theme Switcher inside the Lobby */}
        <ThemeSwitcher variant="lobby" />
      </section>

      {/* Players Roster */}
      <section className="cartel-card rounded-3xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4.5 w-4.5 text-[var(--theme-accent)]" />
            <h2 className="text-sm font-extrabold text-[var(--theme-text)]">
              اللاعبون في اللوبي ({players.length})
            </h2>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              canStart
                ? 'border-[#10B981]/50 bg-[#065F46]/30 text-[#6EE7B7]'
                : 'border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-accent-soft)]'
            }`}
          >
            الحد الأدنى: {minPlayers} لاعبين
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {players.map((p) => {
            const pIsHost = p.id === room.hostId;
            const pIsMe = p.id === currentPlayerId;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                  pIsMe
                    ? 'border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)]'
                    : 'border-[var(--theme-border)] bg-[var(--theme-input-bg)]/85'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {pIsHost && <Crown className="h-3.5 w-3.5 shrink-0 text-[var(--theme-accent-soft)]" />}
                  <span className="truncate text-xs font-bold text-[var(--theme-text)]">
                    {p.name}
                    {pIsMe && <span className="mr-1 text-[10px] text-[var(--theme-accent-soft)]">(أنت)</span>}
                  </span>
                </div>
                {isHost && !pIsMe && (
                  <button
                    type="button"
                    onClick={() => void onKickPlayer(p.id)}
                    className="rounded-lg p-1 text-[var(--theme-text-muted)] transition hover:bg-[#3B1115] hover:text-[#FCA5A5]"
                    title="استبعاد اللاعب"
                    aria-label={`استبعاد ${p.name}`}
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Pre-Game Customize Settings */}
      <section className="cartel-card rounded-3xl p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4.5 w-4.5 text-[#C9A24B]" />
            <div>
              <h2 className="text-sm font-extrabold text-[#F4EFE6]">إعدادات وتخصيص الجولة</h2>
              <p className="text-[11px] text-[#9BA7B4]">
                {isHost
                  ? 'تحكم في مدة الحوار والأدوار الفعالة قبل بدء اللعبة'
                  : 'المضيف يختار إعدادات الجولة الحالية (تتحدث مباشرة)'}
              </p>
            </div>
          </div>
          {!isHost && (
            <span className="rounded-full border border-[#2B3948] bg-[#0E1318] px-2.5 py-1 text-[10px] font-bold text-[#9BA7B4]">
              تحكم المضيف فقط
            </span>
          )}
        </div>

        <div className="space-y-4">
          {/* Discussion Timer */}
          <div className="rounded-2xl border border-[#2B3948] bg-[#0E1318]/75 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#F4EFE6]">
                <Clock className="h-4 w-4 text-[#38BDF8]" />
                <span>مؤقت الحوار والمناقشة</span>
              </div>
              <span className="rounded-lg bg-[#162736] px-2.5 py-0.5 text-xs font-extrabold text-[#7DD3FC]">
                {room.settings.discussionSeconds} ثانية
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {TIMER_PRESETS.map((sec) => {
                const active = room.settings.discussionSeconds === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      setCustomSeconds(String(sec));
                      void handleApplySetting({ discussionSeconds: sec });
                    }}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      active
                        ? 'border-[#38BDF8] bg-[#143547] text-[#F4EFE6]'
                        : 'border-[#2B3948] bg-[#131A22] text-[#9BA7B4] hover:border-[#38BDF8]/50'
                    } disabled:cursor-default`}
                  >
                    {sec} ث
                  </button>
                );
              })}
            </div>

            {isHost && (
              <div className="mt-2.5 flex items-center gap-2">
                <Sliders className="h-3.5 w-3.5 shrink-0 text-[#9BA7B4]" />
                <input
                  type="number"
                  min={30}
                  max={600}
                  value={customSeconds}
                  onChange={(e) => setCustomSeconds(e.target.value)}
                  className="w-24 rounded-lg border border-[#2B3948] bg-[#131A22] px-2.5 py-1.5 text-center text-xs font-bold text-[#F4EFE6] outline-none focus:border-[#C9A24B]"
                  aria-label="مدة حوار مخصصة بالثواني"
                />
                <span className="text-[11px] text-[#9BA7B4]">ثانية (30 - 600)</span>
                <button
                  type="button"
                  onClick={() => void handleCustomTimerCommit()}
                  className="mr-auto rounded-lg border border-[#C9A24B]/45 bg-[#C9A24B]/15 px-3 py-1.5 text-[11px] font-bold text-[#E5C878] hover:bg-[#C9A24B]/25"
                >
                  تطبيق
                </button>
              </div>
            )}
          </div>

          {/* Role & Rule Toggles */}
          <div className="grid gap-2 sm:grid-cols-2">
            <SettingToggle
              title="الطبيبة (Doctor)"
              subtitle="تحمي لاعباً ليلاً (ونفسها مرة واحدة)"
              checked={room.settings.enableDoctor}
              disabled={!isHost}
              accent="emerald"
              onChange={(val) => void handleApplySetting({ enableDoctor: val })}
            />
            <SettingToggle
              title="المحقق (Detective)"
              subtitle="يكشف إن كان اللاعب من العصابة أو بريء"
              checked={room.settings.enableDetective}
              disabled={!isHost}
              accent="teal"
              onChange={(val) => void handleApplySetting({ enableDetective: val })}
            />
            <SettingToggle
              title="المحتال (Con Artist)"
              subtitle="يبدّل دوره أو أدوار لاعبين سراً ليلاً"
              checked={room.settings.enableConArtist}
              disabled={!isHost}
              accent="gold"
              onChange={(val) => void handleApplySetting({ enableConArtist: val })}
            />
            <SettingToggle
              title="اثنين بابلو (Double Pablo)"
              subtitle="زعيمان للعصابة (موصى به لـ 7+ لاعبين)"
              checked={room.settings.doublePablo}
              disabled={!isHost}
              accent="crimson"
              onChange={(val) => void handleApplySetting({ doublePablo: val })}
            />
            <div className="sm:col-span-2">
              <SettingToggle
                title="كشف دور اللاعب المُقصى"
                subtitle="إظهار دور اللاعب المقصي بعد التصويت أو التصفية الليلية"
                checked={room.settings.revealRoleOnElimination}
                disabled={!isHost}
                accent="gold"
                onChange={(val) => void handleApplySetting({ revealRoleOnElimination: val })}
              />
            </div>
          </div>

          {/* Live Role Distribution Preview */}
          <div className="rounded-xl border border-[#2B3948] bg-[#0E1318]/65 px-3.5 py-2.5 text-[11px] text-[#B6C0CA]">
            <div className="mb-1 font-bold text-[#E5C878]">توزيع الأدوار المتوقع:</div>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md bg-[#8B1E24]/35 px-2 py-0.5 font-bold text-[#FCA5A5]">
                {pabloCount} بابلو
              </span>
              <span className="rounded-md bg-[#7F1D1D]/30 px-2 py-0.5 font-bold text-[#FDBA74]">
                1 الذراع اليمين
              </span>
              {room.settings.enableDoctor && (
                <span className="rounded-md bg-[#065F46]/35 px-2 py-0.5 font-bold text-[#6EE7B7]">
                  1 الطبيبة
                </span>
              )}
              {room.settings.enableDetective && (
                <span className="rounded-md bg-[#164E63]/35 px-2 py-0.5 font-bold text-[#7DD3FC]">
                  1 المحقق
                </span>
              )}
              {room.settings.enableConArtist && (
                <span className="rounded-md bg-[#C9A24B]/20 px-2 py-0.5 font-bold text-[#F3DA94]">
                  1 المحتال
                </span>
              )}
              <span className="rounded-md bg-[#334155]/45 px-2 py-0.5 font-bold text-[#E2E8F0]">
                {citizenCount} مواطن
              </span>
            </div>
          </div>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#B91C1C]/60 bg-[#3B1115]/85 px-4 py-3 text-xs font-bold text-[#FCA5A5]"
        >
          {actionError}
        </div>
      )}

      {/* Start Game Action */}
      {isHost ? (
        <button
          type="button"
          disabled={!canStart || starting}
          onClick={() => void handleStart()}
          className="theme-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-extrabold shadow-xl transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {starting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>جاري توزيع الأدوار...</span>
            </>
          ) : canStart ? (
            <>
              <Play className="h-5 w-5" />
              <span>بدء لعبة بابلو ({players.length} لاعبين)</span>
            </>
          ) : (
            <span>
              بانتظار {minPlayers - players.length} لاعب إضافي للبدء (الحد الأدنى {minPlayers})
            </span>
          )}
        </button>
      ) : (
        <div className="cartel-card rounded-2xl p-4 text-center text-xs font-bold text-[#D8D3C8]">
          بانتظار المضيف لبدء اللعبة… يمكنك تجربة المايك والكاميرا والشات الآن!
        </div>
      )}
    </div>
  );
}

interface SettingToggleProps {
  title: string;
  subtitle: string;
  checked: boolean;
  disabled: boolean;
  accent: 'crimson' | 'emerald' | 'teal' | 'gold';
  onChange: (checked: boolean) => void;
}

function SettingToggle({
  title,
  subtitle,
  checked,
  disabled,
  accent,
  onChange,
}: SettingToggleProps) {
  const activeTrack =
    accent === 'crimson'
      ? 'bg-[#B91C1C]'
      : accent === 'emerald'
        ? 'bg-[#10B981]'
        : accent === 'teal'
          ? 'bg-[#0EA5E9]'
          : 'bg-[#C9A24B]';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-right transition ${
        checked
          ? 'border-[var(--theme-border-accent)] bg-[var(--theme-surface)]'
          : 'border-[var(--theme-border)] bg-[var(--theme-input-bg)]/80 opacity-80'
      } ${disabled ? 'cursor-default' : 'hover:border-[var(--theme-accent)]'}`}
    >
      <div className="min-w-0">
        <div className="text-xs font-extrabold text-[var(--theme-text)]">{title}</div>
        <div className="mt-0.5 text-[10px] text-[var(--theme-text-muted)]">{subtitle}</div>
      </div>
      <div
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? activeTrack : 'bg-[var(--theme-border)]'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'left-0.5' : 'right-0.5'
          }`}
        />
      </div>
    </button>
  );
}

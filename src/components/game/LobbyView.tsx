'use client';

import { useState } from 'react';
import {
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  Loader2,
  Play,
  Plus,
  Settings2,
  Sliders,
  Sparkles,
  UserMinus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MAX_PLAYERS, getMinimumPlayers, getSortedPlayers } from '@/lib/gameEngine';
import { getModeCopy, getRoleDefinitions, normalizeGameMode } from '@/lib/roles';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import type { GameMode, GameSettings, RoomDoc } from '@/types/game';

interface LobbyViewProps {
  room: RoomDoc;
  currentPlayerId: string;
  isBotVoiceEnabled: boolean;
  onToggleBotVoice: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => Promise<void>;
  onUpdateMode: (mode: GameMode) => Promise<void>;
  onAddBot: () => Promise<void>;
  onStartGame: () => Promise<void>;
  onKickPlayer: (targetId: string) => Promise<void>;
}

const TIMER_PRESETS = [60, 90, 120, 180];

export function LobbyView({
  room,
  currentPlayerId,
  isBotVoiceEnabled,
  onToggleBotVoice,
  onUpdateSettings,
  onUpdateMode,
  onAddBot,
  onStartGame,
  onKickPlayer,
}: LobbyViewProps) {
  const mode = normalizeGameMode(room.mode);
  const isGirls = mode === 'girls';
  const copy = getModeCopy(mode);
  const roleDefs = getRoleDefinitions(mode);

  const isHost = room.hostId === currentPlayerId;
  const players = getSortedPlayers(room.players);
  const minPlayers = getMinimumPlayers(room.settings);
  const canStart = players.length >= minPlayers;

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [customSeconds, setCustomSeconds] = useState(String(room.settings.discussionSeconds));
  const [starting, setStarting] = useState(false);
  const [addingBot, setAddingBot] = useState(false);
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

  const handleModeChange = async (nextMode: GameMode) => {
    if (!isHost || nextMode === mode) return;
    setActionError(null);
    try {
      await onUpdateMode(nextMode);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر تغيير وضع اللعب.');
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

  const handleAddBotClick = async () => {
    if (!isHost || addingBot || players.length >= MAX_PLAYERS) return;
    setAddingBot(true);
    setActionError(null);
    try {
      await onAddBot();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر إضافة البوت.');
    } finally {
      setAddingBot(false);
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
      {/* Room Invite Banner + Mode Badge + Personal Theme Switcher */}
      <section className="cartel-card space-y-3 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-[var(--theme-text-muted)]">
              {isGirls ? 'رمز الغرفة (شاركيه مع صديقاتك)' : 'رمز الغرفة (شاركه مع أصدقائك)'}
            </div>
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
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-[#10B981]" />
              ) : (
                <Link2 className="h-3.5 w-3.5 text-[var(--theme-accent)]" />
              )}
              <span>{copiedLink ? 'نُسخ الرابط' : 'رابط دعوة'}</span>
            </button>
          </div>
        </div>

        {/* Game Mode Toggle inside Lobby (Host editable, visible to all) */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--theme-text)]">
            <Sparkles className="h-4 w-4 text-[var(--theme-accent)]" />
            <span>وضع اللعب:</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!isHost}
              onClick={() => void handleModeChange('classic')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                !isGirls
                  ? 'theme-btn-primary'
                  : 'border border-[var(--theme-border)] text-[var(--theme-text-muted)]'
              } disabled:cursor-default`}
            >
              كلاسيك (بابلو)
            </button>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => void handleModeChange('girls')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                isGirls
                  ? 'theme-btn-primary'
                  : 'border border-[var(--theme-border)] text-[var(--theme-text-muted)]'
              } disabled:cursor-default`}
            >
              قسم البنات (هالكوتي)
            </button>
          </div>
        </div>

        {/* Accessible Personal Theme Switcher & Bot Voice Toggle inside the Lobby */}
        <div className="grid gap-2 sm:grid-cols-2">
          <ThemeSwitcher variant="lobby" mode={mode} />

          <button
            type="button"
            onClick={onToggleBotVoice}
            role="switch"
            aria-checked={isBotVoiceEnabled}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)] px-3.5 py-2.5 text-right transition hover:border-[var(--theme-border-accent)]"
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                  isBotVoiceEnabled
                    ? 'theme-alert-success'
                    : 'border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)]'
                }`}
              >
                {isBotVoiceEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </div>
              <div>
                <div className="text-xs font-extrabold text-[var(--theme-text)]">أصوات البوتات</div>
                <div className="text-[11px] text-[var(--theme-text-muted)]">
                  {isBotVoiceEnabled ? 'مفعّلة (قراءة تلقائية)' : 'مكتومة'}
                </div>
              </div>
            </div>

            <div
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                isBotVoiceEnabled ? 'bg-[#10B981]' : 'bg-[var(--theme-border)]'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  isBotVoiceEnabled ? 'left-0.5' : 'right-0.5'
                }`}
              />
            </div>
          </button>
        </div>
      </section>

      {/* Players Roster */}
      <section className="cartel-card rounded-3xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4.5 w-4.5 text-[var(--theme-accent)]" />
            <h2 className="text-sm font-extrabold text-[var(--theme-text)]">
              {copy.lobbyPlayersTitle} ({players.length})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                canStart ? 'theme-alert-success' : 'theme-alert-warning'
              }`}
            >
              الحد الأدنى: {minPlayers} {copy.minPlayersSuffix}
            </span>

            {isHost && (
              <button
                type="button"
                disabled={addingBot || players.length >= MAX_PLAYERS}
                onClick={() => void handleAddBotClick()}
                className="theme-btn-accent inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold shadow-sm transition hover:brightness-110 disabled:opacity-45"
              >
                {addingBot ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>إضافة بوت</span>
              </button>
            )}
          </div>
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
                    : 'border-[var(--theme-border)] bg-[var(--theme-input-bg)]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  {pIsHost && (
                    <Crown className="h-3.5 w-3.5 shrink-0 text-[var(--theme-accent-soft)]" />
                  )}
                  {p.isBot && (
                    <Bot className="h-3.5 w-3.5 shrink-0 text-[var(--theme-accent)]" />
                  )}
                  <span className="truncate text-xs font-bold text-[var(--theme-text)]">
                    {p.name}
                    {pIsMe && (
                      <span className="mr-1 text-[10px] text-[var(--theme-accent-soft)]">
                        ({isGirls ? 'أنتِ' : 'أنت'})
                      </span>
                    )}
                  </span>
                  {p.isBot && (
                    <span className="shrink-0 rounded-md border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] px-1.5 py-0.5 text-[9px] font-extrabold text-[var(--theme-accent-soft)]">
                      بوت
                    </span>
                  )}
                </div>
                {isHost && !pIsMe && (
                  <button
                    type="button"
                    onClick={() => void onKickPlayer(p.id)}
                    className="rounded-lg p-1 text-[var(--theme-text-muted)] transition hover:bg-[var(--theme-danger-bg)] hover:text-[var(--theme-danger-text)]"
                    title={p.isBot ? 'إزالة البوت' : 'استبعاد'}
                    aria-label={p.isBot ? `إزالة البوت ${p.name}` : `استبعاد ${p.name}`}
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
            <Settings2 className="h-4.5 w-4.5 text-[var(--theme-accent)]" />
            <div>
              <h2 className="text-sm font-extrabold text-[var(--theme-text)]">
                إعدادات وتخصيص الجولة
              </h2>
              <p className="text-[11px] text-[var(--theme-text-muted)]">
                {isHost
                  ? 'تحكم في مدة الحوار والأدوار الفعالة قبل بدء اللعبة'
                  : 'المضيف يختار إعدادات الجولة الحالية (تتحدث مباشرة)'}
              </p>
            </div>
          </div>
          {!isHost && (
            <span className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-input-bg)] px-2.5 py-1 text-[10px] font-bold text-[var(--theme-text-muted)]">
              تحكم المضيف فقط
            </span>
          )}
        </div>

        <div className="space-y-4">
          {/* Discussion Timer */}
          <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--theme-text)]">
                <Clock className="h-4 w-4 text-[var(--theme-accent)]" />
                <span>مؤقت الحوار والمناقشة</span>
              </div>
              <span className="theme-alert-info rounded-lg border px-2.5 py-0.5 text-xs font-extrabold">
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
                        ? 'theme-btn-primary border-transparent shadow-sm'
                        : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:border-[var(--theme-border-accent)]'
                    } disabled:cursor-default`}
                  >
                    {sec} ث
                  </button>
                );
              })}
            </div>

            {isHost && (
              <div className="mt-2.5 flex items-center gap-2">
                <Sliders className="h-3.5 w-3.5 shrink-0 text-[var(--theme-text-muted)]" />
                <input
                  type="number"
                  min={30}
                  max={600}
                  value={customSeconds}
                  onChange={(e) => setCustomSeconds(e.target.value)}
                  className="w-24 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-input-bg)] px-2.5 py-1.5 text-center text-xs font-bold text-[var(--theme-text)] outline-none focus:border-[var(--theme-accent)]"
                  aria-label="مدة حوار مخصصة بالثواني"
                />
                <span className="text-[11px] text-[var(--theme-text-muted)]">ثانية (30 - 600)</span>
                <button
                  type="button"
                  onClick={() => void handleCustomTimerCommit()}
                  className="mr-auto rounded-lg border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] px-3 py-1.5 text-[11px] font-bold text-[var(--theme-accent-soft)] hover:brightness-110"
                >
                  تطبيق
                </button>
              </div>
            )}
          </div>

          {/* Role & Rule Toggles (Dynamically named for Classic vs Girls Mode!) */}
          <div className="grid gap-2 sm:grid-cols-2">
            <SettingToggle
              title={copy.doctorToggleTitle}
              subtitle={copy.doctorToggleSubtitle}
              checked={room.settings.enableDoctor}
              disabled={!isHost}
              accent="emerald"
              onChange={(val) => void handleApplySetting({ enableDoctor: val })}
            />
            <SettingToggle
              title={copy.detectiveToggleTitle}
              subtitle={copy.detectiveToggleSubtitle}
              checked={room.settings.enableDetective}
              disabled={!isHost}
              accent="teal"
              onChange={(val) => void handleApplySetting({ enableDetective: val })}
            />
            <SettingToggle
              title={copy.conArtistToggleTitle}
              subtitle={copy.conArtistToggleSubtitle}
              checked={room.settings.enableConArtist}
              disabled={!isHost}
              accent="gold"
              onChange={(val) => void handleApplySetting({ enableConArtist: val })}
            />
            <SettingToggle
              title={copy.doubleBossToggleTitle}
              subtitle={copy.doubleBossToggleSubtitle}
              checked={room.settings.doublePablo}
              disabled={!isHost}
              accent="crimson"
              onChange={(val) => void handleApplySetting({ doublePablo: val })}
            />
            <div className="sm:col-span-2">
              <SettingToggle
                title={copy.revealRoleToggleTitle}
                subtitle={copy.revealRoleToggleSubtitle}
                checked={room.settings.revealRoleOnElimination}
                disabled={!isHost}
                accent="gold"
                onChange={(val) => void handleApplySetting({ revealRoleOnElimination: val })}
              />
            </div>
          </div>

          {/* Live Role Distribution Preview */}
          <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] px-3.5 py-2.5 text-[11px] text-[var(--theme-text-muted)]">
            <div className="mb-1.5 font-bold text-[var(--theme-accent-soft)]">
              توزيع الأدوار المتوقع:
            </div>
            <div className="flex flex-wrap gap-1.5">
              <span className="role-badge-pablo rounded-md border px-2 py-0.5 font-bold">
                {pabloCount} {roleDefs.pablo.nameAr}
              </span>
              <span className="role-badge-right_hand rounded-md border px-2 py-0.5 font-bold">
                1 {roleDefs.right_hand.nameAr}
              </span>
              {room.settings.enableDoctor && (
                <span className="role-badge-doctor rounded-md border px-2 py-0.5 font-bold">
                  1 {roleDefs.doctor.nameAr}
                </span>
              )}
              {room.settings.enableDetective && (
                <span className="role-badge-detective rounded-md border px-2 py-0.5 font-bold">
                  1 {roleDefs.detective.nameAr}
                </span>
              )}
              {room.settings.enableConArtist && (
                <span className="role-badge-con_artist rounded-md border px-2 py-0.5 font-bold">
                  1 {roleDefs.con_artist.nameAr}
                </span>
              )}
              <span className="role-badge-citizen rounded-md border px-2 py-0.5 font-bold">
                {citizenCount} {roleDefs.citizen.nameAr}
              </span>
            </div>
          </div>
        </div>
      </section>

      {actionError && (
        <div role="alert" className="theme-alert-danger rounded-2xl border px-4 py-3 text-xs font-bold">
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
              <span>
                {copy.startGamePrefix} ({players.length} {copy.playerNounPlural})
              </span>
            </>
          ) : (
            <span>
              بانتظار {minPlayers - players.length} {copy.playerNounSingular} إضافي للبدء (الحد
              الأدنى {minPlayers})
            </span>
          )}
        </button>
      ) : (
        <div className="cartel-card rounded-2xl p-4 text-center text-xs font-bold text-[var(--theme-text)]">
          {isGirls
            ? 'بانتظار المضيفة لبدء الجولة… يمكنك تجربة المايك والكاميرا والشات الآن!'
            : 'بانتظار المضيف لبدء اللعبة… يمكنك تجربة المايك والكاميرا والشات الآن!'}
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
          : 'bg-[var(--theme-accent)]';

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
          : 'border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] opacity-80'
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

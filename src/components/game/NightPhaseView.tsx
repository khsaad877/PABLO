'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Crown,
  FastForward,
  HeartPulse,
  Loader2,
  Lock,
  MicOff,
  Moon,
  Radio,
  Scale,
  Search,
  ShieldCheck,
  Shuffle,
  Skull,
  Sparkles,
} from 'lucide-react';
import { getLivingPlayers, getLivingPlayersByRole } from '@/lib/gameEngine';
import {
  getModeCopy,
  getRoleDefinition,
  getRoleDefinitions,
  isGangRole,
  normalizeGameMode,
} from '@/lib/roles';
import { RoleBadge } from '@/components/RoleBadge';
import type { ConArtistAction, DetectiveResult, Player, RoomDoc } from '@/types/game';

interface NightPhaseViewProps {
  room: RoomDoc;
  currentPlayer: Player;
  remainingSeconds: number;
  onSkipNight: () => Promise<void>;
  onPabloAction: (targetId: string, confirm: boolean) => Promise<void>;
  onGangSignal: (text: string, targetId?: string) => Promise<void>;
  onRightHandAction: (targetId: string) => Promise<void>;
  onDoctorAction: (targetId: string) => Promise<void>;
  onDetectiveAction: (targetId: string) => Promise<DetectiveResult>;
  onConArtistAction: (action: ConArtistAction) => Promise<void>;
}

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function NightPhaseView({
  room,
  currentPlayer,
  remainingSeconds,
  onSkipNight,
  onPabloAction,
  onGangSignal,
  onRightHandAction,
  onDoctorAction,
  onDetectiveAction,
  onConArtistAction,
}: NightPhaseViewProps) {
  const mode = normalizeGameMode(room.mode);
  const isGirls = mode === 'girls';
  const copy = getModeCopy(mode);
  const roleDefs = getRoleDefinitions(mode);
  const isHost = room.hostId === currentPlayer.id;

  const [selectedTarget, setSelectedTarget] = useState<string>('');
  const [conMode, setConMode] = useState<'swap_self' | 'swap_others' | 'skip'>('swap_self');
  const [swapSecondTarget, setSwapSecondTarget] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [skippingNight, setSkippingNight] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestDetectiveResult, setLatestDetectiveResult] = useState<DetectiveResult | null>(null);

  const handleSkipNightClick = async () => {
    if (!isHost || skippingNight) return;
    setSkippingNight(true);
    setError(null);
    try {
      await onSkipNight();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تخطي الليلة.');
      setSkippingNight(false);
    }
  };

  const livingPlayers = useMemo(() => getLivingPlayers(room.players), [room.players]);
  const livingPablos = useMemo(() => getLivingPlayersByRole(room.players, 'pablo'), [room.players]);
  const isDoublePabloAlive = livingPablos.length >= 2;
  const actions = room.nightActions;

  const currentRoundDetectiveNote = useMemo(() => {
    if (latestDetectiveResult && latestDetectiveResult.round === room.round) {
      return latestDetectiveResult;
    }
    return (
      (currentPlayer.detectiveNotes ?? []).find((n) => n.round === room.round) ?? null
    );
  }, [currentPlayer.detectiveNotes, latestDetectiveResult, room.round]);

  const role = currentPlayer.role;

  const hasSubmittedForCurrentRole = (() => {
    if (!currentPlayer.isAlive || !role || role === 'citizen') return true;
    if (role === 'right_hand') return actions.rightHandSubmitted;
    if (role === 'doctor') return actions.doctorSubmitted;
    if (role === 'detective') return actions.detectiveSubmitted;
    if (role === 'con_artist') return actions.conArtistSubmitted;
    if (role === 'pablo') {
      if (!isDoublePabloAlive) {
        return Boolean(actions.pabloConfirmed[currentPlayer.id] && actions.pabloTargets[currentPlayer.id]);
      }
      const myTarget = actions.pabloTargets[currentPlayer.id];
      const allAgreed =
        Boolean(myTarget) &&
        livingPablos.every((p) => actions.pabloConfirmed[p.id] && actions.pabloTargets[p.id] === myTarget);
      return allAgreed;
    }
    return true;
  })();

  const progressPct = Math.min(
    100,
    Math.max(0, (remainingSeconds / Math.max(1, room.settings.nightSeconds)) * 100)
  );

  const previousVoteReport =
    room.lastVoteReport && room.lastVoteReport.round === room.round - 1
      ? room.lastVoteReport
      : null;

  const nightHeader = (
    <div className="space-y-3">
      {previousVoteReport && (
        <div className="cartel-card flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-[var(--theme-text)]">
            <Scale className="h-4 w-4 shrink-0 text-[var(--theme-accent)]" />
            <span>
              {previousVoteReport.eliminatedPlayerName
                ? `نتيجة التصويت: تم إقصاء ${previousVoteReport.eliminatedPlayerName}.`
                : previousVoteReport.wasTie
                  ? 'نتيجة التصويت: تعادل في الأصوات — لم يُقصى أحد.'
                  : 'نتيجة التصويت: اختارت المدينة التسكيب (Skip) — لم يُقصى أحد.'}
            </span>
          </div>
          {previousVoteReport.eliminatedPlayerRole && (
            <RoleBadge role={previousVoteReport.eliminatedPlayerRole} mode={mode} compact />
          )}
        </div>
      )}

      <div className="cartel-card rounded-3xl p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-input-bg)] text-[var(--theme-accent-soft)]">
              <Moon className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[var(--theme-text)]">
                مرحلة الليل — الجولة {room.round}
              </h2>
              <p className="text-[11px] text-[var(--theme-text-muted)]">المدينة غارقة في الصمت…</p>
            </div>
          </div>
          <div className="rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-input-bg)] px-3 py-1.5 font-mono text-base font-extrabold text-[var(--theme-accent-soft)]">
            {formatCountdown(remainingSeconds)}
          </div>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--theme-bg-secondary)]">
          <div
            className="theme-btn-primary h-full rounded-full transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Host-only Skip Night button for rapid gameplay & testing */}
        {isHost && (
          <button
            type="button"
            disabled={skippingNight}
            onClick={() => void handleSkipNightClick()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] py-2 text-xs font-extrabold text-[var(--theme-accent-soft)] transition hover:brightness-110 disabled:opacity-50"
          >
            {skippingNight ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>جاري إنهاء الليلة والانتقال للنهار...</span>
              </>
            ) : (
              <>
                <FastForward className="h-3.5 w-3.5" />
                <span>تخطي الليلة (للمضيف)</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  // Eliminated Spectator Screen
  if (!currentPlayer.isAlive) {
    return (
      <div className="space-y-4">
        {nightHeader}
        <section className="cartel-card rounded-3xl p-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)]">
            <Skull className="h-7 w-7" />
          </div>
          <h3 className="text-base font-extrabold text-[var(--theme-text)]">
            {isGirls ? 'أنتِ في وضع المشاهدة' : 'أنت في وضع المشاهدة'}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--theme-text-muted)]">
            {isGirls
              ? 'تم إقصاؤك من المدينة. تابعي مجريات الجولة بصمت حتى إشراق الصباح.'
              : 'تم إقصاؤك من المدينة. استمتع بمتابعة مجريات اللعبة بصمت حتى إشراق الصباح.'}
          </p>
        </section>
      </div>
    );
  }

  // Unified Decoy Waiting Screen
  if (hasSubmittedForCurrentRole) {
    return (
      <div className="space-y-4">
        {nightHeader}

        {role === 'detective' && currentRoundDetectiveNote && (
          <section
            className={`rounded-3xl border p-4 shadow-lg ${
              currentRoundDetectiveNote.isGang ? 'cartel-card-crimson' : 'cartel-card-emerald'
            }`}
          >
            <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold text-[var(--theme-accent-soft)]">
              <Search className="h-4 w-4" />
              <span>
                {isGirls
                  ? 'نتيجة الفحص الفورية (سرية لكِ فقط)'
                  : 'نتيجة التحقيق الفورية (سري لك فقط)'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-3">
              <span className="text-sm font-extrabold text-[var(--theme-text)]">
                {currentRoundDetectiveNote.targetName}
              </span>
              <span
                className={`rounded-xl px-3 py-1 text-xs font-black ${
                  currentRoundDetectiveNote.isGang
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-[#10B981] text-[#052E16]'
                }`}
              >
                {currentRoundDetectiveNote.isGang
                  ? copy.detectiveGangLabel
                  : copy.detectiveInnocentLabel}
              </span>
            </div>
          </section>
        )}

        <section className="cartel-card rounded-3xl p-7 text-center">
          <div className="mx-auto mb-3.5 flex h-16 w-16 items-center justify-center rounded-full border border-[var(--theme-border-accent)] bg-[var(--theme-input-bg)] text-[var(--theme-accent-soft)]">
            <Moon className="h-8 w-8 animate-pulse" />
          </div>
          <h3 className="text-lg font-extrabold text-[var(--theme-text)]">{copy.nightDecoyTitle}</h3>
          <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-[var(--theme-text-muted)]">
            {role === 'citizen'
              ? copy.nightDecoyCitizenHint
              : 'تم تسجيل قرارك الليلي بنجاح! بانتظار بقية الأدوار أو انتهاء مؤقت الليل.'}
          </p>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--theme-accent-soft)]">
            <Lock className="h-3.5 w-3.5" />
            <span>المايك والشات مغلقان خارج وقت الحوار</span>
          </div>
        </section>
      </div>
    );
  }

  // 1. PABLO / HALKOTI (Single & Double Mode + Gang Channel)
  if (role === 'pablo') {
    const myCurrentTarget = actions.pabloTargets[currentPlayer.id] ?? selectedTarget;
    const myConfirmed = Boolean(actions.pabloConfirmed[currentPlayer.id]);
    const otherPablos = livingPablos.filter((p) => p.id !== currentPlayer.id);
    const eligibleTargets = livingPlayers.filter((p) => !isGangRole(p.role));
    const rightHandTargetName = actions.rightHandTarget
      ? room.players[actions.rightHandTarget]?.name
      : null;

    const handlePabloSelect = async (targetId: string) => {
      setSelectedTarget(targetId);
      setError(null);
      if (isDoublePabloAlive) {
        try {
          await onPabloAction(targetId, false);
        } catch {
          // Ignore draft sync error
        }
      }
    };

    const handlePabloConfirm = async () => {
      const target = myCurrentTarget || selectedTarget;
      if (!target) {
        setError(isGirls ? 'اختاري ضحية أولاً لتأكيد التصفية.' : 'اختر ضحية أولاً لتأكيد التصفية.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await onPabloAction(target, true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر تسجيل الهدف.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        {nightHeader}

        <section className="cartel-card-crimson rounded-3xl p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="role-badge-pablo flex h-10 w-10 items-center justify-center rounded-xl border">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--theme-text)]">
                قرار {roleDefs.pablo.nameAr} —{' '}
                {isGirls ? 'اختاري هدف التصفية الليلية' : 'اختر هدف التصفية الليلية'}
              </h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                {isDoublePabloAlive
                  ? isGirls
                    ? 'وضع اثنين هالكوتي نشط: اتفقي مع هالكوتي الأخرى على نفس الهدف عبر قناة العصابة.'
                    : 'وضع اثنين بابلو نشط: اتفق مع بابلو الآخر على نفس الهدف عبر قناة العصابة.'
                  : isGirls
                    ? 'اختاري لاعبة من خارج العصابة لتصفيتها قبل إشراق الصباح.'
                    : 'اختر لاعباً من خارج العصابة لتصفيته قبل إشراق الصباح.'}
              </p>
            </div>
          </div>

          {(isDoublePabloAlive || rightHandTargetName) && (
            <div className="mb-4 space-y-2.5 rounded-2xl border border-[var(--theme-border-accent)] bg-[var(--theme-surface)] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--theme-accent-soft)]">
                  <Radio className="h-3.5 w-3.5 animate-pulse text-[#DC2626]" />
                  <span>قناة العصابة السرية</span>
                </div>
                {isDoublePabloAlive && otherPablos[0] && (
                  <span className="text-[11px] font-bold text-[var(--theme-text)]">
                    {otherPablos[0].name}:{' '}
                    <span className="text-[var(--theme-danger-text)]">
                      {actions.pabloTargets[otherPablos[0].id]
                        ? room.players[actions.pabloTargets[otherPablos[0].id]]?.name
                        : isGirls
                          ? 'لم تختر بعد'
                          : 'لم يختر بعد'}
                    </span>
                    {actions.pabloConfirmed[otherPablos[0].id] ? ' ✓' : ''}
                  </span>
                )}
              </div>

              {rightHandTargetName && (
                <div className="theme-alert-warning rounded-xl border px-2.5 py-1.5 text-[11px]">
                  تنبيه {roleDefs.right_hand.nameAr}:{' '}
                  {isGirls ? 'اختارت' : 'اختار'} إسكات <strong>{rightHandTargetName}</strong> الليلة
                  (تصفية نفس الهدف ستُضيّع الإسكات).
                </div>
              )}

              {actions.gangQuickSignal && (
                <div className="theme-alert-danger rounded-xl border px-2.5 py-1.5 text-[11px]">
                  <strong>{actions.gangQuickSignal.senderName}:</strong>{' '}
                  {actions.gangQuickSignal.text}
                </div>
              )}

              {isDoublePabloAlive && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {copy.gangQuickSignals.map((sig) => (
                    <button
                      key={sig}
                      type="button"
                      onClick={() => void onGangSignal(sig, myCurrentTarget || undefined)}
                      className="rounded-lg border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] px-2.5 py-1 text-[10px] font-bold text-[var(--theme-accent-soft)] transition hover:brightness-110"
                    >
                      {sig}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {eligibleTargets.map((target) => {
              const isSelected = myCurrentTarget === target.id;
              const partnerSelected = otherPablos.some(
                (p) => actions.pabloTargets[p.id] === target.id
              );

              return (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => void handlePabloSelect(target.id)}
                  className={`flex flex-col items-start rounded-2xl border p-3 text-right transition ${
                    isSelected
                      ? 'theme-alert-danger ring-1 ring-[#DC2626]'
                      : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-danger-border)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="truncate text-xs font-extrabold text-[var(--theme-text)]">
                      {target.name}
                    </span>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-[var(--theme-danger-text)]" />}
                  </div>
                  {partnerSelected && (
                    <span className="mt-1 rounded-md bg-[var(--theme-accent-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--theme-accent-soft)]">
                      {isGirls ? 'اختيار هالكوتي الأخرى' : 'اختيار بابلو الآخر'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="theme-alert-danger mt-3 rounded-xl border px-3 py-2 text-xs font-bold">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!myCurrentTarget || busy}
            onClick={() => void handlePabloConfirm()}
            className="theme-btn-primary mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold shadow-lg transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : myConfirmed && isDoublePabloAlive ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {isGirls
                    ? 'تم تأكيد اختيارك — بانتظار موافقة هالكوتي الأخرى على نفس الهدف'
                    : 'تم تأكيد اختيارك — بانتظار موافقة بابلو الآخر على نفس الهدف'}
                </span>
              </>
            ) : (
              <span>تأكيد هدف التصفية</span>
            )}
          </button>
        </section>
      </div>
    );
  }

  // 2. RIGHT HAND / GHANDOURA (Silencer)
  if (role === 'right_hand') {
    const eligibleTargets = livingPlayers.filter((p) => p.id !== currentPlayer.id);
    const pabloDraftTargetId = Object.values(actions.pabloTargets)[0];
    const pabloDraftTargetName = pabloDraftTargetId
      ? room.players[pabloDraftTargetId]?.name
      : null;

    const handleConfirm = async () => {
      if (!selectedTarget) {
        setError(
          isGirls
            ? 'اختاري لاعبة لإسكاتها في الحوار الصباحي.'
            : 'اختر لاعباً لإسكاته في الحوار الصباحي.'
        );
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await onRightHandAction(selectedTarget);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر تسجيل الإسكات.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        {nightHeader}

        <section className="cartel-card-crimson rounded-3xl p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="role-badge-right_hand flex h-10 w-10 items-center justify-center rounded-xl border">
              <MicOff className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--theme-text)]">
                {roleDefs.right_hand.nameAr} —{' '}
                {isGirls ? 'اختاري لاعبة لإسكاتها طول النهار' : 'اختر لاعباً لإسكاته (إسكات)'}
              </h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                {isGirls
                  ? 'ستُمنع اللاعبة المختارة من الكلام والكتابة طوال الحوار الصباحي.'
                  : 'سيُمنع اللاعب المختار من التحدث والكتابة طوال الحوار الصباحي.'}
              </p>
            </div>
          </div>

          {pabloDraftTargetName && (
            <div className="theme-alert-warning mb-3 rounded-xl border px-3 py-2 text-[11px]">
              قناة العصابة: {roleDefs.pablo.nameAr} تستهدف حالياً{' '}
              <strong>{pabloDraftTargetName}</strong> (تجنبي إسكات نفس الهدف حتى لا يضيع الإسكات).
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {eligibleTargets.map((target) => {
              const blockedRepeat = target.id === room.lastSilencedPlayerId;
              const isSelected = selectedTarget === target.id;
              return (
                <button
                  key={target.id}
                  type="button"
                  disabled={blockedRepeat}
                  onClick={() => {
                    setSelectedTarget(target.id);
                    setError(null);
                  }}
                  className={`flex flex-col items-start rounded-2xl border p-3 text-right transition ${
                    blockedRepeat
                      ? 'cursor-not-allowed border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] opacity-50'
                      : isSelected
                        ? 'theme-alert-warning ring-1 ring-[var(--theme-accent)]'
                        : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-border-accent)]'
                  }`}
                >
                  <span className="truncate text-xs font-extrabold text-[var(--theme-text)]">
                    {target.name}
                  </span>
                  {blockedRepeat && (
                    <span className="mt-1 text-[10px] font-semibold text-[var(--theme-danger-text)]">
                      {isGirls ? 'أُسكتت الليلة الماضية' : 'أُسكت الليلة الماضية'}
                    </span>
                  )}
                  {!blockedRepeat && isGangRole(target.role) && (
                    <span className="mt-1 text-[10px] font-semibold text-[var(--theme-accent-soft)]">
                      من العصابة ({target.role ? getRoleDefinition(target.role, mode).nameAr : ''})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="theme-alert-danger mt-3 rounded-xl border px-3 py-2 text-xs font-bold">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!selectedTarget || busy}
            onClick={() => void handleConfirm()}
            className="theme-btn-primary mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold shadow-lg transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>تأكيد الإسكات الليلي</span>}
          </button>
        </section>
      </div>
    );
  }

  // 3. DOCTOR / HEALER
  if (role === 'doctor') {
    const handleConfirm = async () => {
      if (!selectedTarget) {
        setError(isGirls ? 'اختاري لاعبة لحمايتها هذه الليلة.' : 'اختر لاعباً لحمايته هذه الليلة.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await onDoctorAction(selectedTarget);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر تسجيل الحماية.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        {nightHeader}

        <section className="cartel-card-emerald rounded-3xl p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="role-badge-doctor flex h-10 w-10 items-center justify-center rounded-xl border">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--theme-text)]">
                {roleDefs.doctor.nameAr} —{' '}
                {isGirls ? 'اختاري لاعبة لحمايتها الليلة' : 'اختاري لاعباً لحمايته الليلة'}
              </h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                إذا استهدفت {roleDefs.pablo.nameAr} نفس الضحية، ستنقذينها! (حماية نفسكِ متاحة مرة
                واحدة فقط طوال اللعبة).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {livingPlayers.map((target) => {
              const isSelf = target.id === currentPlayer.id;
              const selfBlocked = isSelf && currentPlayer.hasUsedSelfProtect;
              const isSelected = selectedTarget === target.id;
              return (
                <button
                  key={target.id}
                  type="button"
                  disabled={selfBlocked}
                  onClick={() => {
                    setSelectedTarget(target.id);
                    setError(null);
                  }}
                  className={`flex flex-col items-start rounded-2xl border p-3 text-right transition ${
                    selfBlocked
                      ? 'cursor-not-allowed border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] opacity-50'
                      : isSelected
                        ? 'theme-alert-success ring-1 ring-[#10B981]'
                        : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-success-border)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="truncate text-xs font-extrabold text-[var(--theme-text)]">
                      {target.name} {isSelf && '(أنتِ)'}
                    </span>
                    {isSelected && <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" />}
                  </div>
                  {isSelf && (
                    <span className="mt-1 text-[10px] font-semibold text-[var(--theme-success-text)]">
                      {selfBlocked ? 'استُخدمت مرة الحماية' : 'متاح مرة واحدة فقط'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="theme-alert-danger mt-3 rounded-xl border px-3 py-2 text-xs font-bold">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!selectedTarget || busy}
            onClick={() => void handleConfirm()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#059669] to-[#10B981] py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>تأكيد الحماية</span>}
          </button>
        </section>
      </div>
    );
  }

  // 4. DETECTIVE / SCOUT
  if (role === 'detective') {
    const eligibleTargets = livingPlayers.filter((p) => p.id !== currentPlayer.id);

    const handleInvestigate = async () => {
      if (!selectedTarget) {
        setError(isGirls ? 'اختاري لاعبة لفحصها.' : 'اختر لاعباً للتحقيق فيه.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const res = await onDetectiveAction(selectedTarget);
        setLatestDetectiveResult(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر إجراء الفحص.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        {nightHeader}

        <section className="cartel-card-day rounded-3xl p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="role-badge-detective flex h-10 w-10 items-center justify-center rounded-xl border">
              <Search className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--theme-text)]">
                {roleDefs.detective.nameAr} —{' '}
                {isGirls ? 'افحصي انتماء إحدى اللاعبات' : 'افحص انتماء أحد اللاعبين'}
              </h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                ستظهر لك النتيجة فوراً: هل هي من «{copy.gangTeamNameAr}» أم «
                {copy.detectiveInnocentLabel}».
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {eligibleTargets.map((target) => {
              const isSelected = selectedTarget === target.id;
              return (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => {
                    setSelectedTarget(target.id);
                    setError(null);
                  }}
                  className={`flex items-center justify-between rounded-2xl border p-3 text-right transition ${
                    isSelected
                      ? 'theme-alert-info ring-1 ring-[#0EA5E9]'
                      : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-info-border)]'
                  }`}
                >
                  <span className="truncate text-xs font-extrabold text-[var(--theme-text)]">
                    {target.name}
                  </span>
                  {isSelected && <Search className="h-4 w-4 shrink-0 text-[var(--theme-info-text)]" />}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="theme-alert-danger mt-3 rounded-xl border px-3 py-2 text-xs font-bold">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!selectedTarget || busy}
            onClick={() => void handleInvestigate()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#0284C7] to-[#38BDF8] py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <span>{isGirls ? 'بدء الفحص الفوري' : 'بدء التحقيق الفوري'}</span>
            )}
          </button>
        </section>
      </div>
    );
  }

  // 5. CON ARTIST / SCHEMER
  if (role === 'con_artist') {
    const otherLiving = livingPlayers.filter((p) => p.id !== currentPlayer.id);
    const canSubmitConArtist =
      conMode === 'skip' ||
      (conMode === 'swap_self' && Boolean(selectedTarget)) ||
      (conMode === 'swap_others' &&
        Boolean(selectedTarget) &&
        Boolean(swapSecondTarget) &&
        selectedTarget !== swapSecondTarget);

    const handleConfirmSwap = async () => {
      if (!canSubmitConArtist) return;
      setBusy(true);
      setError(null);
      try {
        const payload: ConArtistAction =
          conMode === 'skip'
            ? { mode: 'skip' }
            : conMode === 'swap_self'
              ? { mode: 'swap_self', targetA: selectedTarget }
              : { mode: 'swap_others', targetA: selectedTarget, targetB: swapSecondTarget };
        await onConArtistAction(payload);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر تنفيذ التبديل.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        {nightHeader}

        <section className="cartel-card rounded-3xl p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="role-badge-con_artist flex h-10 w-10 items-center justify-center rounded-xl border">
              <Shuffle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--theme-text)]">
                {roleDefs.con_artist.nameAr} —{' '}
                {isGirls ? 'اختاري خطتك بالخفاء الليلة' : 'اختر خدعتك السرية الليلة'}
              </h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                تُطبّق التبديلات بصمت تام في نهاية الليل دون أي إعلان علني!
              </p>
            </div>
          </div>

          <div className="mb-4 grid gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                setConMode('swap_self');
                setSelectedTarget('');
                setSwapSecondTarget('');
                setError(null);
              }}
              className={`rounded-2xl border p-2.5 text-right transition ${
                conMode === 'swap_self'
                  ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-text)]'
                  : 'border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)]'
              }`}
            >
              <div className="text-xs font-extrabold">
                {isGirls ? 'أ) تبديل ورقتي مع لاعبة' : 'أ) تبديل دوري مع لاعب'}
              </div>
              <div className="mt-0.5 text-[10px] opacity-80">
                {isGirls ? 'تأخذين دورها وتصير هي الكيّادة سراً' : 'تأخذ دوره ويتحول هو لمحتال سراً'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setConMode('swap_others');
                setSelectedTarget('');
                setSwapSecondTarget('');
                setError(null);
              }}
              className={`rounded-2xl border p-2.5 text-right transition ${
                conMode === 'swap_others'
                  ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-text)]'
                  : 'border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)]'
              }`}
            >
              <div className="text-xs font-extrabold">
                {isGirls ? 'ب) تبديل الأوراق بين لاعبتين' : 'ب) تبديل بين لاعبين'}
              </div>
              <div className="mt-0.5 text-[10px] opacity-80">
                {isGirls ? 'تبدلين أوراقهما بالخفاء بدون علمهما' : 'تبدّل أدوارهما سراً بدون علمهما'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setConMode('skip');
                setSelectedTarget('');
                setSwapSecondTarget('');
                setError(null);
              }}
              className={`rounded-2xl border p-2.5 text-right transition ${
                conMode === 'skip'
                  ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-text)]'
                  : 'border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)]'
              }`}
            >
              <div className="text-xs font-extrabold">عدم التبديل</div>
              <div className="mt-0.5 text-[10px] opacity-80">تخطي التبديل هذه الليلة</div>
            </button>
          </div>

          {conMode === 'swap_self' && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[var(--theme-accent-soft)]">
                {isGirls ? 'اختاري اللاعبة التي ستبدلين ورقتك معها:' : 'اختر اللاعب الذي ستسرق دوره:'}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {otherLiving.map((target) => {
                  const isSelected = selectedTarget === target.id;
                  return (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => setSelectedTarget(target.id)}
                      className={`rounded-2xl border p-3 text-right text-xs font-extrabold transition ${
                        isSelected
                          ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-text)]'
                          : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-border-accent)]'
                      }`}
                    >
                      {target.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {conMode === 'swap_others' && (
            <div className="space-y-3">
              <div className="text-xs font-bold text-[var(--theme-accent-soft)]">
                {isGirls
                  ? 'اختاري لاعبتين مختلفتين لتبديل أوراقهما بالخفاء:'
                  : 'اختر لاعبين مختلفين لتبديل أدوارهما سراً:'}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {otherLiving.map((target) => {
                  const isFirst = selectedTarget === target.id;
                  const isSecond = swapSecondTarget === target.id;
                  const handlePick = () => {
                    if (isFirst) {
                      setSelectedTarget('');
                    } else if (isSecond) {
                      setSwapSecondTarget('');
                    } else if (!selectedTarget) {
                      setSelectedTarget(target.id);
                    } else if (!swapSecondTarget) {
                      setSwapSecondTarget(target.id);
                    } else {
                      setSwapSecondTarget(target.id);
                    }
                  };

                  return (
                    <button
                      key={target.id}
                      type="button"
                      onClick={handlePick}
                      className={`flex items-center justify-between rounded-2xl border p-3 text-right text-xs font-extrabold transition ${
                        isFirst || isSecond
                          ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-text)]'
                          : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-border-accent)]'
                      }`}
                    >
                      <span className="truncate">{target.name}</span>
                      {isFirst && (
                        <span className="theme-btn-accent rounded px-1.5 py-0.5 text-[10px]">1</span>
                      )}
                      {isSecond && (
                        <span className="theme-btn-primary rounded px-1.5 py-0.5 text-[10px]">2</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedTarget && swapSecondTarget && (
                <div className="theme-alert-warning flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    سيتم تبديل {isGirls ? 'أوراق' : 'دوري'} {room.players[selectedTarget]?.name} ⇄{' '}
                    {room.players[swapSecondTarget]?.name} بالخفاء
                  </span>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="theme-alert-danger mt-3 rounded-xl border px-3 py-2 text-xs font-bold">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!canSubmitConArtist || busy}
            onClick={() => void handleConfirmSwap()}
            className="theme-btn-accent mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold shadow-lg transition hover:brightness-105 disabled:opacity-45"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <span>تأكيد قرار {roleDefs.con_artist.nameAr}</span>
            )}
          </button>
        </section>
      </div>
    );
  }

  return null;
}

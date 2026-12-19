'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Crown,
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
import { ROLE_DEFINITIONS, isGangRole } from '@/lib/roles';
import { RoleBadge } from '@/components/RoleBadge';
import type { ConArtistAction, DetectiveResult, Player, RoomDoc } from '@/types/game';

interface NightPhaseViewProps {
  room: RoomDoc;
  currentPlayer: Player;
  remainingSeconds: number;
  onPabloAction: (targetId: string, confirm: boolean) => Promise<void>;
  onGangSignal: (text: string, targetId?: string) => Promise<void>;
  onRightHandAction: (targetId: string) => Promise<void>;
  onDoctorAction: (targetId: string) => Promise<void>;
  onDetectiveAction: (targetId: string) => Promise<DetectiveResult>;
  onConArtistAction: (action: ConArtistAction) => Promise<void>;
}

const GANG_QUICK_SIGNALS = [
  'نستهدف هذا اللاعب الليلة',
  'موافق على اختيارك ✓',
  'خلّنا نغير الهدف!',
  'الذراع اليمين يسكت غيره',
];

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function NightPhaseView({
  room,
  currentPlayer,
  remainingSeconds,
  onPabloAction,
  onGangSignal,
  onRightHandAction,
  onDoctorAction,
  onDetectiveAction,
  onConArtistAction,
}: NightPhaseViewProps) {
  const [selectedTarget, setSelectedTarget] = useState<string>('');
  const [conMode, setConMode] = useState<'swap_self' | 'swap_others' | 'skip'>('swap_self');
  const [swapSecondTarget, setSwapSecondTarget] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestDetectiveResult, setLatestDetectiveResult] = useState<DetectiveResult | null>(null);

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

  // Determine whether this player has already completed their night duty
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
      // In Double Pablo mode, keep UI open until BOTH agree and confirm!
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

  // Header Banner shared across all night states
  const nightHeader = (
    <div className="space-y-3">
      {previousVoteReport && (
        <div className="cartel-card flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[#C9A24B]/35 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-[#F4EFE6]">
            <Scale className="h-4 w-4 shrink-0 text-[#C9A24B]" />
            <span>
              {previousVoteReport.eliminatedPlayerName
                ? `نتيجة التصويت: تم إقصاء ${previousVoteReport.eliminatedPlayerName}.`
                : previousVoteReport.wasTie
                  ? 'نتيجة التصويت: تعادل في الأصوات — لم يُقصى أحد.'
                  : 'نتيجة التصويت: اختارت المدينة التسكيب (Skip) — لم يُقصى أحد.'}
            </span>
          </div>
          {previousVoteReport.eliminatedPlayerRole && (
            <RoleBadge role={previousVoteReport.eliminatedPlayerRole} compact />
          )}
        </div>
      )}

      <div className="cartel-card rounded-3xl p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#C9A24B]/40 bg-[#0E1318] text-[#E5C878]">
              <Moon className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#F4EFE6]">
                مرحلة الليل — الجولة {room.round}
              </h2>
              <p className="text-[11px] text-[#9BA7B4]">المدينة غارقة في الصمت…</p>
            </div>
          </div>
          <div className="rounded-xl border border-[#C9A24B]/45 bg-[#0E1318] px-3 py-1.5 font-mono text-base font-extrabold text-[#E5C878]">
            {formatCountdown(remainingSeconds)}
          </div>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0E1318]">
          <div
            className="h-full rounded-full bg-gradient-to-l from-[#C9A24B] to-[#8B1E24] transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );

  // Eliminated Spectator Screen
  if (!currentPlayer.isAlive) {
    return (
      <div className="space-y-4">
        {nightHeader}
        <section className="cartel-card rounded-3xl p-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#64748B]/40 bg-[#1B2430] text-[#94A3B8]">
            <Skull className="h-7 w-7" />
          </div>
          <h3 className="text-base font-extrabold text-[#F4EFE6]">أنت في وضع المشاهدة</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#9BA7B4]">
            تم إقصاؤك من المدينة. استمتع بمتابعة مجريات اللعبة بصمت حتى إشراق الصباح.
          </p>
        </section>
      </div>
    );
  }

  // Decoy / Waiting screen for Citizens AND roles that finished acting
  if (hasSubmittedForCurrentRole) {
    return (
      <div className="space-y-4">
        {nightHeader}

        {/* Immediate Detective Result Card if Detective investigated tonight */}
        {role === 'detective' && currentRoundDetectiveNote && (
          <section
            className={`rounded-3xl border p-4 shadow-lg ${
              currentRoundDetectiveNote.isGang
                ? 'border-[#B91C1C]/65 bg-gradient-to-b from-[#3A1217]/95 to-[#1B0E11]/98'
                : 'border-[#10B981]/55 bg-gradient-to-b from-[#0E2E26]/95 to-[#0E1B18]/98'
            }`}
          >
            <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold text-[#E5C878]">
              <Search className="h-4 w-4" />
              <span>نتيجة التحقيق الفورية (سري لك فقط)</span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#0E1318]/75 p-3">
              <span className="text-sm font-extrabold text-[#F4EFE6]">
                {currentRoundDetectiveNote.targetName}
              </span>
              <span
                className={`rounded-xl px-3 py-1 text-xs font-black ${
                  currentRoundDetectiveNote.isGang
                    ? 'bg-[#B91C1C] text-[#F4EFE6]'
                    : 'bg-[#10B981] text-[#0E1318]'
                }`}
              >
                {currentRoundDetectiveNote.isGang ? 'من عصابة بابلو!' : 'بريء'}
              </span>
            </div>
          </section>
        )}

        {/* Unified Decoy Waiting Screen */}
        <section className="cartel-card rounded-3xl p-7 text-center">
          <div className="mx-auto mb-3.5 flex h-16 w-16 items-center justify-center rounded-full border border-[#C9A24B]/40 bg-[#0E1318] text-[#E5C878] shadow-[0_0_30px_rgba(201,162,75,0.18)]">
            <Moon className="h-8 w-8 animate-pulse" />
          </div>
          <h3 className="text-lg font-extrabold text-[#F4EFE6]">
            المدينة نائمة... انتظر حتى الصباح
          </h3>
          <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-[#9BA7B4]">
            {role === 'citizen'
              ? 'أبقِ عينيك على الشاشة بهدوء حتى لا يشك أحد بدورك. ستشرق الشمس قريباً.'
              : 'تم تسجيل قرارك الليلي بنجاح! بانتظار بقية الأدوار أو انتهاء مؤقت الليل.'}
          </p>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#2B3948] bg-[#0E1318] px-3.5 py-1.5 text-[11px] font-bold text-[#C9A24B]">
            <Lock className="h-3.5 w-3.5" />
            <span>المايك والشات مغلقان خارج وقت الحوار</span>
          </div>
        </section>
      </div>
    );
  }

  // ---- ROLE-SPECIFIC ACTIVE NIGHT ACTION UIs ----

  // 1. PABLO (Single & Double Pablo with Gang Channel)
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
        // Sync live draft choice immediately to Gang Channel so partner Pablo sees it!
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
        setError('اختر ضحية أولاً لتأكيد التصفية.');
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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#B91C1C]/60 bg-[#8B1E24]/40 text-[#FCA5A5]">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#F4EFE6]">
                قرار بابلو — اختر هدف التصفية الليلية
              </h3>
              <p className="text-xs text-[#E5B4B8]">
                {isDoublePabloAlive
                  ? 'وضع اثنين بابلو نشط: اتفق مع بابلو الآخر على نفس الهدف عبر قناة العصابة.'
                  : 'اختر لاعباً من خارج العصابة لتصفيته قبل إشراق الصباح.'}
              </p>
            </div>
          </div>

          {/* Gang Channel Panel for Double Pablo & Right Hand Coordination */}
          {(isDoublePabloAlive || rightHandTargetName) && (
            <div className="mb-4 space-y-2.5 rounded-2xl border border-[#C9A24B]/35 bg-[#120C0E]/85 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#E5C878]">
                  <Radio className="h-3.5 w-3.5 animate-pulse text-[#F87171]" />
                  <span>قناة العصابة السرية</span>
                </div>
                {isDoublePabloAlive && otherPablos[0] && (
                  <span className="text-[11px] font-bold text-[#F4EFE6]">
                    {otherPablos[0].name}:{' '}
                    <span className="text-[#FCA5A5]">
                      {actions.pabloTargets[otherPablos[0].id]
                        ? room.players[actions.pabloTargets[otherPablos[0].id]]?.name
                        : 'لم يختر بعد'}
                    </span>
                    {actions.pabloConfirmed[otherPablos[0].id] ? ' ✓' : ''}
                  </span>
                )}
              </div>

              {rightHandTargetName && (
                <div className="rounded-xl border border-[#C9A24B]/25 bg-[#1E1410] px-2.5 py-1.5 text-[11px] text-[#FDE68A]">
                  تنبيه الذراع اليمين: اختار إسكات <strong>{rightHandTargetName}</strong> الليلة
                  (تصفية نفس الهدف ستُضيّع الإسكات).
                </div>
              )}

              {actions.gangQuickSignal && (
                <div className="rounded-xl border border-[#B91C1C]/35 bg-[#2A1014] px-2.5 py-1.5 text-[11px] text-[#F4EFE6]">
                  <strong className="text-[#E5C878]">{actions.gangQuickSignal.senderName}:</strong>{' '}
                  {actions.gangQuickSignal.text}
                </div>
              )}

              {isDoublePabloAlive && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {GANG_QUICK_SIGNALS.map((sig) => (
                    <button
                      key={sig}
                      type="button"
                      onClick={() => void onGangSignal(sig, myCurrentTarget || undefined)}
                      className="rounded-lg border border-[#C9A24B]/30 bg-[#1B1214] px-2.5 py-1 text-[10px] font-bold text-[#E5C878] transition hover:border-[#C9A24B]"
                    >
                      {sig}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Target Grid */}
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
                      ? 'border-[#F87171] bg-[#8B1E24]/55 shadow-md'
                      : 'border-[#472025] bg-[#160F12]/90 hover:border-[#B91C1C]/70'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="truncate text-xs font-extrabold text-[#F4EFE6]">
                      {target.name}
                    </span>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-[#FCA5A5]" />}
                  </div>
                  {partnerSelected && (
                    <span className="mt-1 rounded-md bg-[#C9A24B]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#F3DA94]">
                      اختيار بابلو الآخر
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mt-3 rounded-xl border border-[#F87171]/50 bg-[#3B1115] px-3 py-2 text-xs font-bold text-[#FCA5A5]">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!myCurrentTarget || busy}
            onClick={() => void handlePabloConfirm()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#8B1E24] to-[#B91C1C] py-3 text-sm font-extrabold text-[#F4EFE6] shadow-lg transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : myConfirmed && isDoublePabloAlive ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-[#E5C878]" />
                <span>تم تأكيد اختيارك — بانتظار موافقة بابلو الآخر على نفس الهدف</span>
              </>
            ) : (
              <span>تأكيد هدف التصفية</span>
            )}
          </button>
        </section>
      </div>
    );
  }

  // 2. RIGHT HAND (Silencer)
  if (role === 'right_hand') {
    const eligibleTargets = livingPlayers.filter((p) => p.id !== currentPlayer.id);
    const pabloDraftTargetId = Object.values(actions.pabloTargets)[0];
    const pabloDraftTargetName = pabloDraftTargetId
      ? room.players[pabloDraftTargetId]?.name
      : null;

    const handleConfirm = async () => {
      if (!selectedTarget) {
        setError('اختر لاعباً لإسكاته في الحوار الصباحي.');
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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#B91C1C]/60 bg-[#7F1D1D]/40 text-[#FDBA74]">
              <MicOff className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#F4EFE6]">
                الذراع اليمين — اختر لاعباً لإسكاته (إسكات)
              </h3>
              <p className="text-xs text-[#E5C8B8]">
                سيُمنع اللاعب المختار من التحدث والكتابة طوال الحوار الصباحي.
              </p>
            </div>
          </div>

          {pabloDraftTargetName && (
            <div className="mb-3 rounded-xl border border-[#C9A24B]/35 bg-[#1B1310] px-3 py-2 text-[11px] text-[#FDE68A]">
              قناة العصابة: بابلو يستهدف حالياً <strong>{pabloDraftTargetName}</strong> (تجنب إسكات
              نفس الهدف حتى لا يضيع الإسكات).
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
                      ? 'cursor-not-allowed border-[#2B3948]/60 bg-[#12161C]/70 opacity-50'
                      : isSelected
                        ? 'border-[#FB923C] bg-[#7C2D12]/45'
                        : 'border-[#472025] bg-[#160F12]/90 hover:border-[#FB923C]/60'
                  }`}
                >
                  <span className="truncate text-xs font-extrabold text-[#F4EFE6]">
                    {target.name}
                  </span>
                  {blockedRepeat && (
                    <span className="mt-1 text-[10px] font-semibold text-[#FCA5A5]">
                      أُسكت الليلة الماضية
                    </span>
                  )}
                  {!blockedRepeat && isGangRole(target.role) && (
                    <span className="mt-1 text-[10px] font-semibold text-[#E5C878]">
                      من العصابة ({target.role ? ROLE_DEFINITIONS[target.role].nameAr : ''})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mt-3 rounded-xl border border-[#F87171]/50 bg-[#3B1115] px-3 py-2 text-xs font-bold text-[#FCA5A5]">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!selectedTarget || busy}
            onClick={() => void handleConfirm()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#9A3412] to-[#B91C1C] py-3 text-sm font-extrabold text-[#F4EFE6] shadow-lg transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>تأكيد الإسكات الليلي</span>}
          </button>
        </section>
      </div>
    );
  }

  // 3. DOCTOR
  if (role === 'doctor') {
    const handleConfirm = async () => {
      if (!selectedTarget) {
        setError('اختر لاعباً لحمايته هذه الليلة.');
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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#10B981]/50 bg-[#065F46]/40 text-[#6EE7B7]">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#F4EFE6]">
                الطبيبة — اختر لاعباً لحمايته الليلة
              </h3>
              <p className="text-xs text-[#A7F3D0]">
                إذا استهدف بابلو هذا اللاعب، ستنقذينه! (حماية نفسكِ متاحة مرة واحدة فقط طوال اللعبة).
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
                      ? 'cursor-not-allowed border-[#2B3948]/50 bg-[#101918]/60 opacity-50'
                      : isSelected
                        ? 'border-[#10B981] bg-[#065F46]/55'
                        : 'border-[#164E3F] bg-[#0D1E1B]/90 hover:border-[#10B981]/60'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="truncate text-xs font-extrabold text-[#F4EFE6]">
                      {target.name} {isSelf && '(أنتِ)'}
                    </span>
                    {isSelected && <ShieldCheck className="h-4 w-4 shrink-0 text-[#6EE7B7]" />}
                  </div>
                  {isSelf && (
                    <span className="mt-1 text-[10px] font-semibold text-[#6EE7B7]">
                      {selfBlocked ? 'استُخدمت مرة الحماية' : 'متاح مرة واحدة فقط'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mt-3 rounded-xl border border-[#F87171]/50 bg-[#3B1115] px-3 py-2 text-xs font-bold text-[#FCA5A5]">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!selectedTarget || busy}
            onClick={() => void handleConfirm()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#059669] to-[#10B981] py-3 text-sm font-extrabold text-[#0B1412] shadow-lg transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>تأكيد الحماية الطبية</span>}
          </button>
        </section>
      </div>
    );
  }

  // 4. DETECTIVE
  if (role === 'detective') {
    const eligibleTargets = livingPlayers.filter((p) => p.id !== currentPlayer.id);

    const handleInvestigate = async () => {
      if (!selectedTarget) {
        setError('اختر لاعباً للتحقيق فيه.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const res = await onDetectiveAction(selectedTarget);
        setLatestDetectiveResult(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر إجراء التحقيق.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        {nightHeader}

        <section className="cartel-card-day rounded-3xl p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#38BDF8]/50 bg-[#155E75]/40 text-[#7DD3FC]">
              <Search className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#F4EFE6]">
                المحقق — افحص انتماء أحد اللاعبين
              </h3>
              <p className="text-xs text-[#BAE6FD]">
                ستظهر لك النتيجة فوراً: هل هو من «عصابة بابلو» أم «بريء».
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
                      ? 'border-[#38BDF8] bg-[#164E63]/60'
                      : 'border-[#254459] bg-[#0F1E29]/90 hover:border-[#38BDF8]/60'
                  }`}
                >
                  <span className="truncate text-xs font-extrabold text-[#F4EFE6]">
                    {target.name}
                  </span>
                  {isSelected && <Search className="h-4 w-4 shrink-0 text-[#7DD3FC]" />}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mt-3 rounded-xl border border-[#F87171]/50 bg-[#3B1115] px-3 py-2 text-xs font-bold text-[#FCA5A5]">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!selectedTarget || busy}
            onClick={() => void handleInvestigate()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#0284C7] to-[#38BDF8] py-3 text-sm font-extrabold text-[#0B141A] shadow-lg transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>بدء التحقيق الفوري</span>}
          </button>
        </section>
      </div>
    );
  }

  // 5. CON ARTIST (Swapper)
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

        <section className="cartel-card rounded-3xl border-[#C9A24B]/50 p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9A24B]/50 bg-[#C9A24B]/20 text-[#F3DA94]">
              <Shuffle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#F4EFE6]">
                المحتال — اختر خدعتك السرية الليلة
              </h3>
              <p className="text-xs text-[#D8C597]">
                تُطبّق التبديلات بصمت تام في نهاية الليل دون أي إعلان علني!
              </p>
            </div>
          </div>

          {/* Action Mode Switcher */}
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
                  ? 'border-[#C9A24B] bg-[#C9A24B]/20 text-[#F4EFE6]'
                  : 'border-[#2B3948] bg-[#0E1318]/80 text-[#9BA7B4]'
              }`}
            >
              <div className="text-xs font-extrabold">أ) تبديل دوري مع لاعب</div>
              <div className="mt-0.5 text-[10px] opacity-80">تأخذ دوره ويتحول هو لمحتال سراً</div>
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
                  ? 'border-[#C9A24B] bg-[#C9A24B]/20 text-[#F4EFE6]'
                  : 'border-[#2B3948] bg-[#0E1318]/80 text-[#9BA7B4]'
              }`}
            >
              <div className="text-xs font-extrabold">ب) تبديل بين لاعبين</div>
              <div className="mt-0.5 text-[10px] opacity-80">تبدّل أدوارهما سراً بدون علمهما</div>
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
                  ? 'border-[#C9A24B] bg-[#C9A24B]/20 text-[#F4EFE6]'
                  : 'border-[#2B3948] bg-[#0E1318]/80 text-[#9BA7B4]'
              }`}
            >
              <div className="text-xs font-extrabold">عدم التبديل</div>
              <div className="mt-0.5 text-[10px] opacity-80">تخطي الخدعة هذه الليلة</div>
            </button>
          </div>

          {conMode === 'swap_self' && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#E5C878]">اختر اللاعب الذي ستسرق دوره:</div>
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
                          ? 'border-[#C9A24B] bg-[#C9A24B]/30 text-[#F4EFE6]'
                          : 'border-[#2B3948] bg-[#0E1318]/85 text-[#D8D3C8] hover:border-[#C9A24B]/60'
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
              <div className="text-xs font-bold text-[#E5C878]">
                اختر لاعبين مختلفين لتبديل أدوارهما سراً:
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
                          ? 'border-[#C9A24B] bg-[#C9A24B]/30 text-[#F4EFE6]'
                          : 'border-[#2B3948] bg-[#0E1318]/85 text-[#D8D3C8] hover:border-[#C9A24B]/60'
                      }`}
                    >
                      <span className="truncate">{target.name}</span>
                      {isFirst && (
                        <span className="rounded bg-[#C9A24B] px-1.5 py-0.5 text-[10px] text-[#0E1318]">
                          1
                        </span>
                      )}
                      {isSecond && (
                        <span className="rounded bg-[#E5C878] px-1.5 py-0.5 text-[10px] text-[#0E1318]">
                          2
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedTarget && swapSecondTarget && (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C9A24B]/40 bg-[#1B1710] px-3 py-2 text-xs font-bold text-[#F3DA94]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    سيتم تبديل دوري {room.players[selectedTarget]?.name} ⇄{' '}
                    {room.players[swapSecondTarget]?.name} بصمت
                  </span>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-xl border border-[#F87171]/50 bg-[#3B1115] px-3 py-2 text-xs font-bold text-[#FCA5A5]">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!canSubmitConArtist || busy}
            onClick={() => void handleConfirmSwap()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#C9A24B] to-[#E2C375] py-3 text-sm font-extrabold text-[#0E1318] shadow-lg transition hover:brightness-105 disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>تأكيد قرار المحتال</span>}
          </button>
        </section>
      </div>
    );
  }

  return null;
}

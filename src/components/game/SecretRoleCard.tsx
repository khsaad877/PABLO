'use client';

import { useState } from 'react';
import {
  Crown,
  Eye,
  EyeOff,
  FileSearch,
  Lock,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { getModeCopy, getRoleDefinition, isGangRole } from '@/lib/roles';
import { ROLE_ICONS, ROLE_STYLES } from '@/components/RoleBadge';
import type { GameMode, Player } from '@/types/game';

interface SecretRoleCardProps {
  player: Player;
  allPlayers: Player[];
  mode?: GameMode;
}

export function SecretRoleCard({ player, allPlayers, mode = 'classic' }: SecretRoleCardProps) {
  const [revealed, setRevealed] = useState(false);

  if (!player.role) return null;

  const roleDef = getRoleDefinition(player.role, mode);
  const copy = getModeCopy(mode);
  const style = ROLE_STYLES[player.role];
  const Icon = ROLE_ICONS[player.role];
  const isGirls = mode === 'girls';

  const fellowGang = isGangRole(player.role)
    ? allPlayers.filter((p) => p.id !== player.id && isGangRole(p.role))
    : [];

  return (
    <section className="w-full">
      <button
        type="button"
        onClick={() => setRevealed((prev) => !prev)}
        className={`w-full rounded-2xl border text-right transition-all duration-300 active:scale-[0.995] ${
          revealed
            ? `${style.cardClass} p-4 shadow-xl`
            : 'sealed-dossier-pattern border-[var(--theme-border-accent)] p-3.5 hover:border-[var(--theme-accent)]'
        }`}
        aria-expanded={revealed}
      >
        {!revealed ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-bg-secondary)] text-[var(--theme-accent-soft)]">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-[var(--theme-text)]">
                  {isGirls ? 'بطاقة دورك السرية' : 'بطاقة دورك السري'}
                </div>
                <div className="text-xs text-[var(--theme-text-muted)]">
                  {isGirls
                    ? 'اضغطي لكشف دورك — تأكدي أنه لا أحد ينظر لشاشتك'
                    : 'اضغط لكشف دورك — تأكد أنه لا أحد ينظر لشاشتك'}
                </div>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] px-3 py-1.5 text-xs font-bold text-[var(--theme-accent-soft)]">
              <Eye className="h-3.5 w-3.5" />
              <span>كشف</span>
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${style.iconClass}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-extrabold text-[var(--theme-text)]">
                      {roleDef.nameAr}
                    </h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${style.badgeClass}`}
                    >
                      {roleDef.teamLabelAr}
                    </span>
                  </div>
                  <div className="text-[10px] font-bold tracking-[0.22em] text-[var(--theme-text-muted)]">
                    {roleDef.nameEn}
                  </div>
                </div>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--theme-text)]">
                <EyeOff className="h-3.5 w-3.5" />
                <span>إخفاء</span>
              </span>
            </div>

            {/* Always-visible clear short description directly under the revealed role name */}
            <p className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-dossier-inner-bg)] p-3 text-xs leading-relaxed text-[var(--theme-text)]">
              {roleDef.shortInRoundDescription}
            </p>

            {/* Right Hand / Ghandoura promoted to Boss notification */}
            {player.promotedFromRightHand && player.role === 'pablo' && (
              <div className="theme-alert-warning flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>{copy.promotedBannerText}</span>
              </div>
            )}

            {/* Doctor / Healer self-protect indicator */}
            {player.role === 'doctor' && (
              <div className="theme-alert-success flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {player.hasUsedSelfProtect
                    ? 'تم استهلاك حماية النفس (مرة واحدة في اللعبة).'
                    : 'ما زال لديكِ حق حماية نفسكِ لمرة واحدة فقط في اللعبة.'}
                </span>
              </div>
            )}

            {/* Gang teammates panel */}
            {fellowGang.length > 0 && (
              <div className="theme-alert-danger rounded-xl border p-2.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold">
                  <Crown className="h-3.5 w-3.5" />
                  <span>
                    {isGirls ? `شريكاتك في ${copy.gangTeamNameAr}:` : `شركاؤك في ${copy.gangTeamNameAr}:`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {fellowGang.map((mate) => (
                    <span
                      key={mate.id}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        mate.isAlive
                          ? 'border-[var(--theme-danger-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]'
                          : 'border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)] line-through'
                      }`}
                    >
                      <span>{mate.name}</span>
                      <span className="text-[10px] text-[var(--theme-accent-soft)]">
                        ({mate.role ? getRoleDefinition(mate.role, mode).nameAr : ''})
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Private Detective / Scout Investigation Log */}
            {player.detectiveNotes && player.detectiveNotes.length > 0 && (
              <div className="theme-alert-info rounded-xl border p-2.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold">
                  <FileSearch className="h-3.5 w-3.5" />
                  <span>{isGirls ? 'سجل فحوصاتك السري:' : 'سجل تحقيقاتك السري:'}</span>
                </div>
                <div className="space-y-1">
                  {player.detectiveNotes.map((note, idx) => (
                    <div
                      key={`${note.round}-${note.targetId}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] px-2.5 py-1 text-[11px]"
                    >
                      <span className="font-bold text-[var(--theme-text)]">
                        الليلة {note.round}: {note.targetName}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 font-extrabold ${
                          note.isGang ? 'theme-alert-danger' : 'theme-alert-success'
                        }`}
                      >
                        {note.isGang ? copy.detectiveGangLabel : copy.detectiveInnocentLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </button>
    </section>
  );
}

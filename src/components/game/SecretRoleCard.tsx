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
import { ROLE_DEFINITIONS, isGangRole } from '@/lib/roles';
import { ROLE_ICONS, ROLE_STYLES } from '@/components/RoleBadge';
import type { Player } from '@/types/game';

interface SecretRoleCardProps {
  player: Player;
  allPlayers: Player[];
}

export function SecretRoleCard({ player, allPlayers }: SecretRoleCardProps) {
  const [revealed, setRevealed] = useState(false);

  if (!player.role) return null;

  const roleDef = ROLE_DEFINITIONS[player.role];
  const style = ROLE_STYLES[player.role];
  const Icon = ROLE_ICONS[player.role];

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
            ? `${style.cardGlow} p-4 shadow-xl`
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
                <div className="text-sm font-extrabold text-[var(--theme-text)]">بطاقة دورك السري</div>
                <div className="text-xs text-[var(--theme-text-muted)]">
                  اضغط لكشف دورك — تأكد أنه لا أحد ينظر لشاشتك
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
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${style.iconBg}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-extrabold text-[#F4EFE6]">{roleDef.nameAr}</h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${style.badgeBg} ${style.badgeBorder} ${style.badgeText}`}
                    >
                      {roleDef.teamLabelAr}
                    </span>
                  </div>
                  <div className="text-[10px] font-bold tracking-[0.22em] text-[#9BA7B4]">
                    {roleDef.nameEn}
                  </div>
                </div>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#F4EFE6]/15 bg-[#0E1318]/80 px-2.5 py-1.5 text-xs font-bold text-[#D8D3C8]">
                <EyeOff className="h-3.5 w-3.5" />
                <span>إخفاء</span>
              </span>
            </div>

            {/* Always-visible clear short description directly under the revealed role name */}
            <p className="rounded-xl border border-[#F4EFE6]/10 bg-[#0E1318]/65 p-3 text-xs leading-relaxed text-[#EFEAE0]">
              {roleDef.shortInRoundDescription}
            </p>

            {/* Right Hand promoted to Pablo notification */}
            {player.promotedFromRightHand && player.role === 'pablo' && (
              <div className="flex items-center gap-2 rounded-xl border border-[#C9A24B]/50 bg-[#C9A24B]/15 px-3 py-2 text-xs font-bold text-[#F3DA94]">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>تمت ترقيتك من الذراع اليمين إلى بابلو الجديد! ورثت قدرة التصفية الليلية.</span>
              </div>
            )}

            {/* Doctor self-protect indicator */}
            {player.role === 'doctor' && (
              <div className="flex items-center gap-2 rounded-xl border border-[#10B981]/35 bg-[#064E3B]/35 px-3 py-2 text-[11px] font-semibold text-[#A7F3D0]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {player.hasUsedSelfProtect
                    ? 'تم استهلاك حماية النفس (مرة واحدة في اللعبة).'
                    : 'ما زال لديكِ حق حماية نفسكِ لمرة واحدة فقط في اللعبة.'}
                </span>
              </div>
            )}

            {/* Gang teammates panel for Pablo & Right Hand */}
            {fellowGang.length > 0 && (
              <div className="rounded-xl border border-[#B91C1C]/40 bg-[#250E12]/70 p-2.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold text-[#FCA5A5]">
                  <Crown className="h-3.5 w-3.5 text-[#C9A24B]" />
                  <span>شركاؤك في عصابة بابلو:</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {fellowGang.map((mate) => (
                    <span
                      key={mate.id}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        mate.isAlive
                          ? 'border-[#B91C1C]/50 bg-[#3B1318] text-[#F4EFE6]'
                          : 'border-[#475569]/40 bg-[#1E293B]/50 text-[#94A3B8] line-through'
                      }`}
                    >
                      <span>{mate.name}</span>
                      <span className="text-[10px] text-[#E5C878]">
                        ({mate.role ? ROLE_DEFINITIONS[mate.role].nameAr : ''})
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Private Detective Investigation Log */}
            {player.detectiveNotes && player.detectiveNotes.length > 0 && (
              <div className="rounded-xl border border-[#38BDF8]/35 bg-[#0F2433]/80 p-2.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold text-[#7DD3FC]">
                  <FileSearch className="h-3.5 w-3.5" />
                  <span>سجل تحقيقاتك السري:</span>
                </div>
                <div className="space-y-1">
                  {player.detectiveNotes.map((note, idx) => (
                    <div
                      key={`${note.round}-${note.targetId}-${idx}`}
                      className="flex items-center justify-between rounded-lg bg-[#0E1318]/70 px-2.5 py-1 text-[11px]"
                    >
                      <span className="font-bold text-[#F4EFE6]">
                        الليلة {note.round}: {note.targetName}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-extrabold ${
                          note.isGang
                            ? 'bg-[#8B1E24]/50 text-[#FCA5A5]'
                            : 'bg-[#065F46]/50 text-[#6EE7B7]'
                        }`}
                      >
                        {note.isGang ? 'من عصابة بابلو' : 'بريء'}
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

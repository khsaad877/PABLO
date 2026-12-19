'use client';

import { useState } from 'react';
import {
  BookOpen,
  Mic,
  MicOff,
  Moon,
  Scale,
  ShieldAlert,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import { ROLE_DEFINITIONS, ROLE_ORDER } from '@/lib/roles';
import { ROLE_ICONS, ROLE_STYLES } from '@/components/RoleBadge';

type GuideTab = 'roles' | 'loop' | 'comms';

export function RulesGuideContent() {
  const [activeTab, setActiveTab] = useState<GuideTab>('roles');

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)]/85 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('roles')}
          className={`rounded-lg px-2.5 py-2 text-xs font-bold transition ${
            activeTab === 'roles'
              ? 'theme-btn-primary shadow-sm'
              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
          }`}
        >
          الأدوار والقدرات
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('loop')}
          className={`rounded-lg px-2.5 py-2 text-xs font-bold transition ${
            activeTab === 'loop'
              ? 'theme-btn-accent shadow-sm'
              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
          }`}
        >
          سير الجولة والفوز
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('comms')}
          className={`rounded-lg px-2.5 py-2 text-xs font-bold transition ${
            activeTab === 'comms'
              ? 'bg-[#1D6E73] text-white shadow-sm'
              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
          }`}
        >
          الصوت والشات
        </button>
      </div>

      {activeTab === 'roles' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {ROLE_ORDER.map((roleId) => {
            const role = ROLE_DEFINITIONS[roleId];
            const style = ROLE_STYLES[roleId];
            const Icon = ROLE_ICONS[roleId];

            return (
              <div
                key={roleId}
                className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/90 p-3.5 transition hover:border-[var(--theme-border-accent)]"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${style.iconBg}`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-[#F4EFE6]">{role.nameAr}</h4>
                      <span className="text-[10px] font-semibold tracking-widest text-[#9BA7B4]">
                        {role.nameEn}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.badgeBg} ${style.badgeBorder} ${style.badgeText}`}
                  >
                    {role.teamLabelAr}
                  </span>
                </div>

                <p className="mb-2.5 text-xs leading-relaxed text-[#D8D3C8]">
                  {role.fullGuideDescription}
                </p>

                <ul className="space-y-1 border-t border-[#2B3948]/60 pt-2 text-[11px] text-[#A8B3BF]">
                  {role.rulesBullets.map((bullet, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C9A24B]" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'loop' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/90 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[var(--theme-text)]">
              <Moon className="h-4 w-4 text-[var(--theme-accent)]" />
              <span>1. مرحلة الليل (الأفعال السرية)</span>
            </div>
            <p className="text-xs leading-relaxed text-[#B6C0CA]">
              تنفّذ الأدوار الليلية قدراتها سراً قبل انتهاء المؤقت: بابلو يختار الضحية، الذراع
              اليمين يُسكت لاعباً، الطبيبة تحمي، المحقق يكشف الانتماء، والمحتال يبدّل الأدوار سراً.
              المواطنون ومن أنهى دوره يرون شاشة انتظار موحدة حتى لا ينكشف أحد.
            </p>
          </div>

          <div className="rounded-2xl border border-[#1D6E73]/50 bg-[#11242D]/85 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#F4EFE6]">
              <Sun className="h-4 w-4 text-[#38BDF8]" />
              <span>2. مرحلة الصباح (الحوار والمناقشة)</span>
            </div>
            <p className="text-xs leading-relaxed text-[#B6C0CA]">
              تُعلن نتائج الليل (من تمت تصفيته أو إن أنقذت الطبيبة الضحية، ومن تم إسكاته). يُفتح
              المايك والشات للأحياء فقط (عدا اللاعب المُسكت) لمدة المؤقت الذي حدده المضيف لمناقشة
              الشكوك وكشف عصابة بابلو.
            </p>
          </div>

          <div className="rounded-2xl border border-[#B91C1C]/45 bg-[#241317]/85 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#F4EFE6]">
              <Scale className="h-4 w-4 text-[#F87171]" />
              <span>3. مرحلة التصويت (مع خيار التسكيب Skip)</span>
            </div>
            <p className="text-xs leading-relaxed text-[#B6C0CA]">
              يصوّت جميع الأحياء (بمن فيهم اللاعب المُسكت) لإقصاء مشتبه به أو اختيار{' '}
              <strong className="text-[#F4EFE6]">تسكيب (Skip)</strong>. يُقصى صاحب أعلى الأصوات،
              وفي حال التعادل أو فوز التسكيب لا يُقصى أحد في تلك الجولة.
            </p>
          </div>

          <div className="rounded-2xl border border-[#C9A24B]/45 bg-[#201B12]/90 p-3.5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[#E5C878]">
              <Trophy className="h-4 w-4" />
              <span>شروط الفوز</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-[#10B981]/35 bg-[#0E241E]/80 p-2.5 text-xs">
                <div className="mb-1 font-extrabold text-[#6EE7B7]">فوز أهل المدينة</div>
                <p className="text-[#CBD5E1]">
                  عند إقصاء جميع أفراد عصابة بابلو (كل من يحمل دور بابلو + الذراع اليمين).
                </p>
              </div>
              <div className="rounded-xl border border-[#B91C1C]/45 bg-[#2A1216]/80 p-2.5 text-xs">
                <div className="mb-1 font-extrabold text-[#FCA5A5]">فوز عصابة بابلو</div>
                <p className="text-[#CBD5E1]">
                  عندما يصبح عدد أفراد العصابة الأحياء مساوياً أو أكبر من عدد بقية اللاعبين الأحياء.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'comms' && (
        <div className="space-y-2.5 text-xs">
          <div className="flex items-start gap-2.5 rounded-xl border border-[#10B981]/35 bg-[#0E241E]/75 p-3">
            <Mic className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
            <div>
              <div className="font-bold text-[#6EE7B7]">اللوبي ووقت الحوار الصباحي</div>
              <p className="mt-0.5 text-[#CBD5E1]">
                المايكروفون والشات مفتوحان للجميع في اللوبي، ومفتوحان للأحياء فقط خلال وقت الحوار
                الصباحي.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-[#B91C1C]/45 bg-[#261216]/80 p-3">
            <MicOff className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
            <div>
              <div className="font-bold text-[#FCA5A5]">الليل ومرحلة التصويت</div>
              <p className="mt-0.5 text-[#CBD5E1]">
                يُغلق المايك تلقائياً ويُقفل الشات لجميع اللاعبين دون استثناء («المايك والشات مغلقان
                خارج وقت الحوار»).
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-[#C9A24B]/45 bg-[#231C12]/80 p-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#E5C878]" />
            <div>
              <div className="font-bold text-[#F3DA94]">اللاعب المُسكت واللاعب المُقصى</div>
              <p className="mt-0.5 text-[#CBD5E1]">
                اللاعب الذي أسكته «الذراع اليمين» يبقى صامتاً طوال الحوار الصباحي لكنه يشارك في
                التصويت. أما اللاعبون المُقصَون فيدخلون وضع المشاهدة فقط مع إغلاق المايك والشات.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="دليل الأدوار والتعليمات"
    >
      <div className="cartel-card flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-t-3xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[var(--theme-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-accent-soft)]">
              <BookOpen className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[var(--theme-text)]">دليل الأدوار والتعليمات</h2>
              <p className="text-[11px] text-[var(--theme-text-muted)]">كل ما تحتاج معرفته قبل دخول عالم بابلو</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)] text-[var(--theme-text-muted)] transition hover:border-[var(--theme-border-accent)] hover:text-[var(--theme-text)]"
            aria-label="إغلاق الدليل"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="overflow-y-auto px-4 py-4 sm:px-5">
          <RulesGuideContent />
        </div>

        <div className="border-t border-[var(--theme-border)] px-5 py-3 safe-bottom">
          <button
            type="button"
            onClick={onClose}
            className="theme-btn-primary w-full rounded-xl py-2.5 text-sm font-bold shadow-lg transition hover:brightness-110"
          >
            فهمت القواعد — لنبدأ اللعب
          </button>
        </div>
      </div>
    </div>
  );
}

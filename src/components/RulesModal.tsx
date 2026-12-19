'use client';

import { useEffect, useState } from 'react';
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
import { ROLE_ORDER, getModeCopy, getRoleDefinitions } from '@/lib/roles';
import { ROLE_ICONS, ROLE_STYLES } from '@/components/RoleBadge';
import type { GameMode } from '@/types/game';

type GuideTab = 'roles' | 'loop' | 'comms';

interface RulesGuideContentProps {
  mode?: GameMode;
}

export function RulesGuideContent({ mode = 'classic' }: RulesGuideContentProps) {
  const [activeTab, setActiveTab] = useState<GuideTab>('roles');
  const [viewMode, setViewMode] = useState<GameMode>(mode);

  // Sync automatically whenever parent switches mode (e.g., Home toggle or entering a room)
  useEffect(() => {
    setViewMode(mode);
  }, [mode]);

  const roleDefs = getRoleDefinitions(viewMode);
  const copy = getModeCopy(viewMode);
  const isGirls = viewMode === 'girls';

  return (
    <div className="space-y-4">
      {/* Mode switcher pill inside guide so players can inspect either Classic or Girls roles */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] px-3 py-2 text-xs">
        <span className="font-bold text-[var(--theme-text-muted)]">عرض دليل أدوار:</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('classic')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
              viewMode === 'classic'
                ? 'theme-btn-primary'
                : 'border border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            الكلاسيكي (بابلو)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('girls')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
              viewMode === 'girls'
                ? 'theme-btn-primary'
                : 'border border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            قسم البنات (هالكوتي)
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)] p-1">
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
            const role = roleDefs[roleId];
            const style = ROLE_STYLES[roleId];
            const Icon = ROLE_ICONS[roleId];

            return (
              <div
                key={roleId}
                className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-3.5 transition hover:border-[var(--theme-border-accent)]"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${style.iconClass}`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-[var(--theme-text)]">
                        {role.nameAr}
                      </h4>
                      <span className="text-[10px] font-semibold tracking-widest text-[var(--theme-text-muted)]">
                        {role.nameEn}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.badgeClass}`}
                  >
                    {role.teamLabelAr}
                  </span>
                </div>

                <p className="mb-2.5 text-xs leading-relaxed text-[var(--theme-text)]/90">
                  {role.fullGuideDescription}
                </p>

                <ul className="space-y-1 border-t border-[var(--theme-border)] pt-2 text-[11px] text-[var(--theme-text-muted)]">
                  {role.rulesBullets.map((bullet, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--theme-accent)]" />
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
          <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[var(--theme-text)]">
              <Moon className="h-4 w-4 text-[var(--theme-accent)]" />
              <span>1. مرحلة الليل (الأفعال السرية)</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--theme-text-muted)]">
              {isGirls
                ? 'تنفّذ الأدوار الليلية قدراتها سراً قبل انتهاء المؤقت: هالكوتي تختار الضحية، غندورة تُسكت لاعبة، المداوية تحمي، الكشّافة تفحص، والكيّادة تبدّل الأوراق بالخفاء. المواطنات ومن أنهت دورها يرين شاشة انتظار موحدة.'
                : 'تنفّذ الأدوار الليلية قدراتها سراً قبل انتهاء المؤقت: بابلو يختار الضحية، الذراع اليمين يُسكت لاعباً، الطبيبة تحمي، المحقق يكشف الانتماء، والمحتال يبدّل الأدوار سراً. المواطنون ومن أنهى دوره يرون شاشة انتظار موحدة.'}
            </p>
          </div>

          <div className="cartel-card-day rounded-2xl p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[var(--theme-text)]">
              <Sun className="h-4 w-4 text-[var(--theme-info-text)]" />
              <span>2. مرحلة الصباح (الحوار والمناقشة)</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--theme-text-muted)]">
              {isGirls
                ? 'تُعلن نتائج الليل (من تمت تصفيتها أو إن أنقذتها المداوية، ومن أسكتتها غندورة). يُفتح المايك والشات للأحياء فقط (عدا اللاعبة المُسكتة) طوال مؤقت الحوار لكشف عصابة هالكوتي.'
                : 'تُعلن نتائج الليل (من تمت تصفيته أو إن أنقذت الطبيبة الضحية، ومن تم إسكاته). يُفتح المايك والشات للأحياء فقط (عدا اللاعب المُسكت) لمدة المؤقت الذي حدده المضيف لكشف عصابة بابلو.'}
            </p>
          </div>

          <div className="cartel-card-crimson rounded-2xl p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[var(--theme-text)]">
              <Scale className="h-4 w-4 text-[var(--theme-danger-text)]" />
              <span>3. مرحلة التصويت (مع خيار التسكيب Skip)</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--theme-text-muted)]">
              {isGirls
                ? 'تصوّت جميع الأحياء (بمن فيهن اللاعبة المُسكتة) لإقصاء مشتبه بها أو اختيار تسكيب (Skip). تُقصى صاحبة أعلى الأصوات، وفي حال التعادل أو فوز التسكيب لا تُقصى أي لاعبة.'
                : 'يصوّت جميع الأحياء (بمن فيهم اللاعب المُسكت) لإقصاء مشتبه به أو اختيار تسكيب (Skip). يُقصى صاحب أعلى الأصوات، وفي حال التعادل أو فوز التسكيب لا يُقصى أحد في تلك الجولة.'}
            </p>
          </div>

          <div className="theme-alert-warning rounded-2xl border p-3.5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold">
              <Trophy className="h-4 w-4" />
              <span>شروط الفوز</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="theme-alert-success rounded-xl border p-2.5 text-xs">
                <div className="mb-1 font-extrabold">{copy.townWinTitle}</div>
                <p className="opacity-90">
                  {isGirls
                    ? 'عند إقصاء جميع أفراد عصابة هالكوتي (كل من تحمل دور هالكوتي + غندورة).'
                    : 'عند إقصاء جميع أفراد عصابة بابلو (كل من يحمل دور بابلو + الذراع اليمين).'}
                </p>
              </div>
              <div className="theme-alert-danger rounded-xl border p-2.5 text-xs">
                <div className="mb-1 font-extrabold">{copy.gangWinTitle}</div>
                <p className="opacity-90">
                  {isGirls
                    ? 'عندما يصبح عدد عصابة هالكوتي الأحياء مساوياً أو أكبر من بقية المواطنات الأحياء.'
                    : 'عندما يصبح عدد أفراد العصابة الأحياء مساوياً أو أكبر من عدد بقية اللاعبين الأحياء.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'comms' && (
        <div className="space-y-2.5 text-xs">
          <div className="theme-alert-success flex items-start gap-2.5 rounded-xl border p-3">
            <Mic className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-bold">اللوبي ووقت الحوار الصباحي</div>
              <p className="mt-0.5 opacity-90">
                المايكروفون والشات مفتوحان للجميع في اللوبي، ومفتوحان للأحياء فقط خلال وقت الحوار
                الصباحي.
              </p>
            </div>
          </div>

          <div className="theme-alert-danger flex items-start gap-2.5 rounded-xl border p-3">
            <MicOff className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-bold">الليل ومرحلة التصويت</div>
              <p className="mt-0.5 opacity-90">
                يُغلق المايك تلقائياً ويُقفل الشات لجميع المشاركين دون استثناء («المايك والشات
                مغلقان خارج وقت الحوار»).
              </p>
            </div>
          </div>

          <div className="theme-alert-warning flex items-start gap-2.5 rounded-xl border p-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-bold">
                {isGirls ? 'اللاعبة المُسكتة واللاعبة المُقصاة' : 'اللاعب المُسكت واللاعب المُقصى'}
              </div>
              <p className="mt-0.5 opacity-90">
                {isGirls
                  ? 'اللاعبة التي أسكتتها «غندورة» تبقى صامتة طوال الحوار الصباحي لكنها تشارك في التصويت. أما المُقصَيات فيدخلن وضع المشاهدة فقط مع إغلاق المايك والشات.'
                  : 'اللاعب الذي أسكته «الذراع اليمين» يبقى صامتاً طوال الحوار الصباحي لكنه يشارك في التصويت. أما اللاعبون المُقصَون فيدخلون وضع المشاهدة فقط مع إغلاق المايك والشات.'}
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
  mode?: GameMode;
}

export function RulesModal({ open, onClose, mode = 'classic' }: RulesModalProps) {
  if (!open) return null;
  const copy = getModeCopy(mode);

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
              <h2 className="text-base font-extrabold text-[var(--theme-text)]">
                دليل الأدوار والتعليمات
              </h2>
              <p className="text-[11px] text-[var(--theme-text-muted)]">
                كل ما تحتاج معرفته قبل دخول عالم {copy.brandNameAr}
              </p>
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
          <RulesGuideContent mode={mode} />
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

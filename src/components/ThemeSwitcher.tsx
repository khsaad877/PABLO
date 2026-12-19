'use client';

import { useState } from 'react';
import { Check, Palette, Sun, X } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import { getThemeDefinition, getThemesForMode } from '@/lib/themes';
import type { GameMode } from '@/types/game';

interface ThemeSwitcherProps {
  variant?: 'pill' | 'icon' | 'lobby';
  mode?: GameMode;
}

export function ThemeSwitcher({ variant = 'pill', mode }: ThemeSwitcherProps) {
  const { activeMode, theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);

  const effectiveMode = mode ?? activeMode;
  const themes = getThemesForMode(effectiveMode);
  const current = getThemeDefinition(theme);
  const isGirls = effectiveMode === 'girls';

  return (
    <>
      {variant === 'icon' ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] text-[var(--theme-accent)] transition hover:border-[var(--theme-border-accent)]"
          title={`${isGirls ? 'ثيمات قسم البنات' : 'الثيمات'}: ${current.nameAr}`}
          aria-label="تغيير الثيم"
        >
          <Palette className="h-4 w-4" />
        </button>
      ) : variant === 'lobby' ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)] px-3.5 py-2.5 text-right transition hover:border-[var(--theme-border-accent)]"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-accent-soft)]">
              <Palette className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-[var(--theme-text)]">
                {isGirls ? 'ثيمات قسم البنات' : 'مظهر اللعبة (الثيمات)'}
              </div>
              <div className="text-[11px] text-[var(--theme-text-muted)]">
                الحالي: <strong className="text-[var(--theme-accent-soft)]">{current.nameAr}</strong>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {current.swatches.map((hex, idx) => (
              <span
                key={idx}
                className="h-4 w-4 rounded-full border border-black/15 shadow-xs"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/90 px-3 py-1.5 text-xs font-bold text-[var(--theme-text)] transition hover:border-[var(--theme-border-accent)] hover:text-[var(--theme-accent-soft)]"
          aria-label="تغيير الثيم"
        >
          <Palette className="h-3.5 w-3.5 text-[var(--theme-accent)]" />
          <span>{isGirls ? 'ثيمات البنات' : 'الثيمات'}</span>
          <span
            className="h-2.5 w-2.5 rounded-full border border-black/20"
            style={{ backgroundColor: current.swatches[2] }}
          />
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isGirls ? 'ثيمات قسم البنات' : 'اختيار ثيم اللعبة'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="cartel-card w-full max-w-md rounded-t-3xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-accent-soft)]">
                  <Palette className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[var(--theme-text)]">
                    {isGirls ? 'ثيمات قسم البنات' : 'ثيمات الوضع الكلاسيكي'}
                  </h2>
                  <p className="text-[11px] text-[var(--theme-text-muted)]">
                    {isGirls
                      ? 'اختاري المظهر المفضل لديك — يُحفظ تلقائياً على جهازك'
                      : 'اختر المظهر المفضل لديك — يُحفظ تلقائياً على جهازك'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)] text-[var(--theme-text-muted)] transition hover:text-[var(--theme-text)]"
                aria-label="إغلاق نافذة الثيمات"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 p-4">
              {themes.map((item) => {
                const isSelected = item.id === theme;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTheme(item.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-right transition ${
                      isSelected
                        ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-bg)] shadow-md'
                        : 'border-[var(--theme-border)] bg-[var(--theme-input-bg)] hover:border-[var(--theme-border-accent)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[var(--theme-text)]">
                          {item.nameAr}
                        </span>
                        <span className="text-[10px] font-bold tracking-wider text-[var(--theme-text-muted)]">
                          {item.nameEn}
                        </span>
                        {item.isLight && (
                          <span className="inline-flex items-center gap-0.5 rounded-full border border-[var(--theme-border-accent)] bg-[var(--theme-accent-bg)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--theme-accent-soft)]">
                            <Sun className="h-2.5 w-2.5" />
                            فاتح
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--theme-text-muted)]">
                        {item.descriptionAr}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="flex -space-x-1 space-x-reverse">
                        {item.swatches.map((color, idx) => (
                          <span
                            key={idx}
                            className="h-5 w-5 rounded-full border border-black/20 shadow-sm"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                          isSelected
                            ? 'border-[var(--theme-accent)] bg-[var(--theme-accent)] text-[var(--theme-accent-text)]'
                            : 'border-[var(--theme-border)] bg-transparent text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-[var(--theme-border)] px-4 py-3 safe-bottom">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="theme-btn-primary w-full rounded-xl py-2.5 text-sm font-extrabold transition hover:brightness-110"
              >
                تم
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

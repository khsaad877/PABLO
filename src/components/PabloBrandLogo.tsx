'use client';

import { getModeCopy } from '@/lib/roles';
import type { GameMode } from '@/types/game';

interface PabloBrandLogoProps {
  size?: 'compact' | 'hero';
  mode?: GameMode;
}

export function PabloBrandLogo({ size = 'hero', mode = 'classic' }: PabloBrandLogoProps) {
  const copy = getModeCopy(mode);
  const isGirls = mode === 'girls';

  if (size === 'compact') {
    return (
      <div className="flex items-center gap-2.5 select-none">
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--theme-border-accent)] bg-[var(--theme-bg-secondary)] shadow-inner">
          {isGirls ? (
            <svg viewBox="0 0 64 64" className="h-7 w-7" fill="none" aria-hidden="true">
              {/* Elegant Girls Mode Crown + Rose Diamond */}
              <path
                d="M12 42 L17 22 L27 31 L32 17 L37 31 L47 22 L52 42 Z"
                fill="var(--theme-surface)"
                stroke="var(--theme-accent)"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path d="M14 44 H50" stroke="var(--theme-primary-end)" strokeWidth="3.2" strokeLinecap="round" />
              <circle cx="32" cy="15" r="2.6" fill="var(--theme-accent)" />
              <circle cx="17" cy="20" r="2.2" fill="var(--theme-primary-end)" />
              <circle cx="47" cy="20" r="2.2" fill="var(--theme-primary-end)" />
              <path d="M32 28 L35.2 33 L32 37.5 L28.8 33 Z" fill="var(--theme-primary-end)" />
            </svg>
          ) : (
            <svg viewBox="0 0 64 64" className="h-7 w-7" fill="none" aria-hidden="true">
              <path
                d="M16 33 C20 22 25 17 32 17 C39 17 44 22 48 33 Z"
                fill="var(--theme-surface)"
                stroke="var(--theme-accent)"
                strokeWidth="2"
              />
              <path d="M18 31 C26 28.5 38 28.5 46 31 L47.5 34.5 C38 32 26 32 16.5 34.5 Z" fill="var(--theme-primary-end)" />
              <ellipse cx="32" cy="36.5" rx="24" ry="5.5" fill="var(--theme-bg)" stroke="var(--theme-accent)" strokeWidth="1.8" />
              <path d="M32 21.5 L34.8 25 L32 28 L29.2 25 Z" fill="var(--theme-accent)" />
            </svg>
          )}
        </div>
        <div className="leading-none">
          <div className="text-lg font-extrabold tracking-tight gold-shimmer-text">
            {copy.brandNameAr}
          </div>
          <div className="text-[9px] font-bold tracking-[0.22em] text-[var(--theme-accent)]/85">
            {copy.brandSubEn}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center select-none">
      <div className="relative mb-3 flex h-24 w-24 items-center justify-center rounded-3xl border border-[var(--theme-border-accent)] bg-gradient-to-b from-[var(--theme-surface-elevated)] to-[var(--theme-bg-secondary)] shadow-[0_14px_40px_-10px_var(--theme-glow-1)]">
        <div className="pointer-events-none absolute inset-1.5 rounded-2xl border border-[var(--theme-border)]/50" />
        {isGirls ? (
          <svg viewBox="0 0 120 120" className="h-20 w-20" fill="none" aria-hidden="true">
            <circle cx="60" cy="60" r="50" stroke="var(--theme-accent)" strokeWidth="1.3" strokeOpacity="0.4" strokeDasharray="3 4" />
            {/* Royal Tiara / Crown Emblem */}
            <path
              d="M24 76 L33 42 L50 58 L60 33 L70 58 L87 42 L96 76 Z"
              fill="var(--theme-bg-secondary)"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M27 76 H93 L90 83 H30 Z" fill="var(--theme-primary-end)" />
            {/* Center Jewel */}
            <path d="M60 51 L66.5 60 L60 68 L53.5 60 Z" fill="var(--theme-primary-end)" />
            {/* Crown Pearls */}
            <circle cx="60" cy="29" r="4" fill="var(--theme-accent)" />
            <circle cx="33" cy="38" r="3.2" fill="var(--theme-primary-end)" />
            <circle cx="87" cy="38" r="3.2" fill="var(--theme-primary-end)" />
            <path d="M40 93 H80" stroke="var(--theme-accent)" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.7" />
          </svg>
        ) : (
          <svg viewBox="0 0 120 120" className="h-20 w-20" fill="none" aria-hidden="true">
            <circle cx="60" cy="60" r="50" stroke="var(--theme-accent)" strokeWidth="1.2" strokeOpacity="0.38" strokeDasharray="3 4" />
            <path
              d="M27 64 C35 42 45 31 60 31 C75 31 85 42 93 64 Z"
              fill="var(--theme-bg-secondary)"
              stroke="var(--theme-accent)"
              strokeWidth="2.8"
            />
            <path
              d="M31 60 C46 55 74 55 89 60 L92 67 C75 62 45 62 28 67 Z"
              fill="var(--theme-primary-end)"
            />
            <ellipse
              cx="60"
              cy="70"
              rx="46"
              ry="10"
              fill="var(--theme-bg)"
              stroke="var(--theme-accent)"
              strokeWidth="2.6"
            />
            <path d="M60 40 L65.5 47.5 L60 53.5 L54.5 47.5 Z" fill="var(--theme-accent-soft)" />
            <path d="M40 89 H80" stroke="var(--theme-primary-end)" strokeWidth="3" strokeLinecap="round" />
            <circle cx="60" cy="89" r="3" fill="var(--theme-accent)" />
          </svg>
        )}
      </div>

      <h1 className="text-4xl font-extrabold tracking-tight gold-shimmer-text sm:text-5xl">
        {copy.brandNameAr}
      </h1>
      <div className="mt-1 flex items-center gap-3">
        <span className="h-px w-8 bg-gradient-to-r from-transparent to-[var(--theme-accent)]/60" />
        <span className="text-xs font-bold tracking-[0.28em] text-[var(--theme-accent)]">
          {copy.brandSubEn}
        </span>
        <span className="h-px w-8 bg-gradient-to-l from-transparent to-[var(--theme-accent)]/60" />
      </div>
      <p className="mt-2.5 max-w-sm text-sm text-[var(--theme-text-muted)]">
        {copy.taglineAr}
      </p>
    </div>
  );
}

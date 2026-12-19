'use client';

interface PabloBrandLogoProps {
  size?: 'compact' | 'hero';
}

export function PabloBrandLogo({ size = 'hero' }: PabloBrandLogoProps) {
  if (size === 'compact') {
    return (
      <div className="flex items-center gap-2.5 select-none">
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C9A24B]/45 bg-[#131A22] shadow-inner">
          <svg viewBox="0 0 64 64" className="h-7 w-7" fill="none" aria-hidden="true">
            <path
              d="M16 33 C20 22 25 17 32 17 C39 17 44 22 48 33 Z"
              fill="#1C2632"
              stroke="#C9A24B"
              strokeWidth="2"
            />
            <path d="M18 31 C26 28.5 38 28.5 46 31 L47.5 34.5 C38 32 26 32 16.5 34.5 Z" fill="#B91C1C" />
            <ellipse cx="32" cy="36.5" rx="24" ry="5.5" fill="#0B0F14" stroke="#C9A24B" strokeWidth="1.8" />
            <path d="M32 21.5 L34.8 25 L32 28 L29.2 25 Z" fill="#C9A24B" />
          </svg>
        </div>
        <div className="leading-none">
          <div className="text-lg font-extrabold tracking-tight gold-shimmer-text">بابلو</div>
          <div className="text-[10px] font-bold tracking-[0.26em] text-[#C9A24B]/75">PABLO</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center select-none">
      <div className="relative mb-3 flex h-24 w-24 items-center justify-center rounded-3xl border border-[#C9A24B]/50 bg-gradient-to-b from-[#1A2430] to-[#0E1318] shadow-[0_14px_40px_-10px_rgba(139,30,36,0.55)]">
        <div className="pointer-events-none absolute inset-1.5 rounded-2xl border border-[#F4EFE6]/10" />
        <svg viewBox="0 0 120 120" className="h-20 w-20" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="pabloGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F3DA94" />
              <stop offset="50%" stopColor="#C9A24B" />
              <stop offset="100%" stopColor="#926D24" />
            </linearGradient>
            <linearGradient id="pabloCrimson" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#8B1E24" />
            </linearGradient>
          </defs>
          {/* Halo ring */}
          <circle cx="60" cy="60" r="50" stroke="url(#pabloGold)" strokeWidth="1.2" strokeOpacity="0.35" strokeDasharray="3 4" />
          {/* Fedora Crown */}
          <path
            d="M27 64 C35 42 45 31 60 31 C75 31 85 42 93 64 Z"
            fill="#141C25"
            stroke="url(#pabloGold)"
            strokeWidth="2.8"
          />
          {/* Crimson Hat Ribbon */}
          <path
            d="M31 60 C46 55 74 55 89 60 L92 67 C75 62 45 62 28 67 Z"
            fill="url(#pabloCrimson)"
          />
          {/* Brim */}
          <ellipse
            cx="60"
            cy="70"
            rx="46"
            ry="10"
            fill="#0B0F14"
            stroke="url(#pabloGold)"
            strokeWidth="2.6"
          />
          {/* Gold Diamond Crest */}
          <path d="M60 40 L65.5 47.5 L60 53.5 L54.5 47.5 Z" fill="url(#pabloGold)" />
          {/* Tailored Crimson Accent Line */}
          <path d="M40 89 H80" stroke="url(#pabloCrimson)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="60" cy="89" r="3" fill="#C9A24B" />
        </svg>
      </div>

      <h1 className="text-4xl font-extrabold tracking-tight gold-shimmer-text sm:text-5xl">
        بابلو
      </h1>
      <div className="mt-1 flex items-center gap-3">
        <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#C9A24B]/60" />
        <span className="text-xs font-bold tracking-[0.38em] text-[#C9A24B]">PABLO</span>
        <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#C9A24B]/60" />
      </div>
      <p className="mt-2.5 max-w-xs text-sm text-[#A8B3BF]">
        الليل للعصابة… والصباح للدهاء. لعبة استنتاج اجتماعي مباشرة بالصوت والفيديو.
      </p>
    </div>
  );
}

'use client';

import {
  Crown,
  HeartPulse,
  MicOff,
  Search,
  Shuffle,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { ROLE_DEFINITIONS } from '@/lib/roles';
import type { RoleType } from '@/types/game';

export const ROLE_ICONS: Record<RoleType, LucideIcon> = {
  pablo: Crown,
  right_hand: MicOff,
  doctor: HeartPulse,
  detective: Search,
  con_artist: Shuffle,
  citizen: Users,
};

export const ROLE_STYLES: Record<
  RoleType,
  {
    badgeBg: string;
    badgeBorder: string;
    badgeText: string;
    iconBg: string;
    cardGlow: string;
  }
> = {
  pablo: {
    badgeBg: 'bg-[#8B1E24]/30',
    badgeBorder: 'border-[#B91C1C]/60',
    badgeText: 'text-[#FCA5A5]',
    iconBg: 'bg-[#8B1E24]/35 text-[#F87171] border-[#B91C1C]/50',
    cardGlow: 'border-[#B91C1C]/55 bg-gradient-to-b from-[#331217]/95 to-[#161014]/98',
  },
  right_hand: {
    badgeBg: 'bg-[#7F1D1D]/25',
    badgeBorder: 'border-[#991B1B]/60',
    badgeText: 'text-[#FDBA74]',
    iconBg: 'bg-[#7F1D1D]/30 text-[#FB923C] border-[#B91C1C]/45',
    cardGlow: 'border-[#991B1B]/55 bg-gradient-to-b from-[#2B1517]/95 to-[#151114]/98',
  },
  doctor: {
    badgeBg: 'bg-[#065F46]/30',
    badgeBorder: 'border-[#10B981]/50',
    badgeText: 'text-[#6EE7B7]',
    iconBg: 'bg-[#065F46]/35 text-[#34D399] border-[#10B981]/45',
    cardGlow: 'border-[#10B981]/50 bg-gradient-to-b from-[#0E2B24]/95 to-[#111C1B]/98',
  },
  detective: {
    badgeBg: 'bg-[#164E63]/35',
    badgeBorder: 'border-[#38BDF8]/45',
    badgeText: 'text-[#7DD3FC]',
    iconBg: 'bg-[#155E75]/35 text-[#38BDF8] border-[#38BDF8]/45',
    cardGlow: 'border-[#38BDF8]/45 bg-gradient-to-b from-[#112A3A]/95 to-[#111B24]/98',
  },
  con_artist: {
    badgeBg: 'bg-[#C9A24B]/20',
    badgeBorder: 'border-[#C9A24B]/55',
    badgeText: 'text-[#F3DA94]',
    iconBg: 'bg-[#C9A24B]/20 text-[#E5C878] border-[#C9A24B]/50',
    cardGlow: 'border-[#C9A24B]/55 bg-gradient-to-b from-[#2C2415]/95 to-[#171613]/98',
  },
  citizen: {
    badgeBg: 'bg-[#334155]/35',
    badgeBorder: 'border-[#64748B]/45',
    badgeText: 'text-[#E2E8F0]',
    iconBg: 'bg-[#1E293B]/60 text-[#CBD5E1] border-[#475569]/50',
    cardGlow: 'border-[#475569]/50 bg-gradient-to-b from-[#1B2430]/95 to-[#131A22]/98',
  },
};

export function RoleBadge({ role, compact = false }: { role: RoleType; compact?: boolean }) {
  const def = ROLE_DEFINITIONS[role];
  const style = ROLE_STYLES[role];
  const Icon = ROLE_ICONS[role];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-bold ${style.badgeBg} ${style.badgeBorder} ${style.badgeText} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      }`}
    >
      <Icon className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span>{def.nameAr}</span>
    </span>
  );
}

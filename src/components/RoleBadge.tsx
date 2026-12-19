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
import { getRoleDefinition } from '@/lib/roles';
import type { GameMode, RoleType } from '@/types/game';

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
    badgeClass: string;
    iconClass: string;
    cardClass: string;
  }
> = {
  pablo: {
    badgeClass: 'role-badge-pablo',
    iconClass: 'role-badge-pablo',
    cardClass: 'role-card-pablo',
  },
  right_hand: {
    badgeClass: 'role-badge-right_hand',
    iconClass: 'role-badge-right_hand',
    cardClass: 'role-card-right_hand',
  },
  doctor: {
    badgeClass: 'role-badge-doctor',
    iconClass: 'role-badge-doctor',
    cardClass: 'role-card-doctor',
  },
  detective: {
    badgeClass: 'role-badge-detective',
    iconClass: 'role-badge-detective',
    cardClass: 'role-card-detective',
  },
  con_artist: {
    badgeClass: 'role-badge-con_artist',
    iconClass: 'role-badge-con_artist',
    cardClass: 'role-card-con_artist',
  },
  citizen: {
    badgeClass: 'role-badge-citizen',
    iconClass: 'role-badge-citizen',
    cardClass: 'role-card-citizen',
  },
};

export function RoleBadge({
  role,
  mode = 'classic',
  compact = false,
}: {
  role: RoleType;
  mode?: GameMode;
  compact?: boolean;
}) {
  const def = getRoleDefinition(role, mode);
  const style = ROLE_STYLES[role];
  const Icon = ROLE_ICONS[role];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-bold ${style.badgeClass} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      }`}
    >
      <Icon className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span>{def.nameAr}</span>
    </span>
  );
}

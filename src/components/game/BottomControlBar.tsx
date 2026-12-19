'use client';

import {
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Video,
  VideoOff,
} from 'lucide-react';
import type { CommunicationPermissions } from '@/types/game';

interface BottomControlBarProps {
  permissions: CommunicationPermissions;
  isMicEnabled: boolean;
  isCamEnabled: boolean;
  isRequestingMedia: boolean;
  unreadCount: number;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onToggleChat: () => void;
}

export function BottomControlBar({
  permissions,
  isMicEnabled,
  isCamEnabled,
  isRequestingMedia,
  unreadCount,
  onToggleMic,
  onToggleCamera,
  onToggleChat,
}: BottomControlBarProps) {
  const micLocked = !permissions.canUseMic;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--theme-border-accent)] bg-[var(--theme-bg)]/95 backdrop-blur-md safe-bottom">
      <div className="mx-auto max-w-3xl px-3 pt-2">
        {permissions.lockReason && (
          <div
            className={`mb-2 flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-center text-[11px] font-bold ${
              permissions.isSilencedLock
                ? 'border-[#C9A24B]/55 bg-[#2A1E10]/95 text-[#FDE68A]'
                : 'border-[#B91C1C]/45 bg-[#261115]/95 text-[#FCA5A5]'
            }`}
          >
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>{permissions.lockReason}</span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {/* Mic Button */}
          <button
            type="button"
            onClick={onToggleMic}
            disabled={micLocked || isRequestingMedia}
            className={`flex items-center justify-center gap-2 rounded-2xl border py-2.5 text-xs font-extrabold transition ${
              micLocked
                ? 'cursor-not-allowed border-[#B91C1C]/35 bg-[#1B1316] text-[#94A3B8] opacity-75'
                : isMicEnabled
                  ? 'border-[#10B981]/60 bg-[#065F46]/35 text-[#6EE7B7] hover:bg-[#065F46]/50'
                  : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-border-accent)]'
            }`}
          >
            {micLocked ? (
              <>
                <Lock className="h-4 w-4 text-[#F87171]" />
                <span>المايك مغلق</span>
              </>
            ) : isMicEnabled ? (
              <>
                <Mic className="h-4 w-4" />
                <span>المايك مفتوح</span>
              </>
            ) : (
              <>
                <MicOff className="h-4 w-4 text-[#F87171]" />
                <span>كتم المايك</span>
              </>
            )}
          </button>

          {/* Camera Button */}
          <button
            type="button"
            onClick={onToggleCamera}
            disabled={isRequestingMedia}
            className={`flex items-center justify-center gap-2 rounded-2xl border py-2.5 text-xs font-extrabold transition ${
              isCamEnabled
                ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-bg)] text-[var(--theme-accent-soft)]'
                : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-border-accent)]'
            }`}
          >
            {isCamEnabled ? (
              <>
                <Video className="h-4 w-4" />
                <span>الكاميرا شغالة</span>
              </>
            ) : (
              <>
                <VideoOff className="h-4 w-4 text-[var(--theme-text-muted)]" />
                <span>فتح الكاميرا</span>
              </>
            )}
          </button>

          {/* Chat Drawer Toggle */}
          <button
            type="button"
            onClick={onToggleChat}
            className="relative flex items-center justify-center gap-2 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] py-2.5 text-xs font-extrabold text-[var(--theme-text)] transition hover:border-[var(--theme-border-accent)]"
          >
            <MessageSquare className="h-4 w-4 text-[var(--theme-accent)]" />
            <span>الشات</span>
            {unreadCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B91C1C] px-1.5 text-[10px] font-extrabold text-white shadow-sm">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

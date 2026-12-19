'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Lock, MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage, CommunicationPermissions } from '@/types/game';

interface ChatDrawerProps {
  open: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  currentPlayerId: string;
  permissions: CommunicationPermissions;
  onSendMessage: (text: string) => Promise<void>;
}

function formatTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function ChatDrawer({
  open,
  onClose,
  messages,
  currentPlayerId,
  permissions,
  onSendMessage,
}: ChatDrawerProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!permissions.canSendChat || !text.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      await onSendMessage(text);
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-stretch sm:justify-start"
      role="dialog"
      aria-modal="true"
      aria-label="محادثة الغرفة"
    >
      <div className="cartel-card flex h-[82dvh] w-full max-w-md flex-col rounded-t-3xl sm:h-dvh sm:rounded-none sm:rounded-l-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--theme-border)] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4.5 w-4.5 text-[var(--theme-accent)]" />
            <h2 className="text-sm font-extrabold text-[var(--theme-text)]">محادثة الغرفة</h2>
            <span className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-input-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--theme-text-muted)]">
              {messages.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-input-bg)] text-[var(--theme-text-muted)] transition hover:text-[var(--theme-text)]"
            aria-label="إغلاق الشات"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-xs text-[#7E8C9A]">
              <MessageSquare className="mb-2 h-8 w-8 opacity-40" />
              <p>لا توجد رسائل بعد. ابدأ الحوار عند فتح الدردشة!</p>
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.type !== 'user') {
                const bannerStyle =
                  msg.type === 'elimination'
                    ? 'border-[#B91C1C]/50 bg-[#351116]/85 text-[#FECACA]'
                    : msg.type === 'silence'
                      ? 'border-[#C9A24B]/55 bg-[#2A1F10]/90 text-[#FDE68A]'
                      : msg.type === 'win'
                        ? 'border-[#C9A24B] bg-gradient-to-l from-[#362912] to-[#1D1810] text-[#F7E3A6]'
                        : msg.type === 'alert'
                          ? 'border-[#274C6B]/60 bg-[#122230]/90 text-[#BAE6FD]'
                          : 'border-[#2B3948] bg-[#131A22]/90 text-[#D8D3C8]';

                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl border px-3 py-2 text-center text-xs font-bold leading-relaxed ${bannerStyle}`}
                  >
                    {msg.text}
                  </div>
                );
              }

              const isMe = msg.senderId === currentPlayerId;
              return (
                <div key={msg.id} className={`flex flex-col ${isMe ? 'items-start' : 'items-end'}`}>
                  <div className="mb-0.5 flex items-center gap-1.5 px-1 text-[10px] text-[var(--theme-text-muted)]">
                    <span className="font-bold text-[var(--theme-text)]">{msg.senderName}</span>
                    <span>{formatTime(msg.createdAt)}</span>
                  </div>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                      isMe ? 'theme-chat-me rounded-tr-sm' : 'theme-chat-other rounded-tl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Input / Strict Phase & Silence Lock */}
        <div className="border-t border-[var(--theme-border)] bg-[var(--theme-bg)]/95 p-3 safe-bottom">
          {error && (
            <div className="mb-2 rounded-lg border border-[#B91C1C]/50 bg-[#351115] px-2.5 py-1.5 text-[11px] font-bold text-[#FCA5A5]">
              {error}
            </div>
          )}

          {permissions.canSendChat ? (
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={400}
                placeholder="اكتب رسالتك هنا..."
                className="flex-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-xs text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 outline-none transition focus:border-[var(--theme-accent)]"
              />
              <button
                type="submit"
                disabled={!text.trim() || sending}
                className="theme-btn-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:brightness-110 disabled:opacity-45"
                aria-label="إرسال الرسالة"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-[#B91C1C]/45 bg-[#241115]/90 px-3 py-2.5 text-center text-xs font-bold text-[#FCA5A5]">
              <Lock className="h-4 w-4 shrink-0" />
              <span>{permissions.lockReason ?? 'المايك والشات مغلقان خارج وقت الحوار'}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Crown,
  MicOff,
  Skull,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import type { Player } from '@/types/game';

interface VideoTileProps {
  player: Player;
  isLocal: boolean;
  isHost: boolean;
  isSilenced: boolean;
  isSpeaking: boolean;
  isLocalMicOn: boolean;
  isLocalCamOn: boolean;
  stream: MediaStream | null;
  compact: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`;
  }
  return name.trim().slice(0, 2);
}

function VideoTile({
  player,
  isLocal,
  isHost,
  isSilenced,
  isSpeaking,
  isLocalMicOn,
  isLocalCamOn,
  stream,
  compact,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasLiveVideoTrack, setHasLiveVideoTrack] = useState(false);

  // Track live video availability without rejecting temporarily-muted remote Safari tracks
  useEffect(() => {
    if (!stream) {
      setHasLiveVideoTrack(false);
      return;
    }

    const evaluateVideo = () => {
      const videoTracks = stream.getVideoTracks();
      if (isLocal) {
        setHasLiveVideoTrack(
          isLocalCamOn && videoTracks.some((t) => t.readyState === 'live' && t.enabled)
        );
      } else {
        setHasLiveVideoTrack(videoTracks.some((t) => t.readyState === 'live' && t.enabled));
      }
    };

    evaluateVideo();

    const videoTracks = stream.getVideoTracks();
    videoTracks.forEach((t) => {
      t.addEventListener('mute', evaluateVideo);
      t.addEventListener('unmute', evaluateVideo);
      t.addEventListener('ended', evaluateVideo);
    });
    stream.addEventListener('addtrack', evaluateVideo);
    stream.addEventListener('removetrack', evaluateVideo);

    const interval = window.setInterval(evaluateVideo, 800);

    return () => {
      window.clearInterval(interval);
      videoTracks.forEach((t) => {
        t.removeEventListener('mute', evaluateVideo);
        t.removeEventListener('unmute', evaluateVideo);
        t.removeEventListener('ended', evaluateVideo);
      });
      stream.removeEventListener('addtrack', evaluateVideo);
      stream.removeEventListener('removetrack', evaluateVideo);
    };
  }, [isLocal, isLocalCamOn, stream]);

  // Smoothly switch between live video and avatar using Firestore isCameraOn + track readiness
  const showVideoFeed = isLocal
    ? isLocalCamOn && hasLiveVideoTrack
    : Boolean(player.isCameraOn) && hasLiveVideoTrack;

  // Bind srcObject to persistent <video> element and invoke play() for mobile Safari/Chrome reliability
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !stream) return;

    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }

    const tryPlay = () => {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => undefined);
      }
    };

    tryPlay();

    // Unlock autoplay on iOS Safari/Chrome after the user's next tap if initially blocked
    const handleGestureUnlock = () => {
      if (el.paused) {
        tryPlay();
      }
    };
    window.addEventListener('pointerdown', handleGestureUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleGestureUnlock);
    };
  }, [stream, showVideoFeed]);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-[var(--theme-bg-secondary)] transition-all ${
        compact ? 'h-28 w-28 shrink-0 sm:h-32 sm:w-32' : 'aspect-[4/3] w-full'
      } ${
        !player.isAlive
          ? 'border-[#475569]/40 opacity-65 grayscale-[45%]'
          : isSpeaking
            ? 'speaking-ring border-[var(--theme-accent)]'
            : isSilenced
              ? 'border-[#B91C1C]/70'
              : 'border-[var(--theme-border)]'
      }`}
    >
      {/* Persistent <video> element stays mounted whenever stream exists so remote audio plays
          uninterrupted and mobile Safari/Chrome displays remote video frames immediately. */}
      {stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          onLoadedMetadata={(e) => {
            void e.currentTarget.play().catch(() => undefined);
          }}
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            isLocal ? '-scale-x-100' : ''
          } ${showVideoFeed ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        />
      )}

      {/* Avatar Fallback Overlay when camera is off or stream not yet active */}
      {!showVideoFeed && (
        <div className="absolute inset-0 flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[var(--theme-surface-elevated)] to-[var(--theme-bg)] p-2">
          <div
            className={`flex items-center justify-center rounded-full border font-extrabold ${
              compact ? 'h-11 w-11 text-sm' : 'h-14 w-14 text-base'
            } ${
              !player.isAlive
                ? 'border-[#64748B]/40 bg-[#1E293B] text-[#94A3B8]'
                : isSilenced
                  ? 'border-[#B91C1C]/60 bg-[#3B1217] text-[#FCA5A5]'
                  : 'border-[var(--theme-border-accent)] bg-[var(--theme-bg-secondary)] text-[var(--theme-accent-soft)]'
            }`}
          >
            {player.isBot ? <Bot className={compact ? 'h-5 w-5' : 'h-6 w-6'} /> : getInitials(player.name)}
          </div>
          {!compact && (
            <span className="mt-1.5 flex items-center gap-1 text-[10px] text-[var(--theme-text-muted)]">
              {player.isBot ? (
                isSpeaking ? (
                  <span className="inline-flex items-center gap-1 font-bold text-[var(--theme-accent-soft)]">
                    <span className="inline-flex h-3 items-end gap-0.5" aria-hidden="true">
                      <span className="bot-wave-bar-1 h-full w-0.5 rounded-full bg-[#10B981]" />
                      <span className="bot-wave-bar-2 h-full w-0.5 rounded-full bg-[var(--theme-accent)]" />
                      <span className="bot-wave-bar-3 h-full w-0.5 rounded-full bg-[#10B981]" />
                    </span>
                    يتحدث الآن…
                  </span>
                ) : (
                  <>
                    <Bot className="h-3 w-3 text-[var(--theme-accent)]" />
                    بوت ذكي
                  </>
                )
              ) : (
                <>
                  <VideoOff className="h-3 w-3" />
                  الكاميرا مغلقة
                </>
              )}
            </span>
          )}
        </div>
      )}

      {/* Top Status Badges */}
      <div className="pointer-events-none absolute inset-x-1.5 top-1.5 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          {isHost && (
            <span
              className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--theme-bg)]/85 text-[var(--theme-accent-soft)] backdrop-blur-sm"
              title="المضيف"
            >
              <Crown className="h-3 w-3" />
            </span>
          )}
          {!player.isAlive ? (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#7F1D1D]/90 px-1.5 py-0.5 text-[9px] font-extrabold text-[#FECACA]">
              <Skull className="h-2.5 w-2.5" />
              مُقصى
            </span>
          ) : isSilenced ? (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#B91C1C]/90 px-1.5 py-0.5 text-[9px] font-extrabold text-[#F4EFE6]">
              <MicOff className="h-2.5 w-2.5" />
              مُسكت
            </span>
          ) : (
            <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_6px_#10B981]" title="حي" />
          )}
        </div>

        {/* Local Mic / Speaking / Bot indicator */}
        {player.isBot && isSpeaking ? (
          <span
            className="inline-flex items-center gap-1 rounded-md bg-[#10B981] px-1.5 py-0.5 text-[9px] font-extrabold text-[#052E16] shadow-sm"
            title="البوت يتحدث الآن"
          >
            <span className="inline-flex h-2.5 items-end gap-0.5" aria-hidden="true">
              <span className="bot-wave-bar-1 h-full w-0.5 rounded-full bg-[#052E16]" />
              <span className="bot-wave-bar-2 h-full w-0.5 rounded-full bg-[#052E16]" />
              <span className="bot-wave-bar-3 h-full w-0.5 rounded-full bg-[#052E16]" />
            </span>
            <span>يتحدث</span>
          </span>
        ) : player.isBot ? (
          <span className="inline-flex items-center gap-0.5 rounded-md border border-[var(--theme-border-accent)] bg-[var(--theme-bg)]/85 px-1.5 py-0.5 text-[9px] font-extrabold text-[var(--theme-accent-soft)]">
            <Bot className="h-2.5 w-2.5" />
            بوت
          </span>
        ) : isSpeaking ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#10B981]/90 text-[#0E1318]">
            <Volume2 className="h-3 w-3" />
          </span>
        ) : isLocal && !isLocalMicOn ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--theme-bg)]/85 text-[#F87171]">
            <MicOff className="h-3 w-3" />
          </span>
        ) : null}
      </div>

      {/* Bottom Name Overlay — adapts cleanly to both live video and Pearl White light mode avatars */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 px-2 pb-1.5 pt-4 ${
          showVideoFeed
            ? 'bg-gradient-to-t from-black/85 via-black/55 to-transparent text-white'
            : 'bg-gradient-to-t from-[var(--theme-bg-secondary)]/95 via-[var(--theme-bg-secondary)]/75 to-transparent text-[var(--theme-text)]'
        }`}
      >
        <div className="truncate text-[11px] font-bold">
          {player.name}
          {isLocal && (
            <span
              className={`mr-1 text-[10px] font-semibold ${
                showVideoFeed ? 'text-amber-300' : 'text-[var(--theme-accent-soft)]'
              }`}
            >
              (أنت)
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

interface VideoGridProps {
  players: Player[];
  hostId: string;
  currentPlayerId: string;
  silencedPlayerId: string | null;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  speakingMap: Record<string, boolean>;
  isLocalMicOn: boolean;
  isLocalCamOn: boolean;
}

export function VideoGrid({
  players,
  hostId,
  currentPlayerId,
  silencedPlayerId,
  localStream,
  remoteStreams,
  speakingMap,
  isLocalMicOn,
  isLocalCamOn,
}: VideoGridProps) {
  const [expanded, setExpanded] = useState(false);

  const ordered = [...players].sort((a, b) => {
    if (a.id === currentPlayerId) return -1;
    if (b.id === currentPlayerId) return 1;
    if (a.isAlive !== b.isAlive) return a.isAlive ? -1 : 1;
    return a.joinedAt - b.joinedAt;
  });

  return (
    <section className="cartel-card rounded-2xl p-2.5">
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--theme-text)]">
          <Video className="h-3.5 w-3.5 text-[var(--theme-accent)]" />
          <span>البث المباشر ({players.length})</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-input-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--theme-accent-soft)] transition hover:border-[var(--theme-border-accent)]"
        >
          {expanded ? (
            <>
              <span>شريط مضغوط</span>
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              <span>توسيع الشبكة</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      {expanded ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
          {ordered.map((player) => (
            <VideoTile
              key={player.id}
              player={player}
              isLocal={player.id === currentPlayerId}
              isHost={player.id === hostId}
              isSilenced={silencedPlayerId === player.id}
              isSpeaking={Boolean(speakingMap[player.id])}
              isLocalMicOn={isLocalMicOn}
              isLocalCamOn={isLocalCamOn}
              stream={
                player.id === currentPlayerId
                  ? localStream
                  : (remoteStreams[player.id] ?? null)
              }
              compact={false}
            />
          ))}
        </div>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {ordered.map((player) => (
            <VideoTile
              key={player.id}
              player={player}
              isLocal={player.id === currentPlayerId}
              isHost={player.id === hostId}
              isSilenced={silencedPlayerId === player.id}
              isSpeaking={Boolean(speakingMap[player.id])}
              isLocalMicOn={isLocalMicOn}
              isLocalCamOn={isLocalCamOn}
              stream={
                player.id === currentPlayerId
                  ? localStream
                  : (remoteStreams[player.id] ?? null)
              }
              compact
            />
          ))}
        </div>
      )}
    </section>
  );
}

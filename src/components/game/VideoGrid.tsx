'use client';

import { useEffect, useRef, useState } from 'react';
import {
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [hasLiveVideo, setHasLiveVideo] = useState(false);

  useEffect(() => {
    if (!stream) {
      setHasLiveVideo(false);
      return;
    }

    const evaluateVideo = () => {
      if (isLocal) {
        setHasLiveVideo(
          isLocalCamOn &&
            stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)
        );
      } else {
        setHasLiveVideo(
          stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled && !t.muted)
        );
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

    const interval = window.setInterval(evaluateVideo, 1000);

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

  useEffect(() => {
    if (videoRef.current && stream) {
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream;
      }
    }
    if (!isLocal && audioRef.current && stream) {
      if (audioRef.current.srcObject !== stream) {
        audioRef.current.srcObject = stream;
      }
    }
  }, [isLocal, stream, hasLiveVideo]);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-[#131A22] transition-all ${
        compact ? 'h-28 w-28 shrink-0 sm:h-32 sm:w-32' : 'aspect-[4/3] w-full'
      } ${
        !player.isAlive
          ? 'border-[#475569]/40 opacity-65 grayscale-[45%]'
          : isSpeaking
            ? 'speaking-ring border-[#C9A24B]'
            : isSilenced
              ? 'border-[#B91C1C]/70'
              : 'border-[#2B3948]'
      }`}
    >
      {/* Hidden audio element for remote peers so voice always plays even with camera off */}
      {!isLocal && stream && <audio ref={audioRef} autoPlay playsInline />}

      {hasLiveVideo && stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover ${isLocal ? '-scale-x-100' : ''}`}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#1B2634] to-[#0F151D] p-2">
          <div
            className={`flex items-center justify-center rounded-full border font-extrabold ${
              compact ? 'h-11 w-11 text-sm' : 'h-14 w-14 text-base'
            } ${
              !player.isAlive
                ? 'border-[#64748B]/40 bg-[#1E293B] text-[#94A3B8]'
                : isSilenced
                  ? 'border-[#B91C1C]/60 bg-[#3B1217] text-[#FCA5A5]'
                  : 'border-[#C9A24B]/45 bg-[#131A22] text-[#E5C878]'
            }`}
          >
            {getInitials(player.name)}
          </div>
          {!compact && (
            <span className="mt-1.5 flex items-center gap-1 text-[10px] text-[#7D8A99]">
              <VideoOff className="h-3 w-3" />
              الكاميرا مغلقة
            </span>
          )}
        </div>
      )}

      {/* Top Status Badges */}
      <div className="pointer-events-none absolute inset-x-1.5 top-1.5 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          {isHost && (
            <span
              className="flex h-5 w-5 items-center justify-center rounded-md bg-[#0E1318]/85 text-[#E5C878] backdrop-blur-sm"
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

        {/* Local Mic / Speaking indicator */}
        {isSpeaking ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#10B981]/90 text-[#0E1318]">
            <Volume2 className="h-3 w-3" />
          </span>
        ) : isLocal && !isLocalMicOn ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#0E1318]/85 text-[#F87171]">
            <MicOff className="h-3 w-3" />
          </span>
        ) : null}
      </div>

      {/* Bottom Name Overlay */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090D11]/95 via-[#090D11]/70 to-transparent px-2 pb-1.5 pt-4">
        <div className="truncate text-[11px] font-bold text-[#F4EFE6]">
          {player.name}
          {isLocal && <span className="mr-1 text-[10px] font-semibold text-[#C9A24B]">(أنت)</span>}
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

  // Put local player first, then living players, then eliminated
  const ordered = [...players].sort((a, b) => {
    if (a.id === currentPlayerId) return -1;
    if (b.id === currentPlayerId) return 1;
    if (a.isAlive !== b.isAlive) return a.isAlive ? -1 : 1;
    return a.joinedAt - b.joinedAt;
  });

  return (
    <section className="cartel-card rounded-2xl p-2.5">
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#D8D3C8]">
          <Video className="h-3.5 w-3.5 text-[#C9A24B]" />
          <span>البث المباشر ({players.length})</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#2B3948] bg-[#0E1318] px-2.5 py-1 text-[11px] font-bold text-[#C9A24B] transition hover:border-[#C9A24B]/50"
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

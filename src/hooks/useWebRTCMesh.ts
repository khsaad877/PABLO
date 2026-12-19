'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { getDb, isFirebaseConfigured } from '@/lib/firebase';
import { normalizeRoomCode } from '@/lib/gameEngine';
import { updatePlayerCameraState } from '@/lib/roomService';
import type { WebRTCSignal } from '@/types/game';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 4,
};

interface UseWebRTCMeshParams {
  roomCode: string;
  playerId: string | null;
  peerIds: string[];
  canUseMic: boolean;
}

export interface WebRTCMeshState {
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  isMicEnabled: boolean;
  isCamEnabled: boolean;
  speakingMap: Record<string, boolean>;
  mediaNotice: string | null;
  isRequestingMedia: boolean;
  toggleMic: () => Promise<void>;
  toggleCamera: () => Promise<void>;
  dismissMediaNotice: () => void;
}

interface PeerEntry {
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingCandidates: RTCIceCandidateInit[];
}

export function useWebRTCMesh({
  roomCode,
  playerId,
  peerIds,
  canUseMic,
}: UseWebRTCMeshParams): WebRTCMeshState {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const [isCamEnabled, setIsCamEnabled] = useState(false);
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [isRequestingMedia, setIsRequestingMedia] = useState(false);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const remoteTrackMapRef = useRef<Map<string, Map<string, MediaStreamTrack>>>(new Map());
  const canUseMicRef = useRef<boolean>(canUseMic);
  const joinTimestampRef = useRef<number>(Date.now());
  const processedSignalsRef = useRef<Set<string>>(new Set());
  const audioContextRef = useRef<AudioContext | null>(null);
  const analysersRef = useRef<
    Map<string, { analyser: AnalyserNode; source: MediaStreamAudioSourceNode; streamId: string }>
  >(new Map());

  canUseMicRef.current = canUseMic;
  const normalizedCode = normalizeRoomCode(roomCode);

  const sendSignal = useCallback(
    async (
      to: string,
      type: WebRTCSignal['type'],
      payload?: WebRTCSignal['payload']
    ): Promise<void> => {
      if (!playerId || !normalizedCode || !isFirebaseConfigured()) return;
      try {
        const signalsCol = collection(getDb(), 'rooms', normalizedCode, 'signals');
        await addDoc(signalsCol, {
          from: playerId,
          to,
          type,
          ...(payload ? { payload } : {}),
          createdAt: Date.now(),
        });
      } catch {
        // Swallow transient network signal errors gracefully
      }
    },
    [normalizedCode, playerId]
  );

  const syncRemoteStreamState = useCallback((remoteId: string) => {
    const trackMap = remoteTrackMapRef.current.get(remoteId);
    if (!trackMap || trackMap.size === 0) return;

    // Keep live tracks; keep at most the newest track per kind so replaced tracks never conflict
    const latestByKind = new Map<string, MediaStreamTrack>();
    trackMap.forEach((track) => {
      if (track.readyState === 'live') {
        latestByKind.set(track.kind, track);
      }
    });

    const tracks = Array.from(latestByKind.values());
    if (tracks.length === 0) return;

    const freshStream = new MediaStream(tracks);
    setRemoteStreams((prev) => ({
      ...prev,
      [remoteId]: freshStream,
    }));
  }, []);

  const renegotiatePeer = useCallback(
    async (remoteId: string, entry: PeerEntry) => {
      if (!playerId) return;
      const { pc } = entry;
      if (entry.makingOffer || pc.signalingState !== 'stable') return;
      try {
        entry.makingOffer = true;
        const offer = await pc.createOffer();
        if (pc.signalingState !== 'stable') return;
        await pc.setLocalDescription(offer);
        if (pc.localDescription) {
          await sendSignal(remoteId, 'offer', {
            sdp: pc.localDescription.sdp,
            sdpType: pc.localDescription.type,
          });
        }
      } catch {
        // Ignore transient negotiation race
      } finally {
        entry.makingOffer = false;
      }
    },
    [playerId, sendSignal]
  );

  /**
   * Ensures a peer connection has local audio/video tracks attached using replaceTrack
   * on existing transceivers whenever possible, or addTrack + renegotiation when needed.
   */
  const attachLocalTracksToPeer = useCallback(
    async (
      remoteId: string,
      entry: PeerEntry,
      options: { ensureBothTransceivers?: boolean; forceRenegotiate?: boolean } = {}
    ) => {
      const { pc } = entry;
      const stream = localStreamRef.current;
      let needsRenegotiation = Boolean(options.forceRenegotiate);

      const attachKind = async (kind: 'audio' | 'video') => {
        const localTrack = stream?.getTracks().find((t) => t.kind === kind && t.readyState === 'live') ?? null;
        const transceiver = pc.getTransceivers().find(
          (t) =>
            t.sender.track?.kind === kind ||
            t.receiver.track?.kind === kind
        );

        if (transceiver) {
          const hadNoTrack = transceiver.sender.track === null;
          if (transceiver.direction !== 'sendrecv') {
            transceiver.direction = 'sendrecv';
            needsRenegotiation = true;
          }
          if (localTrack && transceiver.sender.track?.id !== localTrack.id) {
            await transceiver.sender.replaceTrack(localTrack).catch(() => undefined);
            // Trigger renegotiation when transitioning a null sender to a real track for Safari/Chrome reliability
            if (hadNoTrack) {
              needsRenegotiation = true;
            }
          }
        } else if (localTrack && stream) {
          try {
            pc.addTrack(localTrack, stream);
            needsRenegotiation = true;
          } catch {
            // Already attached
          }
        } else if (options.ensureBothTransceivers) {
          try {
            pc.addTransceiver(kind, { direction: 'sendrecv' });
            needsRenegotiation = true;
          } catch {
            // Fallback for older browsers
          }
        }
      };

      await attachKind('audio');
      await attachKind('video');

      if (needsRenegotiation && pc.signalingState === 'stable' && pc.remoteDescription) {
        await renegotiatePeer(remoteId, entry);
      }
    },
    [renegotiatePeer]
  );

  const closePeer = useCallback((remoteId: string) => {
    const entry = peersRef.current.get(remoteId);
    if (entry) {
      try {
        entry.pc.onicecandidate = null;
        entry.pc.ontrack = null;
        entry.pc.onnegotiationneeded = null;
        entry.pc.onconnectionstatechange = null;
        entry.pc.close();
      } catch {
        // Ignore close errors
      }
      peersRef.current.delete(remoteId);
    }

    remoteTrackMapRef.current.delete(remoteId);

    setRemoteStreams((prev) => {
      if (!(remoteId in prev)) return prev;
      const next = { ...prev };
      delete next[remoteId];
      return next;
    });

    const analyserEntry = analysersRef.current.get(remoteId);
    if (analyserEntry) {
      try {
        analyserEntry.source.disconnect();
      } catch {
        // Ignore
      }
      analysersRef.current.delete(remoteId);
    }
  }, []);

  const getOrCreatePeer = useCallback(
    (remoteId: string, isInitiator: boolean): PeerEntry => {
      const existing = peersRef.current.get(remoteId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      const entry: PeerEntry = {
        pc,
        makingOffer: false,
        ignoreOffer: false,
        pendingCandidates: [],
      };
      peersRef.current.set(remoteId, entry);

      // Offerer pre-allocates BOTH audio & video sendrecv transceivers so late camera toggling works cleanly.
      // Answerer waits until setRemoteDescription(offer) before attaching tracks so m-lines stay 1:1.
      if (isInitiator) {
        const stream = localStreamRef.current;
        const audioTrack = stream?.getAudioTracks().find((t) => t.readyState === 'live') ?? null;
        const videoTrack = stream?.getVideoTracks().find((t) => t.readyState === 'live') ?? null;

        try {
          if (audioTrack && stream) {
            pc.addTrack(audioTrack, stream);
          } else {
            pc.addTransceiver('audio', { direction: 'sendrecv' });
          }

          if (videoTrack && stream) {
            pc.addTrack(videoTrack, stream);
          } else {
            pc.addTransceiver('video', { direction: 'sendrecv' });
          }
        } catch {
          // Ignore transceiver fallback
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal(remoteId, 'ice-candidate', {
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        let trackMap = remoteTrackMapRef.current.get(remoteId);
        if (!trackMap) {
          trackMap = new Map<string, MediaStreamTrack>();
          remoteTrackMapRef.current.set(remoteId, trackMap);
        }

        const incomingTracks =
          event.streams[0]?.getTracks().length
            ? [...event.streams[0].getTracks(), event.track]
            : [event.track];

        for (const track of incomingTracks) {
          trackMap.set(track.id, track);
          // Mobile Safari often unmutes remote video tracks slightly after ontrack fires
          track.onunmute = () => {
            syncRemoteStreamState(remoteId);
          };
          track.onended = () => {
            trackMap?.delete(track.id);
            syncRemoteStreamState(remoteId);
          };
        }

        syncRemoteStreamState(remoteId);
      };

      pc.onnegotiationneeded = () => {
        if (pc.remoteDescription) {
          void renegotiatePeer(remoteId, entry);
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeer(remoteId);
        }
      };

      return entry;
    },
    [closePeer, renegotiatePeer, sendSignal, syncRemoteStreamState]
  );

  // CRITICAL: Strict hardware-level force-mute whenever mic is locked by phase, silence, or elimination
  useEffect(() => {
    const stream = localStreamRef.current;
    if (!canUseMic) {
      if (stream) {
        stream.getAudioTracks().forEach((track) => {
          track.enabled = false;
        });
      }
      setIsMicEnabled(false);
    }
  }, [canUseMic]);

  // Acquire initial audio track softly on mount (muted if phase locked); never crash on denial
  useEffect(() => {
    if (!playerId || !normalizedCode) return;
    let cancelled = false;

    async function initSoftAudio() {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setMediaNotice('متصفحك لا يدعم المكالمات الصوتية أو الفيديو — يمكنك اللعب عبر الشات فقط.');
        return;
      }

      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });

        if (cancelled) {
          audioStream.getTracks().forEach((t) => t.stop());
          return;
        }

        const allowNow = canUseMicRef.current;
        audioStream.getAudioTracks().forEach((t) => {
          t.enabled = allowNow;
        });

        if (localStreamRef.current) {
          audioStream.getAudioTracks().forEach((t) => localStreamRef.current?.addTrack(t));
          setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
        } else {
          localStreamRef.current = audioStream;
          setLocalStream(audioStream);
        }
        setIsMicEnabled(allowNow);

        // Attach audio track to any peer connections already established
        peersRef.current.forEach((entry, remoteId) => {
          void attachLocalTracksToPeer(remoteId, entry);
        });
      } catch {
        if (!cancelled) {
          setMediaNotice(
            'لم يتم منح إذن المايكروفون — يمكنك الاستماع للآخرين وتفعيل المايك أو الكاميرا لاحقاً من الشريط السفلي.'
          );
        }
      }
    }

    void initSoftAudio();

    return () => {
      cancelled = true;
    };
  }, [attachLocalTracksToPeer, normalizedCode, playerId]);

  // Firestore WebRTC Signaling Listener + Join Announcement + Full Cleanup
  useEffect(() => {
    if (!playerId || !normalizedCode || !isFirebaseConfigured()) return;

    const peersMap = peersRef.current;
    joinTimestampRef.current = Date.now();
    processedSignalsRef.current.clear();

    const signalsCol = collection(getDb(), 'rooms', normalizedCode, 'signals');
    const q = query(signalsCol, where('to', 'in', [playerId, 'ALL']));

    const flushPendingCandidates = async (entry: PeerEntry) => {
      if (!entry.pc.remoteDescription || entry.pendingCandidates.length === 0) return;
      const queued = [...entry.pendingCandidates];
      entry.pendingCandidates = [];
      for (const candidate of queued) {
        await entry.pc.addIceCandidate(candidate).catch(() => undefined);
      }
    };

    const unsub = onSnapshot(
      q,
      (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const signalId = change.doc.id;
          if (processedSignalsRef.current.has(signalId)) return;
          processedSignalsRef.current.add(signalId);

          const signal = change.doc.data() as Omit<WebRTCSignal, 'id'>;
          if (signal.from === playerId) return;

          // Ignore stale signals from before we joined
          if (signal.createdAt < joinTimestampRef.current - 6000) {
            if (signal.to === playerId) {
              void deleteDoc(doc(signalsCol, signalId)).catch(() => undefined);
            }
            return;
          }

          void (async () => {
            try {
              if (signal.type === 'leave') {
                closePeer(signal.from);
              } else if (signal.type === 'join') {
                // Deterministic offerer: lexicographically larger playerId initiates offer
                if (playerId > signal.from) {
                  // Recreate stale/disconnected peer if the remote refreshed the page
                  const existing = peersRef.current.get(signal.from);
                  if (existing) {
                    closePeer(signal.from);
                  }
                  const entry = getOrCreatePeer(signal.from, true);
                  await renegotiatePeer(signal.from, entry);
                }
              } else if (signal.type === 'offer' && signal.payload?.sdp) {
                const entry = getOrCreatePeer(signal.from, false);
                const isPolite = playerId < signal.from;
                const offerCollision =
                  entry.makingOffer || entry.pc.signalingState !== 'stable';

                entry.ignoreOffer = !isPolite && offerCollision;
                if (entry.ignoreOffer) return;

                if (offerCollision) {
                  await Promise.all([
                    entry.pc.setLocalDescription({ type: 'rollback' }),
                    entry.pc.setRemoteDescription({
                      type: signal.payload.sdpType ?? 'offer',
                      sdp: signal.payload.sdp,
                    }),
                  ]);
                } else {
                  await entry.pc.setRemoteDescription({
                    type: signal.payload.sdpType ?? 'offer',
                    sdp: signal.payload.sdp,
                  });
                }

                // Attach local tracks onto the newly matched transceivers (without triggering extra offer)
                await attachLocalTracksToPeer(signal.from, entry, {
                  ensureBothTransceivers: false,
                  forceRenegotiate: false,
                });

                await flushPendingCandidates(entry);

                const answer = await entry.pc.createAnswer();
                await entry.pc.setLocalDescription(answer);
                if (entry.pc.localDescription) {
                  await sendSignal(signal.from, 'answer', {
                    sdp: entry.pc.localDescription.sdp,
                    sdpType: entry.pc.localDescription.type,
                  });
                }
              } else if (signal.type === 'answer' && signal.payload?.sdp) {
                const entry = peersRef.current.get(signal.from);
                if (!entry) return;
                if (entry.pc.signalingState === 'have-local-offer') {
                  await entry.pc.setRemoteDescription({
                    type: signal.payload.sdpType ?? 'answer',
                    sdp: signal.payload.sdp,
                  });
                  await flushPendingCandidates(entry);
                }
              } else if (signal.type === 'ice-candidate' && signal.payload?.candidate) {
                const entry = getOrCreatePeer(signal.from, false);
                if (entry.ignoreOffer) return;
                if (entry.pc.remoteDescription && entry.pc.remoteDescription.type) {
                  await entry.pc.addIceCandidate(signal.payload.candidate).catch(() => undefined);
                } else {
                  entry.pendingCandidates.push(signal.payload.candidate);
                }
              }
            } catch {
              // Ignore transient WebRTC state mismatches
            } finally {
              if (signal.to === playerId) {
                void deleteDoc(doc(signalsCol, signalId)).catch(() => undefined);
              }
            }
          })();
        });
      },
      () => {
        // Ignore transient Firestore listener error
      }
    );

    // Announce our presence so peers connect
    void sendSignal('ALL', 'join');

    return () => {
      unsub();
      void sendSignal('ALL', 'leave');
      void updatePlayerCameraState(normalizedCode, playerId, false);

      Array.from(peersMap.keys()).forEach((remoteId) => {
        closePeer(remoteId);
      });

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
      setLocalStream(null);
      setRemoteStreams({});
      setIsMicEnabled(false);
      setIsCamEnabled(false);
    };
  }, [attachLocalTracksToPeer, closePeer, getOrCreatePeer, normalizedCode, playerId, renegotiatePeer, sendSignal]);

  // Synchronize peer connections with active room roster
  useEffect(() => {
    if (!playerId || !normalizedCode) return;
    const remoteSet = new Set(peerIds.filter((id) => id !== playerId));

    // Close connections for departed players
    Array.from(peersRef.current.keys()).forEach((existingId) => {
      if (!remoteSet.has(existingId)) {
        closePeer(existingId);
      }
    });

    // Establish connections with current peers (larger ID initiates offer)
    remoteSet.forEach((remoteId) => {
      if (playerId > remoteId && !peersRef.current.has(remoteId)) {
        const entry = getOrCreatePeer(remoteId, true);
        void renegotiatePeer(remoteId, entry);
      }
    });
  }, [closePeer, getOrCreatePeer, normalizedCode, peerIds, playerId, renegotiatePeer]);

  // Active Speaker Detection via Web Audio API for both local and remote audio streams
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ensureAnalyser = (id: string, stream: MediaStream | null) => {
      if (!stream || stream.getAudioTracks().length === 0) return;
      const existing = analysersRef.current.get(id);
      if (existing && existing.streamId === stream.id) return;

      if (existing) {
        try {
          existing.source.disconnect();
        } catch {
          // Ignore
        }
        analysersRef.current.delete(id);
      }

      try {
        if (!audioContextRef.current) {
          audioContextRef.current = new AudioCtx();
        }
        const ctx = audioContextRef.current;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.6;
        source.connect(analyser);
        analysersRef.current.set(id, { analyser, source, streamId: stream.id });
      } catch {
        // AudioContext might be blocked until user gesture; fail gracefully
      }
    };

    if (playerId && localStream) {
      ensureAnalyser(playerId, localStream);
    }
    for (const [remoteId, stream] of Object.entries(remoteStreams)) {
      ensureAnalyser(remoteId, stream);
    }

    const buffer = new Uint8Array(128);
    const interval = window.setInterval(() => {
      const nextMap: Record<string, boolean> = {};
      analysersRef.current.forEach(({ analyser }, id) => {
        if (
          id === playerId &&
          (!canUseMicRef.current ||
            !localStreamRef.current?.getAudioTracks().some((t) => t.enabled))
        ) {
          nextMap[id] = false;
          return;
        }
        analyser.getByteTimeDomainData(buffer);
        let sumSq = 0;
        for (let i = 0; i < buffer.length; i++) {
          const centered = (buffer[i] - 128) / 128;
          sumSq += centered * centered;
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        nextMap[id] = rms > 0.035;
      });

      setSpeakingMap((prev) => {
        const keys = new Set([...Object.keys(prev), ...Object.keys(nextMap)]);
        let changed = false;
        for (const k of keys) {
          if (Boolean(prev[k]) !== Boolean(nextMap[k])) {
            changed = true;
            break;
          }
        }
        return changed ? nextMap : prev;
      });
    }, 180);

    return () => {
      window.clearInterval(interval);
    };
  }, [localStream, playerId, remoteStreams]);

  // Cleanup AudioContext on unmount
  useEffect(() => {
    const analysersMap = analysersRef.current;
    return () => {
      analysersMap.forEach(({ source }) => {
        try {
          source.disconnect();
        } catch {
          // Ignore
        }
      });
      analysersMap.clear();
      if (audioContextRef.current) {
        void audioContextRef.current.close().catch(() => undefined);
        audioContextRef.current = null;
      }
    };
  }, []);

  const toggleMic = useCallback(async () => {
    if (!canUseMicRef.current) {
      setIsMicEnabled(false);
      return;
    }

    if (audioContextRef.current?.state === 'suspended') {
      void audioContextRef.current.resume().catch(() => undefined);
    }

    const stream = localStreamRef.current;
    const liveAudioTracks = stream?.getAudioTracks().filter((t) => t.readyState === 'live') ?? [];
    if (liveAudioTracks.length > 0) {
      const nextState = !liveAudioTracks[0].enabled;
      liveAudioTracks.forEach((t) => {
        t.enabled = nextState;
      });
      setIsMicEnabled(nextState);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMediaNotice('جهازك لا يدعم الوصول للمايكروفون.');
      return;
    }

    setIsRequestingMedia(true);
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });

      const audioTrack = audioStream.getAudioTracks()[0];
      if (!audioTrack) return;

      const allowNow = canUseMicRef.current;
      audioTrack.enabled = allowNow;
      setIsMicEnabled(allowNow);

      if (localStreamRef.current) {
        localStreamRef.current.addTrack(audioTrack);
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      } else {
        localStreamRef.current = audioStream;
        setLocalStream(audioStream);
      }

      setMediaNotice(null);
      peersRef.current.forEach((entry, remoteId) => {
        void attachLocalTracksToPeer(remoteId, entry);
      });
    } catch {
      setMediaNotice('تم رفض إذن المايكروفون. فعّل الإذن من إعدادات المتصفح للتحدث.');
    } finally {
      setIsRequestingMedia(false);
    }
  }, [attachLocalTracksToPeer]);

  const toggleCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    const liveVideoTracks = stream?.getVideoTracks().filter((t) => t.readyState === 'live') ?? [];

    if (liveVideoTracks.length > 0) {
      const nextState = !liveVideoTracks[0].enabled;
      liveVideoTracks.forEach((t) => {
        t.enabled = nextState;
      });
      setIsCamEnabled(nextState);

      if (playerId && normalizedCode) {
        void updatePlayerCameraState(normalizedCode, playerId, nextState);
      }

      // If turning camera back ON, ensure all connected peers have the track attached cleanly
      if (nextState) {
        peersRef.current.forEach((entry, remoteId) => {
          void attachLocalTracksToPeer(remoteId, entry);
        });
      }
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMediaNotice('جهازك لا يدعم الوصول للكاميرا.');
      return;
    }

    setIsRequestingMedia(true);
    try {
      const videoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 480 },
          height: { ideal: 360 },
          frameRate: { ideal: 20, max: 24 },
        },
        audio: false,
      });

      const videoTrack = videoStream.getVideoTracks()[0];
      if (!videoTrack) return;
      videoTrack.enabled = true;

      if (localStreamRef.current) {
        // Remove any old ended video tracks before adding the new one
        localStreamRef.current
          .getVideoTracks()
          .filter((t) => t.readyState === 'ended')
          .forEach((t) => localStreamRef.current?.removeTrack(t));
        localStreamRef.current.addTrack(videoTrack);
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      } else {
        localStreamRef.current = videoStream;
        setLocalStream(videoStream);
      }

      setIsCamEnabled(true);
      setMediaNotice(null);

      if (playerId && normalizedCode) {
        void updatePlayerCameraState(normalizedCode, playerId, true);
      }

      // Publish the new video track to all connected peers via replaceTrack + safe renegotiation
      peersRef.current.forEach((entry, remoteId) => {
        void attachLocalTracksToPeer(remoteId, entry, { forceRenegotiate: true });
      });
    } catch {
      setMediaNotice('لم يتم السماح بالوصول للكاميرا — ستظهر صورتك الرمزية للآخرين بدلاً من الفيديو.');
    } finally {
      setIsRequestingMedia(false);
    }
  }, [attachLocalTracksToPeer, normalizedCode, playerId]);

  const dismissMediaNotice = useCallback(() => setMediaNotice(null), []);

  return {
    localStream,
    remoteStreams,
    isMicEnabled: canUseMic && isMicEnabled,
    isCamEnabled,
    speakingMap,
    mediaNotice,
    isRequestingMedia,
    toggleMic,
    toggleCamera,
    dismissMediaNotice,
  };
}

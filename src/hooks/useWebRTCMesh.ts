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
import type { WebRTCSignal } from '@/types/game';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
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
  const canUseMicRef = useRef<boolean>(canUseMic);
  const peerIdsRef = useRef<string[]>(peerIds);
  const joinTimestampRef = useRef<number>(Date.now());
  const processedSignalsRef = useRef<Set<string>>(new Set());
  const audioContextRef = useRef<AudioContext | null>(null);
  const analysersRef = useRef<
    Map<string, { analyser: AnalyserNode; source: MediaStreamAudioSourceNode; streamId: string }>
  >(new Map());

  canUseMicRef.current = canUseMic;
  peerIdsRef.current = peerIds;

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

  const attachLocalTracksToPeer = useCallback((pc: RTCPeerConnection) => {
    const stream = localStreamRef.current;
    if (!stream) return;

    const transceivers = pc.getTransceivers();
    for (const track of stream.getTracks()) {
      const alreadyAttached = pc.getSenders().some((s) => s.track?.id === track.id);
      if (alreadyAttached) continue;

      const reusableTransceiver = transceivers.find(
        (t) => t.sender.track === null && t.receiver.track?.kind === track.kind
      );

      if (reusableTransceiver) {
        if (reusableTransceiver.direction === 'recvonly') {
          reusableTransceiver.direction = 'sendrecv';
        }
        void reusableTransceiver.sender.replaceTrack(track).catch(() => undefined);
      } else {
        try {
          pc.addTrack(track, stream);
        } catch {
          // Track may already be attached
        }
      }
    }
  }, []);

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
    (remoteId: string): PeerEntry => {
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

      // Attach any existing local tracks, or ensure recvonly transceivers so view-only users still hear/see everyone
      const stream = localStreamRef.current;
      if (stream && stream.getTracks().length > 0) {
        attachLocalTracksToPeer(pc);
      } else {
        try {
          pc.addTransceiver('audio', { direction: 'recvonly' });
          pc.addTransceiver('video', { direction: 'recvonly' });
        } catch {
          // Older browser fallback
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
        const incomingStream = event.streams[0] ?? new MediaStream([event.track]);
        setRemoteStreams((prev) => {
          const current = prev[remoteId];
          if (current && current.id === incomingStream.id) {
            // Trigger fresh reference if tracks changed
            const cloned = new MediaStream(current.getTracks());
            if (!cloned.getTracks().some((t) => t.id === event.track.id)) {
              cloned.addTrack(event.track);
            }
            return { ...prev, [remoteId]: cloned };
          }
          return { ...prev, [remoteId]: incomingStream };
        });
      };

      pc.onnegotiationneeded = async () => {
        if (!playerId) return;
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
          // Ignore negotiation race errors
        } finally {
          entry.makingOffer = false;
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeer(remoteId);
        }
      };

      return entry;
    },
    [attachLocalTracksToPeer, closePeer, playerId, sendSignal]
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

        // Start muted unless permitted AND user wants mic (start muted by default in locked phases; open in lobby)
        const allowNow = canUseMicRef.current;
        audioStream.getAudioTracks().forEach((t) => {
          t.enabled = allowNow;
        });

        localStreamRef.current = audioStream;
        setLocalStream(audioStream);
        setIsMicEnabled(allowNow);

        // Attach tracks to any existing peer connections
        peersRef.current.forEach((entry) => {
          attachLocalTracksToPeer(entry.pc);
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

          // Skip old stale signals from before we joined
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
                  const entry = getOrCreatePeer(signal.from);
                  attachLocalTracksToPeer(entry.pc);
                  if (entry.pc.signalingState === 'stable' && !entry.makingOffer) {
                    entry.makingOffer = true;
                    try {
                      const offer = await entry.pc.createOffer();
                      await entry.pc.setLocalDescription(offer);
                      if (entry.pc.localDescription) {
                        await sendSignal(signal.from, 'offer', {
                          sdp: entry.pc.localDescription.sdp,
                          sdpType: entry.pc.localDescription.type,
                        });
                      }
                    } finally {
                      entry.makingOffer = false;
                    }
                  }
                }
              } else if (signal.type === 'offer' && signal.payload?.sdp) {
                const entry = getOrCreatePeer(signal.from);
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

                attachLocalTracksToPeer(entry.pc);

                // Flush buffered ICE candidates
                for (const candidate of entry.pendingCandidates) {
                  await entry.pc.addIceCandidate(candidate).catch(() => undefined);
                }
                entry.pendingCandidates = [];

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
                  for (const candidate of entry.pendingCandidates) {
                    await entry.pc.addIceCandidate(candidate).catch(() => undefined);
                  }
                  entry.pendingCandidates = [];
                }
              } else if (signal.type === 'ice-candidate' && signal.payload?.candidate) {
                const entry = getOrCreatePeer(signal.from);
                if (entry.ignoreOffer) return;
                if (entry.pc.remoteDescription) {
                  await entry.pc.addIceCandidate(signal.payload.candidate).catch(() => undefined);
                } else {
                  entry.pendingCandidates.push(signal.payload.candidate);
                }
              }
            } catch {
              // Ignore transient WebRTC state mismatches
            } finally {
              // Clean up targeted signal docs to keep Firestore lean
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

      // Close all peer connections
      Array.from(peersMap.keys()).forEach((remoteId) => {
        closePeer(remoteId);
      });

      // Stop all local media tracks
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
      setLocalStream(null);
      setRemoteStreams({});
      setIsMicEnabled(false);
      setIsCamEnabled(false);
    };
  }, [attachLocalTracksToPeer, closePeer, getOrCreatePeer, normalizedCode, playerId, sendSignal]);

  // Synchronize peer connections with active room roster (initiate offers to smaller IDs, close departed peers)
  useEffect(() => {
    if (!playerId || !normalizedCode) return;
    const remoteSet = new Set(peerIds.filter((id) => id !== playerId));

    // Close connections for players who left the room
    Array.from(peersRef.current.keys()).forEach((existingId) => {
      if (!remoteSet.has(existingId)) {
        closePeer(existingId);
      }
    });

    // Establish connections with current peers (larger ID initiates offer)
    remoteSet.forEach((remoteId) => {
      if (playerId > remoteId && !peersRef.current.has(remoteId)) {
        const entry = getOrCreatePeer(remoteId);
        void (async () => {
          try {
            if (entry.pc.signalingState === 'stable' && !entry.makingOffer) {
              entry.makingOffer = true;
              const offer = await entry.pc.createOffer();
              await entry.pc.setLocalDescription(offer);
              if (entry.pc.localDescription) {
                await sendSignal(remoteId, 'offer', {
                  sdp: entry.pc.localDescription.sdp,
                  sdpType: entry.pc.localDescription.type,
                });
              }
            }
          } catch {
            // Ignore
          } finally {
            entry.makingOffer = false;
          }
        })();
      }
    });
  }, [closePeer, getOrCreatePeer, normalizedCode, peerIds, playerId, sendSignal]);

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
        if (id === playerId && (!canUseMicRef.current || !localStreamRef.current?.getAudioTracks().some((t) => t.enabled))) {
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
    if (stream && stream.getAudioTracks().length > 0) {
      const nextState = !stream.getAudioTracks()[0].enabled;
      stream.getAudioTracks().forEach((t) => {
        t.enabled = nextState;
      });
      setIsMicEnabled(nextState);
      return;
    }

    // Request mic permission on demand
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

      if (!canUseMicRef.current) {
        audioTrack.enabled = false;
        setIsMicEnabled(false);
      } else {
        audioTrack.enabled = true;
        setIsMicEnabled(true);
      }

      if (localStreamRef.current) {
        localStreamRef.current.addTrack(audioTrack);
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      } else {
        localStreamRef.current = audioStream;
        setLocalStream(audioStream);
      }

      setMediaNotice(null);
      peersRef.current.forEach((entry) => {
        attachLocalTracksToPeer(entry.pc);
      });
    } catch {
      setMediaNotice('تم رفض إذن المايكروفون. فعّل الإذن من إعدادات المتصفح للتحدث.');
    } finally {
      setIsRequestingMedia(false);
    }
  }, [attachLocalTracksToPeer]);

  const toggleCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    if (stream && stream.getVideoTracks().length > 0) {
      const videoTrack = stream.getVideoTracks()[0];
      const nextState = !videoTrack.enabled;
      videoTrack.enabled = nextState;
      setIsCamEnabled(nextState);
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

      if (localStreamRef.current) {
        localStreamRef.current.addTrack(videoTrack);
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      } else {
        localStreamRef.current = videoStream;
        setLocalStream(videoStream);
      }

      setIsCamEnabled(true);
      setMediaNotice(null);

      peersRef.current.forEach((entry) => {
        attachLocalTracksToPeer(entry.pc);
      });
    } catch {
      setMediaNotice('لم يتم السماح بالوصول للكاميرا — ستظهر صورتك الرمزية للآخرين بدلاً من الفيديو.');
    } finally {
      setIsRequestingMedia(false);
    }
  }, [attachLocalTracksToPeer]);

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

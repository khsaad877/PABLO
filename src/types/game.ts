export type GameMode = 'classic' | 'girls';

export type RoleType =
  | 'pablo'
  | 'right_hand'
  | 'doctor'
  | 'detective'
  | 'con_artist'
  | 'citizen';

export type TeamType = 'gang' | 'town' | 'neutral';

export type GamePhase = 'lobby' | 'night' | 'day' | 'voting' | 'ended';

export type WinnerType = 'town' | 'gang';

export interface GameSettings {
  discussionSeconds: number;
  nightSeconds: number;
  votingSeconds: number;
  enableDoctor: boolean;
  enableDetective: boolean;
  enableConArtist: boolean;
  doublePablo: boolean;
  revealRoleOnElimination: boolean;
}

export interface DetectiveResult {
  round: number;
  targetId: string;
  targetName: string;
  isGang: boolean;
}

export interface Player {
  id: string;
  name: string;
  joinedAt: number;
  isAlive: boolean;
  role: RoleType | null;
  initialRole: RoleType | null;
  team: TeamType | null;
  hasUsedSelfProtect: boolean;
  promotedFromRightHand: boolean;
  eliminatedRound: number | null;
  eliminatedBy: 'night' | 'vote' | null;
  detectiveNotes: DetectiveResult[];
  isCameraOn?: boolean;
  isBot?: boolean;
}

export interface ConArtistAction {
  mode: 'swap_self' | 'swap_others' | 'skip';
  targetA?: string;
  targetB?: string;
}

export interface GangQuickSignal {
  senderId: string;
  senderName: string;
  text: string;
  targetId?: string;
  at: number;
}

export interface NightActions {
  pabloTargets: Record<string, string>;
  pabloConfirmed: Record<string, boolean>;
  gangQuickSignal: GangQuickSignal | null;
  rightHandTarget: string | null;
  rightHandSubmitted: boolean;
  doctorTarget: string | null;
  doctorSubmitted: boolean;
  detectiveTarget: string | null;
  detectiveSubmitted: boolean;
  conArtistAction: ConArtistAction | null;
  conArtistSubmitted: boolean;
  resolvedRound: number;
}

export interface NightReport {
  round: number;
  eliminatedPlayerId: string | null;
  eliminatedPlayerName: string | null;
  eliminatedPlayerRole: RoleType | null;
  savedByDoctor: boolean;
  silencedPlayerId: string | null;
  silencedPlayerName: string | null;
  silenceWasted: boolean;
}

export interface VoteReport {
  round: number;
  eliminatedPlayerId: string | null;
  eliminatedPlayerName: string | null;
  eliminatedPlayerRole: RoleType | null;
  wasTie: boolean;
  wasSkip: boolean;
  tally: Record<string, number>;
}

export interface RoomDoc {
  code: string;
  mode?: GameMode;
  hostId: string;
  status: GamePhase;
  round: number;
  createdAt: number;
  updatedAt: number;
  settings: GameSettings;
  phaseStartedAt: number;
  phaseEndsAt: number;
  lastSilencedPlayerId: string | null;
  currentSilencedPlayerId: string | null;
  lastNightReport: NightReport | null;
  lastVoteReport: VoteReport | null;
  winner: WinnerType | null;
  winReason: string | null;
  nightActions: NightActions;
  votes: Record<string, string>;
  voteResolvedRound: number;
  players: Record<string, Player>;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  type: 'user' | 'system' | 'alert' | 'elimination' | 'silence' | 'win';
  createdAt: number;
}

export interface WebRTCSignal {
  id: string;
  from: string;
  to: string;
  type: 'join' | 'leave' | 'offer' | 'answer' | 'ice-candidate';
  payload?: {
    sdp?: string;
    sdpType?: RTCSdpType;
    candidate?: RTCIceCandidateInit;
  };
  createdAt: number;
}

export interface LocalSession {
  playerId: string;
  playerName: string;
  roomCode: string;
}

export interface CommunicationPermissions {
  canUseMic: boolean;
  canSendChat: boolean;
  lockReason: string | null;
  isSilencedLock: boolean;
  isEliminatedLock: boolean;
  isPhaseLock: boolean;
}

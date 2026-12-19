import {
  addDoc,
  collection,
  doc,
  getDoc,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDb } from '@/lib/firebase';
import {
  DEFAULT_SETTINGS,
  MAX_PLAYERS,
  SKIP_VOTE,
  applyRightHandPromotion,
  areAllNightActionsSubmitted,
  assignRolesToPlayers,
  checkWinCondition,
  createEmptyNightActions,
  generateRoomCode,
  getCommunicationPermissions,
  getMinimumPlayers,
  getSortedPlayers,
  hasDuplicatePlayerName,
  haveAllLivingPlayersVoted,
  normalizeRoomCode,
  resolveNight,
  resolveVoting,
  validatePlayerName,
  type SystemAnnouncement,
} from '@/lib/gameEngine';
import { getModeCopy, isGangRole, normalizeGameMode } from '@/lib/roles';
import { decideBotNightAction, generateBotId, pickNextBotName } from '@/lib/bots';
import type {
  ChatMessage,
  ConArtistAction,
  DetectiveResult,
  GameMode,
  GameSettings,
  Player,
  RoomDoc,
} from '@/types/game';

function roomRef(code: string) {
  return doc(getDb(), 'rooms', normalizeRoomCode(code));
}

function messagesCol(code: string) {
  return collection(getDb(), 'rooms', normalizeRoomCode(code), 'messages');
}

async function writeAnnouncements(
  code: string,
  items: SystemAnnouncement[],
  mode?: GameMode | null
): Promise<void> {
  if (items.length === 0) return;
  const col = messagesCol(code);
  const baseTime = Date.now();
  const brandName = getModeCopy(mode).brandNameAr;
  await Promise.all(
    items.map((item, idx) =>
      addDoc(col, {
        senderId: 'SYSTEM',
        senderName: brandName,
        text: item.text,
        type: item.type,
        createdAt: baseTime + idx,
      })
    )
  );
}

export async function createRoom(
  rawHostName: string,
  playerId: string,
  mode: GameMode = 'classic'
): Promise<RoomDoc> {
  const check = validatePlayerName(rawHostName);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const cleanMode = normalizeGameMode(mode);
  const db = getDb();
  let code = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateRoomCode(6);
    const snap = await getDoc(doc(db, 'rooms', candidate));
    if (!snap.exists()) {
      code = candidate;
      break;
    }
  }
  if (!code) {
    throw new Error('تعذر إنشاء رمز غرفة فريد، يرجى المحاولة مرة أخرى.');
  }

  const now = Date.now();
  const hostPlayer: Player = {
    id: playerId,
    name: check.name,
    joinedAt: now,
    isAlive: true,
    role: null,
    initialRole: null,
    team: null,
    hasUsedSelfProtect: false,
    promotedFromRightHand: false,
    eliminatedRound: null,
    eliminatedBy: null,
    detectiveNotes: [],
    isCameraOn: false,
  };

  const newRoom: RoomDoc = {
    code,
    mode: cleanMode,
    hostId: playerId,
    status: 'lobby',
    round: 0,
    createdAt: now,
    updatedAt: now,
    settings: { ...DEFAULT_SETTINGS },
    phaseStartedAt: now,
    phaseEndsAt: now,
    lastSilencedPlayerId: null,
    currentSilencedPlayerId: null,
    lastNightReport: null,
    lastVoteReport: null,
    winner: null,
    winReason: null,
    nightActions: createEmptyNightActions(0),
    votes: {},
    voteResolvedRound: 0,
    players: {
      [playerId]: hostPlayer,
    },
  };

  await setDoc(roomRef(code), newRoom);
  await writeAnnouncements(
    code,
    [
      {
        type: 'system',
        text:
          cleanMode === 'girls'
            ? `✨ تم إنشاء غرفة قسم البنات (هالكوتي) برمز ${code} بواسطة ${check.name}. شاركي الرمز مع صديقاتك للبدء!`
            : `🎩 تم إنشاء الغرفة ${code} بواسطة ${check.name}. شارك الرمز مع أصدقائك للبدء!`,
      },
    ],
    cleanMode
  );

  return newRoom;
}

export async function joinRoom(
  rawCode: string,
  rawPlayerName: string,
  playerId: string
): Promise<RoomDoc> {
  const code = normalizeRoomCode(rawCode);
  if (code.length < 4) {
    throw new Error('رمز الغرفة غير صالح. تأكد من كتابة الرمز الصحيح.');
  }

  const check = validatePlayerName(rawPlayerName);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const db = getDb();
  const ref = roomRef(code);
  let rejoined = false;

  const updatedRoom = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      throw new Error('لم يتم العثور على غرفة بهذا الرمز. تحقق من الكود وحاول مجدداً.');
    }

    const room = snap.data() as RoomDoc;

    // Seamless rejoin if player already exists in this room
    if (room.players[playerId]) {
      rejoined = true;
      return room;
    }

    if (room.status !== 'lobby') {
      throw new Error('اللعبة بدأت بالفعل في هذه الغرفة ولا يمكن الانضمام حالياً.');
    }

    const currentPlayers = Object.values(room.players);
    if (currentPlayers.length >= MAX_PLAYERS) {
      throw new Error(`الغرفة ممتلئة (الحد الأقصى ${MAX_PLAYERS} لاعباً).`);
    }

    if (hasDuplicatePlayerName(room.players, check.name, playerId)) {
      throw new Error('هذا الاسم مستخدم بالفعل في الغرفة، يرجى اختيار اسم مختلف.');
    }

    const now = Date.now();
    const newPlayer: Player = {
      id: playerId,
      name: check.name,
      joinedAt: now,
      isAlive: true,
      role: null,
      initialRole: null,
      team: null,
      hasUsedSelfProtect: false,
      promotedFromRightHand: false,
      eliminatedRound: null,
      eliminatedBy: null,
      detectiveNotes: [],
      isCameraOn: false,
    };

    const nextRoom: RoomDoc = {
      ...room,
      updatedAt: now,
      players: {
        ...room.players,
        [playerId]: newPlayer,
      },
    };

    tx.update(ref, {
      [`players.${playerId}`]: newPlayer,
      updatedAt: now,
    });

    return nextRoom;
  });

  if (!rejoined) {
    await writeAnnouncements(code, [
      {
        type: 'system',
        text: `👋 انضم ${check.name} إلى الغرفة.`,
      },
    ]);
  }

  return updatedRoom;
}

export async function leaveRoom(code: string, playerId: string): Promise<void> {
  const db = getDb();
  const ref = roomRef(code);
  const announcements: SystemAnnouncement[] = [];

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    const leavingPlayer = room.players[playerId];
    if (!leavingPlayer) return;

    const now = Date.now();

    if (room.status === 'lobby' || room.status === 'ended') {
      const remainingPlayers = { ...room.players };
      delete remainingPlayers[playerId];
      const sorted = getSortedPlayers(remainingPlayers);
      const nextHuman = sorted.find((p) => !p.isBot) ?? sorted[0];
      const nextHostId =
        room.hostId === playerId ? (nextHuman?.id ?? '') : room.hostId;

      tx.update(ref, {
        players: remainingPlayers,
        hostId: nextHostId,
        updatedAt: now,
      });
      announcements.push({
        type: 'system',
        text: `🚪 غادر ${leavingPlayer.name} الغرفة.`,
      });
      return;
    }

    // During active game: mark player eliminated so game does not deadlock, transfer host if needed
    const nextPlayers: Record<string, Player> = {
      ...room.players,
      [playerId]: {
        ...leavingPlayer,
        isAlive: false,
        eliminatedRound: leavingPlayer.eliminatedRound ?? room.round,
        eliminatedBy: leavingPlayer.eliminatedBy ?? 'vote',
      },
    };

    const promoted = applyRightHandPromotion(nextPlayers);
    const roomMode = normalizeGameMode(room.mode);
    const copy = getModeCopy(roomMode);
    const { winner, winReason } = checkWinCondition(promoted.players, roomMode);
    const remainingCandidates = getSortedPlayers(promoted.players).filter((p) => p.id !== playerId);
    const nextHuman = remainingCandidates.find((p) => !p.isBot) ?? remainingCandidates[0];
    const nextHostId =
      room.hostId === playerId ? (nextHuman?.id ?? room.hostId) : room.hostId;

    tx.update(ref, {
      players: promoted.players,
      hostId: nextHostId,
      status: winner ? 'ended' : room.status,
      winner: winner ?? room.winner,
      winReason: winReason ?? room.winReason,
      updatedAt: now,
    });

    announcements.push({
      type: 'alert',
      text: `🚪 انسحب ${leavingPlayer.name} من المباراة.`,
    });

    if (winner && winReason) {
      announcements.push({
        type: 'win',
        text:
          winner === 'town'
            ? `🏆 ${copy.townWinTitle} ${winReason}`
            : `👑 ${copy.gangWinTitle} ${winReason}`,
      });
    }
  });

  await writeAnnouncements(code, announcements);
}

export async function addBotPlayer(code: string, hostId: string): Promise<Player> {
  const db = getDb();
  const ref = roomRef(code);

  const { botPlayer: addedBot, roomMode } = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('الغرفة غير موجودة.');
    const room = snap.data() as RoomDoc;
    if (room.hostId !== hostId) {
      throw new Error('فقط المضيف يمكنه إضافة بوتات.');
    }
    if (room.status !== 'lobby') {
      throw new Error('لا يمكن إضافة بوتات بعد بدء اللعبة.');
    }
    if (Object.keys(room.players).length >= MAX_PLAYERS) {
      throw new Error(`الغرفة ممتلئة (الحد الأقصى ${MAX_PLAYERS}).`);
    }

    const mode = normalizeGameMode(room.mode);
    const botId = generateBotId();
    const botName = pickNextBotName(mode, room.players);
    const now = Date.now();

    const botPlayer: Player = {
      id: botId,
      name: botName,
      joinedAt: now,
      isAlive: true,
      role: null,
      initialRole: null,
      team: null,
      hasUsedSelfProtect: false,
      promotedFromRightHand: false,
      eliminatedRound: null,
      eliminatedBy: null,
      detectiveNotes: [],
      isCameraOn: false,
      isBot: true,
    };

    tx.update(ref, {
      [`players.${botId}`]: botPlayer,
      updatedAt: now,
    });

    return { botPlayer, roomMode: mode };
  });

  await writeAnnouncements(
    code,
    [
      {
        type: 'system',
        text:
          roomMode === 'girls'
            ? `🤖 تمت إضافة البوتة ${addedBot.name} إلى اللوبي.`
            : `🤖 تمت إضافة البوت ${addedBot.name} إلى اللوبي.`,
      },
    ],
    roomMode
  );

  return addedBot;
}

export async function kickPlayer(code: string, hostId: string, targetId: string): Promise<void> {
  if (hostId === targetId) return;
  const db = getDb();
  const ref = roomRef(code);
  let kickedName = '';
  let wasBot = false;
  let roomMode: GameMode = 'classic';

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.hostId !== hostId || room.status !== 'lobby') return;
    const target = room.players[targetId];
    if (!target) return;
    kickedName = target.name;
    wasBot = Boolean(target.isBot);
    roomMode = normalizeGameMode(room.mode);
    const nextPlayers = { ...room.players };
    delete nextPlayers[targetId];
    tx.update(ref, {
      players: nextPlayers,
      updatedAt: Date.now(),
    });
  });

  if (kickedName) {
    await writeAnnouncements(
      code,
      [
        {
          type: 'alert',
          text: wasBot
            ? `🤖 تمت إزالة البوت ${kickedName} من اللوبي.`
            : `🚫 تم استبعاد ${kickedName} من اللوبي بواسطة المضيف.`,
        },
      ],
      roomMode
    );
  }
}

export async function updateRoomSettings(
  code: string,
  hostId: string,
  partial: Partial<GameSettings>
): Promise<void> {
  const db = getDb();
  const ref = roomRef(code);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('الغرفة غير موجودة.');
    const room = snap.data() as RoomDoc;
    if (room.hostId !== hostId) {
      throw new Error('فقط المضيف يمكنه تعديل إعدادات الغرفة.');
    }
    if (room.status !== 'lobby') {
      throw new Error('لا يمكن تعديل الإعدادات بعد بدء اللعبة.');
    }

    const merged: GameSettings = {
      ...room.settings,
      ...partial,
    };
    merged.discussionSeconds = Math.min(600, Math.max(30, Math.round(merged.discussionSeconds)));
    merged.nightSeconds = Math.min(180, Math.max(20, Math.round(merged.nightSeconds)));
    merged.votingSeconds = Math.min(180, Math.max(20, Math.round(merged.votingSeconds)));

    tx.update(ref, {
      settings: merged,
      updatedAt: Date.now(),
    });
  });
}

export async function updateRoomMode(
  code: string,
  hostId: string,
  mode: GameMode
): Promise<void> {
  const db = getDb();
  const ref = roomRef(code);
  const cleanMode = normalizeGameMode(mode);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('الغرفة غير موجودة.');
    const room = snap.data() as RoomDoc;
    if (room.hostId !== hostId) {
      throw new Error('فقط المضيف يمكنه تغيير وضع اللعب.');
    }
    if (room.status !== 'lobby') {
      throw new Error('لا يمكن تغيير وضع اللعب بعد بدء المباراة.');
    }

    // Rename existing Lobby bots to match the newly selected mode (male in Classic, female in Girls)
    const nextPlayers: Record<string, Player> = {};
    for (const p of getSortedPlayers(room.players)) {
      if (!p.isBot) {
        nextPlayers[p.id] = p;
      }
    }
    for (const p of getSortedPlayers(room.players)) {
      if (p.isBot) {
        const newName = pickNextBotName(cleanMode, nextPlayers);
        nextPlayers[p.id] = { ...p, name: newName };
      }
    }

    tx.update(ref, {
      mode: cleanMode,
      players: nextPlayers,
      updatedAt: Date.now(),
    });
  });
}

export async function startGame(code: string, hostId: string): Promise<void> {
  const db = getDb();
  const ref = roomRef(code);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('الغرفة غير موجودة.');
    const room = snap.data() as RoomDoc;
    if (room.hostId !== hostId) {
      throw new Error('فقط المضيف يمكنه بدء المباراة.');
    }
    if (room.status !== 'lobby') {
      throw new Error('المباراة قيد التشغيل بالفعل.');
    }

    const playerCount = Object.keys(room.players).length;
    const minPlayers = getMinimumPlayers(room.settings);
    if (playerCount < minPlayers) {
      throw new Error(`الحد الأدنى لبدء اللعبة بهذه الإعدادات هو ${minPlayers} لاعبين.`);
    }

    const assignedPlayers = assignRolesToPlayers(room.players, room.settings);
    const now = Date.now();

    tx.update(ref, {
      status: 'night',
      round: 1,
      players: assignedPlayers,
      phaseStartedAt: now,
      phaseEndsAt: now + room.settings.nightSeconds * 1000,
      lastSilencedPlayerId: null,
      currentSilencedPlayerId: null,
      lastNightReport: null,
      lastVoteReport: null,
      winner: null,
      winReason: null,
      nightActions: createEmptyNightActions(0),
      votes: {},
      voteResolvedRound: 0,
      updatedAt: now,
    });
  });

  await writeAnnouncements(code, [
    {
      type: 'alert',
      text: '🌙 بدأت اللعبة! الليلة الأولى — اكشف بطاقتك السرية بحذر. المايك والشات مغلقان خارج وقت الحوار.',
    },
  ]);
}

export async function submitPabloTarget(
  code: string,
  playerId: string,
  targetId: string,
  confirm: boolean
): Promise<{ shouldResolve: boolean; round: number }> {
  const db = getDb();
  const ref = roomRef(code);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('الغرفة غير موجودة.');
    const room = snap.data() as RoomDoc;
    const actor = room.players[playerId];
    const target = room.players[targetId];

    if (room.status !== 'night') throw new Error('انتهى وقت الليل.');
    if (!actor?.isAlive || actor.role !== 'pablo') throw new Error('غير مصرح لك بهذا الإجراء.');
    if (!target?.isAlive || isGangRole(target.role)) {
      throw new Error('لا يمكنك اختيار هذا الهدف.');
    }

    const nextNightActions = {
      ...room.nightActions,
      pabloTargets: {
        ...room.nightActions.pabloTargets,
        [playerId]: targetId,
      },
      pabloConfirmed: {
        ...room.nightActions.pabloConfirmed,
        [playerId]: confirm,
      },
    };

    tx.update(ref, {
      nightActions: nextNightActions,
      updatedAt: Date.now(),
    });

    const previewRoom: RoomDoc = { ...room, nightActions: nextNightActions };
    return {
      shouldResolve: areAllNightActionsSubmitted(previewRoom),
      round: room.round,
    };
  });
}

export async function sendGangQuickSignal(
  code: string,
  playerId: string,
  text: string,
  targetId?: string
): Promise<void> {
  const db = getDb();
  const ref = roomRef(code);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    const actor = room.players[playerId];
    if (room.status !== 'night' || !actor?.isAlive || !isGangRole(actor.role)) return;

    const signal = {
      senderId: playerId,
      senderName: actor.name,
      text: text.trim().slice(0, 80),
      ...(targetId ? { targetId } : {}),
      at: Date.now(),
    };

    tx.update(ref, {
      'nightActions.gangQuickSignal': signal,
      updatedAt: Date.now(),
    });
  });
}

export async function submitRightHandSilence(
  code: string,
  playerId: string,
  targetId: string
): Promise<{ shouldResolve: boolean; round: number }> {
  const db = getDb();
  const ref = roomRef(code);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('الغرفة غير موجودة.');
    const room = snap.data() as RoomDoc;
    const actor = room.players[playerId];
    const target = room.players[targetId];

    if (room.status !== 'night') throw new Error('انتهى وقت الليل.');
    if (!actor?.isAlive || actor.role !== 'right_hand') throw new Error('غير مصرح لك بهذا الإجراء.');
    if (!target?.isAlive || target.id === playerId) throw new Error('هدف غير صالح للإسكات.');
    if (target.id === room.lastSilencedPlayerId) {
      throw new Error('لا يمكن إسكات نفس اللاعب ليلتين متتاليتين.');
    }

    const nextNightActions = {
      ...room.nightActions,
      rightHandTarget: targetId,
      rightHandSubmitted: true,
    };

    tx.update(ref, {
      nightActions: nextNightActions,
      updatedAt: Date.now(),
    });

    const previewRoom: RoomDoc = { ...room, nightActions: nextNightActions };
    return {
      shouldResolve: areAllNightActionsSubmitted(previewRoom),
      round: room.round,
    };
  });
}

export async function submitDoctorProtect(
  code: string,
  playerId: string,
  targetId: string
): Promise<{ shouldResolve: boolean; round: number }> {
  const db = getDb();
  const ref = roomRef(code);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('الغرفة غير موجودة.');
    const room = snap.data() as RoomDoc;
    const actor = room.players[playerId];
    const target = room.players[targetId];

    if (room.status !== 'night') throw new Error('انتهى وقت الليل.');
    if (!actor?.isAlive || actor.role !== 'doctor') throw new Error('غير مصرح لك بهذا الإجراء.');
    if (!target?.isAlive) throw new Error('لا يمكن حماية لاعب مُقصى.');
    if (target.id === playerId && actor.hasUsedSelfProtect) {
      throw new Error('يمكن للطبيبة حماية نفسها مرة واحدة فقط طوال اللعبة.');
    }

    const nextNightActions = {
      ...room.nightActions,
      doctorTarget: targetId,
      doctorSubmitted: true,
    };

    tx.update(ref, {
      nightActions: nextNightActions,
      updatedAt: Date.now(),
    });

    const previewRoom: RoomDoc = { ...room, nightActions: nextNightActions };
    return {
      shouldResolve: areAllNightActionsSubmitted(previewRoom),
      round: room.round,
    };
  });
}

export async function submitDetectiveInvestigate(
  code: string,
  playerId: string,
  targetId: string
): Promise<{ result: DetectiveResult; shouldResolve: boolean; round: number }> {
  const db = getDb();
  const ref = roomRef(code);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('الغرفة غير موجودة.');
    const room = snap.data() as RoomDoc;
    const actor = room.players[playerId];
    const target = room.players[targetId];

    if (room.status !== 'night') throw new Error('انتهى وقت الليل.');
    if (!actor?.isAlive || actor.role !== 'detective') throw new Error('غير مصرح لك بهذا الإجراء.');
    if (room.nightActions.detectiveSubmitted) {
      throw new Error('لقد قمت بالتحقيق بالفعل في هذه الليلة.');
    }
    if (!target?.isAlive || target.id === playerId) throw new Error('اختر لاعباً آخر للتحقيق فيه.');

    const result: DetectiveResult = {
      round: room.round,
      targetId: target.id,
      targetName: target.name,
      isGang: isGangRole(target.role),
    };

    const updatedNotes = [...(actor.detectiveNotes ?? []), result];
    const nextNightActions = {
      ...room.nightActions,
      detectiveTarget: targetId,
      detectiveSubmitted: true,
    };

    tx.update(ref, {
      [`players.${playerId}.detectiveNotes`]: updatedNotes,
      nightActions: nextNightActions,
      updatedAt: Date.now(),
    });

    const previewRoom: RoomDoc = { ...room, nightActions: nextNightActions };
    return {
      result,
      shouldResolve: areAllNightActionsSubmitted(previewRoom),
      round: room.round,
    };
  });
}

export async function submitConArtistAction(
  code: string,
  playerId: string,
  action: ConArtistAction
): Promise<{ shouldResolve: boolean; round: number }> {
  const db = getDb();
  const ref = roomRef(code);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('الغرفة غير موجودة.');
    const room = snap.data() as RoomDoc;
    const actor = room.players[playerId];

    if (room.status !== 'night') throw new Error('انتهى وقت الليل.');
    if (!actor?.isAlive || actor.role !== 'con_artist') throw new Error('غير مصرح لك بهذا الإجراء.');

    if (action.mode === 'swap_self') {
      const targetA = action.targetA ? room.players[action.targetA] : null;
      if (!targetA?.isAlive || targetA.id === playerId) {
        throw new Error('اختر لاعباً حياً لتبديل دورك معه.');
      }
    } else if (action.mode === 'swap_others') {
      const targetA = action.targetA ? room.players[action.targetA] : null;
      const targetB = action.targetB ? room.players[action.targetB] : null;
      if (
        !targetA?.isAlive ||
        !targetB?.isAlive ||
        targetA.id === targetB.id ||
        targetA.id === playerId ||
        targetB.id === playerId
      ) {
        throw new Error('اختر لاعبين مختلفين من الأحياء لتبديل أدوارهما.');
      }
    }

    const cleanAction: ConArtistAction =
      action.mode === 'skip'
        ? { mode: 'skip' }
        : action.mode === 'swap_self'
          ? { mode: 'swap_self', targetA: action.targetA }
          : { mode: 'swap_others', targetA: action.targetA, targetB: action.targetB };

    const nextNightActions = {
      ...room.nightActions,
      conArtistAction: cleanAction,
      conArtistSubmitted: true,
    };

    tx.update(ref, {
      nightActions: nextNightActions,
      updatedAt: Date.now(),
    });

    const previewRoom: RoomDoc = { ...room, nightActions: nextNightActions };
    return {
      shouldResolve: areAllNightActionsSubmitted(previewRoom),
      round: room.round,
    };
  });
}

export async function hostSkipNight(code: string, hostId: string): Promise<boolean> {
  const db = getDb();
  const ref = roomRef(code);
  let announcements: SystemAnnouncement[] = [];
  let resolved = false;
  let roomMode: GameMode = 'classic';

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    roomMode = normalizeGameMode(room.mode);

    if (
      room.hostId !== hostId ||
      room.status !== 'night' ||
      room.nightActions.resolvedRound >= room.round
    ) {
      return;
    }

    // Clone room players and nightActions so we can finalize all pending bot night actions atomically
    const draftPlayers: Record<string, Player> = {};
    for (const [id, p] of Object.entries(room.players)) {
      draftPlayers[id] = { ...p, detectiveNotes: [...(p.detectiveNotes ?? [])] };
    }

    const draftActions = {
      ...room.nightActions,
      pabloTargets: { ...room.nightActions.pabloTargets },
      pabloConfirmed: { ...room.nightActions.pabloConfirmed },
    };

    const draftRoom: RoomDoc = {
      ...room,
      players: draftPlayers,
      nightActions: draftActions,
    };

    const livingBots = Object.values(draftPlayers).filter(
      (p) => p.isBot && p.isAlive && p.role && p.role !== 'citizen'
    );

    // Finalize every pending bot night action with valid targets
    for (const bot of livingBots) {
      if (!bot.role) continue;
      if (bot.role === 'pablo') {
        if (!draftActions.pabloConfirmed[bot.id] || !draftActions.pabloTargets[bot.id]) {
          const decision = decideBotNightAction(draftRoom, bot);
          if (decision?.type === 'pablo') {
            draftActions.pabloTargets[bot.id] = decision.targetId;
            draftActions.pabloConfirmed[bot.id] = true;
          }
        }
      } else if (bot.role === 'right_hand' && !draftActions.rightHandSubmitted) {
        const decision = decideBotNightAction(draftRoom, bot);
        if (decision?.type === 'right_hand') {
          draftActions.rightHandTarget = decision.targetId;
          draftActions.rightHandSubmitted = true;
        }
      } else if (bot.role === 'doctor' && !draftActions.doctorSubmitted) {
        const decision = decideBotNightAction(draftRoom, bot);
        if (decision?.type === 'doctor') {
          draftActions.doctorTarget = decision.targetId;
          draftActions.doctorSubmitted = true;
        }
      } else if (bot.role === 'detective' && !draftActions.detectiveSubmitted) {
        const decision = decideBotNightAction(draftRoom, bot);
        if (decision?.type === 'detective') {
          const target = draftPlayers[decision.targetId];
          if (target) {
            draftPlayers[bot.id] = {
              ...draftPlayers[bot.id],
              detectiveNotes: [
                ...(draftPlayers[bot.id].detectiveNotes ?? []),
                {
                  round: room.round,
                  targetId: target.id,
                  targetName: target.name,
                  isGang: isGangRole(target.role),
                },
              ],
            };
          }
          draftActions.detectiveTarget = decision.targetId;
          draftActions.detectiveSubmitted = true;
        }
      } else if (bot.role === 'con_artist' && !draftActions.conArtistSubmitted) {
        const decision = decideBotNightAction(draftRoom, bot);
        if (decision?.type === 'con_artist') {
          draftActions.conArtistAction = decision.action;
          draftActions.conArtistSubmitted = true;
        }
      }
    }

    const result = resolveNight(draftRoom, Date.now());
    announcements = result.announcements;
    resolved = true;

    tx.update(ref, {
      players: result.players,
      status: result.status,
      lastSilencedPlayerId: result.lastSilencedPlayerId,
      currentSilencedPlayerId: result.currentSilencedPlayerId,
      lastNightReport: result.lastNightReport,
      winner: result.winner,
      winReason: result.winReason,
      phaseStartedAt: result.phaseStartedAt,
      phaseEndsAt: result.phaseEndsAt,
      nightActions: result.nightActions,
      updatedAt: Date.now(),
    });
  });

  if (resolved) {
    await writeAnnouncements(code, announcements, roomMode);
  }
  return resolved;
}

export async function triggerNightResolution(code: string, expectedRound: number): Promise<boolean> {
  const db = getDb();
  const ref = roomRef(code);
  let announcements: SystemAnnouncement[] = [];
  let resolved = false;
  let roomMode: GameMode = 'classic';

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    roomMode = normalizeGameMode(room.mode);

    if (
      room.status !== 'night' ||
      room.round !== expectedRound ||
      room.nightActions.resolvedRound >= expectedRound
    ) {
      return;
    }

    const result = resolveNight(room, Date.now());
    announcements = result.announcements;
    resolved = true;

    tx.update(ref, {
      players: result.players,
      status: result.status,
      lastSilencedPlayerId: result.lastSilencedPlayerId,
      currentSilencedPlayerId: result.currentSilencedPlayerId,
      lastNightReport: result.lastNightReport,
      winner: result.winner,
      winReason: result.winReason,
      phaseStartedAt: result.phaseStartedAt,
      phaseEndsAt: result.phaseEndsAt,
      nightActions: result.nightActions,
      updatedAt: Date.now(),
    });
  });

  if (resolved) {
    await writeAnnouncements(code, announcements, roomMode);
  }
  return resolved;
}

export async function transitionDayToVoting(code: string, expectedRound: number): Promise<boolean> {
  const db = getDb();
  const ref = roomRef(code);
  let transitioned = false;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.status !== 'day' || room.round !== expectedRound) return;

    const now = Date.now();
    transitioned = true;
    tx.update(ref, {
      status: 'voting',
      votes: {},
      phaseStartedAt: now,
      phaseEndsAt: now + room.settings.votingSeconds * 1000,
      updatedAt: now,
    });
  });

  if (transitioned) {
    await writeAnnouncements(code, [
      {
        type: 'alert',
        text: '⚖️ انتهى وقت الحوار! حان وقت التصويت لإقصاء المشتبه به أو التسكيب (Skip). المايك والشات مغلقان خارج وقت الحوار.',
      },
    ]);
  }
  return transitioned;
}

export async function submitVote(
  code: string,
  playerId: string,
  targetId: string
): Promise<{ shouldResolve: boolean; round: number }> {
  const db = getDb();
  const ref = roomRef(code);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('الغرفة غير موجودة.');
    const room = snap.data() as RoomDoc;
    const voter = room.players[playerId];

    if (room.status !== 'voting') throw new Error('انتهى وقت التصويت.');
    if (!voter?.isAlive) throw new Error('اللاعبون المقصيون لا يمكنهم التصويت.');
    if (targetId !== SKIP_VOTE) {
      const target = room.players[targetId];
      if (!target?.isAlive) throw new Error('لا يمكن التصويت على لاعب مُقصى.');
    }

    const nextVotes = {
      ...room.votes,
      [playerId]: targetId,
    };

    tx.update(ref, {
      votes: nextVotes,
      updatedAt: Date.now(),
    });

    const previewRoom: RoomDoc = { ...room, votes: nextVotes };
    return {
      shouldResolve: haveAllLivingPlayersVoted(previewRoom),
      round: room.round,
    };
  });
}

export async function triggerVoteResolution(code: string, expectedRound: number): Promise<boolean> {
  const db = getDb();
  const ref = roomRef(code);
  let announcements: SystemAnnouncement[] = [];
  let resolved = false;
  let roomMode: GameMode = 'classic';

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    roomMode = normalizeGameMode(room.mode);

    if (
      room.status !== 'voting' ||
      room.round !== expectedRound ||
      room.voteResolvedRound >= expectedRound
    ) {
      return;
    }

    const result = resolveVoting(room, Date.now());
    announcements = result.announcements;
    resolved = true;

    tx.update(ref, {
      players: result.players,
      status: result.status,
      round: result.round,
      currentSilencedPlayerId: result.currentSilencedPlayerId,
      lastVoteReport: result.lastVoteReport,
      winner: result.winner,
      winReason: result.winReason,
      phaseStartedAt: result.phaseStartedAt,
      phaseEndsAt: result.phaseEndsAt,
      votes: result.votes,
      voteResolvedRound: result.voteResolvedRound,
      nightActions: result.nightActions,
      updatedAt: Date.now(),
    });
  });

  if (resolved) {
    await writeAnnouncements(code, announcements, roomMode);
  }
  return resolved;
}

export async function resetRoomToLobby(code: string, hostId: string): Promise<void> {
  const db = getDb();
  const ref = roomRef(code);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.hostId !== hostId) {
      throw new Error('فقط المضيف يمكنه إعادة الغرفة للوبي.');
    }

    const resetPlayers: Record<string, Player> = {};
    for (const [id, p] of Object.entries(room.players)) {
      resetPlayers[id] = {
        ...p,
        isAlive: true,
        role: null,
        initialRole: null,
        team: null,
        hasUsedSelfProtect: false,
        promotedFromRightHand: false,
        eliminatedRound: null,
        eliminatedBy: null,
        detectiveNotes: [],
      };
    }

    const now = Date.now();
    tx.update(ref, {
      status: 'lobby',
      round: 0,
      players: resetPlayers,
      phaseStartedAt: now,
      phaseEndsAt: now,
      lastSilencedPlayerId: null,
      currentSilencedPlayerId: null,
      lastNightReport: null,
      lastVoteReport: null,
      winner: null,
      winReason: null,
      nightActions: createEmptyNightActions(0),
      votes: {},
      voteResolvedRound: 0,
      updatedAt: now,
    });
  });

  await writeAnnouncements(code, [
    {
      type: 'system',
      text: '🔄 عادت الغرفة إلى اللوبي! استعدوا لجولة جديدة من بابلو.',
    },
  ]);
}

export async function updatePlayerCameraState(
  code: string,
  playerId: string,
  isCameraOn: boolean
): Promise<void> {
  try {
    await updateDoc(roomRef(code), {
      [`players.${playerId}.isCameraOn`]: isCameraOn,
    });
  } catch {
    // Ignore transient errors if player already left the room
  }
}

export async function sendBotChatMessage(
  code: string,
  botId: string,
  rawText: string
): Promise<boolean> {
  const text = rawText.trim().slice(0, 260);
  if (!text) return false;

  // Authoritative check against latest room state so phase/silence/elimination locks are NEVER violated
  const snap = await getDoc(roomRef(code));
  if (!snap.exists()) return false;
  const latestRoom = snap.data() as RoomDoc;
  const bot = latestRoom.players[botId] ?? null;

  if (!bot?.isBot || !bot.isAlive) return false;
  if (latestRoom.status !== 'day') return false;
  if (latestRoom.currentSilencedPlayerId === bot.id) return false;

  const perms = getCommunicationPermissions(latestRoom, bot);
  if (!perms.canSendChat) return false;

  await addDoc(messagesCol(latestRoom.code), {
    senderId: bot.id,
    senderName: bot.name,
    text,
    type: 'user',
    createdAt: Date.now(),
  });
  return true;
}

export async function sendChatMessage(
  room: RoomDoc,
  playerId: string,
  rawText: string
): Promise<void> {
  const player = room.players[playerId] ?? null;
  const perms = getCommunicationPermissions(room, player);
  if (!perms.canSendChat) {
    throw new Error(perms.lockReason ?? 'الشات مغلق حالياً.');
  }

  const text = rawText.trim();
  if (!text) return;

  await addDoc(messagesCol(room.code), {
    senderId: playerId,
    senderName: player?.name ?? 'لاعب',
    text: text.slice(0, 400),
    type: 'user',
    createdAt: Date.now(),
  });
}

export function subscribeToRoom(
  code: string,
  onData: (room: RoomDoc | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    roomRef(code),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as RoomDoc);
    },
    (err) => onError(err)
  );
}

export function subscribeToMessages(
  code: string,
  onData: (messages: ChatMessage[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(messagesCol(code), orderBy('createdAt', 'asc'), limitToLast(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: ChatMessage[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ChatMessage, 'id'>),
      }));
      onData(list);
    },
    (err) => onError(err)
  );
}

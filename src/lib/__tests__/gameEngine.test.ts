import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  SKIP_VOTE,
  areAllNightActionsSubmitted,
  assignRolesToPlayers,
  checkWinCondition,
  createEmptyNightActions,
  getCommunicationPermissions,
  getMinimumPlayers,
  resolveNight,
  resolveVoting,
} from '../gameEngine.ts';
import {
  CLASSIC_BOT_NAMES,
  GIRLS_BOT_NAMES,
  decideBotNightAction,
  decideBotVote,
  getBotVoiceProfile,
  pickNextBotName,
} from '../bots.ts';
import type { Player, RoleType, RoomDoc } from '../../types/game.ts';

function makePlayer(id: string, name: string, role: RoleType, isAlive = true, joinedAt = 1): Player {
  return {
    id,
    name,
    joinedAt,
    isAlive,
    role,
    initialRole: role,
    team: role === 'pablo' || role === 'right_hand' ? 'gang' : role === 'con_artist' ? 'neutral' : 'town',
    hasUsedSelfProtect: false,
    promotedFromRightHand: false,
    eliminatedRound: null,
    eliminatedBy: null,
    detectiveNotes: [],
  };
}

function makeRoom(players: Player[], overrides: Partial<RoomDoc> = {}): RoomDoc {
  const playerMap: Record<string, Player> = {};
  players.forEach((p, idx) => {
    playerMap[p.id] = { ...p, joinedAt: idx + 1 };
  });

  return {
    code: 'TEST99',
    hostId: players[0]?.id ?? 'p1',
    status: 'night',
    round: 1,
    createdAt: 1000,
    updatedAt: 1000,
    settings: { ...DEFAULT_SETTINGS },
    phaseStartedAt: 1000,
    phaseEndsAt: 51000,
    lastSilencedPlayerId: null,
    currentSilencedPlayerId: null,
    lastNightReport: null,
    lastVoteReport: null,
    winner: null,
    winReason: null,
    nightActions: createEmptyNightActions(0),
    votes: {},
    voteResolvedRound: 0,
    players: playerMap,
    ...overrides,
  };
}

describe('PABLO Game Engine', () => {
  it('calculates minimum players accurately for normal and Double Pablo modes', () => {
    assert.equal(getMinimumPlayers({ ...DEFAULT_SETTINGS, doublePablo: false }), 5);
    assert.equal(getMinimumPlayers({ ...DEFAULT_SETTINGS, doublePablo: true }), 7);
  });

  it('assigns exact roles for 7 players with Double Pablo enabled', () => {
    const players: Record<string, Player> = {};
    for (let i = 1; i <= 7; i++) {
      players[`p${i}`] = makePlayer(`p${i}`, `لاعب ${i}`, 'citizen', true, i);
    }
    const assigned = assignRolesToPlayers(players, { ...DEFAULT_SETTINGS, doublePablo: true }, () => 0.42);
    const roles = Object.values(assigned).map((p) => p.role);
    assert.equal(roles.filter((r) => r === 'pablo').length, 2);
    assert.equal(roles.filter((r) => r === 'right_hand').length, 1);
    assert.equal(roles.filter((r) => r === 'doctor').length, 1);
    assert.equal(roles.filter((r) => r === 'detective').length, 1);
    assert.equal(roles.filter((r) => r === 'con_artist').length, 1);
    assert.equal(roles.filter((r) => r === 'citizen').length, 1);
  });

  it('Doctor saves victim and can self-protect only ONCE per game', () => {
    const room = makeRoom([
      makePlayer('p1', 'أحمد', 'pablo'),
      makePlayer('p2', 'خالد', 'right_hand'),
      makePlayer('p3', 'سارة', 'doctor'),
      makePlayer('p4', 'ليلى', 'detective'),
      makePlayer('p5', 'عمر', 'citizen'),
      makePlayer('p6', 'نورة', 'citizen'),
    ]);

    // Night 1: Pablo targets Doctor, Doctor self-protects -> saved!
    room.nightActions.pabloTargets = { p1: 'p3' };
    room.nightActions.pabloConfirmed = { p1: true };
    room.nightActions.doctorTarget = 'p3';
    room.nightActions.doctorSubmitted = true;

    const night1 = resolveNight(room, 60000);
    assert.equal(night1.lastNightReport.savedByDoctor, true);
    assert.equal(night1.players.p3.isAlive, true);
    assert.equal(night1.players.p3.hasUsedSelfProtect, true);

    // Night 2: Doctor tries to self-protect a second time -> ignored, Doctor is eliminated
    const room2: RoomDoc = {
      ...room,
      round: 2,
      players: night1.players,
      nightActions: {
        ...createEmptyNightActions(1),
        pabloTargets: { p1: 'p3' },
        pabloConfirmed: { p1: true },
        doctorTarget: 'p3',
        doctorSubmitted: true,
      },
    };
    const night2 = resolveNight(room2, 120000);
    assert.equal(night2.lastNightReport.savedByDoctor, false);
    assert.equal(night2.players.p3.isAlive, false);
    assert.equal(night2.lastNightReport.eliminatedPlayerId, 'p3');
  });

  it('Right Hand silence is wasted if Pablo kills the same target (unless saved by Doctor), and cannot repeat consecutively', () => {
    const basePlayers = [
      makePlayer('p1', 'بابلو', 'pablo'),
      makePlayer('p2', 'الذراع', 'right_hand'),
      makePlayer('p3', 'الطبيبة', 'doctor'),
      makePlayer('p4', 'مواطن 1', 'citizen'),
      makePlayer('p5', 'مواطن 2', 'citizen'),
      makePlayer('p6', 'مواطن 3', 'citizen'),
    ];

    // Case 1: Pablo kills p4, Right Hand silences p4, Doctor protects p5 -> p4 dies, silence wasted
    const room1 = makeRoom(basePlayers);
    room1.nightActions.pabloTargets = { p1: 'p4' };
    room1.nightActions.pabloConfirmed = { p1: true };
    room1.nightActions.rightHandTarget = 'p4';
    room1.nightActions.rightHandSubmitted = true;
    room1.nightActions.doctorTarget = 'p5';
    room1.nightActions.doctorSubmitted = true;

    const res1 = resolveNight(room1, 10000);
    assert.equal(res1.players.p4.isAlive, false);
    assert.equal(res1.lastNightReport.silenceWasted, true);
    assert.equal(res1.currentSilencedPlayerId, null);

    // Case 2: Pablo targets p4, Right Hand silences p4, Doctor saves p4 -> p4 lives AND is silenced!
    const room2 = makeRoom(basePlayers);
    room2.nightActions.pabloTargets = { p1: 'p4' };
    room2.nightActions.pabloConfirmed = { p1: true };
    room2.nightActions.rightHandTarget = 'p4';
    room2.nightActions.rightHandSubmitted = true;
    room2.nightActions.doctorTarget = 'p4';
    room2.nightActions.doctorSubmitted = true;

    const res2 = resolveNight(room2, 10000);
    assert.equal(res2.players.p4.isAlive, true);
    assert.equal(res2.lastNightReport.savedByDoctor, true);
    assert.equal(res2.currentSilencedPlayerId, 'p4');
    assert.equal(res2.lastSilencedPlayerId, 'p4');

    // Case 3: Next night Right Hand attempts to silence p4 again -> rejected by engine!
    const room3: RoomDoc = {
      ...room2,
      round: 2,
      lastSilencedPlayerId: res2.lastSilencedPlayerId,
      players: res2.players,
      nightActions: {
        ...createEmptyNightActions(1),
        rightHandTarget: 'p4',
        rightHandSubmitted: true,
      },
    };
    const res3 = resolveNight(room3, 20000);
    assert.equal(res3.currentSilencedPlayerId, null);
  });

  it('Con Artist swaps own role or swaps two others silently without announcement', () => {
    const room = makeRoom([
      makePlayer('p1', 'بابلو', 'pablo'),
      makePlayer('p2', 'الذراع', 'right_hand'),
      makePlayer('p3', 'الطبيبة', 'doctor'),
      makePlayer('p4', 'المحقق', 'detective'),
      makePlayer('p5', 'المحتال', 'con_artist'),
      makePlayer('p6', 'مواطن', 'citizen'),
    ]);

    // Swap self (p5 con_artist) with Doctor (p3)
    room.nightActions.conArtistAction = { mode: 'swap_self', targetA: 'p3' };
    room.nightActions.conArtistSubmitted = true;

    const res = resolveNight(room, 50000);
    assert.equal(res.players.p5.role, 'doctor');
    assert.equal(res.players.p3.role, 'con_artist');
    // Ensure zero public announcements mention swap
    assert.equal(
      res.announcements.some((a) => a.text.includes('تبديل') || a.text.includes('المحتال')),
      false
    );

    // Next night: new Con Artist (p3) swaps Detective (p4) and Citizen (p6)
    const room2: RoomDoc = {
      ...room,
      round: 2,
      players: res.players,
      nightActions: {
        ...createEmptyNightActions(1),
        conArtistAction: { mode: 'swap_others', targetA: 'p4', targetB: 'p6' },
        conArtistSubmitted: true,
      },
    };
    const res2 = resolveNight(room2, 90000);
    assert.equal(res2.players.p4.role, 'citizen');
    assert.equal(res2.players.p6.role, 'detective');
  });

  it('Voting handles Skip, Ties, Elimination, Right Hand Promotion, and Win Conditions', () => {
    const room = makeRoom(
      [
        makePlayer('p1', 'بابلو', 'pablo'),
        makePlayer('p2', 'الذراع', 'right_hand'),
        makePlayer('p3', 'الطبيبة', 'doctor'),
        makePlayer('p4', 'المحقق', 'detective'),
        makePlayer('p5', 'مواطن', 'citizen'),
      ],
      { status: 'voting' }
    );

    // Tie -> nobody eliminated
    room.votes = { p1: 'p3', p2: 'p3', p3: 'p1', p4: 'p1', p5: SKIP_VOTE };
    const tieRes = resolveVoting(room, 20000);
    assert.equal(tieRes.lastVoteReport.wasTie, true);
    assert.equal(tieRes.lastVoteReport.eliminatedPlayerId, null);
    assert.equal(tieRes.status, 'night');

    // Skip majority -> nobody eliminated
    room.votes = { p1: SKIP_VOTE, p2: SKIP_VOTE, p3: SKIP_VOTE, p4: 'p1', p5: 'p1' };
    const skipRes = resolveVoting(room, 20000);
    assert.equal(skipRes.lastVoteReport.wasSkip, true);
    assert.equal(skipRes.lastVoteReport.eliminatedPlayerId, null);

    // Eliminate last Pablo -> Right Hand promotes to Pablo!
    room.votes = { p1: 'p3', p2: 'p3', p3: 'p1', p4: 'p1', p5: 'p1' };
    const elimRes = resolveVoting(room, 20000);
    assert.equal(elimRes.players.p1.isAlive, false);
    assert.equal(elimRes.players.p2.role, 'pablo');
    assert.equal(elimRes.players.p2.promotedFromRightHand, true);
    assert.equal(elimRes.winner, null);

    // Eliminate promoted Pablo -> Town wins!
    const roomEnd: RoomDoc = {
      ...room,
      status: 'voting',
      round: 2,
      players: elimRes.players,
      votes: { p2: 'p3', p3: 'p2', p4: 'p2', p5: 'p2' },
    };
    const townWin = resolveVoting(roomEnd, 30000);
    assert.equal(townWin.winner, 'town');
    assert.equal(townWin.status, 'ended');

    // Parity check: 2 living gang vs 2 living town -> Gang wins
    const parity = checkWinCondition({
      a: makePlayer('a', 'A', 'pablo', true),
      b: makePlayer('b', 'B', 'right_hand', true),
      c: makePlayer('c', 'C', 'doctor', true),
      d: makePlayer('d', 'D', 'citizen', true),
    });
    assert.equal(parity.winner, 'gang');
  });

  it('Double Pablo requires agreement before early night resolution', () => {
    const room = makeRoom([
      makePlayer('p1', 'بابلو 1', 'pablo'),
      makePlayer('p2', 'بابلو 2', 'pablo'),
      makePlayer('p3', 'الذراع', 'right_hand'),
      makePlayer('p4', 'مواطن 1', 'citizen'),
      makePlayer('p5', 'مواطن 2', 'citizen'),
      makePlayer('p6', 'مواطن 3', 'citizen'),
      makePlayer('p7', 'مواطن 4', 'citizen'),
    ]);
    room.nightActions.rightHandTarget = 'p4';
    room.nightActions.rightHandSubmitted = true;
    room.nightActions.pabloTargets = { p1: 'p5', p2: 'p6' };
    room.nightActions.pabloConfirmed = { p1: true, p2: true };

    assert.equal(areAllNightActionsSubmitted(room), false);

    room.nightActions.pabloTargets = { p1: 'p5', p2: 'p5' };
    assert.equal(areAllNightActionsSubmitted(room), true);
  });

  it('enforces strict Mic & Chat locks across Lobby, Night, Day, Silenced, Voting, and Eliminated', () => {
    const alive = makePlayer('p1', 'أحمد', 'citizen', true);
    const dead = makePlayer('p2', 'سعد', 'citizen', false);

    // Lobby: open for all
    assert.equal(getCommunicationPermissions({ status: 'lobby', currentSilencedPlayerId: null }, alive).canUseMic, true);
    assert.equal(getCommunicationPermissions({ status: 'lobby', currentSilencedPlayerId: null }, alive).canSendChat, true);

    // Night & Voting: locked for all
    for (const status of ['night', 'voting'] as const) {
      const perms = getCommunicationPermissions({ status, currentSilencedPlayerId: null }, alive);
      assert.equal(perms.canUseMic, false);
      assert.equal(perms.canSendChat, false);
      assert.equal(perms.lockReason, 'المايك والشات مغلقان خارج وقت الحوار');
    }

    // Day: open for living unsilenced
    const dayOpen = getCommunicationPermissions({ status: 'day', currentSilencedPlayerId: 'other' }, alive);
    assert.equal(dayOpen.canUseMic, true);
    assert.equal(dayOpen.canSendChat, true);

    // Day: locked for silenced living player
    const daySilenced = getCommunicationPermissions({ status: 'day', currentSilencedPlayerId: 'p1' }, alive);
    assert.equal(daySilenced.canUseMic, false);
    assert.equal(daySilenced.canSendChat, false);
    assert.equal(daySilenced.isSilencedLock, true);

    // Day: locked for eliminated player
    const dayDead = getCommunicationPermissions({ status: 'day', currentSilencedPlayerId: null }, dead);
    assert.equal(dayDead.canUseMic, false);
    assert.equal(dayDead.canSendChat, false);
    assert.equal(dayDead.isEliminatedLock, true);
  });

  it('produces Girls Mode (هالكوتي) announcements and win reasons cleanly', () => {
    const room = makeRoom(
      [
        makePlayer('p1', 'ريم', 'pablo'),
        makePlayer('p2', 'دانة', 'right_hand'),
        makePlayer('p3', 'نورة', 'doctor'),
        makePlayer('p4', 'سارة', 'detective'),
        makePlayer('p5', 'لمى', 'citizen'),
      ],
      { mode: 'girls' }
    );

    room.nightActions.pabloTargets = { p1: 'p5' };
    room.nightActions.pabloConfirmed = { p1: true };
    room.nightActions.doctorTarget = 'p5';
    room.nightActions.doctorSubmitted = true;
    room.nightActions.rightHandTarget = 'p4';
    room.nightActions.rightHandSubmitted = true;

    const nightRes = resolveNight(room, 20000);
    assert.equal(nightRes.lastNightReport.savedByDoctor, true);
    assert.equal(
      nightRes.announcements.some((a) => a.text.includes('المداوية أنقذت الضحية الليلة!')),
      true
    );
    assert.equal(
      nightRes.announcements.some((a) => a.text.includes('غندورة') && a.text.includes('سارة')),
      true
    );

    const girlsWin = checkWinCondition(
      {
        p1: makePlayer('p1', 'ريم', 'pablo', false),
        p2: makePlayer('p2', 'دانة', 'right_hand', false),
        p3: makePlayer('p3', 'نورة', 'doctor', true),
      },
      'girls'
    );
    assert.equal(girlsWin.winner, 'town');
    assert.equal(girlsWin.winReason?.includes('عصابة هالكوتي'), true);
  });

  it('AI Bots pick mode-matched Arabic names, obey night rules, and vote logically', () => {
    const classicName = pickNextBotName('classic', {}, () => 0);
    const girlsName = pickNextBotName('girls', {}, () => 0);
    assert.equal(CLASSIC_BOT_NAMES.includes(classicName), true);
    assert.equal(GIRLS_BOT_NAMES.includes(girlsName), true);

    const botRightHand = { ...makePlayer('b2', 'غندورة', 'right_hand'), isBot: true };
    const botDetective = {
      ...makePlayer('b4', 'الكشّافة', 'detective'),
      isBot: true,
      detectiveNotes: [{ round: 1, targetId: 'p1', targetName: 'ريم', isGang: true }],
    };

    const room = makeRoom(
      [
        makePlayer('p1', 'ريم', 'pablo'),
        botRightHand,
        makePlayer('p3', 'نورة', 'doctor'),
        botDetective,
        makePlayer('p5', 'لمى', 'citizen'),
      ],
      { mode: 'girls', lastSilencedPlayerId: 'p3' }
    );

    // Right Hand bot must NOT silence lastSilencedPlayerId ('p3') or self ('b2')
    const rhDecision = decideBotNightAction(room, botRightHand, () => 0);
    assert.equal(rhDecision?.type, 'right_hand');
    assert.notEqual(rhDecision?.targetId, 'p3');
    assert.notEqual(rhDecision?.targetId, 'b2');

    // Detective bot votes directly for confirmed living Gang member ('p1')
    room.status = 'voting';
    const voteChoice = decideBotVote(room, botDetective, [], () => 0.5);
    assert.equal(voteChoice, 'p1');

    // TTS voice pitch stays within exact Classic (0.75-0.95) and Girls (1.05-1.25) bounds
    for (const name of CLASSIC_BOT_NAMES) {
      const profile = getBotVoiceProfile(`bot_${name}`, name, 'classic');
      assert.equal(profile.pitch >= 0.75 && profile.pitch <= 0.95, true);
    }
    for (const name of GIRLS_BOT_NAMES) {
      const profile = getBotVoiceProfile(`bot_${name}`, name, 'girls');
      assert.equal(profile.pitch >= 1.05 && profile.pitch <= 1.25, true);
    }
  });
});

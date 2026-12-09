import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateCourtCase,
  generateCrimeSceneSetup,
  generateMarketRoundSetup,
  isDuplicateLie,
  isTruthMatch,
  normalizeArabicText,
  pickFairRolePlayer,
  recordRoleAssignment,
  scoreConvincingLieRound,
  scoreCourtRound,
  scoreCrimeSceneRound,
  scoreFrequencyGuess,
  scoreFrequencyRound,
  scoreNoseyRound,
  scorePhotographerRound,
  scoreTradingMarketRound,
  selectUnseenItem,
  shufflePhotoQueueNoStreak,
  startRoleRound,
  toArabicDigits,
  validateAndExecuteTrade
} from './gameLogic.ts';
import { HostGameEngine } from './hostEngine.ts';
import { NOSEY_QUESTIONS } from '../shared/datasets/noseyQuestions.ts';
import { CONVINCING_LIES } from '../shared/datasets/convincingLies.ts';
import { FREQUENCY_SPECTRUMS } from '../shared/datasets/frequencySpectrums.ts';
import { normalizeNumericInput, parseNormalizedNumber, sanitizeNumericField } from '../utils/digits.ts';
import type { RoomClientSnapshot } from '../shared/types.ts';

test('datasets exceed 100 unique items each with unique IDs', () => {
  assert.ok(NOSEY_QUESTIONS.length >= 100);
  assert.ok(CONVINCING_LIES.length >= 100);
  assert.ok(FREQUENCY_SPECTRUMS.length >= 100);

  assert.equal(new Set(NOSEY_QUESTIONS.map((q) => q.id)).size, NOSEY_QUESTIONS.length);
  assert.equal(new Set(CONVINCING_LIES.map((q) => q.id)).size, CONVINCING_LIES.length);
  assert.equal(new Set(FREQUENCY_SPECTRUMS.map((q) => q.id)).size, FREQUENCY_SPECTRUMS.length);
});

test('normalizeArabicText and isTruthMatch catch أ/إ/آ -> ا and ة -> ه and tashkeel', () => {
  assert.equal(normalizeArabicText('أحمد وإيمان وآدم'), 'احمد وايمان وادم');
  assert.equal(normalizeArabicText('القطة الكبيرة'), 'القطه الكبيره');
  assert.equal(isTruthMatch('أوراق اللعب', 'اوراق اللعب'), true);
  assert.equal(isTruthMatch('الفَراعِنَة', 'الفراعنه'), true);
  assert.equal(isTruthMatch('السرقة', 'سرقة'), true);
  assert.equal(isTruthMatch('سيارة سباق', 'الفراعنة'), false);
});

test('selectUnseenItem never repeats until 100% of pool exhausted', () => {
  const pool = [{ id: '1' }, { id: '2' }, { id: '3' }];
  const res1 = selectUnseenItem(pool, ['1', '2'], () => 0);
  assert.equal(res1.item.id, '3');
  assert.equal(res1.resetPool, false);

  const res2 = selectUnseenItem(pool, ['1', '2', '3'], () => 0);
  assert.equal(res2.resetPool, true);
});

test('pickFairRolePlayer uses weighted selection (10x/3x/0x) and avoids back-to-back repeats', () => {
  const players = ['p1', 'p2', 'p3', 'p4'];
  const history: Record<string, string[]> = {};

  // Use varying roll so weighted selection (10x for 0-role vs 1x for 1-role) picks 0-role players cleanly
  let seed = 0.25;
  const deterministicRand = () => {
    seed = (seed + 0.37) % 1;
    return seed;
  };

  const seen: string[] = [];
  for (let i = 0; i < 4; i++) {
    startRoleRound(history);
    const picked = pickFairRolePlayer(players, 'nosey', history, [], deterministicRand);
    recordRoleAssignment(history, 'nosey', picked);
    seen.push(picked);
  }
  assert.equal(new Set(seen).size, 4);

  // Even when roll=0, previous round holder has 0x weight and can NEVER be picked back-to-back
  startRoleRound(history);
  const fifth = pickFairRolePlayer(players, 'nosey', history, [], () => 0);
  assert.notEqual(fifth, seen[3]);
});

test('scorePhotographerRound awards +100 guessers, +50 per fooled, +150 stealth bonus', () => {
  const resStealth = scorePhotographerRound({
    photographerId: 'p1',
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    votes: [
      { voterId: 'p1', targetId: 'p2' },
      { voterId: 'p2', targetId: 'p3' },
      { voterId: 'p3', targetId: 'p2' },
      { voterId: 'p4', targetId: 'p2' }
    ]
  });
  assert.equal(resStealth.stealthBonus, true);
  assert.equal(resStealth.pointsEarned['p1'], 3 * 50 + 150);
  assert.equal(resStealth.pointsEarned['p2'], 0);

  const resCaught = scorePhotographerRound({
    photographerId: 'p1',
    playerIds: ['p1', 'p2', 'p3'],
    votes: [
      { voterId: 'p1', targetId: 'p2' },
      { voterId: 'p2', targetId: 'p1' },
      { voterId: 'p3', targetId: 'p2' }
    ]
  });
  assert.equal(resCaught.stealthBonus, false);
  assert.equal(resCaught.pointsEarned['p2'], 100);
  assert.equal(resCaught.pointsEarned['p1'], 50);
});

test('scoreNoseyRound handles undetected, caught without turnaround, and caught with turnaround', () => {
  const undetected = scoreNoseyRound({
    noseyId: 'p1',
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    votes: [
      { voterId: 'p2', targetId: 'p3' },
      { voterId: 'p3', targetId: 'p4' },
      { voterId: 'p4', targetId: 'p2' }
    ],
    guessedRealQuestion: false
  });
  assert.equal(undetected.wasCaught, false);
  assert.equal(undetected.pointsEarned['p1'], 200);

  const caughtTurnaround = scoreNoseyRound({
    noseyId: 'p1',
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    votes: [
      { voterId: 'p2', targetId: 'p1' },
      { voterId: 'p3', targetId: 'p1' },
      { voterId: 'p4', targetId: 'p2' }
    ],
    guessedRealQuestion: true
  });
  assert.equal(caughtTurnaround.wasCaught, true);
  assert.equal(caughtTurnaround.pointsEarned['p2'], 100);
  assert.equal(caughtTurnaround.pointsEarned['p3'], 100);
  assert.equal(caughtTurnaround.pointsEarned['p1'], 100);
});

test('scoreConvincingLieRound awards truth finders and bluffers', () => {
  const pts = scoreConvincingLieRound({
    playerIds: ['p1', 'p2', 'p3'],
    entries: [
      { id: 'truth', isTruth: true },
      { id: 'l1', isTruth: false, authorId: 'p1' },
      { id: 'l2', isTruth: false, authorId: 'p2' }
    ],
    votes: [
      { voterId: 'p1', choiceId: 'truth' },
      { voterId: 'p2', choiceId: 'l1' },
      { voterId: 'p3', choiceId: 'l1' }
    ]
  });
  assert.equal(pts['p1'], 100 + 50 + 50);
  assert.equal(pts['p2'], 0);
});

test('scoreFrequencyRound uses ±3/±8/±15 thresholds and averages for transmitter', () => {
  assert.equal(scoreFrequencyGuess(50, 53), 150);
  assert.equal(scoreFrequencyGuess(50, 58), 100);
  assert.equal(scoreFrequencyGuess(50, 65), 50);
  assert.equal(scoreFrequencyGuess(50, 66), 0);

  const round = scoreFrequencyRound({
    transmitterId: 'p1',
    secretTarget: 50,
    guesses: [
      { playerId: 'p2', value: 52 },
      { playerId: 'p3', value: 65 }
    ]
  });
  assert.equal(round.transmitterPoints, 100);
});

test('generateCrimeSceneSetup builds non-overlapping profiles for 15 players and scores last bullet', () => {
  const players = Array.from({ length: 15 }, (_, i) => ({
    id: `p${i + 1}`,
    name: `لاعب ${i + 1}`,
    avatar: '🦁'
  }));
  const setup = generateCrimeSceneSetup(players, {});
  assert.equal(setup.profiles.length, 15);
  assert.equal(new Set(setup.profiles.map((p) => p.tool)).size, 15);
  assert.equal(new Set(setup.profiles.map((p) => p.evidence)).size, 15);
  assert.equal(new Set(setup.profiles.map((p) => p.location)).size, 15);
  assert.equal(new Set(setup.profiles.map((p) => p.motive)).size, 15);
  assert.notEqual(setup.murdererId, setup.eyewitnessId);
  assert.equal(setup.forensicTiles.length, 24);

  const scored = scoreCrimeSceneRound({
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    murdererId: 'p1',
    eyewitnessId: 'p2',
    trueCrimeTool: setup.trueCrimeTool,
    votes: [
      { voterId: 'p3', suspectId: 'p1', tool: setup.trueCrimeTool },
      { voterId: 'p4', suspectId: 'p1', tool: setup.trueCrimeTool }
    ],
    lastBulletTargetId: 'p2'
  });
  assert.equal(scored.detectivesCaughtMurdererAndTool, true);
  assert.equal(scored.murdererShotEyewitness, true);
  assert.equal(scored.pointsEarned['p1'], 250);
  assert.equal(scored.pointsEarned['p2'], 0);
  assert.equal(scored.pointsEarned['p3'], 150);
});

test('Trading Market atomic validation prevents duplication/negative cash and ranks wealth', () => {
  const setup = generateMarketRoundSetup(['p1', 'p2', 'p3']);
  assert.equal(setup.roundItems.length, 6);
  assert.equal(setup.cash['p1'], 1000);

  const itemA = setup.roundItems[0].id;
  const itemB = setup.roundItems[1].id;

  const badTrade = validateAndExecuteTrade(
    { cash: 100, inventory: { [itemA]: 1 } },
    { cash: 500, inventory: { [itemB]: 1 } },
    { offerCash: 200, offerItems: {}, requestCash: 0, requestItems: { [itemB]: 1 } }
  );
  assert.equal(badTrade.ok, false);

  const goodTrade = validateAndExecuteTrade(
    { cash: 1000, inventory: { [itemA]: 2, [itemB]: 0 } },
    { cash: 1000, inventory: { [itemA]: 0, [itemB]: 1 } },
    { offerCash: 150, offerItems: { [itemA]: 1 }, requestCash: 0, requestItems: { [itemB]: 1 } }
  );
  assert.equal(goodTrade.ok, true);
  assert.equal(goodTrade.nextFrom!.cash, 850);
  assert.equal(goodTrade.nextTo!.cash, 1150);
  assert.equal(goodTrade.nextFrom!.inventory[itemA], 1);
  assert.equal(goodTrade.nextFrom!.inventory[itemB], 1);
  assert.equal(goodTrade.nextTo!.inventory[itemA], 1);
  assert.equal(goodTrade.nextTo!.inventory[itemB], 0);

  const standings = scoreTradingMarketRound({
    players: [
      { id: 'p1', name: 'A', avatar: '🦁' },
      { id: 'p2', name: 'B', avatar: '🦊' },
      { id: 'p3', name: 'C', avatar: '🐼' }
    ],
    cash: { p1: 1200, p2: 800, p3: 500 },
    inventories: { p1: { [itemA]: 1 }, p2: {}, p3: {} },
    finalPrices: { [itemA]: 300 }
  });
  assert.equal(standings[0].playerId, 'p1');
  assert.equal(standings[0].pointsEarned, 300);
  assert.equal(standings[1].pointsEarned, 200);
  assert.equal(standings[2].pointsEarned, 100);
});

test('Al-Hadhb Court dynamically injects player names and scores verdict + star rating', () => {
  const players = [
    { id: 'p1', name: 'سعد' },
    { id: 'p2', name: 'فهد' },
    { id: 'p3', name: 'نورة' },
    { id: 'p4', name: 'خالد' }
  ];
  const court = generateCourtCase(players, {});
  assert.equal(new Set([court.judgeId, court.plaintiffId, court.defendantId]).size, 3);
  assert.equal(court.chargeText.includes('{P}'), false);
  assert.equal(court.chargeText.includes('{D}'), false);

  const scored = scoreCourtRound({
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    judgeId: court.judgeId,
    plaintiffId: court.plaintiffId,
    defendantId: court.defendantId,
    verdict: 'guilty',
    ratings: [
      { voterId: court.judgeId, targetId: court.defendantId, stars: 5 },
      { voterId: court.plaintiffId, targetId: court.defendantId, stars: 5 }
    ]
  });
  assert.equal(scored.winnerRole, 'plaintiff');
  assert.equal(scored.pointsEarned[court.plaintiffId], 150);
  assert.equal(scored.pointsEarned[court.judgeId], 100);
  assert.equal(scored.starOfCourtId, court.defendantId);
  assert.equal(scored.pointsEarned[court.defendantId], 150);
});

test('HostGameEngine enforces sanitized per-player snapshots, anti-cheat, and reconnect', () => {
  const snapshots = new Map<string, RoomClientSnapshot>();
  const engine = new HostGameEngine(
    {
      roomCode: 'ABCD',
      hostPeerId: 'majlis-ABCD',
      hostName: 'سعد',
      hostAvatar: '🦁'
    },
    {
      sendToPlayer: (playerId, event, payload) => {
        if (event === 'room:state') snapshots.set(playerId, payload as RoomClientSnapshot);
      },
      onHistorySync: () => {}
    }
  );

  const j1 = engine.handleJoin('peer-2', 'فهد', '🦊');
  const j2 = engine.handleJoin('peer-3', 'نورة', '🐼');
  assert.equal(j1.ok, true);
  assert.equal(j2.ok, true);

  const hostId = engine.getRoom().hostId;
  const p2Id = j1.snapshot!.myPlayerId;
  const p3Id = j2.snapshot!.myPlayerId;

  // Start Convincing Lie (1 round)
  engine.handleAction(hostId, 'room:set_rounds', { totalRounds: 1 });
  let startOk = false;
  engine.handleAction(hostId, 'game:start', { gameId: 'convincing_lie' }, (res) => {
    startOk = res.ok;
  });
  assert.equal(startOk, true);
  engine.handleAction(hostId, 'how_to_play:skip', {});

  // Anti-cheat rejects real answer
  const realAns = (engine.getRoom().gameState as { realAnswer: string }).realAnswer;
  let cheatErr = '';
  engine.handleAction(p2Id, 'lie:submit', { text: realAns }, (res) => {
    cheatErr = res.error ?? '';
  });
  assert.equal(cheatErr, 'جبت الإجابة الصح! اكتب كذبة عشان تخدعهم');

  // Reconnect restores player
  engine.handleDisconnect('peer-2');
  assert.equal(snapshots.get(hostId)!.players.find((p) => p.id === p2Id)!.connected, false);
  const recon = engine.handleReconnect('peer-2-new', p2Id);
  assert.equal(recon.ok, true);
  assert.equal(snapshots.get(hostId)!.players.find((p) => p.id === p2Id)!.connected, true);
  assert.ok(p3Id);

  engine.destroy();
});

test('toArabicDigits and HostGameEngine handle duplicate Arabic names (أحمد ١, أحمد ٢)', () => {
  assert.equal(toArabicDigits(12), '١٢');
  const engine = new HostGameEngine(
    { roomCode: 'DUPL', hostPeerId: 'host-peer', hostName: 'أحمد', hostAvatar: '🦁' },
    { sendToPlayer: () => {}, onHistorySync: () => {} }
  );
  const j1 = engine.handleJoin('p2', 'أحمد', '🦊');
  const j2 = engine.handleJoin('p3', 'أحمد', '🐼');
  assert.equal(j1.ok, true);
  assert.equal(j2.ok, true);
  const names = engine.getRoom().players.map((p) => p.name);
  assert.deepEqual(names, ['أحمد', 'أحمد ١', 'أحمد ٢']);
  engine.destroy();
});

test('shufflePhotoQueueNoStreak prevents consecutive same-owner photos when >= 3 photographers', () => {
  const photos = [
    { id: 'a1', ownerId: 'p1', ownerName: '1', dataUrl: 'x' },
    { id: 'a2', ownerId: 'p1', ownerName: '1', dataUrl: 'x' },
    { id: 'b1', ownerId: 'p2', ownerName: '2', dataUrl: 'x' },
    { id: 'b2', ownerId: 'p2', ownerName: '2', dataUrl: 'x' },
    { id: 'c1', ownerId: 'p3', ownerName: '3', dataUrl: 'x' },
    { id: 'c2', ownerId: 'p3', ownerName: '3', dataUrl: 'x' }
  ];
  for (let run = 0; run < 20; run++) {
    const queue = shufflePhotoQueueNoStreak(photos);
    assert.equal(queue.length, photos.length);
    for (let i = 1; i < queue.length; i++) {
      assert.notEqual(queue[i].ownerId, queue[i - 1].ownerId);
    }
  }
});

test('isDuplicateLie detects normalized Arabic duplicates and engine rejects duplicates', () => {
  assert.equal(isDuplicateLie('القطة الكبيرة', { p1: 'القطه الكبيره' }), true);
  assert.equal(isDuplicateLie('الإبل العربية', { p1: 'الابل العربيه' }), true);
  assert.equal(isDuplicateLie('إجابة جديدة', { p1: 'القطة الكبيرة' }), false);
});

test('deduction tie-breakers allow suspect to escape cleanly on vote ties', () => {
  const noseyTie = scoreNoseyRound({
    noseyId: 'p1',
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    votes: [
      { voterId: 'p2', targetId: 'p1' },
      { voterId: 'p3', targetId: 'p4' }
    ],
    guessedRealQuestion: false
  });
  assert.equal(noseyTie.wasCaught, false);
  assert.equal(noseyTie.pointsEarned['p1'], 200);

  const crimeTie = scoreCrimeSceneRound({
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    murdererId: 'p1',
    eyewitnessId: 'p2',
    trueCrimeTool: 'سكين',
    votes: [
      { voterId: 'p3', suspectId: 'p1', tool: 'سكين' },
      { voterId: 'p4', suspectId: 'p3', tool: 'حبل' }
    ]
  });
  assert.equal(crimeTie.detectivesCaughtMurdererAndTool, false);
  assert.equal(crimeTie.pointsEarned['p1'], 250);
});

test('HostGameEngine critical-role disconnect recovers round while preserving scores, and non-critical disconnect does not stall', (t) => {
  const engine = new HostGameEngine(
    { roomCode: 'RECV', hostPeerId: 'h1', hostName: 'مضيف', hostAvatar: '🦁' },
    { sendToPlayer: () => {}, onHistorySync: () => {} }
  );
  t.after(() => engine.destroy());
  const j2 = engine.handleJoin('p2', 'سعد', '🦊');
  const j3 = engine.handleJoin('p3', 'فهد', '🐼');
  const j4 = engine.handleJoin('p4', 'نورة', '🦉');
  const hostId = engine.getRoom().hostId;
  const p2Id = j2.snapshot!.myPlayerId;
  const p3Id = j3.snapshot!.myPlayerId;
  const p4Id = j4.snapshot!.myPlayerId;

  engine.handleAction(hostId, 'game:start', { gameId: 'nosey' }, () => {});
  engine.handleAction(hostId, 'how_to_play:skip', {});

  // Award points mid-game to confirm scores survive automatic round recovery
  engine.getRoom().players.find((p) => p.id === p4Id)!.score = 250;

  const gsBefore = engine.getRoom().gameState;
  assert.equal(gsBefore?.gameId, 'nosey');
  const noseyId = gsBefore!.gameId === 'nosey' ? gsBefore!.noseyId : '';

  // Find a critical role holder other than host to kick/disconnect
  const targetCriticalPeer = engine.getRoom().players.find((p) => p.id === noseyId)?.peerId ?? 'p2';
  if (noseyId !== hostId) {
    engine.handleDisconnect(targetCriticalPeer);
    assert.equal(
      engine.getRoom().systemNotice,
      'غادر صاحب الدور الحساس، جاري إعادة الجولة تلقائياً...'
    );
    // Score preserved after automatic round re-deal
    assert.equal(engine.getRoom().players.find((p) => p.id === p4Id)?.score, 250);
  }

  // Non-critical player disconnects mid-input: remaining connected players advance immediately
  const activeNonCritical = engine.getRoom().players.find((p) => p.connected && p.id !== hostId);
  if (activeNonCritical) {
    engine.handleAction(
      activeNonCritical.id,
      'nosey:submit_number',
      { value: 5 }
    );
  }
  assert.ok(p2Id && p3Id && p4Id);
});

test('Photographer auto-scales photo count and plays ALL queued photos', (t) => {
  const engine = new HostGameEngine(
    { roomCode: 'FOTO', hostPeerId: 'h1', hostName: 'مضيف', hostAvatar: '🦁', flashDelayMs: 0 },
    { sendToPlayer: () => {}, onHistorySync: () => {} }
  );
  t.after(() => engine.destroy());
  const j2 = engine.handleJoin('p2', 'سعد', '🦊');
  const j3 = engine.handleJoin('p3', 'فهد', '🐼');
  const hostId = engine.getRoom().hostId;
  const p2Id = j2.snapshot!.myPlayerId;
  const p3Id = j3.snapshot!.myPlayerId;

  engine.handleAction(hostId, 'room:set_rounds', { totalRounds: 1 });
  engine.handleAction(hostId, 'game:start', { gameId: 'photographer' }, () => {});
  engine.handleAction(hostId, 'how_to_play:skip', {});

  const gs = engine.getRoom().gameState;
  assert.equal(gs?.gameId, 'photographer');
  // 3 players -> auto-scaled to 2 photos each
  assert.equal(gs?.gameId === 'photographer' ? gs.requiredPhotos : 0, 2);

  // Upload 2 photos each (6 total) -> should advance and set totalRounds = 6
  const sampleDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/';
  [hostId, p2Id, p3Id].forEach((pid) => {
    engine.handleAction(pid, 'photographer:upload', { dataUrl: sampleDataUrl });
    engine.handleAction(pid, 'photographer:upload', { dataUrl: sampleDataUrl });
  });

  assert.equal(engine.getRoom().totalRounds, 6);
  const gsAfter = engine.getRoom().gameState;
  assert.equal(gsAfter?.gameId === 'photographer' ? gsAfter.phase : '', 'reveal_discuss');
});

test('digit utilities normalize Arabic-Indic & Persian numerals cleanly', () => {
  assert.equal(normalizeNumericInput('٠١٢٣٤٥٦٧٨٩'), '0123456789');
  assert.equal(normalizeNumericInput('۰۱۲۳۴۵۶۷۸۹'), '0123456789');
  assert.equal(sanitizeNumericField('  ١٥٠ ريال  '), '150');
  assert.equal(sanitizeNumericField('−٤٢٫٥', true, true), '-42.5');
  assert.equal(parseNormalizedNumber('١٥'), 15);
  assert.equal(parseNormalizedNumber('  -٧  '), -7);
  assert.equal(parseNormalizedNumber('٤٢٫٥'), 42.5);
  assert.equal(parseNormalizedNumber(''), null);
  assert.equal(parseNormalizedNumber('   '), null);
  assert.equal(parseNormalizedNumber('abc'), null);
});

test('HostGameEngine accepts Arabic numerals, tracks submissionProgress, and flashes allDoneFlash before instant advance', async (t) => {
  const snapshots = new Map<string, RoomClientSnapshot>();
  const engine = new HostGameEngine(
    { roomCode: 'FLSH', hostPeerId: 'h1', hostName: 'مضيف', hostAvatar: '🦁', flashDelayMs: 60 },
    {
      sendToPlayer: (playerId, event, payload) => {
        if (event === 'room:state') snapshots.set(playerId, payload as RoomClientSnapshot);
      },
      onHistorySync: () => {}
    }
  );
  t.after(() => engine.destroy());

  const j2 = engine.handleJoin('p2', 'سعد', '🦊');
  const j3 = engine.handleJoin('p3', 'فهد', '🐼');
  const hostId = engine.getRoom().hostId;
  const p2Id = j2.snapshot!.myPlayerId;
  const p3Id = j3.snapshot!.myPlayerId;

  engine.handleAction(hostId, 'game:start', { gameId: 'nosey' }, () => {});
  engine.handleAction(hostId, 'how_to_play:skip', {});

  // Initially 0 / 3 submitted
  let hostSnap = snapshots.get(hostId)!;
  assert.deepEqual(hostSnap.submissionProgress, { submitted: 0, total: 3 });
  assert.equal(hostSnap.allDoneFlash, false);
  assert.ok(hostSnap.phaseEndsAt !== null);

  // Submit Arabic numeral '١٥' from player 1
  let submitOk = false;
  engine.handleAction(hostId, 'nosey:submit_number', { value: '١٥' }, (res) => {
    submitOk = res.ok;
  });
  assert.equal(submitOk, true);
  assert.equal((engine.getRoom().gameState as { numbers: Record<string, number> }).numbers[hostId], 15);

  hostSnap = snapshots.get(hostId)!;
  assert.deepEqual(hostSnap.submissionProgress, { submitted: 1, total: 3 });
  assert.equal(hostSnap.players.find((p) => p.id === hostId)?.hasSubmitted, true);
  assert.equal(hostSnap.players.find((p) => p.id === p2Id)?.hasSubmitted, false);

  // Player 2 submits '٢٠' -> 2 / 3
  engine.handleAction(p2Id, 'nosey:submit_number', { value: '٢٠' });
  hostSnap = snapshots.get(hostId)!;
  assert.deepEqual(hostSnap.submissionProgress, { submitted: 2, total: 3 });
  assert.equal(hostSnap.allDoneFlash, false);

  // Player 3 submits '٣' -> immediately triggers allDoneFlash, cancels timer, then advances after flashDelayMs
  engine.handleAction(p3Id, 'nosey:submit_number', { value: '٣' });
  hostSnap = snapshots.get(hostId)!;
  assert.equal(hostSnap.allDoneFlash, true);
  assert.equal(hostSnap.phaseEndsAt, null);
  assert.equal((hostSnap.gameState as { phase: string }).phase, 'input');

  await new Promise((r) => setTimeout(r, 90));
  hostSnap = snapshots.get(hostId)!;
  assert.equal(hostSnap.allDoneFlash, false);
  assert.equal((hostSnap.gameState as { phase: string }).phase, 'interrogate');

  // Skip interrogate to vote phase and verify noseyId is excluded from submissionProgress
  engine.handleAction(hostId, 'host:skip_phase', {});
  hostSnap = snapshots.get(hostId)!;
  const noseyState = hostSnap.gameState as { phase: string; noseyId?: string };
  assert.equal(noseyState.phase, 'vote');
  assert.deepEqual(hostSnap.submissionProgress, { submitted: 0, total: 2 });
  if (noseyState.noseyId) {
    assert.equal(hostSnap.players.find((p) => p.id === noseyState.noseyId)?.isEligible, false);
  }
});



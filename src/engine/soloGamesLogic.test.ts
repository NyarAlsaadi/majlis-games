import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORDLE_DICTIONARY,
  WORDLE_TARGETS
} from '../shared/datasets/wordleWords';
import { MILLIONAIRE_QUESTIONS } from '../shared/datasets/millionaireQuestions';
import { GUESS_PLACES } from '../shared/datasets/guessPlaces';
import { FACT_OR_RUMOR_ITEMS } from '../shared/datasets/factOrRumor';
import {
  FACT_OR_RUMOR_PACKS,
  MILLIONAIRE_PACKS,
  mapFactOrRumorTopicToPack,
  mapMillionaireCategoryToPack
} from '../shared/categoryPacks';
import { mulberry32 } from '../utils/seededRandom';
import {
  autoClearPencilNotes,
  buildFactOrRumorDeck,
  buildGuessPlaceDeck,
  buildMillionaireRun,
  computeDailyWordleSeed,
  countSudokuSolutions,
  evaluateWordleGuess,
  filterGuessPlaceSuggestions,
  generateChimpTiles,
  generateSimonSequence,
  generateStroopDeck,
  generateSudokuPuzzle,
  getLocalDateKey,
  getMillionaireFiftyFiftyEliminated,
  getMillionaireSafeHaven,
  getSimonTempoMs,
  isGuessPlaceCorrect,
  isSudokuCompleteAndValid,
  isValidWordleGuess,
  mergeWordleKeyboardStates,
  pickDailyWordleTarget,
  pickWordleTarget,
  resolveDuelWinner,
  scoreFactOrRumorAnswer,
  SUDOKU_EMPTY_COUNTS
} from './soloGamesLogic';
import { preloadAllDatasetsForTests } from '../shared/datasets/lazyLoaders';
import { formatWordleShareText } from '../utils/whatsappShare';

test.before(async () => {
  await preloadAllDatasetsForTests();
});

const ARABIC_28_RE = /^[ابتثجحخدذرزسشصضطظعغفقكلمنهوي]{5}$/;

test('datasets meet expanded minimum sizes, category coverage, and structural invariants', () => {
  assert.ok(WORDLE_TARGETS.length >= 700, `Expected >=700 targets, got ${WORDLE_TARGETS.length}`);
  assert.ok(WORDLE_DICTIONARY.length >= 2000, `Expected >=2000 dict words, got ${WORDLE_DICTIONARY.length}`);
  for (const w of WORDLE_TARGETS) {
    assert.ok(ARABIC_28_RE.test(w), `Invalid Wordle target: ${w}`);
    assert.ok(isValidWordleGuess(w), `Target missing from dictionary: ${w}`);
  }
  for (const w of WORDLE_DICTIONARY) {
    assert.ok(ARABIC_28_RE.test(w), `Invalid Wordle dict entry: ${w}`);
  }

  assert.ok(MILLIONAIRE_QUESTIONS.length >= 260, `Expected >=260 millionaire Qs, got ${MILLIONAIRE_QUESTIONS.length}`);
  assert.ok(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 1).length >= 80);
  assert.ok(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 2).length >= 80);
  assert.ok(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 3).length >= 80);
  for (const q of MILLIONAIRE_QUESTIONS) {
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
  }
  for (const pack of MILLIONAIRE_PACKS) {
    const count = MILLIONAIRE_QUESTIONS.filter((q) => mapMillionaireCategoryToPack(q.category) === pack.id).length;
    assert.ok(count >= 10, `Millionaire pack ${pack.id} should have >= 10 Qs, got ${count}`);
  }

  assert.ok(GUESS_PLACES.length >= 410, `Expected >=410 guess places, got ${GUESS_PLACES.length}`);
  for (const cat of ['countries', 'football', 'saudi_gulf', 'history', 'cinema'] as const) {
    assert.ok(
      GUESS_PLACES.filter((p) => p.category === cat).length >= 60,
      `Expected >=60 places in category ${cat}`
    );
  }
  for (const p of GUESS_PLACES) {
    assert.equal(p.clues.length, 5);
    assert.ok(p.canonicalName.trim().length > 0);
  }

  assert.ok(FACT_OR_RUMOR_ITEMS.length >= 260, `Expected >=260 fact/rumor items, got ${FACT_OR_RUMOR_ITEMS.length}`);
  assert.ok(FACT_OR_RUMOR_ITEMS.filter((x) => x.isFact).length >= 120);
  assert.ok(FACT_OR_RUMOR_ITEMS.filter((x) => !x.isFact).length >= 120);
  for (const item of FACT_OR_RUMOR_ITEMS) {
    assert.ok(item.explanation.trim().length > 8);
  }
  for (const pack of FACT_OR_RUMOR_PACKS) {
    const count = FACT_OR_RUMOR_ITEMS.filter((item) => mapFactOrRumorTopicToPack(item.topic) === pack.id).length;
    assert.ok(count >= 15, `Fact/Rumor pack ${pack.id} should have >= 15 items, got ${count}`);
  }
});

test('seeded PRNG produces identical 1v1 setups across independent sessions', () => {
  const seed = 424242;
  const aWord = pickWordleTarget(mulberry32(seed));
  const bWord = pickWordleTarget(mulberry32(seed));
  assert.equal(aWord, bWord);

  const aChimp = generateChimpTiles(7, mulberry32(seed));
  const bChimp = generateChimpTiles(7, mulberry32(seed));
  assert.deepEqual(aChimp, bChimp);

  const aSimon = generateSimonSequence(15, mulberry32(seed));
  const bSimon = generateSimonSequence(15, mulberry32(seed));
  assert.deepEqual(aSimon, bSimon);

  const aMillionaire = buildMillionaireRun(mulberry32(seed));
  const bMillionaire = buildMillionaireRun(mulberry32(seed));
  assert.deepEqual(aMillionaire, bMillionaire);

  const aPlaces = buildGuessPlaceDeck(mulberry32(seed), 5);
  const bPlaces = buildGuessPlaceDeck(mulberry32(seed), 5);
  assert.deepEqual(aPlaces.map((p) => p.id), bPlaces.map((p) => p.id));

  const aFacts = buildFactOrRumorDeck(mulberry32(seed), 10);
  const bFacts = buildFactOrRumorDeck(mulberry32(seed), 10);
  assert.deepEqual(aFacts.map((f) => f.id), bFacts.map((f) => f.id));
});

test('Wordle 2-pass evaluation handles duplicates and Arabic normalization accurately', () => {
  // Duplicate handling: target 'ابريق' has ONE 'ا' at pos 0 and 'ب' at pos 1; guess 'اابجد' -> pos0 correct, pos1 absent, pos2 present
  assert.deepEqual(evaluateWordleGuess('اابجد', 'ابريق'), ['correct', 'absent', 'present', 'absent', 'absent']);
  // Target 'امطار' has TWO 'ا' at pos 0 & 3: guess 'باابا' -> pos0(ب) absent, pos1(ا) present, pos2(ا) present, pos3(ب) absent, pos4(ا) absent
  assert.deepEqual(evaluateWordleGuess('باابا', 'امطار'), ['absent', 'present', 'present', 'absent', 'absent']);
  // Exact normalization match ('أمطار' === 'امطار', 'سحابة' === 'سحابه')
  assert.deepEqual(evaluateWordleGuess('أمطار', 'امطار'), [
    'correct', 'correct', 'correct', 'correct', 'correct'
  ]);
  assert.deepEqual(evaluateWordleGuess('سحابة', 'سحابه'), [
    'correct', 'correct', 'correct', 'correct', 'correct'
  ]);

  // Keyboard merge priority: correct > present > absent
  const kb = mergeWordleKeyboardStates(['بامجد', 'امطار'], 'امطار');
  assert.equal(kb['ا'], 'correct');
  assert.equal(kb['م'], 'correct');
  assert.equal(kb['ب'], 'absent');
});

test('Sudoku generator produces unique-solution boards rapidly for all difficulties and clears pencil notes', () => {
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    const start = performance.now();
    const { puzzle, solution } = generateSudokuPuzzle(difficulty, mulberry32(9911));
    const elapsed = performance.now() - start;

    assert.ok(elapsed < 80, `Sudoku ${difficulty} took ${elapsed.toFixed(1)}ms`);
    const empties = puzzle.filter((v) => v === 0).length;
    assert.equal(empties, SUDOKU_EMPTY_COUNTS[difficulty]);
    assert.equal(countSudokuSolutions(puzzle, 2), 1);
    assert.equal(isSudokuCompleteAndValid(solution, solution), true);
  }

  // Auto-clear pencil notes removes matching digit from row, col, 3x3 box, and cell itself
  const notes: number[][] = Array.from({ length: 81 }, () => [5, 7]);
  const updated = autoClearPencilNotes(notes, 0, 5); // cell (0,0), digit 5
  assert.deepEqual(updated[0], []); // target cleared
  assert.deepEqual(updated[1], [7]); // same row & box cleared 5
  assert.deepEqual(updated[8], [7]); // same row cleared 5
  assert.deepEqual(updated[9], [7]); // same col & box cleared 5
  assert.deepEqual(updated[20], [7]); // same 3x3 box (r=2,c=2) cleared 5
  assert.deepEqual(updated[40], [5, 7]); // unrelated cell untouched
});


test('Chimp, Simon tempo, and Stroop 100% mismatch invariants hold', () => {
  const chimp = generateChimpTiles(12, mulberry32(101));
  assert.equal(chimp.length, 12);
  assert.equal(new Set(chimp.map((c) => c.cellIndex)).size, 12);

  assert.equal(getSimonTempoMs(1).stepMs, 600);
  assert.equal(getSimonTempoMs(5).stepMs, 480);
  assert.equal(getSimonTempoMs(9).stepMs, 380);

  const stroopDeck = generateStroopDeck(250, mulberry32(55));
  for (const card of stroopDeck) {
    assert.notEqual(card.inkColorId, card.wordColorId);
  }
});

test('Millionaire run, 50:50 lifeline, GuessPlace matching, and FactOrRumor scoring behave accurately', () => {
  const run = buildMillionaireRun(mulberry32(1234));
  assert.equal(run.questions.length, 15);
  assert.equal(run.questions[0].tier, 1);
  assert.equal(run.questions[5].tier, 2);
  assert.equal(run.questions[10].tier, 3);
  assert.equal(run.backups[1].tier, 1);
  assert.equal(run.backups[2].tier, 2);
  assert.equal(run.backups[3].tier, 3);

  const eliminated = getMillionaireFiftyFiftyEliminated(run.questions[0], mulberry32(99));
  assert.equal(eliminated.length, 2);
  assert.ok(!eliminated.includes(run.questions[0].correctIndex));

  assert.equal(getMillionaireSafeHaven(4), 0);
  assert.equal(getMillionaireSafeHaven(5), 1000);
  assert.equal(getMillionaireSafeHaven(9), 1000);
  assert.equal(getMillionaireSafeHaven(10), 32000);
  assert.equal(getMillionaireSafeHaven(15), 1000000);

  const makkah = GUESS_PLACES.find((p) => p.id === 'makkah')!;
  const oman = GUESS_PLACES.find((p) => p.id === 'oman')!;
  assert.equal(isGuessPlaceCorrect('مكه المكرمه', makkah), true);
  assert.equal(isGuessPlaceCorrect('سلطنة عمان', oman), true);
  assert.equal(isGuessPlaceCorrect('رمان', oman), false);
  assert.ok(filterGuessPlaceSuggestions('الرياض').some((p) => p.id === 'riyadh'));

  const s1 = scoreFactOrRumorAnswer(true, 0);
  assert.deepEqual(s1, { points: 15, nextStreak: 1 });
  const s2 = scoreFactOrRumorAnswer(true, s1.nextStreak);
  assert.deepEqual(s2, { points: 20, nextStreak: 2 });
  const s3 = scoreFactOrRumorAnswer(false, s2.nextStreak);
  assert.deepEqual(s3, { points: 0, nextStreak: 0 });
});

test('Category selectors filter GuessPlace, Millionaire, and FactOrRumor runs cleanly', () => {
  const footballDeck = buildGuessPlaceDeck(mulberry32(202), 10, ['football']);
  assert.equal(footballDeck.length, 10);
  assert.ok(footballDeck.every((item) => item.category === 'football'));

  const cinemaDeck = buildGuessPlaceDeck(mulberry32(202), 8, ['cinema']);
  assert.equal(cinemaDeck.length, 8);
  assert.ok(cinemaDeck.every((item) => item.category === 'cinema'));

  const mixedDeck = buildGuessPlaceDeck(mulberry32(202), 30, ['all']);
  assert.ok(new Set(mixedDeck.map((p) => p.category)).size >= 3);

  const footballSuggestions = filterGuessPlaceSuggestions('ال', 20, ['football']);
  assert.ok(footballSuggestions.length > 0);
  assert.ok(footballSuggestions.every((p) => p.category === 'football'));
  assert.equal(
    filterGuessPlaceSuggestions('مكة', 6, ['football']).some((p) => p.id === 'makkah'),
    false
  );

  const geoRun = buildMillionaireRun(mulberry32(505), ['geography']);
  assert.equal(geoRun.questions.length, 15);
  assert.ok(geoRun.questions.filter((q) => mapMillionaireCategoryToPack(q.category) === 'geography').length >= 10);

  const spaceFacts = buildFactOrRumorDeck(mulberry32(606), 10, ['space']);
  assert.equal(spaceFacts.length, 10);
  assert.ok(spaceFacts.every((item) => mapFactOrRumorTopicToPack(item.topic) === 'space'));
});

test('resolveDuelWinner enforces fair win, surrender defeat, tiebreakers, draw, and disconnect forfeit', () => {
  // Wordle fewer attempts wins
  const wRes = resolveDuelWinner(
    'wordle',
    'p1',
    { stageLabel: '٣/٦', score: 100, finished: true, won: true, tieValue: -3, elapsedMs: 25000 },
    'p2',
    { stageLabel: '٤/٦', score: 80, finished: true, won: true, tieValue: -4, elapsedMs: 12000 }
  );
  assert.deepEqual(wRes, { winnerId: 'p1', reason: 'normal' });

  // Wordle surrender (won: false, score: 0) loses to opponent who solved (won: true)
  const wSurrender = resolveDuelWinner(
    'wordle',
    'p1',
    { stageLabel: 'استسلم 🏳️', score: 0, finished: true, won: false, tieValue: -100, elapsedMs: 15000 },
    'p2',
    { stageLabel: '٥/٦', score: 65, finished: true, won: true, tieValue: -5, elapsedMs: 40000 }
  );
  assert.deepEqual(wSurrender, { winnerId: 'p2', reason: 'normal' });

  // Wordle mutual surrender / fail ends in draw
  const wBothSurrender = resolveDuelWinner(
    'wordle',
    'p1',
    { stageLabel: 'استسلم 🏳️', score: 0, finished: true, won: false, tieValue: -100, elapsedMs: 15000 },
    'p2',
    { stageLabel: 'استسلم 🏳️', score: 0, finished: true, won: false, tieValue: -100, elapsedMs: 20000 }
  );
  assert.deepEqual(wBothSurrender, { winnerId: 'draw', reason: 'draw' });

  // Sudoku faster solve wins; higher partial score breaks dual-surrender tie
  const sRes = resolveDuelWinner(
    'sudoku',
    'p1',
    { stageLabel: 'مكتملة', score: 100, finished: true, won: true, tieValue: -90000, elapsedMs: 90000 },
    'p2',
    { stageLabel: 'مكتملة', score: 100, finished: true, won: true, tieValue: -65000, elapsedMs: 65000 }
  );
  assert.deepEqual(sRes, { winnerId: 'p2', reason: 'normal' });

  const sSurrender = resolveDuelWinner(
    'sudoku',
    'p1',
    { stageLabel: 'استسلم 🏳️', score: 12, finished: true, won: false, tieValue: -9999999, elapsedMs: 30000 },
    'p2',
    { stageLabel: 'استسلم 🏳️', score: 24, finished: true, won: false, tieValue: -9999999, elapsedMs: 35000 }
  );
  assert.deepEqual(sSurrender, { winnerId: 'p2', reason: 'normal' });

  // Disconnect forfeit overrides progress
  const forfeitRes = resolveDuelWinner(
    'millionaire',
    'p1',
    { stageLabel: '50', score: 50, finished: false },
    'p2',
    { stageLabel: '90', score: 90, finished: false },
    'p2'
  );
  assert.deepEqual(forfeitRes, { winnerId: 'p1', reason: 'forfeit' });
});

test('HostGameEngine handles in-lobby 1v1 duel create, accept, progress sync, winner resolution, rematch, and leave forfeit', async () => {
  const { HostGameEngine } = await import('./hostEngine');
  const snapshots: Record<string, unknown> = {};
  const engine = new HostGameEngine(
    {
      roomCode: 'TEST',
      hostId: 'h1',
      hostPeerId: 'peer-h1',
      hostName: 'الأول',
      hostAvatar: '🦁',
      flashDelayMs: 0
    },
    {
      sendToPlayer: (pid, event, payload) => {
        if (event === 'room:state') snapshots[pid] = payload;
      },
      onHistorySync: () => {}
    }
  );
  const joinRes = engine.handleJoin('peer-p2', 'الثاني', '🦊');
  assert.equal(joinRes.ok, true);
  const p2Id = joinRes.snapshot!.myPlayerId;

  // Create pending duel with selectedCategories
  let createOk = false;
  engine.handleAction(
    'h1',
    'duel:create',
    { gameId: 'guess_place', opponentId: p2Id, selectedCategories: ['football'] },
    (r) => {
      createOk = r.ok;
    }
  );
  assert.equal(createOk, true);
  let snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.status, 'pending');
  assert.equal(snap.activeDuel?.gameId, 'guess_place');
  assert.deepEqual(snap.activeDuel?.selectedCategories, ['football']);

  // Opponent accepts -> active with matchSeed and preserves selectedCategories
  engine.handleAction(p2Id, 'duel:accept', {});
  snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.status, 'active');
  assert.ok(typeof snap.activeDuel?.matchSeed === 'number');
  assert.deepEqual(snap.activeDuel?.selectedCategories, ['football']);

  // Progress updates resolve winner when both finish
  engine.handleAction('h1', 'duel:progress', {
    progress: { stageLabel: 'انتهى', score: 120, finished: true }
  });
  engine.handleAction(p2Id, 'duel:progress', {
    progress: { stageLabel: 'انتهى', score: 95, finished: true }
  });
  snap = engine.buildSnapshot(p2Id);
  assert.equal(snap.activeDuel?.status, 'finished');
  assert.equal(snap.activeDuel?.winnerId, 'h1');
  assert.equal(snap.activeDuel?.winReason, 'normal');

  // Rematch resets to active with new seed, then leaving triggers forfeit win
  engine.handleAction('h1', 'duel:rematch', {});
  snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.status, 'active');

  engine.handleAction(p2Id, 'room:leave', {});
  snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.status, 'finished');
  assert.equal(snap.activeDuel?.winnerId, 'h1');
  assert.equal(snap.activeDuel?.winReason, 'forfeit');
});

test('Daily Wordle produces identical deterministic targets per dateKey and spoiler-free WhatsApp share', () => {
  const key = getLocalDateKey(new Date(2026, 4, 15));
  assert.equal(key, '2026-05-15');
  assert.equal(computeDailyWordleSeed('2026-05-15'), computeDailyWordleSeed('2026-05-15'));

  const w1 = pickDailyWordleTarget('2026-05-15');
  const w2 = pickDailyWordleTarget('2026-05-15');
  const wNext = pickDailyWordleTarget('2026-05-16');
  assert.equal(w1, w2);
  assert.ok(ARABIC_28_RE.test(w1));
  assert.ok(ARABIC_28_RE.test(wNext));

  const share = formatWordleShareText({
    dateKey: '2026-05-15',
    guessesEvaluations: [
      ['absent', 'present', 'absent', 'correct', 'absent'],
      ['correct', 'correct', 'correct', 'correct', 'correct']
    ],
    won: true
  });
  assert.ok(share.includes('2026-05-15'));
  assert.ok(share.includes('🟩🟩🟩🟩🟩'));
  assert.ok(!share.includes(w1));
});

test('Stroop deck never renders matching inkColorId and wordColorId', () => {
  const deck = generateStroopDeck(220, mulberry32(9911));
  assert.equal(deck.length, 220);
  for (const card of deck) {
    assert.notEqual(card.inkColorId, card.wordColorId);
  }
});

test('duelSyncEngine handles Host-first and Guest-first flows across BUZZ_RACE, SYNC_ROUND, clues, timeouts, and duplicate/stale guards', async () => {
  const {
    advanceToNextDuelRound,
    checkDuelRoundTimeout,
    computeGuessPlaceClockClue,
    createDuelEngineRuntimeState,
    GUESS_PLACE_CLUE_INTERVAL_MS,
    processDuelSubmission
  } = await import('./duelSyncEngine');

  // Progressive GuessPlace clock clues: 0s=1(100), 9s=2(80), 18s=3(60), 27s=4(40), 36s=5(20)
  const t0 = 1_000_000;
  assert.deepEqual(computeGuessPlaceClockClue(t0, t0), { unlockedHints: 1, pointsAvailable: 100 });
  assert.deepEqual(computeGuessPlaceClockClue(t0, t0 + GUESS_PLACE_CLUE_INTERVAL_MS), {
    unlockedHints: 2,
    pointsAvailable: 80
  });
  assert.deepEqual(computeGuessPlaceClockClue(t0, t0 + GUESS_PLACE_CLUE_INTERVAL_MS * 4), {
    unlockedHints: 5,
    pointsAvailable: 20
  });

  // BUZZ_RACE: Host wrong/pass locks ONLY Host, Guest steals round!
  let buzz = createDuelEngineRuntimeState({
    gameId: 'guess_place',
    duelMode: 'BUZZ_RACE',
    matchSeed: 4242,
    playerIds: ['host1', 'guest1'],
    playerNames: { host1: 'نواف', guest1: 'سعد' },
    totalRounds: 3,
    startedAt: t0
  });
  assert.equal(buzz.phase, 'active');
  assert.equal(buzz.roundSeq, 0);

  // Host submits wrong answer -> only Host locked, round remains active
  const rHostWrong = processDuelSubmission(
    buzz,
    { playerId: 'host1', roundSeq: 0, answer: 'خطأ', isCorrect: false, isPass: false, elapsedMs: 3000 },
    t0 + 3000
  );
  assert.equal(rHostWrong.didResolveRound, false);
  buzz = rHostWrong.nextState;
  assert.equal(buzz.phase, 'active');
  assert.deepEqual(buzz.lockedWrongPlayerIds, ['host1']);
  assert.equal(buzz.resolved, null);

  // Host rapid double-submit -> ignored idempotently
  const rHostDup = processDuelSubmission(
    buzz,
    { playerId: 'host1', roundSeq: 0, answer: 'ثانية', isCorrect: true, isPass: false, elapsedMs: 3500 },
    t0 + 3500
  );
  assert.equal(rHostDup.ignoredReason, 'duplicate_submission');

  // Guest steals round on 2nd clue tier (+80 pts)
  const rGuestSteal = processDuelSubmission(
    buzz,
    {
      playerId: 'guest1',
      roundSeq: 0,
      answer: buzz.questionMetaList[0].correctAnswer,
      isCorrect: true,
      isPass: false,
      elapsedMs: 10_000
    },
    t0 + 10_000
  );
  assert.equal(rGuestSteal.didResolveRound, true);
  buzz = rGuestSteal.nextState;
  assert.equal(buzz.phase, 'round_resolved');
  assert.equal(buzz.resolved?.winnerPlayerId, 'guest1');
  assert.equal(buzz.scores.guest1, 80);
  assert.equal(buzz.scores.host1, 0);

  // Stale roundSeq ignored
  const rStale = processDuelSubmission(
    buzz,
    { playerId: 'host1', roundSeq: 99, answer: 'x', isCorrect: true, isPass: false, elapsedMs: 100 },
    t0 + 11_000
  );
  assert.ok(rStale.ignoredReason);

  // Advance to round 1 & test timeout resolution
  const adv1 = advanceToNextDuelRound(buzz, t0 + 13_000);
  assert.equal(adv1.didFinishMatch, false);
  buzz = adv1.nextState;
  assert.equal(buzz.roundSeq, 1);
  assert.equal(buzz.phase, 'active');

  const toRes = checkDuelRoundTimeout(buzz, (buzz.roundEndsAt ?? t0) + 100);
  assert.equal(toRes.didResolveRound, true);
  assert.equal(toRes.nextState.resolved?.reason, 'timeout');

  // SYNC_ROUND in Fact or Rumor: Host-first waits for Guest before resolving & revealing
  let syncState = createDuelEngineRuntimeState({
    gameId: 'fact_or_rumor',
    duelMode: 'SYNC_ROUND',
    matchSeed: 7777,
    playerIds: ['host1', 'guest1'],
    playerNames: { host1: 'نواف', guest1: 'سعد' },
    totalRounds: 2,
    startedAt: t0
  });
  const q0Bool = Boolean(syncState.questionMetaList[0].correctBool);
  const sHost = processDuelSubmission(
    syncState,
    { playerId: 'host1', roundSeq: 0, answer: q0Bool, isCorrect: true, isPass: false, elapsedMs: 1800 },
    t0 + 1800
  );
  assert.equal(sHost.didResolveRound, false);
  syncState = sHost.nextState;
  assert.equal(syncState.phase, 'active');
  assert.equal(syncState.resolved, null);

  // Guest passes -> now both resolved, Host wins round & answer revealed
  const sGuestPass = processDuelSubmission(
    syncState,
    { playerId: 'guest1', roundSeq: 0, answer: null, isCorrect: false, isPass: true, elapsedMs: 2500 },
    t0 + 2500
  );
  assert.equal(sGuestPass.didResolveRound, true);
  assert.equal(sGuestPass.nextState.phase, 'round_resolved');
  assert.equal(sGuestPass.nextState.resolved?.winnerPlayerId, 'host1');
  assert.equal(sGuestPass.nextState.resolved?.submissions.guest1.isPass, true);
});

test('HostGameEngine coordinates dual-client BUZZ_RACE (Host-first & Guest-first), Wordle 30s grace, Sudoku 60s grace, and atomic rematch', async () => {
  const { HostGameEngine } = await import('./hostEngine');
  const engine = new HostGameEngine(
    {
      roomCode: 'SYNC',
      hostId: 'h1',
      hostPeerId: 'peer-h1',
      hostName: 'الهوست',
      hostAvatar: '🦁',
      flashDelayMs: 0
    },
    {
      sendToPlayer: () => {},
      onHistorySync: () => {}
    }
  );
  const joinRes = engine.handleJoin('peer-g1', 'الضيف', '🦅');
  assert.equal(joinRes.ok, true);
  const g1Id = joinRes.snapshot!.myPlayerId;

  // 1) Guest-first win in BUZZ_RACE Millionaire (2 rounds)
  engine.handleAction('h1', 'duel:create', {
    gameId: 'millionaire',
    duelMode: 'BUZZ_RACE',
    opponentId: g1Id,
    totalRounds: 2
  });
  let snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.duelMode, 'BUZZ_RACE');

  engine.handleAction(g1Id, 'duel:accept', {});
  snap = engine.buildSnapshot(g1Id);
  assert.equal(snap.activeDuel?.status, 'active');
  assert.equal(snap.activeDuel?.syncState?.roundSeq, 0);

  // Guest answers round 0 correctly via duel:submit (we inspect runtime meta via private field or send known payload)
  const syncRuntime = (engine as unknown as {
    duelSyncRuntime: { questionMetaList: Array<{ correctIndex?: number }> } | null;
  }).duelSyncRuntime;
  assert.ok(syncRuntime);
  const r0Idx = syncRuntime.questionMetaList[0].correctIndex!;
  const r1Idx = syncRuntime.questionMetaList[1].correctIndex!;

  engine.handleAction(g1Id, 'duel:submit', {
    roundSeq: 0,
    answer: r0Idx,
    isCorrect: true,
    isPass: false,
    elapsedMs: 1200
  });
  snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.syncState?.phase, 'round_resolved');
  assert.equal(snap.activeDuel?.syncState?.resolved?.winnerPlayerId, g1Id);

  // Advance to round 1 -> Host answers first
  engine.handleAction(g1Id, 'duel:advance', { roundSeq: 0 });
  snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.syncState?.roundSeq, 1);

  engine.handleAction('h1', 'duel:submit', {
    roundSeq: 1,
    answer: r1Idx,
    isCorrect: true,
    isPass: false,
    elapsedMs: 900
  });
  snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.syncState?.resolved?.winnerPlayerId, 'h1');

  // Advance after final question -> finished cleanly with higher Millionaire score winning
  engine.handleAction('h1', 'duel:advance', { roundSeq: 1 });
  snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.status, 'finished');
  assert.equal(snap.activeDuel?.winnerId, 'h1');

  // Atomic rematch resets syncState cleanly
  engine.handleAction('h1', 'duel:rematch', {});
  snap = engine.buildSnapshot(g1Id);
  assert.equal(snap.activeDuel?.status, 'active');
  assert.equal(snap.activeDuel?.syncState?.roundSeq, 0);
  assert.equal(snap.activeDuel?.syncState?.scores[g1Id], 0);

  // Close active duel before starting Wordle 30s Grace Window test
  engine.handleAction('h1', 'duel:close', {});

  // 2) Wordle 30s Grace Window & Grace Finish Now
  engine.handleAction('h1', 'duel:create', { gameId: 'wordle', opponentId: g1Id });
  engine.handleAction(g1Id, 'duel:accept', {});
  engine.handleAction('h1', 'duel:progress', {
    progress: {
      stageLabel: 'فاز (٣/٦)',
      score: 400,
      finished: true,
      won: true,
      solved: true,
      attempts: 3,
      elapsedMs: 14000
    }
  });
  snap = engine.buildSnapshot(g1Id);
  assert.equal(snap.activeDuel?.status, 'active');
  assert.ok(snap.activeDuel?.syncState?.graceEndsAt);
  const graceDelta =
    (snap.activeDuel!.syncState!.graceEndsAt ?? 0) - (snap.activeDuel!.syncState!.graceStartedAt ?? 0);
  assert.equal(graceDelta, 30_000);

  engine.handleAction(g1Id, 'duel:grace_finish', {});
  snap = engine.buildSnapshot(g1Id);
  assert.equal(snap.activeDuel?.status, 'finished');
  assert.equal(snap.activeDuel?.winnerId, 'h1');

  // 3) Sudoku 60s Grace Window + Mistakes/Solved Tiebreaker
  engine.handleAction('h1', 'duel:create', { gameId: 'sudoku', difficulty: 'easy', opponentId: g1Id });
  engine.handleAction(g1Id, 'duel:accept', {});
  engine.handleAction(g1Id, 'duel:progress', {
    progress: {
      stageLabel: 'اكتملت ✓',
      score: 36,
      finished: true,
      won: true,
      solved: true,
      mistakes: 1,
      filledCells: 36,
      elapsedMs: 45000
    }
  });
  snap = engine.buildSnapshot('h1');
  assert.ok(snap.activeDuel?.syncState?.graceEndsAt);
  const sudokuDelta =
    (snap.activeDuel!.syncState!.graceEndsAt ?? 0) - (snap.activeDuel!.syncState!.graceStartedAt ?? 0);
  assert.equal(sudokuDelta, 60_000);

  engine.handleAction('h1', 'duel:progress', {
    progress: {
      stageLabel: 'اكتملت ✓',
      score: 36,
      finished: true,
      won: true,
      solved: true,
      mistakes: 0,
      filledCells: 36,
      elapsedMs: 55000
    }
  });
  snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.status, 'finished');
  // Fewer mistakes (0 vs 1) wins Sudoku tiebreaker!
  assert.equal(snap.activeDuel?.winnerId, 'h1');
});

test('resolveDuelWinner handles gaveUp forfeits cleanly in Millionaire, FactOrRumor, and GuessPlace', () => {
  const milForfeit = resolveDuelWinner(
    'millionaire',
    'p1',
    { stageLabel: 'انسحب 🏳️', score: 9, finished: true, won: false, gaveUp: true },
    'p2',
    { stageLabel: 'السؤال 6', score: 6, finished: true, won: false, gaveUp: false }
  );
  assert.deepEqual(milForfeit, { winnerId: 'p2', reason: 'forfeit' });

  const factBothGiveUp = resolveDuelWinner(
    'fact_or_rumor',
    'p1',
    { stageLabel: 'انسحب 🏳️', score: 5, finished: true, won: false, gaveUp: true },
    'p2',
    { stageLabel: 'انسحب 🏳️', score: 8, finished: true, won: false, gaveUp: true }
  );
  assert.deepEqual(factBothGiveUp, { winnerId: 'p2', reason: 'normal' });

  const placeForfeit = resolveDuelWinner(
    'guess_place',
    'p1',
    { stageLabel: '١٠ إجابة صحيحة', score: 100, finished: true },
    'p2',
    { stageLabel: 'انسحب 🏳️', score: 140, finished: true, gaveUp: true }
  );
  assert.deepEqual(placeForfeit, { winnerId: 'p1', reason: 'forfeit' });
});


import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORDLE_DICTIONARY,
  WORDLE_TARGETS
} from '../shared/datasets/wordleWords';
import { MILLIONAIRE_QUESTIONS } from '../shared/datasets/millionaireQuestions';
import { GUESS_PLACES } from '../shared/datasets/guessPlaces';
import { FACT_OR_RUMOR_ITEMS } from '../shared/datasets/factOrRumor';
import { mulberry32 } from '../utils/seededRandom';
import {
  autoClearPencilNotes,
  buildFactOrRumorDeck,
  buildGuessPlaceDeck,
  buildMillionaireRun,
  countSudokuSolutions,
  create2048Board,
  evaluateWordleGuess,
  filterGuessPlaceSuggestions,
  generateChimpTiles,
  generateSimonSequence,
  generateStroopDeck,
  generateSudokuPuzzle,
  getMillionaireFiftyFiftyEliminated,
  getMillionaireSafeHaven,
  getSimonTempoMs,
  has2048Moves,
  isGuessPlaceCorrect,
  isSudokuCompleteAndValid,
  isValidWordleGuess,
  mergeWordleKeyboardStates,
  pickWordleTarget,
  resolveDuelWinner,
  scoreFactOrRumorAnswer,
  slide2048Board,
  SUDOKU_EMPTY_COUNTS
} from './soloGamesLogic';

const ARABIC_28_RE = /^[ابتثجحخدذرزسشصضطظعغفقكلمنهوي]{5}$/;

test('datasets meet minimum sizes and structural invariants', () => {
  assert.ok(WORDLE_TARGETS.length >= 400, `Expected >=400 targets, got ${WORDLE_TARGETS.length}`);
  assert.ok(WORDLE_DICTIONARY.length >= 1500, `Expected >=1500 dict words, got ${WORDLE_DICTIONARY.length}`);
  for (const w of WORDLE_TARGETS) {
    assert.ok(ARABIC_28_RE.test(w), `Invalid Wordle target: ${w}`);
    assert.ok(isValidWordleGuess(w), `Target missing from dictionary: ${w}`);
  }
  for (const w of WORDLE_DICTIONARY) {
    assert.ok(ARABIC_28_RE.test(w), `Invalid Wordle dict entry: ${w}`);
  }

  assert.ok(MILLIONAIRE_QUESTIONS.length >= 200, `Expected >=200 millionaire Qs`);
  assert.ok(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 1).length >= 60);
  assert.ok(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 2).length >= 60);
  assert.ok(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 3).length >= 60);
  for (const q of MILLIONAIRE_QUESTIONS) {
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
  }

  assert.ok(GUESS_PLACES.length >= 120, `Expected >=120 guess places, got ${GUESS_PLACES.length}`);
  for (const p of GUESS_PLACES) {
    assert.equal(p.clues.length, 5);
    assert.ok(p.canonicalName.trim().length > 0);
  }

  assert.ok(FACT_OR_RUMOR_ITEMS.length >= 200, `Expected >=200 fact/rumor items`);
  assert.ok(FACT_OR_RUMOR_ITEMS.filter((x) => x.isFact).length >= 100);
  assert.ok(FACT_OR_RUMOR_ITEMS.filter((x) => !x.isFact).length >= 100);
  for (const item of FACT_OR_RUMOR_ITEMS) {
    assert.ok(item.explanation.trim().length > 8);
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

test('Dallah 2048 merges once per move, tracks score, and detects game over cleanly', () => {
  const initial = create2048Board(mulberry32(77));
  assert.equal(initial.filter((v) => v > 0).length, 2);

  // [2, 2, 2, 2] sliding left must produce [4, 4, 0, 0] (+8 pts), NEVER [8, 0, 0, 0]
  const board = [
    2, 2, 2, 2,
    4, 0, 4, 8,
    0, 0, 0, 0,
    2, 4, 8, 16
  ];
  const res = slide2048Board(board, 'left');
  assert.equal(res.moved, true);
  assert.equal(res.scoreGained, 8 + 8);
  assert.deepEqual(res.board.slice(0, 4), [4, 4, 0, 0]);
  assert.deepEqual(res.board.slice(4, 8), [8, 8, 0, 0]);

  const stuckBoard = [
    2, 4, 2, 4,
    4, 2, 4, 2,
    2, 4, 2, 4,
    4, 2, 4, 2
  ];
  assert.equal(has2048Moves(stuckBoard), false);
  assert.equal(has2048Moves(board), true);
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

test('resolveDuelWinner enforces fair win, tiebreakers, draw, and disconnect forfeit', () => {
  // Wordle fewer attempts wins
  const wRes = resolveDuelWinner(
    'wordle',
    'p1',
    { stageLabel: '٣/٦', score: 100, finished: true, won: true, tieValue: -3, elapsedMs: 25000 },
    'p2',
    { stageLabel: '٤/٦', score: 80, finished: true, won: true, tieValue: -4, elapsedMs: 12000 }
  );
  assert.deepEqual(wRes, { winnerId: 'p1', reason: 'normal' });

  // Sudoku faster solve wins
  const sRes = resolveDuelWinner(
    'sudoku',
    'p1',
    { stageLabel: 'مكتملة', score: 100, finished: true, won: true, tieValue: -90000, elapsedMs: 90000 },
    'p2',
    { stageLabel: 'مكتملة', score: 100, finished: true, won: true, tieValue: -65000, elapsedMs: 65000 }
  );
  assert.deepEqual(sRes, { winnerId: 'p2', reason: 'normal' });

  // Disconnect forfeit overrides progress
  const forfeitRes = resolveDuelWinner(
    'stroop',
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

  // Create pending duel
  let createOk = false;
  engine.handleAction('h1', 'duel:create', { gameId: 'stroop', opponentId: p2Id }, (r) => {
    createOk = r.ok;
  });
  assert.equal(createOk, true);
  let snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.status, 'pending');
  assert.equal(snap.activeDuel?.gameId, 'stroop');

  // Opponent accepts -> active with matchSeed
  engine.handleAction(p2Id, 'duel:accept', {});
  snap = engine.buildSnapshot('h1');
  assert.equal(snap.activeDuel?.status, 'active');
  assert.ok(typeof snap.activeDuel?.matchSeed === 'number');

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

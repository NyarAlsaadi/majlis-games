import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONNECTIONS_PUZZLES,
  pickDailyConnectionsPuzzle,
  pickDiverseSoloConnectionsPuzzle,
  pickSeededConnectionsPuzzle
} from '../data/connectionsData.ts';
import { normalizeArabicWord } from '../utils/arabicNormalize.ts';
import { resetGameHistory } from './smartRandom.ts';
import {
  buildConnectionsShareText,
  buildPuzzleTiles,
  CONNECTIONS_MAX_MISTAKES,
  evaluateConnectionsGuess,
  makeConnectionsComboKey,
  pickHintTileIds,
  resolveConnectionsTiebreaker,
  shuffleUnsolvedTiles
} from './connectionsLogic.ts';
import { resolveDuelWinner } from './soloGamesLogic.ts';
import {
  CONNECTIONS_GRACE_MS,
  createDuelEngineRuntimeState,
  triggerPuzzleGraceCountdown
} from './duelSyncEngine.ts';
import { mulberry32 } from '../utils/seededRandom.ts';

test('CONNECTIONS_PUZZLES data audit: 26 puzzles, 4x4 unique normalized words, unique IDs & titles', () => {
  assert.ok(CONNECTIONS_PUZZLES.length >= 24, `Expected >=24 puzzles, got ${CONNECTIONS_PUZZLES.length}`);
  assert.equal(CONNECTIONS_PUZZLES.length, 26);

  const seenPuzzleIds = new Set<string>();
  const seenGroupIds = new Set<string>();
  const seenGroupTitles = new Set<string>();

  for (const puzzle of CONNECTIONS_PUZZLES) {
    assert.ok(!seenPuzzleIds.has(puzzle.id), `Duplicate puzzle id: ${puzzle.id}`);
    seenPuzzleIds.add(puzzle.id);
    assert.equal(puzzle.groups.length, 4, `Puzzle ${puzzle.id} must have 4 groups`);

    const tiers = new Set<number>();
    const rawNormWords = new Set<string>();
    const stemNormWords = new Set<string>();

    for (const group of puzzle.groups) {
      assert.ok(!seenGroupIds.has(group.id), `Duplicate group id: ${group.id}`);
      seenGroupIds.add(group.id);

      const normTitle = normalizeArabicWord(group.title, { stripAl: false });
      assert.ok(!seenGroupTitles.has(normTitle), `Duplicate group title across puzzles: ${group.title} (${puzzle.id})`);
      seenGroupTitles.add(normTitle);

      tiers.add(group.tier);
      assert.equal(group.words.length, 4, `Group ${group.id} must have 4 words`);

      for (const word of group.words) {
        assert.ok(word.trim().length > 0, `Empty word in ${group.id}`);
        const norm = normalizeArabicWord(word, { stripAl: false });
        const stem = normalizeArabicWord(word, { stripAl: true });
        assert.ok(!rawNormWords.has(norm), `Duplicate normalized word "${word}" in puzzle ${puzzle.id}`);
        assert.ok(!stemNormWords.has(stem), `Duplicate Al-stripped word "${word}" in puzzle ${puzzle.id}`);
        rawNormWords.add(norm);
        stemNormWords.add(stem);
      }
    }

    assert.deepEqual([...tiers].sort(), [1, 2, 3, 4], `Puzzle ${puzzle.id} must contain tiers 1,2,3,4`);
    assert.equal(rawNormWords.size, 16, `Puzzle ${puzzle.id} must have 16 unique normalized words`);
  }
});

test('Daily, seeded 1v1, and persistent Solo shuffle-bag pickers work reliably', () => {
  // Daily determinism
  const d1 = pickDailyConnectionsPuzzle('2026-12-19');
  const d2 = pickDailyConnectionsPuzzle('2026-12-19');
  assert.equal(d1.puzzle.id, d2.puzzle.id);
  assert.equal(d1.seed, d2.seed);

  // Seeded 1v1 determinism
  const s1 = pickSeededConnectionsPuzzle(424242);
  const s2 = pickSeededConnectionsPuzzle(424242);
  assert.equal(s1.puzzle.id, s2.puzzle.id);

  // Solo persistent shuffle-bag cycles through all 26 puzzles without repeating
  resetGameHistory('connections_puzzles');
  const pickedIds = new Set<string>();
  for (let i = 0; i < CONNECTIONS_PUZZLES.length; i++) {
    const draw = pickDiverseSoloConnectionsPuzzle();
    assert.ok(!pickedIds.has(draw.puzzle.id), `Unexpected repeat before exhausting pool: ${draw.puzzle.id}`);
    pickedIds.add(draw.puzzle.id);
  }
  assert.equal(pickedIds.size, CONNECTIONS_PUZZLES.length);
  resetGameHistory('connections_puzzles');
});

test('Connections evaluation: correct, one_away, wrong, duplicate order-insensitive guard, shuffle & hint', () => {
  const puzzle = CONNECTIONS_PUZZLES[0];
  const g1 = puzzle.groups[0];
  const g2 = puzzle.groups[1];
  const solved = new Set<string>();
  const tried = new Set<string>();

  // Correct guess
  const correctEval = evaluateConnectionsGuess(puzzle, g1.words, solved, tried);
  assert.equal(correctEval.status, 'correct');
  assert.equal(correctEval.matchedGroup?.id, g1.id);
  assert.deepEqual(correctEval.tileTiers, [1, 1, 1, 1]);

  // One Away (3 from g2 + 1 from g3)
  const g3 = puzzle.groups[2];
  const oneAwayWords = [g2.words[0], g2.words[1], g2.words[2], g3.words[0]];
  const oneAwayEval = evaluateConnectionsGuess(puzzle, oneAwayWords, new Set([g1.id]), tried);
  assert.equal(oneAwayEval.status, 'one_away');
  tried.add(oneAwayEval.comboKey);

  // Duplicate guard regardless of word order
  const reorderedOneAway = [g3.words[0], g2.words[2], g2.words[0], g2.words[1]];
  assert.equal(makeConnectionsComboKey(reorderedOneAway), oneAwayEval.comboKey);
  const dupEval = evaluateConnectionsGuess(puzzle, reorderedOneAway, new Set([g1.id]), tried);
  assert.equal(dupEval.status, 'duplicate');

  // Pure wrong (2 + 2)
  const wrongWords = [g2.words[0], g2.words[1], g3.words[0], g3.words[1]];
  const wrongEval = evaluateConnectionsGuess(puzzle, wrongWords, new Set([g1.id]), tried);
  assert.equal(wrongEval.status, 'wrong');

  // Shuffle preserves tile IDs and changes order
  const tiles = buildPuzzleTiles(puzzle, mulberry32(999));
  const shuffled = shuffleUnsolvedTiles(tiles, mulberry32(1001));
  assert.equal(shuffled.length, 16);
  assert.deepEqual(
    shuffled.map((t) => t.id).sort(),
    tiles.map((t) => t.id).sort()
  );
  assert.ok(shuffled.some((t, i) => t.id !== tiles[i].id));

  // Hint picks 2 tiles belonging to one unsolved group
  const hintIds = pickHintTileIds(puzzle, tiles, new Set([g1.id]), mulberry32(77));
  assert.equal(hintIds.length, 2);
  const hintTiles = tiles.filter((t) => hintIds.includes(t.id));
  assert.equal(hintTiles[0].groupId, hintTiles[1].groupId);
  assert.notEqual(hintTiles[0].groupId, g1.id);
});

test('Spoiler-free WhatsApp share card excludes all puzzle words and group titles', () => {
  const puzzle = CONNECTIONS_PUZZLES[0];
  const share = buildConnectionsShareText({
    puzzleNumber: 1,
    isDaily: true,
    dateKey: '2026-12-19',
    won: true,
    groupsSolved: 4,
    mistakes: 1,
    elapsedMs: 102_000,
    hintUsed: true,
    guessHistory: [
      [1, 1, 1, 2],
      [1, 1, 1, 1],
      [2, 2, 2, 2],
      [3, 3, 3, 3],
      [4, 4, 4, 4]
    ]
  });

  assert.ok(share.includes('روابط'));
  assert.ok(share.includes('01:42'));
  assert.ok(share.includes('مع تلميح'));
  assert.ok(share.includes('🟨🟨🟨🟩'));
  assert.ok(share.includes('🟪🟪🟪🟪'));
  assert.ok(share.includes(`أخطاء: 1/${CONNECTIONS_MAX_MISTAKES}`));

  for (const g of puzzle.groups) {
    assert.ok(!share.includes(g.title), `Share text leaked group title: ${g.title}`);
    for (const w of g.words) {
      assert.ok(!share.includes(w), `Share text leaked word: ${w}`);
    }
  }
});

test('Connections 1v1 tiebreaker ordering & 45s grace window', () => {
  // 1. Most groups solved
  assert.equal(
    resolveConnectionsTiebreaker(
      { groupsSolved: 3, mistakes: 0, elapsedMs: 10_000 },
      { groupsSolved: 2, mistakes: 0, elapsedMs: 5_000 }
    ).winner,
    'p1'
  );

  // 2. Non-surrendered beats surrendered at equal groups
  assert.equal(
    resolveConnectionsTiebreaker(
      { groupsSolved: 2, mistakes: 3, elapsedMs: 80_000, gaveUp: true },
      { groupsSolved: 2, mistakes: 4, elapsedMs: 120_000, gaveUp: false }
    ).winner,
    'p2'
  );

  // 3. Fewest mistakes
  assert.equal(
    resolveConnectionsTiebreaker(
      { groupsSolved: 4, mistakes: 1, elapsedMs: 90_000 },
      { groupsSolved: 4, mistakes: 2, elapsedMs: 40_000 }
    ).winner,
    'p1'
  );

  // 4. Fastest time
  assert.equal(
    resolveConnectionsTiebreaker(
      { groupsSolved: 4, mistakes: 1, elapsedMs: 65_000 },
      { groupsSolved: 4, mistakes: 1, elapsedMs: 58_000 }
    ).winner,
    'p2'
  );

  // 5. Exact draw
  assert.equal(
    resolveConnectionsTiebreaker(
      { groupsSolved: 4, mistakes: 1, elapsedMs: 60_000 },
      { groupsSolved: 4, mistakes: 1, elapsedMs: 60_000 }
    ).winner,
    'draw'
  );

  // Verify resolveDuelWinner('connections', ...) matches identically
  const res = resolveDuelWinner(
    'connections',
    'host',
    { stageLabel: '', score: 4, tieValue: 4, mistakes: 0, elapsedMs: 70_000, finished: true, won: true },
    'guest',
    { stageLabel: '', score: 4, tieValue: 4, mistakes: 1, elapsedMs: 50_000, finished: true, won: true }
  );
  assert.equal(res.winnerId, 'host');
  assert.equal(res.reason, 'normal');

  // Verify 45s grace countdown triggers symmetrically on Connections
  const rt = createDuelEngineRuntimeState({
    gameId: 'connections',
    duelMode: 'INDEPENDENT',
    matchSeed: 12345,
    playerIds: ['host', 'guest'],
    playerNames: { host: 'أحمد', guest: 'فهد' },
    startedAt: 1_000_000
  });
  const hostGrace = triggerPuzzleGraceCountdown(rt, 'host', 1_050_000);
  assert.equal(hostGrace.triggered, true);
  assert.equal(hostGrace.nextState.graceEndsAt, 1_050_000 + CONNECTIONS_GRACE_MS);
  assert.equal(CONNECTIONS_GRACE_MS, 45_000);

  // Double-trigger is ignored once active
  const secondTrigger = triggerPuzzleGraceCountdown(hostGrace.nextState, 'guest', 1_055_000);
  assert.equal(secondTrigger.triggered, false);

  // Guest-first grace trigger
  const guestGrace = triggerPuzzleGraceCountdown(rt, 'guest', 1_060_000);
  assert.equal(guestGrace.triggered, true);
  assert.equal(guestGrace.nextState.graceTriggeredById, 'guest');
  assert.equal(guestGrace.nextState.graceEndsAt, 1_060_000 + 45_000);
});

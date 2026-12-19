import test from 'node:test';
import assert from 'node:assert/strict';
import { SPELLING_BEE_PUZZLES } from '../data/spellingBeeData.ts';
import { normalizeArabicWord } from '../utils/arabicNormalize.ts';
import { setSpellingBeeCache } from '../shared/datasets/datasetCache.ts';
import { HostGameEngine } from './hostEngine.ts';
import { resolveDuelWinner } from './soloGamesLogic.ts';
import { resetGameHistory } from './smartRandom.ts';
import {
  SPELLING_BEE_BAG_KEY,
  SPELLING_BEE_RANKS,
  buildSpellingBeeHintMatrix,
  buildSpellingBeeShareText,
  computeSpellingBeeWordDiff,
  evaluateSpellingBeeGuess,
  formatMmSs,
  getRankThresholds,
  getSpellingBeeRankProgress,
  pickDailySpellingBeePuzzle,
  pickNextSoloSpellingBeePuzzle,
  pickSeededSpellingBeePuzzle,
  resolveSpellingBeeTiebreaker,
  scoreSpellingBeeWord
} from './spellingBeeLogic.ts';

test('SPELLING_BEE_PUZZLES passes strict data integrity audit (22 puzzles, 7 distinct letters, zero الـ, >=1 pangram)', () => {
  assert.ok(SPELLING_BEE_PUZZLES.length >= 20, `Expected >= 20 puzzles, got ${SPELLING_BEE_PUZZLES.length}`);

  const puzzleIds = new Set<string>();
  const hiveSignatures = new Set<string>();
  let totalWords = 0;
  let totalPangrams = 0;

  for (const puzzle of SPELLING_BEE_PUZZLES) {
    assert.ok(!puzzleIds.has(puzzle.id), `Duplicate puzzle id: ${puzzle.id}`);
    puzzleIds.add(puzzle.id);

    assert.equal(puzzle.letters.length, 7, `${puzzle.id}: must have exactly 7 letters`);
    const normalizedLetters = puzzle.letters.map((l) => normalizeArabicWord(l, { stripAl: false }));
    assert.deepEqual(
      puzzle.letters,
      normalizedLetters,
      `${puzzle.id}: letters must already be normalized`
    );

    const letterSet = new Set(puzzle.letters);
    assert.equal(letterSet.size, 7, `${puzzle.id}: all 7 hive letters must be strictly distinct`);
    assert.ok(
      letterSet.has(puzzle.centerLetter),
      `${puzzle.id}: centerLetter ${puzzle.centerLetter} must be inside hive`
    );

    const sig = `${puzzle.centerLetter}:${[...puzzle.letters].sort().join('')}`;
    assert.ok(!hiveSignatures.has(sig), `${puzzle.id}: duplicate hive signature ${sig}`);
    hiveSignatures.add(sig);

    assert.ok(
      puzzle.words.length >= 18,
      `${puzzle.id}: expected >= 18 words, got ${puzzle.words.length}`
    );

    const seenWords = new Set<string>();
    let pangramCount = 0;
    let computedMaxPoints = 0;

    for (const entry of puzzle.words) {
      const norm = normalizeArabicWord(entry.word, { stripAl: false }).replace(/\s+/g, '');
      assert.equal(
        entry.normalized,
        norm,
        `${puzzle.id}: normalized mismatch for "${entry.word}" (expected ${norm}, got ${entry.normalized})`
      );
      assert.ok(
        entry.normalized.length >= 3,
        `${puzzle.id}: word "${entry.word}" shorter than 3 chars`
      );
      assert.ok(
        !seenWords.has(entry.normalized),
        `${puzzle.id}: duplicate normalized word "${entry.normalized}"`
      );
      seenWords.add(entry.normalized);

      assert.ok(
        !(entry.normalized.length > 3 && entry.normalized.startsWith('ال')),
        `${puzzle.id}: forbidden definite article الـ word "${entry.word}"`
      );

      assert.ok(
        entry.normalized.includes(puzzle.centerLetter),
        `${puzzle.id}: word "${entry.word}" missing centerLetter "${puzzle.centerLetter}"`
      );

      const usedLetters = new Set<string>();
      for (const ch of entry.normalized) {
        assert.ok(
          letterSet.has(ch),
          `${puzzle.id}: word "${entry.word}" contains out-of-hive letter "${ch}"`
        );
        usedLetters.add(ch);
      }

      const reallyPangram = usedLetters.size === 7;
      assert.equal(
        Boolean(entry.isPangram),
        reallyPangram,
        `${puzzle.id}: isPangram flag mismatch for "${entry.word}" (used ${usedLetters.size}/7)`
      );
      if (reallyPangram) pangramCount += 1;

      computedMaxPoints += scoreSpellingBeeWord(entry.normalized, reallyPangram);
    }

    assert.ok(pangramCount >= 1, `${puzzle.id}: must have at least 1 real pangram`);
    assert.equal(
      puzzle.maxPoints,
      computedMaxPoints,
      `${puzzle.id}: maxPoints mismatch (stored=${puzzle.maxPoints}, computed=${computedMaxPoints})`
    );

    totalWords += puzzle.words.length;
    totalPangrams += pangramCount;
  }

  const avg = totalWords / SPELLING_BEE_PUZZLES.length;
  console.log(
    `[AUDIT] SPELLING_BEE: ${SPELLING_BEE_PUZZLES.length} puzzles, ${totalWords} words (avg ${avg.toFixed(1)}/puzzle), ${totalPangrams} pangrams`
  );
  assert.ok(avg >= 20, `Average words per puzzle should be >= 20, got ${avg.toFixed(1)}`);
});

test('Scoring and 7-tier Rank Ladder compute exact thresholds and pointsToNext', () => {
  assert.equal(scoreSpellingBeeWord('باب', false), 1);
  assert.equal(scoreSpellingBeeWord('كتاب', false), 4);
  assert.equal(scoreSpellingBeeWord('مكتبه', false), 5);
  assert.equal(scoreSpellingBeeWord('مدرسه', false), 5);
  assert.equal(scoreSpellingBeeWord('برمجه', true), 12);
  assert.equal(scoreSpellingBeeWord('مستقبل', true), 13);

  assert.equal(SPELLING_BEE_RANKS.length, 7);
  assert.equal(SPELLING_BEE_RANKS[0].label, 'مبتدئ');
  assert.equal(SPELLING_BEE_RANKS[6].label, 'ملك الخلية 👑');

  const thresholds = getRankThresholds(100);
  assert.deepEqual(thresholds, [0, 10, 22, 40, 60, 85, 100]);

  const r0 = getSpellingBeeRankProgress(0, 100);
  assert.equal(r0.currentRank.id, 'beginner');
  assert.equal(r0.nextRank?.id, 'rising');
  assert.equal(r0.pointsToNext, 10);

  const rGenius = getSpellingBeeRankProgress(60, 100);
  assert.equal(rGenius.currentRank.id, 'genius');
  assert.equal(rGenius.nextRank?.id, 'legend');
  assert.equal(rGenius.pointsToNext, 25);

  const rQueen = getSpellingBeeRankProgress(100, 100);
  assert.equal(rQueen.currentRank.id, 'queen');
  assert.equal(rQueen.nextRank, null);
  assert.equal(rQueen.pointsToNext, 0);
  assert.equal(rQueen.progressPct, 100);
});

test('evaluateSpellingBeeGuess returns exact Arabic messages for every status and handles normalization', () => {
  const puzzle = SPELLING_BEE_PUZZLES[0];
  const validWord = puzzle.words.find((w) => !w.isPangram)!;
  const pangramWord = puzzle.words.find((w) => w.isPangram)!;
  const found = new Set<string>();

  const tooShort = evaluateSpellingBeeGuess(puzzle, 'اب', found);
  assert.equal(tooShort.ok, false);
  assert.equal(tooShort.status, 'too_short');
  assert.equal(tooShort.message, 'أقل من ٣ أحرف');

  const nonHiveChar = 'أبتثجحخدذرزسشصضطظعغفقكلمنهوي'
    .split('')
    .find((ch) => !puzzle.letters.includes(normalizeArabicWord(ch, { stripAl: false })))!;
  const outside = evaluateSpellingBeeGuess(
    puzzle,
    `${puzzle.centerLetter}${puzzle.letters[0]}${nonHiveChar}`,
    found
  );
  assert.equal(outside.ok, false);
  assert.equal(outside.status, 'outside_letter');
  assert.equal(outside.message, 'تستخدم حرفاً خارج الخلية');

  const outerLetters = puzzle.letters.filter((l) => l !== puzzle.centerLetter);
  const missingCenter = evaluateSpellingBeeGuess(
    puzzle,
    `${outerLetters[0]}${outerLetters[1]}${outerLetters[2]}`,
    found
  );
  assert.equal(missingCenter.ok, false);
  assert.equal(missingCenter.status, 'missing_center');
  assert.ok(missingCenter.message.includes(puzzle.centerLetter));

  // Accept valid word (with extra diacritics)
  const accepted = evaluateSpellingBeeGuess(puzzle, validWord.word, found);
  assert.equal(accepted.ok, true);
  assert.equal(accepted.status, 'accepted');
  assert.equal(accepted.pointsEarned, scoreSpellingBeeWord(validWord.normalized, false));
  found.add(accepted.normalized);

  // Duplicate
  const dup = evaluateSpellingBeeGuess(puzzle, validWord.word, found);
  assert.equal(dup.ok, false);
  assert.equal(dup.status, 'already_found');
  assert.equal(dup.message, 'سبق ووجدتها! ✅');

  // Pangram
  const pg = evaluateSpellingBeeGuess(puzzle, pangramWord.word, found);
  assert.equal(pg.ok, true);
  assert.equal(pg.status, 'pangram');
  assert.equal(pg.pointsEarned, scoreSpellingBeeWord(pangramWord.normalized, true));
  assert.ok(pg.message.includes('شاملة!'));

  // الـ prefix rejection when puzzle contains ا and ل
  const alPuzzle = SPELLING_BEE_PUZZLES.find(
    (p) => p.letters.includes('ا') && p.letters.includes('ل')
  );
  if (alPuzzle) {
    const alTry = `ال${alPuzzle.centerLetter}${alPuzzle.letters.find((l) => l !== 'ا' && l !== 'ل')!}`;
    const res = evaluateSpellingBeeGuess(alPuzzle, alTry, new Set());
    if (!alPuzzle.words.some((w) => w.normalized === alTry)) {
      assert.equal(res.status, 'has_al_prefix');
      assert.equal(res.message, 'جرّب الكلمة بدون (الـ) التعريف');
    }
  }
});

test('Daily, seeded, and persistent anti-repeat pickers behave deterministically and cycle cleanly', () => {
  const dailyA = pickDailySpellingBeePuzzle(SPELLING_BEE_PUZZLES, '2026-12-19');
  const dailyB = pickDailySpellingBeePuzzle(SPELLING_BEE_PUZZLES, '2026-12-19');
  assert.equal(dailyA.id, dailyB.id);

  const seedA = pickSeededSpellingBeePuzzle(SPELLING_BEE_PUZZLES, 99123);
  const seedB = pickSeededSpellingBeePuzzle(SPELLING_BEE_PUZZLES, 99123);
  assert.equal(seedA.id, seedB.id);

  resetGameHistory(SPELLING_BEE_BAG_KEY);
  const seen = new Set<string>();
  let lastId: string | undefined;
  for (let i = 0; i < SPELLING_BEE_PUZZLES.length; i++) {
    const picked = pickNextSoloSpellingBeePuzzle(SPELLING_BEE_PUZZLES, lastId);
    assert.ok(!seen.has(picked.id), `Anti-repeat bag repeated ${picked.id} at step ${i}`);
    seen.add(picked.id);
    lastId = picked.id;
  }
  assert.equal(seen.size, SPELLING_BEE_PUZZLES.length);
  resetGameHistory(SPELLING_BEE_BAG_KEY);
});

test('Hint matrix, word diff, spoiler-free share text, and formatMmSs work accurately', () => {
  const puzzle = SPELLING_BEE_PUZZLES[0];
  const firstWord = puzzle.words[0];
  const secondWord = puzzle.words[1];
  const found = new Set([firstWord.normalized]);

  const matrix = buildSpellingBeeHintMatrix(puzzle, found);
  assert.equal(matrix.totalRemaining, puzzle.words.length - 1);
  if (matrix.rows.length > 0 && matrix.rows.some((r) => r.isCenter)) {
    assert.equal(matrix.rows[0].isCenter, true, 'Center letter row must appear first');
  }
  let summed = 0;
  for (const row of matrix.rows) {
    for (const c of Object.values(row.byLength)) summed += c;
  }
  assert.equal(summed, matrix.totalRemaining);

  const diff = computeSpellingBeeWordDiff(
    puzzle,
    [firstWord.normalized, secondWord.normalized],
    [secondWord.normalized, puzzle.words[2].normalized]
  );
  assert.deepEqual(diff.mineOnly.map((w) => w.normalized), [firstWord.normalized]);
  assert.deepEqual(diff.shared.map((w) => w.normalized), [secondWord.normalized]);
  assert.deepEqual(diff.rivalOnly.map((w) => w.normalized), [puzzle.words[2].normalized]);
  assert.equal(diff.allWords.length, puzzle.words.length);

  const shareText = buildSpellingBeeShareText({
    modeLabel: 'تحدّي اليوم',
    rankLabel: 'عبقري',
    score: 52,
    maxPoints: puzzle.maxPoints,
    foundCount: 9,
    totalWords: puzzle.words.length,
    pangramCount: 1,
    dateKey: '2026-12-19'
  });
  for (const w of puzzle.words) {
    assert.ok(
      !shareText.includes(w.word) && !shareText.includes(w.normalized),
      `Share text leaked puzzle word "${w.word}"`
    );
  }

  assert.equal(formatMmSs(-5000), '00:00');
  assert.equal(formatMmSs(0), '00:00');
  assert.equal(formatMmSs(61_000), '01:01');
  assert.equal(formatMmSs(180_000), '03:00');
});

test('resolveSpellingBeeTiebreaker and resolveDuelWinner honor exact 4-level priority and forfeit', () => {
  // 1. Score
  assert.equal(
    resolveSpellingBeeTiebreaker(
      { score: 30, pangramCount: 0, uniqueWords: 5, lastScoreAtMs: 9000 },
      { score: 25, pangramCount: 2, uniqueWords: 8, lastScoreAtMs: 1000 }
    ).winner,
    'p1'
  );
  // 2. Pangrams
  assert.equal(
    resolveSpellingBeeTiebreaker(
      { score: 30, pangramCount: 1, uniqueWords: 5, lastScoreAtMs: 9000 },
      { score: 30, pangramCount: 2, uniqueWords: 4, lastScoreAtMs: 10000 }
    ).winner,
    'p2'
  );
  // 3. Unique Words
  assert.equal(
    resolveSpellingBeeTiebreaker(
      { score: 30, pangramCount: 1, uniqueWords: 7, lastScoreAtMs: 9000 },
      { score: 30, pangramCount: 1, uniqueWords: 6, lastScoreAtMs: 1000 }
    ).winner,
    'p1'
  );
  // 4. Fastest last scoring word
  assert.equal(
    resolveSpellingBeeTiebreaker(
      { score: 30, pangramCount: 1, uniqueWords: 7, lastScoreAtMs: 5000 },
      { score: 30, pangramCount: 1, uniqueWords: 7, lastScoreAtMs: 3200 }
    ).winner,
    'p2'
  );
  // 5. Exact draw
  assert.equal(
    resolveSpellingBeeTiebreaker(
      { score: 30, pangramCount: 1, uniqueWords: 7, lastScoreAtMs: 3200 },
      { score: 30, pangramCount: 1, uniqueWords: 7, lastScoreAtMs: 3200 }
    ).winner,
    'draw'
  );

  // resolveDuelWinner parity + disconnect forfeit
  assert.equal(
    resolveDuelWinner(
      'spelling_bee',
      'h1',
      { stageLabel: '', score: 20, pangramCount: 1, tieValue: 5, lastScoreAtMs: 4000, finished: true },
      'g1',
      { stageLabel: '', score: 20, pangramCount: 0, tieValue: 8, lastScoreAtMs: 2000, finished: true }
    ).winnerId,
    'h1'
  );
  const forfeit = resolveDuelWinner(
    'spelling_bee',
    'h1',
    { stageLabel: '', score: 5, finished: false },
    'g1',
    { stageLabel: '', score: 50, finished: false },
    'g1'
  );
  assert.equal(forfeit.winnerId, 'h1');
  assert.equal(forfeit.reason, 'forfeit');
});

test('HostGameEngine dual-client 1v1 simulation: Host-first & Guest-first, anti-leak foundWords stripping, timer rounds, tiebreaker & rematch', () => {
  setSpellingBeeCache([...SPELLING_BEE_PUZZLES]);

  for (const initiator of ['host', 'guest'] as const) {
    const durationMin = initiator === 'host' ? 3 : 5;
    const engine = new HostGameEngine(
      {
        roomCode: 'BEE5',
        hostId: 'h1',
        hostPeerId: 'peer-h1',
        hostName: 'نواف',
        hostAvatar: '🦁',
        flashDelayMs: 0
      },
      {
        sendToPlayer: () => {},
        onHistorySync: () => {}
      }
    );

    const joinRes = engine.handleJoin('peer-g1', 'سعد', '🦅');
    assert.equal(joinRes.ok, true);
    const g1Id = joinRes.snapshot!.myPlayerId;

    const challengerId = initiator === 'host' ? 'h1' : g1Id;
    const opponentId = initiator === 'host' ? g1Id : 'h1';

    let createAck: { ok: boolean; error?: string } | undefined;
    engine.handleAction(
      challengerId,
      'duel:create',
      {
        gameId: 'spelling_bee',
        opponentId,
        duelMode: 'INDEPENDENT',
        totalRounds: durationMin
      },
      (ack) => {
        createAck = ack;
      }
    );
    assert.equal(createAck?.ok, true, `duel:create failed for ${initiator}`);

    let acceptAck: { ok: boolean; error?: string } | undefined;
    engine.handleAction(opponentId, 'duel:accept', {}, (ack) => {
      acceptAck = ack;
    });
    assert.equal(acceptAck?.ok, true);

    let snap = engine.buildSnapshot(opponentId);
    assert.equal(snap.activeDuel?.status, 'active');
    assert.equal(snap.activeDuel?.totalRounds, durationMin);
    const firstSeed = snap.activeDuel!.matchSeed;

    // Active progress MUST strip foundWords server-side (anti-leak!)
    engine.handleAction(challengerId, 'duel:progress', {
      progress: {
        stageLabel: 'وجد 3 كلمات',
        score: 12,
        tieValue: 3,
        pangramCount: 1,
        lastScoreAtMs: 12000,
        finished: false,
        foundWords: ['سر1', 'سر2', 'سر3']
      }
    });
    snap = engine.buildSnapshot(opponentId);
    const activeProg = snap.activeDuel?.challengerProgress;
    assert.equal(activeProg?.score, 12);
    assert.equal(activeProg?.foundWords, undefined, 'Active duel:progress must NOT leak foundWords');

    // Finish both with tied score -> pangramCount resolves winner to challengerId
    engine.handleAction(challengerId, 'duel:progress', {
      progress: {
        stageLabel: 'أنهى بـ 3 كلمات',
        score: 20,
        tieValue: 3,
        pangramCount: 1,
        lastScoreAtMs: 15000,
        finished: true,
        elapsedMs: 18000,
        foundWords: ['سر1', 'سر2', 'سر3']
      }
    });
    engine.handleAction(opponentId, 'duel:progress', {
      progress: {
        stageLabel: 'أنهى بـ 5 كلمات',
        score: 20,
        tieValue: 5,
        pangramCount: 0,
        lastScoreAtMs: 10000,
        finished: true,
        elapsedMs: 12000,
        foundWords: ['كلمه1', 'كلمه2', 'كلمه3', 'كلمه4', 'كلمه5']
      }
    });

    snap = engine.buildSnapshot('h1');
    assert.equal(snap.activeDuel?.status, 'finished');
    assert.equal(snap.activeDuel?.winnerId, challengerId);
    assert.deepEqual(snap.activeDuel?.challengerProgress.foundWords, ['سر1', 'سر2', 'سر3']);
    assert.deepEqual(
      snap.activeDuel?.opponentProgress.foundWords,
      ['كلمه1', 'كلمه2', 'كلمه3', 'كلمه4', 'كلمه5']
    );

    // Atomic rematch must issue a fresh matchSeed and clear progress
    engine.handleAction(opponentId, 'duel:rematch', {});
    snap = engine.buildSnapshot('h1');
    assert.equal(snap.activeDuel?.status, 'active');
    assert.notEqual(snap.activeDuel?.matchSeed, firstSeed);
    assert.equal(snap.activeDuel?.challengerProgress.score, 0);
    assert.equal(snap.activeDuel?.opponentProgress.score, 0);
    assert.equal(snap.activeDuel?.challengerProgress.foundWords, undefined);
    assert.equal(snap.activeDuel?.opponentProgress.foundWords, undefined);

    engine.handleAction('h1', 'duel:close', {});
  }
});

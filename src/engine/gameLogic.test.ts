import test from 'node:test';
import assert from 'node:assert/strict';
import {
  drawDistinctRoles,
  drawRolePlayer,
  resetRoleRotation,
  type RoleRotationStore
} from '../utils/roleRotation.ts';
import {
  clampCustomRounds,
  getSmartAutoRounds,
  loadRoundPreference,
  resolveTotalRounds,
  saveRoundPreference
} from '../utils/roundConfig.ts';
import { clearViewMemory, loadViewMemory, saveViewMemory } from '../utils/viewScrollMemory.ts';
import {
  balanceCodenamesTeams,
  balanceTabooTeams,
  cleanBluffFormatting,
  clusterHerdMentalityAnswers,
  computeNoseyStats,
  evaluateCategoriesStopRound,
  evaluateSafeCrackGuess,
  generateCodenamesBoard,
  generateCourtCase,
  generateCrimeSceneSetup,
  generateSafeCrackPuzzle,
  getCodenamesTurnTimers,
  getCourtTeamSize,
  resolveCodenamesDifficulty,
  getNoseyOutsiderCount,
  getTimeBombVetoThreshold,
  isDuplicateLie,
  isTimeBombDuplicateAnswer,
  isTruthMatch,
  mergeHerdClusters,
  normalizeArabicText,
  pickFairRolePlayer,
  recordRoleAssignment,
  redistributeSafeCrackClues,
  scoreConvincingLieFunniest,
  scoreConvincingLieRound,
  scoreCourtRound,
  scoreCrimeSceneRound,
  scoreFrequencyGuess,
  scoreFrequencyRound,
  scoreHerdMentalityClusters,
  scoreMindReaderRound,
  scoreNoseyRound,
  scorePhotographerRound,
  selectUnseenItem,
  shufflePhotoQueueNoStreak,
  startRoleRound,
  toArabicDigits,
  validateCodenamesClue
} from './gameLogic.ts';
import {
  advanceRoleRound,
  buildNoStreakTurnQueue,
  drawFromPersistentDeck,
  drawMultipleFromDeck,
  drawUniqueBatch,
  pickBalancedRolePlayer,
  resetGameHistory,
  saveRoleAssignment
} from './smartRandom.ts';
import { HostGameEngine } from './hostEngine.ts';
import {
  isFuzzyArabicMatch,
  normalizeArabicWord,
  startsWithNormalizedArabicLetter
} from '../utils/arabicNormalize.ts';
import { NOSEY_QUESTIONS } from '../shared/datasets/noseyQuestions.ts';
import { CONVINCING_LIES } from '../shared/datasets/convincingLies.ts';
import { FREQUENCY_SPECTRUMS } from '../shared/datasets/frequencySpectrums.ts';
import { TABOO_CARDS } from '../shared/datasets/tabooCards.ts';
import { TIME_BOMB_PROMPTS } from '../shared/datasets/timeBombPrompts.ts';
import { CODENAMES_WORDS } from '../shared/datasets/codenamesWords.ts';
import { COURT_CASES_POOL } from '../shared/datasets/alHadhbCourt.ts';
import { HERD_MENTALITY_PROMPTS } from '../shared/datasets/herdMentality.ts';
import { MIND_READER_PROMPTS } from '../shared/datasets/mindReader.ts';
import { CATEGORIES_LETTERS, CATEGORIES_STOP_LIST } from '../shared/datasets/categoriesStop.ts';
import { CHESS_CLOCK_PROMPTS } from '../shared/datasets/chessClock.ts';
import { POISON_HONEY_ITEMS } from '../shared/datasets/poisonHoney.ts';
import { normalizeNumericInput, parseNormalizedNumber, sanitizeNumericField } from '../utils/digits.ts';
import {
  CHESS_CLOCK_PACKS,
  CONVINCING_LIE_PACKS,
  TABOO_PACKS,
  TIME_BOMB_PACKS,
  mapRawCategoryToPack
} from '../shared/categoryPacks.ts';
import { GAMES_META, type RoomClientSnapshot } from '../shared/types.ts';
import { preloadAllDatasetsForTests } from '../shared/datasets/lazyLoaders.ts';
import {
  formatCourtVerdictShare,
  formatSessionLeaderboardShare
} from '../utils/whatsappShare.ts';

test.before(async () => {
  await preloadAllDatasetsForTests();
});

test('all 15 games metadata, 3 lobby categories, and all datasets meet uniqueness and size requirements', () => {
  assert.equal(GAMES_META.length, 15);
  assert.equal(new Set(GAMES_META.map((g) => g.id)).size, 15);
  assert.equal(GAMES_META.filter((g) => g.categoryGroup === 'individual').length, 7);
  assert.equal(GAMES_META.filter((g) => g.categoryGroup === 'mystery').length, 3);
  assert.equal(GAMES_META.filter((g) => g.categoryGroup === 'teams').length, 5);
  assert.equal(GAMES_META.some((g) => (g.id as string) === 'trading_market'), false);
  assert.equal(GAMES_META.some((g) => (g.id as string) === 'whisper_chain'), false);

  assert.ok(NOSEY_QUESTIONS.length >= 125);
  assert.ok(CONVINCING_LIES.length >= 165, `Expected >=165 convincing lies, got ${CONVINCING_LIES.length}`);
  assert.ok(FREQUENCY_SPECTRUMS.length >= 170, `Expected >=170 frequency spectrums, got ${FREQUENCY_SPECTRUMS.length}`);
  assert.ok(TABOO_CARDS.length >= 170, `Expected >=170 taboo cards, got ${TABOO_CARDS.length}`);
  assert.ok(TIME_BOMB_PROMPTS.length >= 170, `Expected >=170 time bomb prompts, got ${TIME_BOMB_PROMPTS.length}`);
  assert.ok(CODENAMES_WORDS.length >= 300);
  assert.ok(HERD_MENTALITY_PROMPTS.length >= 170, `Expected >=170 herd prompts, got ${HERD_MENTALITY_PROMPTS.length}`);
  assert.ok(MIND_READER_PROMPTS.length >= 125);
  assert.equal(CATEGORIES_STOP_LIST.length, 14);
  assert.ok(CATEGORIES_LETTERS.length >= 20);
  assert.ok(CHESS_CLOCK_PROMPTS.length >= 170, `Expected >=170 chess clock prompts, got ${CHESS_CLOCK_PROMPTS.length}`);
  assert.ok(POISON_HONEY_ITEMS.length >= 125);
  assert.equal(COURT_CASES_POOL.length, 105);

  for (const pack of TABOO_PACKS) {
    assert.ok(
      TABOO_CARDS.filter((c) => mapRawCategoryToPack(c.category, TABOO_PACKS) === pack.id).length >= 10,
      `Taboo pack ${pack.id} has fewer than 10 cards`
    );
  }
  for (const pack of TIME_BOMB_PACKS) {
    assert.ok(
      TIME_BOMB_PROMPTS.filter((c) => mapRawCategoryToPack(c.category, TIME_BOMB_PACKS) === pack.id).length >= 10,
      `TimeBomb pack ${pack.id} has fewer than 10 prompts`
    );
  }
  for (const pack of CHESS_CLOCK_PACKS) {
    assert.ok(
      CHESS_CLOCK_PROMPTS.filter((c) => mapRawCategoryToPack(c.category, CHESS_CLOCK_PACKS) === pack.id).length >= 10,
      `ChessClock pack ${pack.id} has fewer than 10 prompts`
    );
  }
  for (const pack of CONVINCING_LIE_PACKS) {
    assert.ok(
      CONVINCING_LIES.filter((c) => mapRawCategoryToPack(c.category, CONVINCING_LIE_PACKS) === pack.id).length >= 10,
      `ConvincingLie pack ${pack.id} has fewer than 10 items`
    );
  }

  assert.equal(new Set(NOSEY_QUESTIONS.map((q) => q.id)).size, NOSEY_QUESTIONS.length);
  assert.equal(new Set(CONVINCING_LIES.map((q) => q.id)).size, CONVINCING_LIES.length);
  assert.equal(new Set(FREQUENCY_SPECTRUMS.map((q) => q.id)).size, FREQUENCY_SPECTRUMS.length);
  assert.equal(new Set(TABOO_CARDS.map((q) => q.id)).size, TABOO_CARDS.length);
  assert.equal(new Set(TIME_BOMB_PROMPTS.map((q) => q.id)).size, TIME_BOMB_PROMPTS.length);
  assert.equal(new Set(CODENAMES_WORDS.map((q) => q.id)).size, CODENAMES_WORDS.length);
  assert.equal(new Set(CODENAMES_WORDS.map((q) => q.word)).size, CODENAMES_WORDS.length);
  assert.equal(new Set(HERD_MENTALITY_PROMPTS.map((q) => q.id)).size, HERD_MENTALITY_PROMPTS.length);
  assert.equal(new Set(MIND_READER_PROMPTS.map((q) => q.id)).size, MIND_READER_PROMPTS.length);
  assert.equal(new Set(CHESS_CLOCK_PROMPTS.map((q) => q.id)).size, CHESS_CLOCK_PROMPTS.length);
  assert.equal(new Set(POISON_HONEY_ITEMS.map((q) => q.id)).size, POISON_HONEY_ITEMS.length);

  for (const mr of MIND_READER_PROMPTS) {
    assert.equal(mr.options.length, 4);
    assert.equal(new Set(mr.options).size, 4);
  }
  for (const ph of POISON_HONEY_ITEMS) {
    assert.equal(ph.realAnswers.length, 6, `Poison Honey topic ${ph.id} must have 6 options`);
    assert.equal(new Set(ph.realAnswers).size, 6);
  }
  for (const cn of CODENAMES_WORDS) {
    assert.equal(/\s/.test(cn.word.trim()), false, `Codenames word should be single-word: ${cn.word}`);
  }
});

test('Shared Arabic normalization engine handles diacritics, hamza, taa marbuta, Al-prefix, fuzzy match, and starting letters', () => {
  assert.equal(normalizeArabicWord('أحمد وإيمان وآدم'), 'احمد وايمان وادم');
  assert.equal(normalizeArabicWord('القطة الكبيرة'), 'القطه الكبيره');
  assert.equal(normalizeArabicWord('القهوة', { stripAl: true }), 'قهوه');
  assert.equal(normalizeArabicText('الفَراعِنَة'), 'الفراعنه');
  assert.equal(cleanBluffFormatting('  "أوراق اللعب."  '), 'أوراق اللعب');

  assert.equal(isFuzzyArabicMatch('القهوة', 'قهوه'), true);
  assert.equal(isFuzzyArabicMatch('السعودية', 'السعوديه'), true);
  assert.equal(isFuzzyArabicMatch('بطاطس', 'بطاطا'), true); // distance <= 1 on len >= 4
  assert.equal(isFuzzyArabicMatch('تفاح', 'صاروخ'), false);

  assert.equal(startsWithNormalizedArabicLetter('أحمد', 'ا'), true);
  assert.equal(startsWithNormalizedArabicLetter('إبراهيم', 'أ'), true);
  assert.equal(startsWithNormalizedArabicLetter('السعودية', 'س'), true);
  assert.equal(startsWithNormalizedArabicLetter('تفاحة', 'س'), false);

  assert.equal(isTruthMatch('أوراق اللعب', 'اوراق اللعب'), true);
  assert.equal(isTruthMatch('السرقة', 'سرقة'), true);
  assert.equal(isTruthMatch('سيارة سباق', 'الفراعنة'), false);
});

test('smartRandom deck exhaustion, multi-draw, role weights, and no-streak queue work accurately', () => {
  const pool = [{ id: '1' }, { id: '2' }, { id: '3' }];
  const res1 = selectUnseenItem(pool, ['1', '2'], () => 0);
  assert.equal(res1.item.id, '3');
  assert.equal(res1.resetPool, false);

  const res2 = selectUnseenItem(pool, ['1', '2', '3'], () => 0);
  assert.equal(res2.resetPool, true);

  const d1 = drawFromPersistentDeck(pool, [], () => 0);
  const d2 = drawFromPersistentDeck(pool, d1.nextUsedIds, () => 0);
  const d3 = drawFromPersistentDeck(pool, d2.nextUsedIds, () => 0);
  assert.equal(new Set([d1.item.id, d2.item.id, d3.item.id]).size, 3);
  const d4 = drawFromPersistentDeck(pool, d3.nextUsedIds, () => 0);
  assert.equal(d4.resetPool, true);

  const multi = drawMultipleFromDeck(pool, 2, ['1']);
  assert.equal(multi.items.length, 2);
  assert.deepEqual(new Set(multi.items.map((x) => x.id)), new Set(['2', '3']));

  const rh: Record<string, string[]> = {};
  const pickedSet = new Set<string>();
  let prevChosen = '';
  for (let i = 0; i < 12; i++) {
    advanceRoleRound(rh);
    const chosen = pickBalancedRolePlayer(['a', 'b', 'c', 'd', 'e', 'f'], 'judge', rh);
    assert.notEqual(chosen, prevChosen);
    prevChosen = chosen;
    saveRoleAssignment(rh, 'judge', chosen);
    pickedSet.add(chosen);
  }
  assert.equal(pickedSet.size, 6);

  const queue = buildNoStreakTurnQueue([
    { id: '1', ownerId: 'p1' },
    { id: '2', ownerId: 'p1' },
    { id: '3', ownerId: 'p2' },
    { id: '4', ownerId: 'p2' },
    { id: '5', ownerId: 'p3' },
    { id: '6', ownerId: 'p3' }
  ]);
  for (let i = 1; i < queue.length; i++) {
    assert.notEqual(queue[i].ownerId, queue[i - 1].ownerId);
  }
});

test('pickFairRolePlayer avoids back-to-back repeats', () => {
  const players = ['p1', 'p2', 'p3', 'p4'];
  const history: Record<string, string[]> = {};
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
  startRoleRound(history);
  const fifth = pickFairRolePlayer(players, 'nosey', history, [], () => 0);
  assert.notEqual(fifth, seen[3]);
});

test('Herd Mentality clusters fuzzy matches, merges manually, and scores majority/tie cleanly', () => {
  const clusters = clusterHerdMentalityAnswers([
    { playerId: 'p1', playerName: 'A', avatar: '🦁', rawText: 'القهوة' },
    { playerId: 'p2', playerName: 'B', avatar: '🦊', rawText: 'قهوه' },
    { playerId: 'p3', playerName: 'C', avatar: '🐼', rawText: 'شاي' },
    { playerId: 'p4', playerName: 'D', avatar: '🦅', rawText: 'كابتشينو' }
  ]);
  assert.equal(clusters.length, 3);
  assert.equal(clusters[0].count, 2);
  assert.equal(clusters[0].isTopGroup, true);

  // Merge 'كابتشينو' into 'القهوة' -> 3 vs 1
  const coffeeCluster = clusters.find((c) => c.members.some((m) => m.playerId === 'p1'))!;
  const cappCluster = clusters.find((c) => c.members.some((m) => m.playerId === 'p4'))!;
  const merged = mergeHerdClusters(clusters, cappCluster.clusterId, coffeeCluster.clusterId);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].count, 3);

  const scored = scoreHerdMentalityClusters(['p1', 'p2', 'p3', 'p4'], merged);
  assert.equal(scored.maxClusterSize, 3);
  assert.equal(scored.awardedPointsEach, 50);
  assert.equal(scored.isTieTop, false);
  assert.equal(scored.pointsEarned['p1'], 50);
  assert.equal(scored.pointsEarned['p4'], 50);
  assert.equal(scored.pointsEarned['p3'], 0);

  // Tie between two size-2 clusters awards +40 each
  const tiedClusters = clusterHerdMentalityAnswers([
    { playerId: 'p1', playerName: 'A', avatar: '🦁', rawText: 'قهوة' },
    { playerId: 'p2', playerName: 'B', avatar: '🦊', rawText: 'قهوة' },
    { playerId: 'p3', playerName: 'C', avatar: '🐼', rawText: 'شاي' },
    { playerId: 'p4', playerName: 'D', avatar: '🦅', rawText: 'شاي' }
  ]);
  const tieScored = scoreHerdMentalityClusters(['p1', 'p2', 'p3', 'p4'], tiedClusters);
  assert.equal(tieScored.isTieTop, true);
  assert.equal(tieScored.awardedPointsEach, 40);
  assert.equal(tieScored.pointsEarned['p3'], 40);
});

test('Mind Reader and Categories Stop pure scoring/validation handle duplicates, letter checks, and Host vetoes', () => {
  const mr = scoreMindReaderRound({
    playerIds: ['star', 'p2', 'p3', 'p4'],
    starId: 'star',
    starPickIndex: 2,
    guesses: { p2: 2, p3: 2, p4: 1 }
  });
  assert.deepEqual(mr.correctGuesserIds, ['p2', 'p3']);
  assert.equal(mr.starPoints, 40);
  assert.equal(mr.pointsEarned['p2'], 60);
  assert.equal(mr.pointsEarned['p4'], 0);

  const catEval = evaluateCategoriesStopRound({
    playerIds: ['p1', 'p2', 'p3'],
    letter: 'س',
    categoryIds: ['boy', 'country', 'animal', 'food'],
    drafts: {
      p1: { boy: 'سعد', country: 'السعودية', animal: 'سمكة', food: 'تفاح' },
      p2: { boy: 'سالم', country: 'سعوديه', animal: 'سلحفاة', food: 'سمبوسة' },
      p3: { boy: 'سمير', country: 'سوريا', animal: 'سنجاب', food: 'سلطة' }
    },
    vetoedKeys: new Set(['p3::food'])
  });
  // p1: 'سعد' unique (+20), 'السعودية' matches p2 'سعوديه' (+5), 'سمكة' unique (+20), 'تفاح' wrong letter (0)
  assert.equal(catEval.cellsByPlayer['p1']['boy'].points, 20);
  assert.equal(catEval.cellsByPlayer['p1']['country'].shared, true);
  assert.equal(catEval.cellsByPlayer['p1']['country'].points, 5);
  assert.equal(catEval.cellsByPlayer['p1']['food'].validLetter, false);
  assert.equal(catEval.roundTotals['p1'], 45);
  assert.equal(catEval.cellsByPlayer['p3']['food'].vetoed, true);
  assert.equal(catEval.cellsByPlayer['p3']['food'].points, 0);
  assert.equal(catEval.roundTotals['p3'], 60);
});

test('Safe Crack generates 4-digit distinct puzzles with guaranteed unique solutions and redistributes clues on disconnect/kick', () => {
  const allCodes: string[] = [];
  for (let a = 0; a <= 9; a++) {
    for (let b = 0; b <= 9; b++) {
      if (b === a) continue;
      for (let c = 0; c <= 9; c++) {
        if (c === a || c === b) continue;
        for (let d = 0; d <= 9; d++) {
          if (d === a || d === b || d === c) continue;
          allCodes.push(`${a}${b}${c}${d}`);
        }
      }
    }
  }
  assert.equal(allCodes.length, 5040);

  let s = 1337;
  const seededRand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let run = 0; run < 20; run++) {
    const puzzle = generateSafeCrackPuzzle(['p1', 'p2', 'p3'], seededRand);
    assert.equal(puzzle.secretCode.length, 4);
    assert.equal(new Set(puzzle.secretCode.split('')).size, 4);
    assert.ok(puzzle.allClues.length >= 3);
    assert.equal(
      puzzle.cluesByPlayer['p1'].length +
        puzzle.cluesByPlayer['p2'].length +
        puzzle.cluesByPlayer['p3'].length,
      puzzle.allClues.length
    );
  }

  const guessCheck = evaluateSafeCrackGuess('3814', '3189');
  assert.equal(guessCheck.bulls, 1); // '3' in place
  assert.equal(guessCheck.cows, 2); // '1' and '8' misplaced

  // Clue redistribution when p2 leaves/gets kicked
  const puz = generateSafeCrackPuzzle(['p1', 'p2', 'p3'], seededRand);
  const totalBefore =
    puz.cluesByPlayer['p1'].length + puz.cluesByPlayer['p2'].length + puz.cluesByPlayer['p3'].length;
  const didMove = redistributeSafeCrackClues(puz.cluesByPlayer, 'p2', 'فهد', ['p1', 'p3']);
  assert.equal(didMove, true);
  assert.equal(puz.cluesByPlayer['p2'], undefined);
  assert.equal(puz.cluesByPlayer['p1'].length + puz.cluesByPlayer['p3'].length, totalBefore);
  assert.ok(
    [...puz.cluesByPlayer['p1'], ...puz.cluesByPlayer['p3']].some(
      (c) => c.redistributedFromName === 'فهد'
    )
  );
});

test('Photographer, Nosey, Convincing Lie, Frequency, Crime Scene (4+4 options), Court, Taboo, TimeBomb dedup, and Codenames helpers work accurately', () => {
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
  assert.equal(resStealth.pointsEarned['p1'], 300);

  assert.equal(getNoseyOutsiderCount(3), 1);
  assert.equal(getNoseyOutsiderCount(6), 2);
  assert.equal(getNoseyOutsiderCount(10), 3);
  const statsEven = computeNoseyStats([2, 4, 8, 10]);
  assert.equal(statsEven.median, 6);

  const noseyScored = scoreNoseyRound({
    outsiderIds: ['p1', 'p6'],
    playerIds: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'],
    votes: [
      { voterId: 'p3', targetIds: ['p1', 'p6'] },
      { voterId: 'p4', targetIds: ['p1', 'p2'] }
    ]
  });
  assert.equal(noseyScored.pointsEarned['p3'], 80);
  assert.equal(noseyScored.pointsEarned['p6'], 75);

  const lieEntries = [
    { id: 'truth', isTruth: true },
    { id: 'l1', isTruth: false, authorId: 'p1' },
    { id: 'l2', isTruth: false, authorId: 'p2' }
  ];
  const liePts = scoreConvincingLieRound({
    playerIds: ['p1', 'p2', 'p3'],
    entries: lieEntries,
    votes: [
      { voterId: 'p1', choiceId: 'truth' },
      { voterId: 'p2', choiceId: 'l1' }
    ]
  });
  assert.equal(liePts['p1'], 110);
  const funniest = scoreConvincingLieFunniest({ entries: lieEntries, funnyVotes: { p1: 'l2', p3: 'l2' } });
  assert.equal(funniest.bonusByPlayer['p2'], 15);

  assert.equal(scoreFrequencyGuess(50, 56), 100);
  assert.equal(scoreFrequencyGuess(50, 64), 60);
  assert.equal(scoreFrequencyGuess(50, 72), 30);
  assert.equal(scoreFrequencyGuess(50, 73), 0);
  const fqRound = scoreFrequencyRound({
    transmitterId: 'p1',
    secretTarget: 50,
    guesses: [
      { playerId: 'p2', value: 52 },
      { playerId: 'p3', value: 64 }
    ]
  });
  assert.equal(fqRound.transmitterPoints, 80);

  const players10 = Array.from({ length: 10 }, (_, i) => ({
    id: `p${i + 1}`,
    name: `لاعب ${i + 1}`,
    avatar: '🦁'
  }));
  const csSetup = generateCrimeSceneSetup(players10, {});
  assert.ok(csSetup.accompliceId);
  assert.equal(csSetup.murdererToolOptions.length, 4);
  assert.equal(csSetup.murdererEvidenceOptions.length, 4);
  assert.equal(new Set(csSetup.murdererToolOptions).size, 4);
  assert.equal(new Set(csSetup.murdererEvidenceOptions).size, 4);
  const nonMurdererTools = new Set(
    csSetup.profiles.filter((p) => p.playerId !== csSetup.murdererId).map((p) => p.tool)
  );
  for (const opt of csSetup.murdererToolOptions) {
    assert.equal(nonMurdererTools.has(opt), false);
  }

  const csCaught = scoreCrimeSceneRound({
    playerIds: players10.map((p) => p.id),
    murdererId: 'p1',
    accompliceId: 'p2',
    eyewitnessId: 'p3',
    trueCrimeTool: 'سكين',
    votes: [
      { voterId: 'p4', suspectId: 'p1', tool: 'سكين' },
      { voterId: 'p5', suspectId: 'p1', tool: 'سكين' },
      { voterId: 'p6', suspectId: 'p1', tool: 'سكين' },
      { voterId: 'p7', suspectId: 'p1', tool: 'سكين' }
    ]
  });
  assert.equal(csCaught.detectivesCaughtMurdererAndTool, true);
  assert.equal(csCaught.pointsEarned['p3'], 150);

  assert.equal(getCourtTeamSize(4), 1);
  assert.equal(getCourtTeamSize(8), 2);
  assert.equal(getCourtTeamSize(12), 3);
  const court = generateCourtCase(players10.slice(0, 8), {});
  assert.equal(court.prosecutionExhibits.length, 3);
  assert.equal(court.defenseExhibits.length, 3);
  const tieCourt = scoreCourtRound({
    playerIds: ['j', 'p1', 'd1', 'jur1', 'jur2'],
    judgeId: 'j',
    prosecutionIds: ['p1'],
    defenseIds: ['d1'],
    jurorIds: ['jur1', 'jur2'],
    verdicts: {
      j: { judgment: 'defense', bestAdvocateId: 'd1' },
      jur1: { judgment: 'prosecution', bestAdvocateId: 'p1' },
      jur2: { judgment: 'prosecution', bestAdvocateId: 'd1' }
    }
  });
  assert.equal(tieCourt.winningSide, 'defense');
  assert.equal(tieCourt.pointsEarned['d1'], 110);

  assert.equal(getTimeBombVetoThreshold(3), 1);
  assert.equal(getTimeBombVetoThreshold(8), 2);
  assert.equal(isTimeBombDuplicateAnswer('الأسد', [{ playerId: 'p1', answer: 'اسد' } as never]), true);
  assert.equal(isTimeBombDuplicateAnswer('نمر', [{ playerId: 'p1', answer: 'اسد' } as never]), false);

  const tabooTeams = balanceTabooTeams(['p1', 'p2', 'p3', 'p4', 'p5']);
  assert.ok(Math.abs(Object.values(tabooTeams).filter((t) => t === 'falcons').length - 2.5) <= 1);
  const cnTeams = balanceCodenamesTeams(['p1', 'p2', 'p3', 'p4', 'p5']);
  assert.ok(Math.abs(Object.values(cnTeams).filter((t) => t === 'red').length - 2.5) <= 1);
  const board = generateCodenamesBoard(CODENAMES_WORDS, [], 'red');
  assert.equal(board.tiles.length, 25);
  assert.equal(validateCodenamesClue(board.tiles[0].word, 2, board.tiles).ok, false);
  assert.equal(validateCodenamesClue('طبيعة', 2, board.tiles).ok, true);
});

test('End-to-end HostGameEngine 8-player simulation covers all upgraded rules, timers, stealth hides, and new games', (t) => {
  const snapshots = new Map<string, RoomClientSnapshot>();
  const timerEvents: Array<{ deltaSeconds: number }> = [];
  const engine = new HostGameEngine(
    { roomCode: 'MJL8', hostPeerId: 'h0', hostName: 'الهوست', hostAvatar: '🦁', flashDelayMs: 0 },
    {
      sendToPlayer: (playerId, event, payload) => {
        if (event === 'room:state') snapshots.set(playerId, payload as RoomClientSnapshot);
        if (event === 'timer:adjusted') timerEvents.push(payload as { deltaSeconds: number });
      },
      onHistorySync: () => {}
    }
  );
  t.after(() => engine.destroy());

  const playerIds = [engine.getRoom().hostId];
  for (let i = 1; i < 8; i++) {
    const j = engine.handleJoin(`p${i}`, `لاعب ${i}`, '🦊');
    assert.equal(j.ok, true);
    playerIds.push(j.snapshot!.myPlayerId);
  }
  const hostId = playerIds[0];
  engine.handleAction(hostId, 'room:set_rounds', { totalRounds: 1 });

  // 1. Frequency: dynamic totalRounds === 8 at 8p + hideSubmissionProgress in clue + timerless
  engine.handleAction(hostId, 'game:start', { gameId: 'frequency' });
  assert.equal(engine.getRoom().totalRounds, 8);
  engine.handleAction(hostId, 'how_to_play:skip', {});
  assert.equal(engine.getRoom().phaseEndsAt, null);
  assert.equal(snapshots.get(hostId)?.hideSubmissionProgress, true);
  const fq = engine.getRoom().gameState;
  assert.equal(fq?.gameId, 'frequency');
  if (fq?.gameId === 'frequency') {
    engine.handleAction(fq.transmitterId, 'frequency:submit_clue', { clue: 'متوازن' });
    assert.equal(fq.phase, 'guess');
    assert.equal(engine.getRoom().phaseEndsAt, null);
    for (const pid of playerIds) {
      if (pid !== fq.transmitterId) engine.handleAction(pid, 'frequency:submit_guess', { value: 50 });
    }
    assert.equal(fq.phase, 'reveal');
  }

  // 2. Time Bomb: visible synchronized countdown (28-48s) + Host timer adjust + typed Arabic dedup + pass
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'time_bomb' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const tbomb = engine.getRoom().gameState;
  assert.equal(tbomb?.gameId, 'time_bomb');
  if (tbomb?.gameId === 'time_bomb') {
    assert.ok(engine.getRoom().phaseEndsAt !== null);
    assert.ok(engine.getRoom().phaseTotalSeconds >= 28 && engine.getRoom().phaseTotalSeconds <= 48);
    const holder = tbomb.bombHolderId;
    const target = playerIds.find((id) => id !== holder)!;
    engine.handleAction(holder, 'bomb:submit_answer', { answer: 'الأسد', targetId: target });
    assert.equal(tbomb.bombHolderId, target);
    // Fuzzy duplicate 'اسد' blocked for next holder
    let dupOk = true;
    engine.handleAction(target, 'bomb:submit_answer', { answer: 'اسد', targetId: holder }, (r) => {
      dupOk = r.ok;
    });
    assert.equal(dupOk, false);
    assert.equal(tbomb.bombHolderId, target);
    // Valid distinct answer passes cleanly
    let nextOk = false;
    engine.handleAction(target, 'bomb:submit_answer', { answer: 'نمر', targetId: holder }, (r) => {
      nextOk = r.ok;
    });
    assert.equal(nextOk, true);
    assert.equal(tbomb.bombHolderId, holder);
    engine.handleAction(hostId, 'host:adjust_timer', { deltaSeconds: 15 });
    assert.ok(timerEvents.length > 0);
  }

  // 3. Crime Scene: Murderer 4+4 choice + stealth progress hiding + 120s interrogation
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'crime_scene' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const cs = engine.getRoom().gameState;
  assert.equal(cs?.gameId, 'crime_scene');
  if (cs?.gameId === 'crime_scene') {
    assert.equal(engine.getRoom().phaseEndsAt, null);
    assert.equal(snapshots.get(hostId)?.hideSubmissionProgress, true);
    const chosenTool = cs.murdererToolOptions[2];
    const chosenEv = cs.murdererEvidenceOptions[1];
    engine.handleAction(cs.murdererId, 'crime:murderer_choose', { tool: chosenTool, evidence: chosenEv });
    assert.equal(cs.trueCrimeTool, chosenTool);
    for (const pid of playerIds) {
      if (pid !== cs.murdererId) engine.handleAction(pid, 'crime:ready_night', {});
    }
    assert.equal(cs.phase, 'clue_1');
    assert.equal(snapshots.get(hostId)?.hideSubmissionProgress, true);
  }

  // 4. Herd Mentality: timerless answer -> cluster review -> merge -> confirm
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'herd_mentality' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  assert.equal(engine.getRoom().phaseEndsAt, null);
  playerIds.forEach((pid, idx) => {
    engine.handleAction(pid, 'herd:submit_answer', {
      text: idx < 4 ? 'شاورما' : idx === 4 ? 'شاورمه' : `برقر ${idx}`
    });
  });
  const hm = engine.getRoom().gameState;
  assert.equal(hm?.gameId, 'herd_mentality');
  if (hm?.gameId === 'herd_mentality') {
    assert.equal(hm.phase, 'cluster_review');
    assert.equal(engine.getRoom().phaseEndsAt, null);
    assert.equal(hm.clusters[0].count, 5); // 'شاورما' x4 + 'شاورمه' x1 fuzzy clustered!
    engine.handleAction(hostId, 'herd:confirm_results', {});
    assert.equal(hm.phase, 'round_result');
    assert.equal(hm.roundResult?.awardedPointsEach, 50);
  }

  // 5. Mind Reader: totalRounds === 8, stealth hideSubmissionProgress during star_pick, guess & reveal
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'mind_reader' });
  assert.equal(engine.getRoom().totalRounds, 8);
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const mr = engine.getRoom().gameState;
  assert.equal(mr?.gameId, 'mind_reader');
  if (mr?.gameId === 'mind_reader') {
    assert.equal(mr.phase, 'star_pick');
    assert.equal(engine.getRoom().phaseEndsAt, null);
    assert.equal(snapshots.get(hostId)?.hideSubmissionProgress, true);
    engine.handleAction(mr.starId, 'mind:star_pick', { pickIndex: 1 });
    assert.equal(mr.phase, 'guess');
    assert.equal(snapshots.get(hostId)?.hideSubmissionProgress, false);
    for (const pid of playerIds) {
      if (pid !== mr.starId) engine.handleAction(pid, 'mind:guess', { pickIndex: 1 });
    }
    assert.equal(mr.phase, 'reveal');
    assert.equal(mr.roundResult?.starPoints, 7 * 20);
  }

  // 6. Categories Stop: toggle category, play, require 4 filled fields for stop, review veto, confirm
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'categories_stop' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const cat = engine.getRoom().gameState;
  assert.equal(cat?.gameId, 'categories_stop');
  if (cat?.gameId === 'categories_stop') {
    assert.equal(cat.phase, 'setup');
    engine.handleAction(hostId, 'categories:start_round', {});
    assert.equal(cat.phase, 'play');
    assert.equal(engine.getRoom().phaseEndsAt, null);
    const letter = cat.letter;
    // Empty draft rejected for stop
    let emptyStopOk = true;
    engine.handleAction(hostId, 'categories:stop_round', { drafts: {} }, (r) => (emptyStopOk = r.ok));
    assert.equal(emptyStopOk, false);

    // Valid 4-category draft stops immediately
    const validDraft: Record<string, string> = {};
    cat.selectedCategoryIds.forEach((cid, i) => {
      validDraft[cid] = `${letter}كلمة${i}`;
    });
    engine.handleAction(hostId, 'categories:stop_round', { drafts: validDraft });
    assert.equal(cat.phase, 'review');
    engine.handleAction(hostId, 'categories:toggle_veto', {
      targetPlayerId: hostId,
      categoryId: cat.selectedCategoryIds[0]
    });
    assert.equal(cat.vetoedKeys.length, 1);
    engine.handleAction(hostId, 'categories:confirm_results', {});
    assert.equal(cat.phase, 'round_result');
  }

  // 7. Chess Clock: 90s dual clocks + pass turn + reject pass
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'chess_clock' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  engine.handleAction(hostId, 'chess:start_round', {});
  const cc = engine.getRoom().gameState;
  assert.equal(cc?.gameId, 'chess_clock');
  if (cc?.gameId === 'chess_clock') {
    assert.equal(cc.phase, 'duel');
    assert.ok(engine.getRoom().phaseEndsAt !== null);
    const firstTeam = cc.activeTeam;
    const firstMember = playerIds.find((id) => cc.teams[id] === firstTeam)!;
    engine.handleAction(firstMember, 'chess:pass_turn', {});
    assert.notEqual(cc.activeTeam, firstTeam);
    const secondTeamMember = playerIds.find((id) => cc.teams[id] === cc.activeTeam)!;
    engine.handleAction(secondTeamMember, 'chess:reject_pass', {});
    assert.equal(cc.activeTeam, firstTeam);
  }
});

test('4-player (2v2) and 12-player (6v6) simulations complete Poison Honey (6-option guarantee) and Safe Crack (kick redistribution + solve)', (t) => {
  for (const playerCount of [4, 12]) {
    const snapshots = new Map<string, RoomClientSnapshot>();
    const engine = new HostGameEngine(
      { roomCode: `P${playerCount}`.slice(0, 4), hostPeerId: `hp-${playerCount}`, hostName: 'مضيف', hostAvatar: '🦁', flashDelayMs: 0 },
      {
        sendToPlayer: (playerId, event, payload) => {
          if (event === 'room:state') snapshots.set(playerId, payload as RoomClientSnapshot);
        },
        onHistorySync: () => {}
      }
    );
    t.after(() => engine.destroy());

    const ids = [engine.getRoom().hostId];
    for (let i = 1; i < playerCount; i++) {
      const j = engine.handleJoin(`p-${playerCount}-${i}`, `لاعب ${i}`, '🐼');
      assert.equal(j.ok, true);
      ids.push(j.snapshot!.myPlayerId);
    }
    const hostId = ids[0];
    engine.handleAction(hostId, 'room:set_rounds', { totalRounds: 1 });

    // Poison Honey: guaranteed 6 real options even at 4p (2v2), 1 poison at <8p and 2 poisons at >=8p
    engine.handleAction(hostId, 'game:start', { gameId: 'poison_honey' });
    engine.handleAction(hostId, 'how_to_play:skip', {});
    engine.handleAction(hostId, 'poison:start_round', {});
    const ph = engine.getRoom().gameState;
    assert.equal(ph?.gameId, 'poison_honey');
    if (ph?.gameId === 'poison_honey') {
      assert.equal(ph.phase, 'plant');
      assert.equal(engine.getRoom().phaseEndsAt, null);
      assert.equal(ph.cards.length, 6);
      const expectedPoisons = playerCount >= 8 ? 2 : 1;
      assert.equal(ph.poisonCountRequired, expectedPoisons);

      const placerId = ids.find((id) => ph.teams[id] === ph.placingTeam)!;
      for (let idx = 0; idx < expectedPoisons; idx++) {
        engine.handleAction(placerId, 'poison:toggle_card', { index: idx });
      }
      engine.handleAction(placerId, 'poison:lock_trap', {});
      assert.equal(ph.phase, 'taste');

      const tasterId = ids.find((id) => ph.teams[id] === ph.tastingTeam)!;
      // Pick safe card (last index 5) and bank +30
      engine.handleAction(tasterId, 'poison:taste_card', { index: 5 });
      assert.equal(ph.bankedTurnPoints, 30);
      engine.handleAction(tasterId, 'poison:bank_points', {});
      assert.equal(ph.phase, 'turn_result');
      assert.equal(ph.turnSummary?.tastingPointsEarned, 30);
    }

    // Safe Crack: 100s team race + kick clue redistribution + crack win
    engine.handleAction(hostId, 'host:end_game', {});
    engine.handleAction(hostId, 'game:start', { gameId: 'safe_crack' });
    engine.handleAction(hostId, 'how_to_play:skip', {});
    engine.handleAction(hostId, 'safe:start_round', {});
    const sc = engine.getRoom().gameState;
    assert.equal(sc?.gameId, 'safe_crack');
    if (sc?.gameId === 'safe_crack') {
      assert.equal(sc.phase, 'race');
      assert.equal(engine.getRoom().phaseTotalSeconds, 100);
      assert.ok(engine.getRoom().phaseEndsAt !== null);

      if (playerCount > 4) {
        const allBlueIds = ids.filter((id) => sc.teams[id] === 'blue');
        const totalBlueCluesBefore = allBlueIds.reduce(
          (sum, id) => sum + (sc.blueCluesByPlayer[id]?.length ?? 0),
          0
        );
        const kickCandidate = allBlueIds.find((id) => id !== hostId && (sc.blueCluesByPlayer[id]?.length ?? 0) > 0);
        if (kickCandidate) {
          engine.handleAction(hostId, 'host:kick_player', { targetPlayerId: kickCandidate });
          assert.equal(sc.blueCluesByPlayer[kickCandidate], undefined);
          const remainingBlueIds = allBlueIds.filter((id) => id !== kickCandidate);
          const totalBlueCluesAfter = remainingBlueIds.reduce(
            (sum, id) => sum + (sc.blueCluesByPlayer[id]?.length ?? 0),
            0
          );
          assert.equal(totalBlueCluesAfter, totalBlueCluesBefore);
        }
      }

      const redPlayer = engine.getRoom().players.find((p) => sc.teams[p.id] === 'red')!.id;
      engine.handleAction(redPlayer, 'safe:submit_guess', { code: sc.redSecretCode });
      assert.equal(sc.phase, 'round_result');
      assert.equal(sc.roundResult?.winnerTeam, 'red');
    }
  }
});

test('digit utilities and photo no-streak queue work reliably', () => {
  assert.equal(toArabicDigits(12), '١٢');
  assert.equal(normalizeNumericInput('٠١٢٣٤٥٦٧٨٩'), '0123456789');
  assert.equal(normalizeNumericInput('۰۱۲۳۴۵۶۷۸۹'), '0123456789');
  assert.equal(sanitizeNumericField('  ١٥٠ ريال  '), '150');
  assert.equal(sanitizeNumericField('−٤٢٫٥', true, true), '-42.5');
  assert.equal(parseNormalizedNumber('١٥'), 15);
  assert.equal(parseNormalizedNumber(''), null);

  assert.equal(isDuplicateLie('القطة الكبيرة', { p1: 'القطه الكبيره' }), true);
  assert.equal(isDuplicateLie('إجابة جديدة', { p1: 'القطة الكبيرة' }), false);

  const photos = [
    { id: 'a1', ownerId: 'p1', ownerName: '1', dataUrl: 'x' },
    { id: 'a2', ownerId: 'p1', ownerName: '1', dataUrl: 'x' },
    { id: 'b1', ownerId: 'p2', ownerName: '2', dataUrl: 'x' },
    { id: 'b2', ownerId: 'p2', ownerName: '2', dataUrl: 'x' },
    { id: 'c1', ownerId: 'p3', ownerName: '3', dataUrl: 'x' },
    { id: 'c2', ownerId: 'p3', ownerName: '3', dataUrl: 'x' }
  ];
  const queue = shufflePhotoQueueNoStreak(photos);
  assert.equal(queue.length, 6);
  for (let i = 1; i < queue.length; i++) {
    assert.notEqual(queue[i].ownerId, queue[i - 1].ownerId);
  }
});

test('HostGameEngine room:set_game_categories filters drawn Taboo, TimeBomb, ChessClock, and ConvincingLie items accurately', (t) => {
  const engine = new HostGameEngine(
    { roomCode: 'CATS', hostPeerId: 'h0', hostName: 'الهوست', hostAvatar: '🦁', flashDelayMs: 0 },
    { sendToPlayer: () => {}, onHistorySync: () => {} }
  );
  t.after(() => engine.destroy());

  const hostId = engine.getRoom().hostId;
  for (let i = 1; i <= 4; i++) {
    engine.handleJoin(`p${i}`, `لاعب ${i}`, '🦊');
  }

  // 1. Taboo category selection syncs to snapshot and draws only from selected pack
  engine.handleAction(hostId, 'game:start', { gameId: 'taboo' });
  engine.handleAction(hostId, 'room:set_game_categories', {
    gameId: 'taboo',
    categories: ['طعام ومطبخ']
  });
  let snap = engine.buildSnapshot(hostId);
  assert.deepEqual(snap.selectedGameCategories, ['طعام ومطبخ']);
  engine.handleAction(hostId, 'how_to_play:skip', {});
  engine.handleAction(hostId, 'taboo:start_round', {});
  const tabooState = engine.getRoom().gameState;
  assert.equal(tabooState?.gameId, 'taboo');
  if (tabooState?.gameId === 'taboo') {
    const drawnCard = TABOO_CARDS.find((c) => c.id === tabooState.currentCard?.id);
    assert.ok(drawnCard);
    assert.equal(mapRawCategoryToPack(drawnCard.category, TABOO_PACKS), 'طعام ومطبخ');
  }

  // 2. Time Bomb category selection
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'time_bomb' });
  engine.handleAction(hostId, 'room:set_game_categories', {
    gameId: 'time_bomb',
    categories: ['رياضة']
  });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const tbState = engine.getRoom().gameState;
  assert.equal(tbState?.gameId, 'time_bomb');
  if (tbState?.gameId === 'time_bomb') {
    const promptItem = TIME_BOMB_PROMPTS.find((p) => p.id === tbState.promptId);
    assert.ok(promptItem);
    assert.equal(mapRawCategoryToPack(promptItem.category, TIME_BOMB_PACKS), 'رياضة');
  }

  // 3. Chess Clock category selection
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'chess_clock' });
  engine.handleAction(hostId, 'room:set_game_categories', {
    gameId: 'chess_clock',
    categories: ['علوم']
  });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  engine.handleAction(hostId, 'chess:start_round', {});
  const ccState = engine.getRoom().gameState;
  assert.equal(ccState?.gameId, 'chess_clock');
  if (ccState?.gameId === 'chess_clock') {
    const promptItem = CHESS_CLOCK_PROMPTS.find((p) => p.text === ccState.prompt);
    assert.ok(promptItem);
    assert.equal(mapRawCategoryToPack(promptItem.category, CHESS_CLOCK_PACKS), 'علوم');
  }

  // 4. Convincing Lie category selection
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'convincing_lie' });
  engine.handleAction(hostId, 'room:set_game_categories', {
    gameId: 'convincing_lie',
    categories: ['مثل شعبي']
  });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const clState = engine.getRoom().gameState;
  assert.equal(clState?.gameId, 'convincing_lie');
  if (clState?.gameId === 'convincing_lie') {
    const lieItem = CONVINCING_LIES.find((c) => c.prompt === clState.prompt);
    assert.ok(lieItem);
    assert.equal(mapRawCategoryToPack(lieItem.category, CONVINCING_LIE_PACKS), 'مثل شعبي');
  }
});

test('Resilience: WEAK/AWAY state preservation, normalized seat reclaim, away-skip, 45s duel grace, host transfer, and Session Cup work accurately', (t) => {
  const snapshots = new Map<string, RoomClientSnapshot>();
  const reclaimedEvents: Array<{ playerId: string; newPlayerId: string }> = [];
  const engine = new HostGameEngine(
    {
      roomCode: 'RSL1',
      hostId: 'h1',
      hostPeerId: 'peer-h1',
      hostName: 'الأول',
      hostAvatar: '🦁',
      flashDelayMs: 0
    },
    {
      sendToPlayer: (playerId, event, payload) => {
        if (event === 'room:state') snapshots.set(playerId, payload as RoomClientSnapshot);
        if (event === 'host:seat_reclaimed') {
          const data = payload as { newPlayerId: string };
          reclaimedEvents.push({ playerId, newPlayerId: data.newPlayerId });
        }
      },
      onHistorySync: () => {}
    }
  );
  t.after(() => engine.destroy());

  const j2 = engine.handleJoin('peer-p2', 'أحمد', '🦊');
  const j3 = engine.handleJoin('peer-p3', 'سارة', '🐼');
  assert.equal(j2.ok && j3.ok, true);
  const p2Id = j2.snapshot!.myPlayerId;
  const p3Id = j3.snapshot!.myPlayerId;

  // Give p2 points and put game in Herd Mentality
  engine.handleAction('h1', 'room:set_rounds', { totalRounds: 1 });
  engine.handleAction('h1', 'game:start', { gameId: 'herd_mentality' });
  engine.handleAction('h1', 'how_to_play:skip', {});
  engine.handleAction(p2Id, 'herd:submit_answer', { text: 'قهوة' });

  // Disconnect peer-p2 -> WEAK -> AWAY, score & submission preserved
  engine.setPlayerConnectionState('peer-p2', 'WEAK');
  assert.equal(engine.getRoom().players.find((p) => p.id === p2Id)?.connectionState, 'WEAK');
  engine.handleDisconnect('peer-p2');
  const p2AfterAway = engine.getRoom().players.find((p) => p.id === p2Id)!;
  assert.equal(p2AfterAway.connectionState, 'AWAY');
  assert.equal(p2AfterAway.connected, false);
  const hmState = engine.getRoom().gameState;
  assert.equal(hmState?.gameId, 'herd_mentality');
  if (hmState?.gameId === 'herd_mentality') {
    assert.equal(hmState.answers[p2Id], 'قهوة');
  }

  // Normalized name seat reclaim ('احمد' matches 'أحمد')
  const tempJoin = engine.handleJoin('peer-p2-new', 'احمد', '🦊');
  assert.equal(tempJoin.ok, true);
  const tempId = tempJoin.snapshot!.myPlayerId;
  let hostSnap = engine.buildSnapshot('h1');
  assert.ok(hostSnap.pendingSeatReclaims?.some((r) => r.targetPlayerId === p2Id && r.tempPlayerId === tempId));

  engine.handleAction('h1', 'host:confirm_reclaim_seat', { tempPlayerId: tempId, accept: true });
  assert.ok(reclaimedEvents.some((e) => e.newPlayerId === p2Id));
  assert.equal(engine.getRoom().players.some((p) => p.id === tempId), false);
  assert.equal(engine.getRoom().players.find((p) => p.id === p2Id)?.connectionState, 'ONLINE');

  // Disconnect p3 -> AWAY; host submits + p2 submitted, engine waits for AWAY p3 until host:skip_away_step
  engine.handleAction('h1', 'herd:submit_answer', { text: 'قهوة' });
  engine.handleDisconnect('peer-p3');
  assert.equal(engine.getRoom().gameState?.phase, 'answer');
  hostSnap = engine.buildSnapshot('h1');
  assert.ok(hostSnap.awayEligibleWaiting?.some((p) => p.id === p3Id));

  engine.handleAction('h1', 'host:skip_away_step', { targetPlayerId: p3Id });
  assert.equal(engine.getRoom().gameState?.phase, 'cluster_review');
  engine.handleAction('h1', 'herd:confirm_results', {});
  engine.handleAction('h1', 'host:skip_phase', {});

  // Podium reached -> Session Cup incremented
  assert.equal(engine.getRoom().status, 'podium');
  const podiumSnap = engine.buildSnapshot('h1');
  assert.equal(podiumSnap.sessionCupGamesPlayed, 1);
  assert.ok((podiumSnap.sessionCupTotals?.['h1'] ?? 0) > 0);
  assert.ok((podiumSnap.sessionCupAwards?.length ?? 0) >= 1);

  // Return to lobby & test 45s duel grace (not immediate forfeit on handleDisconnect)
  engine.handleAction('h1', 'podium:return_lobby', {});
  engine.handleAction('h1', 'duel:create', { gameId: 'wordle', opponentId: p2Id });
  engine.handleAction(p2Id, 'duel:accept', {});
  assert.equal(engine.getRoom().activeDuel?.status, 'active');
  engine.handleDisconnect('peer-p2-new');
  // Still active immediately after disconnect due to 45s grace
  assert.equal(engine.getRoom().activeDuel?.status, 'active');
  // Intentional leave forfeits immediately
  engine.handleAction(p2Id, 'room:leave', {});
  assert.equal(engine.getRoom().activeDuel?.status, 'finished');
  assert.equal(engine.getRoom().activeDuel?.winReason, 'forfeit');

  // Re-join p3 and test Host transfer + Session Cup reset
  const p3Back = engine.handleJoin('peer-p3-back', 'سارة', '🐼');
  assert.equal(p3Back.ok, true);
  const transfer = engine.prepareHostTransfer(p3Back.snapshot!.myPlayerId);
  assert.equal(transfer.ok, true);
  assert.equal(transfer.room?.hostId, p3Back.snapshot!.myPlayerId);
  assert.equal(transfer.room?.sessionCupGamesPlayed, 1);

  engine.handleAction(p3Back.snapshot!.myPlayerId, 'session:reset_cup', {});
  assert.equal(engine.buildSnapshot(p3Back.snapshot!.myPlayerId).sessionCupGamesPlayed, 0);
});

test('Categories rejectionReason and WhatsApp formatting helpers work cleanly', () => {
  const catEval = evaluateCategoriesStopRound({
    playerIds: ['p1', 'p2'],
    letter: 'س',
    categoryIds: ['boy', 'country'],
    drafts: {
      p1: { boy: 'تفاح', country: 'السعودية' },
      p2: { boy: '', country: 'السعودية' }
    },
    vetoedKeys: new Set(['p1::country'])
  });
  assert.ok(catEval.cellsByPlayer['p1']['boy'].rejectionReason?.includes('حرف'));
  assert.equal(catEval.cellsByPlayer['p1']['country'].rejectionReason, 'مرفوضة من المجلس');

  const courtShare = formatCourtVerdictShare({
    caseNumber: '104/هضب',
    caseTitle: 'نزاع الدلة التراثية',
    winningSide: 'prosecution',
    prosecutionVotes: 4,
    defenseVotes: 2,
    judgeName: 'أبو فهد',
    bestAdvocateName: 'نورة'
  });
  assert.ok(courtShare.includes('104/هضب') && courtShare.includes('نورة'));

  const cupShare = formatSessionLeaderboardShare({
    title: '🏆 نتائج كأس السهرة',
    rows: [
      { rank: 1, name: 'الأول', avatar: '🦁', score: 250 },
      { rank: 2, name: 'الثاني', avatar: '🦊', score: 180 }
    ]
  });
  assert.ok(cupShare.includes('🥇') && cupShare.includes('250'));
});

test('smartRandom persists majlis_used_<bagKey> across reload, avoids 20% back-to-back repeats on reset, and bypasses storage for seeded RNG', (t) => {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, v);
    }
  };

  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: mockStorage
  });
  t.after(() => {
    resetGameHistory();
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
    } else {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  });

  resetGameHistory();
  const items = Array.from({ length: 10 }, (_, idx) => ({ id: `w_${idx + 1}`, label: `كلمة_${idx + 1}` }));

  // Draw 8 across two "sessions" (persisted in majlis_used_test_bag)
  const batch1 = drawUniqueBatch(items, 5, 'test_bag');
  assert.equal(batch1.length, 5);
  assert.ok(store.has('majlis_used_test_bag'));

  const batch2 = drawUniqueBatch(items, 5, 'test_bag');
  assert.equal(batch2.length, 5);
  assert.equal(new Set([...batch1, ...batch2].map((x) => x.id)).size, 10);

  // Cycle exhausted: next draw resets pool and pushes the most recent 20% (last 2 of batch2) to the back
  const recentTail = new Set(batch2.slice(-2).map((x) => x.id));
  const batchAfterReset = drawUniqueBatch(items, 3, 'test_bag');
  assert.equal(batchAfterReset.length, 3);
  for (const picked of batchAfterReset) {
    assert.equal(recentTail.has(picked.id), false, `Must not draw back-to-back tail item ${picked.id} after cycle reset`);
  }

  // Seeded RNG MUST bypass localStorage persistence completely (1v1 fairness)
  const beforeSeeded = store.get('majlis_used_test_bag');
  let seed = 0.13;
  const seededRng = () => {
    seed = (seed + 0.29) % 1;
    return seed;
  };
  const s1 = drawUniqueBatch(items, 4, 'test_bag', (x) => x.id, seededRng);
  assert.equal(s1.length, 4);
  assert.equal(store.get('majlis_used_test_bag'), beforeSeeded);

  // resetGameHistory clears matching prefix only
  drawUniqueBatch(items, 2, 'other_bag');
  resetGameHistory('test_');
  assert.equal(store.has('majlis_used_test_bag'), false);
  assert.equal(store.has('majlis_used_other_bag'), true);
});

test('Codenames 3 consecutive rounds produce 75 unique words, 9/8/7/1 key grids, rotated spymasters, and polysemous composition', (t) => {
  resetGameHistory('codenames_words');
  t.after(() => resetGameHistory('codenames_words'));

  // 1. Verify normalized deduplication and polysemous tags on CODENAMES_WORDS
  const normSet = new Set(CODENAMES_WORDS.map((w) => normalizeArabicWord(w.word, { stripAl: false })));
  assert.equal(normSet.size, CODENAMES_WORDS.length);
  const bridgeCount = CODENAMES_WORDS.filter((w) => w.bridge).length;
  assert.ok(bridgeCount >= 55, `Expected >=55 polysemous bridge words, got ${bridgeCount}`);

  // 2. Verify 9/8/7/1 key grid & bridge blend in generateCodenamesBoard
  const sampleBoard = generateCodenamesBoard(CODENAMES_WORDS, [], 'red');
  const redCount = sampleBoard.tiles.filter((x) => x.color === 'red').length;
  const blueCount = sampleBoard.tiles.filter((x) => x.color === 'blue').length;
  const neutralCount = sampleBoard.tiles.filter((x) => x.color === 'neutral').length;
  const bombCount = sampleBoard.tiles.filter((x) => x.color === 'bomb').length;
  assert.equal(redCount, 9);
  assert.equal(blueCount, 8);
  assert.equal(neutralCount, 7);
  assert.equal(bombCount, 1);

  const byId = new Map(CODENAMES_WORDS.map((w) => [w.id, w]));
  const boardBridgeCount = sampleBoard.tiles.filter((x) => byId.get(x.wordId)?.bridge).length;
  assert.ok(boardBridgeCount >= 8, `Expected associative board to include >=8 bridge words, got ${boardBridgeCount}`);

  resetGameHistory('codenames_words');

  // 3. Simulate 3 consecutive Codenames rounds inside HostGameEngine (4+ players)
  const engine = new HostGameEngine(
    { roomCode: 'CDNM', hostPeerId: 'h0', hostName: 'الهوست', hostAvatar: '🦁', flashDelayMs: 0 },
    { sendToPlayer: () => {}, onHistorySync: () => {} }
  );
  t.after(() => engine.destroy());

  const hostId = engine.getRoom().hostId;
  for (let i = 1; i <= 5; i++) {
    engine.handleJoin(`p${i}`, `لاعب ${i}`, '🦊');
  }
  engine.handleAction(hostId, 'room:set_rounds', { totalRounds: 3 });
  engine.handleAction(hostId, 'game:start', { gameId: 'codenames' });
  engine.handleAction(hostId, 'how_to_play:skip', {});

  const drawnWordsAcrossRounds: string[] = [];
  const spymasterPairs: Array<[string, string]> = [];

  for (let round = 1; round <= 3; round++) {
    const gs = engine.getRoom().gameState;
    assert.equal(gs?.gameId, 'codenames');
    if (gs?.gameId !== 'codenames') break;

    if (round === 1) {
      assert.equal(gs.phase, 'setup');
      // Swap spymasters in setup to verify manual swap is recorded in roleHistory
      engine.handleAction(hostId, 'codenames:swap_spymasters', {});
      engine.handleAction(hostId, 'codenames:start_round', {});
    }

    assert.equal(gs.phase, 'clue');
    assert.equal(gs.board.length, 25);
    assert.equal(gs.clueHistory?.length ?? 0, 0);
    assert.equal(gs.activeClue, undefined);

    const expectedStarting: 'red' | 'blue' = round % 2 === 1 ? 'red' : 'blue';
    const expectedOther: 'red' | 'blue' = expectedStarting === 'red' ? 'blue' : 'red';
    assert.equal(gs.startingTeam, expectedStarting);
    assert.equal(gs.board.filter((x) => x.color === expectedStarting).length, 9);
    assert.equal(gs.board.filter((x) => x.color === expectedOther).length, 8);
    assert.equal(gs.board.filter((x) => x.color === 'neutral').length, 7);
    assert.equal(gs.board.filter((x) => x.color === 'bomb').length, 1);

    drawnWordsAcrossRounds.push(...gs.board.map((x) => x.wordId));
    spymasterPairs.push([gs.redSpymasterId, gs.blueSpymasterId]);

    if (round > 1) {
      // Both spymasters must rotate (no stuck old spymaster)
      assert.notEqual(gs.redSpymasterId, spymasterPairs[round - 2][0]);
      assert.notEqual(gs.blueSpymasterId, spymasterPairs[round - 2][1]);
    }

    // Submit a clue and hit the bomb to end the round cleanly
    const activeSpy = gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId;
    const operative = engine
      .getRoom()
      .players.find((p) => gs.teams[p.id] === gs.activeTeam && p.id !== activeSpy)!;
    engine.handleAction(activeSpy, 'codenames:submit_clue', { word: 'اختبار', number: 1 }, (res) => {
      assert.equal(res.ok, true);
    });
    const bombTile = gs.board.find((tile) => tile.color === 'bomb')!;
    engine.handleAction(operative.id, 'codenames:confirm_reveal', { index: bombTile.index });
    assert.equal(gs.phase, 'round_result');

    if (round < 3) {
      engine.handleAction(hostId, 'host:skip_phase', {});
    }
  }

  assert.equal(drawnWordsAcrossRounds.length, 75);
  assert.equal(new Set(drawnWordsAcrossRounds).size, 75, 'All 75 words across 3 rounds must be unique');
});

function installStorageMock(t: test.TestContext): Map<string, string> {
  const backing = new Map<string, string>();
  const mockStorage = {
    get length() {
      return backing.size;
    },
    clear() {
      backing.clear();
    },
    getItem(k: string) {
      return backing.get(k) ?? null;
    },
    key(i: number) {
      return Array.from(backing.keys())[i] ?? null;
    },
    removeItem(k: string) {
      backing.delete(k);
    },
    setItem(k: string, v: string) {
      backing.set(k, String(v));
    }
  };
  const g = globalThis as unknown as {
    localStorage?: Storage;
    sessionStorage?: Storage;
  };
  const prevLocal = g.localStorage;
  const prevSession = g.sessionStorage;
  g.localStorage = mockStorage as unknown as Storage;
  g.sessionStorage = mockStorage as unknown as Storage;
  t.after(() => {
    g.localStorage = prevLocal;
    g.sessionStorage = prevSession;
  });
  return backing;
}

test('roleRotation shuffle-bag serves full cycle before repeats, avoids boundary repeats, handles AWAY/late joiners, and persists', (t) => {
  installStorageMock(t);
  const players = [
    { id: 'p1', connected: true, connectionState: 'ONLINE' as const },
    { id: 'p2', connected: true, connectionState: 'ONLINE' as const },
    { id: 'p3', connected: true, connectionState: 'ONLINE' as const },
    { id: 'p4', connected: true, connectionState: 'ONLINE' as const },
    { id: 'p5', connected: true, connectionState: 'ONLINE' as const },
    { id: 'p6', connected: true, connectionState: 'ONLINE' as const }
  ];

  // Test 6 players x 12 draws -> 2 full permutations of 6, 0 boundary back-to-back repeats, persisted across separate empty store lookups
  const drawn: string[] = [];
  for (let i = 0; i < 12; i++) {
    const picked = drawRolePlayer({
      scopeKey: 'ABCD',
      gameId: 'frequency',
      roleKey: 'dialer',
      eligiblePlayers: players
    });
    assert.ok(picked, 'Expected a picked player');
    drawn.push(picked);
  }
  const firstCycle = drawn.slice(0, 6);
  const secondCycle = drawn.slice(6, 12);
  assert.equal(new Set(firstCycle).size, 6, 'First 6 draws must cover all 6 players');
  assert.equal(new Set(secondCycle).size, 6, 'Next 6 draws must cover all 6 players again');
  assert.notEqual(firstCycle[5], secondCycle[0], 'Anti-back-to-back guard prevents boundary repeat');

  // AWAY preservation: mark p1 AWAY right after reset, draw 2 others, then bring p1 ONLINE -> p1 stays in bag & gets served
  resetRoleRotation('EFGH');
  const awayRoster = players.map((p) =>
    p.id === 'p1' ? { ...p, connected: false, connectionState: 'AWAY' as const } : { ...p }
  );
  const store: RoleRotationStore = {};
  const awaySeen: string[] = [];
  for (let i = 0; i < 3; i++) {
    const pick = drawRolePlayer({
      scopeKey: 'EFGH',
      gameId: 'nosey',
      roleKey: 'outsider',
      eligiblePlayers: awayRoster,
      store
    });
    assert.ok(pick);
    assert.notEqual(pick, 'p1', 'AWAY player must not be picked while offline');
    awaySeen.push(pick);
  }
  // Bring p1 back ONLINE and add late joiner p7; draw remaining 4 slots -> both p1 and p7 must appear before cycle finishes
  const resumedRoster = [
    ...players,
    { id: 'p7', connected: true, connectionState: 'ONLINE' as const }
  ];
  const remainingPicks: string[] = [];
  for (let i = 0; i < 4; i++) {
    const pick = drawRolePlayer({
      scopeKey: 'EFGH',
      gameId: 'nosey',
      roleKey: 'outsider',
      eligiblePlayers: resumedRoster,
      store
    });
    assert.ok(pick);
    remainingPicks.push(pick);
  }
  assert.ok(remainingPicks.includes('p1'), 'Returning AWAY player stays eligible and is served');
  assert.ok(remainingPicks.includes('p7'), 'Late joiner is inserted into active cycle without reset');

  // drawDistinctRoles must assign disjoint players in Crime Scene & Court
  const distinct = drawDistinctRoles({
    scopeKey: 'EFGH',
    gameId: 'crime_scene',
    roles: [
      { roleKey: 'murderer', eligiblePlayers: players },
      { roleKey: 'eyewitness', eligiblePlayers: players },
      { roleKey: 'accomplice', eligiblePlayers: players }
    ],
    store
  });
  const assignedIds = [distinct.murderer[0], distinct.eyewitness[0], distinct.accomplice[0]];
  assert.equal(new Set(assignedIds).size, 3, 'Multi-role draw must assign 3 distinct players');
});

test('roundConfig resolves smart auto defaults, supports 1..30 custom rounds, and persists preferences', (t) => {
  installStorageMock(t);

  assert.equal(getSmartAutoRounds('codenames', 8, 'party'), 1);
  assert.equal(getSmartAutoRounds('crime_scene', 7, 'party'), 1);
  assert.equal(getSmartAutoRounds('al_hadhb_court', 6, 'party'), 1);
  assert.equal(getSmartAutoRounds('photographer', 5, 'party'), 1);
  assert.equal(getSmartAutoRounds('frequency', 6, 'party'), 6);
  assert.equal(getSmartAutoRounds('frequency', 12, 'party'), 8);
  assert.equal(getSmartAutoRounds('taboo', 6, 'party'), 2);
  assert.equal(getSmartAutoRounds('guess_place', 2, 'duel'), 5);
  assert.equal(getSmartAutoRounds('fact_or_rumor', 1, 'solo'), null);

  assert.equal(clampCustomRounds(0), 1);
  assert.equal(clampCustomRounds(42), 30);
  assert.equal(clampCustomRounds(12), 12);

  saveRoundPreference('taboo', { mode: 'CUSTOM', customRounds: 14 });
  const loaded = loadRoundPreference('taboo', 6, 'party');
  assert.equal(loaded.mode, 'CUSTOM');
  assert.equal(loaded.customRounds, 14);
  assert.equal(resolveTotalRounds('taboo', loaded, 6, 'party'), 14);
});

test('HostGameEngine supports custom 12 rounds, UNLIMITED rounds past round 7, host:finish_to_podium -> Session Cup, and host:reset_role_rotation', (t) => {
  installStorageMock(t);
  const engine = new HostGameEngine(
    { roomCode: 'RNDS', hostPeerId: 'h0', hostName: 'الهوست', hostAvatar: '🦁', flashDelayMs: 0 },
    { sendToPlayer: () => {}, onHistorySync: () => {} }
  );
  t.after(() => engine.destroy());

  const hostId = engine.getRoom().hostId;
  for (let i = 1; i <= 4; i++) {
    engine.handleJoin(`p${i}`, `لاعب ${i}`, '🦅');
  }

  // Verify CUSTOM 12 rounds (above legacy cap of 5) works cleanly
  engine.handleAction(hostId, 'game:start', {
    gameId: 'mind_reader',
    roundMode: 'CUSTOM',
    totalRounds: 12
  });
  assert.equal(engine.getRoom().totalRounds, 12);
  assert.equal(engine.getRoom().roundConfigMode, 'CUSTOM');

  // Reconfigure to UNLIMITED right from Setup screen & advance past round 7 cleanly
  engine.handleAction(hostId, 'room:set_rounds', { mode: 'UNLIMITED', totalRounds: null });
  assert.equal(engine.getRoom().totalRounds, null);
  assert.equal(engine.getRoom().roundConfigMode, 'UNLIMITED');

  engine.handleAction(hostId, 'how_to_play:skip', {});
  for (let r = 1; r <= 7; r++) {
    const gs = engine.getRoom().gameState;
    assert.equal(gs?.gameId, 'mind_reader');
    assert.equal(engine.getRoom().currentRound, r);
    assert.equal(engine.getRoom().status, 'playing');
    if (gs?.gameId === 'mind_reader') {
      engine.handleAction(gs.starId, 'mind:star_pick', { pickIndex: 0 });
      for (const p of engine.getRoom().players) {
        if (p.id !== gs.starId) {
          engine.handleAction(p.id, 'mind:guess', { pickIndex: 0 });
        }
      }
      assert.equal(engine.getRoom().gameState?.gameId, 'mind_reader');
      assert.equal((engine.getRoom().gameState as { phase: string }).phase, 'reveal');
      engine.handleAction(hostId, 'host:skip_phase', {});
    }
  }

  assert.equal(engine.getRoom().currentRound, 8, 'Unlimited mode must keep advancing without auto-podium cap');
  assert.equal(engine.getRoom().status, 'playing');

  // Reset role rotation cleanly
  engine.handleAction(hostId, 'host:reset_role_rotation', {});
  assert.ok(engine.getRoom().systemNotice?.includes('تصفير دور الأدوار'));

  // Finish unlimited game directly to Podium + Session Cup
  engine.handleAction(hostId, 'host:finish_to_podium', {});
  assert.equal(engine.getRoom().status, 'podium');
  assert.equal(engine.getRoom().sessionCupGamesPlayed, 1);
  const totalCupPoints = Object.values(engine.getRoom().sessionCupTotals ?? {}).reduce(
    (sum, n) => sum + n,
    0
  );
  assert.ok(totalCupPoints > 0, 'Session Cup must accumulate points from finished unlimited game');
});

test('viewScrollMemory saves and restores filters, scrollY, and lastGameId per origin', (t) => {
  installStorageMock(t);
  clearViewMemory('HOME_CATALOG');
  clearViewMemory('LOBBY');

  saveViewMemory('HOME_CATALOG', {
    scrollY: 1480,
    searchQuery: 'شفرة',
    categoryFilter: 'party_teams',
    playerFilter: '4-8',
    lastGameId: 'codenames'
  });

  saveViewMemory('LOBBY', {
    scrollY: 620,
    categoryFilter: 'mystery',
    lobbyCatalogOpen: true,
    lobbyCatalogScrollTop: 340,
    lastGameId: 'crime_scene'
  });

  const homeMem = loadViewMemory('HOME_CATALOG');
  assert.ok(homeMem);
  assert.equal(homeMem.scrollY, 1480);
  assert.equal(homeMem.searchQuery, 'شفرة');
  assert.equal(homeMem.categoryFilter, 'party_teams');
  assert.equal(homeMem.playerFilter, '4-8');
  assert.equal(homeMem.lastGameId, 'codenames');

  const lobbyMem = loadViewMemory('LOBBY');
  assert.ok(lobbyMem);
  assert.equal(lobbyMem.scrollY, 620);
  assert.equal(lobbyMem.categoryFilter, 'mystery');
  assert.equal(lobbyMem.lobbyCatalogOpen, true);
  assert.equal(lobbyMem.lobbyCatalogScrollTop, 340);
  assert.equal(lobbyMem.lastGameId, 'crime_scene');
});

test('Codenames 30-board topology benchmarks (5x5 & 5x6) enforce neutral counts and semantic difficulty scaling', (t) => {
  resetGameHistory('codenames_words');
  t.after(() => resetGameHistory('codenames_words'));

  assert.ok(CODENAMES_WORDS.length >= 260, `Expected >=260 familiar Arabic words, got ${CODENAMES_WORDS.length}`);
  const domainSet = new Set(CODENAMES_WORDS.flatMap((w) => w.tags));
  assert.ok(domainSet.size >= 16, `Expected >=16 semantic domains, got ${domainSet.size}`);

  const measure30 = (
    boardSize: '5x5' | '5x6',
    difficulty: 'EASY' | 'MEDIUM' | 'HARD',
    seedBase: number
  ) => {
    let seed = seedBase;
    const seededRng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    let sameSum = 0;
    let crossSum = 0;
    let neutralOverlapSum = 0;
    let assassinOverlapHits = 0;
    let polySum = 0;

    const expectedTotal = boardSize === '5x6' ? 30 : 25;
    const expectedNeutral = boardSize === '5x6' ? 12 : 7;

    for (let i = 0; i < 30; i++) {
      const board = generateCodenamesBoard(
        CODENAMES_WORDS,
        [],
        i % 2 === 0 ? 'red' : 'blue',
        seededRng,
        { boardSize, difficulty }
      );
      assert.equal(board.tiles.length, expectedTotal);
      assert.equal(board.tiles.filter((x) => x.color === 'neutral').length, expectedNeutral);
      assert.equal(board.tiles.filter((x) => x.color === 'bomb').length, 1);

      const starting = i % 2 === 0 ? 'red' : 'blue';
      const other = starting === 'red' ? 'blue' : 'red';
      assert.equal(board.tiles.filter((x) => x.color === starting).length, 9);
      assert.equal(board.tiles.filter((x) => x.color === other).length, 8);

      sameSum += board.metrics.sameTeamTagPairs;
      crossSum += board.metrics.crossTeamTagPairs;
      neutralOverlapSum += board.metrics.teamNeutralTagPairs;
      if (board.metrics.assassinTeamOverlapCount >= 1) assassinOverlapHits += 1;
      polySum += board.metrics.polysemousCount;
    }

    return {
      avgSame: sameSum / 30,
      avgCross: crossSum / 30,
      avgNeutralOverlap: neutralOverlapSum / 30,
      assassinOverlapRate: assassinOverlapHits / 30,
      avgPoly: polySum / 30
    };
  };

  for (const size of ['5x5', '5x6'] as const) {
    const easy = measure30(size, 'EASY', 101);
    const medium = measure30(size, 'MEDIUM', 202);
    const hard = measure30(size, 'HARD', 303);

    assert.ok(
      easy.avgSame > medium.avgSame,
      `[${size}] Expected EASY avgSame (${easy.avgSame.toFixed(2)}) > MEDIUM (${medium.avgSame.toFixed(2)})`
    );
    assert.ok(
      hard.avgCross > easy.avgCross,
      `[${size}] Expected HARD avgCross (${hard.avgCross.toFixed(2)}) > EASY (${easy.avgCross.toFixed(2)})`
    );
    assert.ok(
      hard.avgPoly > easy.avgPoly,
      `[${size}] Expected HARD avgPoly (${hard.avgPoly.toFixed(2)}) > EASY (${easy.avgPoly.toFixed(2)})`
    );
    assert.ok(
      hard.assassinOverlapRate >= 0.85,
      `[${size}] Expected HARD assassin semantic decoy rate >=0.85, got ${hard.assassinOverlapRate.toFixed(2)}`
    );
    assert.ok(
      easy.assassinOverlapRate <= 0.35,
      `[${size}] Expected EASY assassin semantic decoy rate <=0.35, got ${easy.assassinOverlapRate.toFixed(2)}`
    );
  }
});

test('Codenames progressive difficulty, forbidden Arabic normalization clues, N+1, and scaled/paused timers work end-to-end', async (t) => {
  resetGameHistory('codenames_words');
  t.after(() => resetGameHistory('codenames_words'));

  assert.equal(resolveCodenamesDifficulty('AUTO', 0), 'EASY');
  assert.equal(resolveCodenamesDifficulty('AUTO', 1), 'MEDIUM');
  assert.equal(resolveCodenamesDifficulty('AUTO', 2), 'MEDIUM');
  assert.equal(resolveCodenamesDifficulty('AUTO', 3), 'HARD');
  assert.deepEqual(getCodenamesTurnTimers('EASY'), { spymasterSec: 90, guesserSec: 60 });
  assert.deepEqual(getCodenamesTurnTimers('MEDIUM'), { spymasterSec: 75, guesserSec: 50 });
  assert.deepEqual(getCodenamesTurnTimers('HARD'), { spymasterSec: 60, guesserSec: 40 });

  // Forbidden clue normalization check: ignores الـ, diacritics, أ إ آ, ة/ه, ى/ي
  const mockBoard = [
    { word: 'الصحراء', revealed: false },
    { word: 'مقهى', revealed: false },
    { word: 'شجرة', revealed: false },
    { word: 'أسد', revealed: true }
  ];
  assert.equal(validateCodenamesClue('صحراء', 2, mockBoard).ok, false);
  assert.equal(validateCodenamesClue('مقهي', 2, mockBoard).ok, false);
  assert.equal(validateCodenamesClue('شجره', 2, mockBoard).ok, false);
  assert.equal(validateCodenamesClue('إسد', 2, mockBoard).ok, true, 'Revealed tiles must be allowed');
  assert.equal(validateCodenamesClue('تلميح', 0, mockBoard).number, 0, 'Count 0 (∞) must be valid');

  const engine = new HostGameEngine(
    { roomCode: 'CDN3', hostPeerId: 'h0', hostName: 'الهوست', hostAvatar: '🦁', flashDelayMs: 0 },
    { sendToPlayer: () => {}, onHistorySync: () => {} }
  );
  t.after(() => engine.destroy());

  const hostId = engine.getRoom().hostId;
  for (let i = 1; i <= 4; i++) {
    engine.handleJoin(`p${i}`, `لاعب ${i}`, '🦊');
  }
  engine.handleAction(hostId, 'game:start', { gameId: 'codenames' });
  engine.handleAction(hostId, 'how_to_play:skip', {});

  // Verify 5x6 config setup
  engine.handleAction(hostId, 'codenames:set_config', {
    boardSize: '5x6',
    difficultySetting: 'AUTO',
    timerEnabled: true
  });
  let gs = engine.getRoom().gameState;
  assert.equal(gs?.gameId, 'codenames');
  if (gs?.gameId !== 'codenames') return;
  assert.equal(gs.board.length, 30);
  assert.equal(gs.board.filter((x) => x.color === 'neutral').length, 12);
  assert.equal(gs.effectiveDifficulty, 'EASY');

  // Start Match 1 -> Spymaster gets 90s timer
  engine.handleAction(hostId, 'codenames:start_round', {});
  assert.equal(engine.getRoom().phaseTotalSeconds, 90);
  assert.equal(engine.getRoom().codenamesMatchesPlayed, 1);

  // Pause & Resume timer cleanly
  const spy = gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId;
  engine.handleAction(hostId, 'host:toggle_pause_timer', {});
  assert.equal(engine.getRoom().timerPaused, true);
  assert.equal(engine.getRoom().phaseEndsAt, null);
  assert.ok((engine.getRoom().pausedRemainingSeconds ?? 0) >= 85);
  engine.handleAction(hostId, 'host:toggle_pause_timer', {});
  assert.equal(engine.getRoom().timerPaused, false);
  assert.ok(engine.getRoom().phaseEndsAt !== null);

  // Forbidden clue matching an unrevealed board tile is blocked
  const firstUnrevealed = gs.board.find((x) => !x.revealed)!;
  let blockedMsg = '';
  engine.handleAction(spy, 'codenames:submit_clue', { word: firstUnrevealed.word, number: 2 }, (res) => {
    assert.equal(res.ok, false);
    blockedMsg = res.error ?? '';
  });
  assert.equal(blockedMsg, 'هذا التلميح يطابق كلمة ظاهرة على اللوحة — اختر تلميحاً آخر');

  // Valid clue of 2 grants 2 + 1 = 3 guesses + 60s Guesser timer in EASY
  engine.handleAction(spy, 'codenames:submit_clue', { word: 'سحابة', number: 2 }, (res) => {
    assert.equal(res.ok, true);
  });
  assert.equal(gs.phase, 'guess');
  assert.equal(gs.guessesAllowedThisTurn, 3);
  assert.equal(engine.getRoom().phaseTotalSeconds, 60);

  // Confirm 1 correct guess -> end_turn works immediately after 1st guess
  const curState = gs;
  const activeColor = curState.activeTeam;
  const ownTile = curState.board.find((t) => t.color === activeColor && !t.revealed)!;
  const operative = engine
    .getRoom()
    .players.find((p) => curState.teams[p.id] === activeColor && p.id !== spy)!;
  engine.handleAction(operative.id, 'codenames:confirm_reveal', { index: ownTile.index });
  assert.equal(curState.guessesMadeThisTurn, 1);

  const prevTeam = curState.activeTeam;
  engine.handleAction(operative.id, 'codenames:end_turn', {}, (res) => {
    assert.equal(res.ok, true);
  });
  assert.notEqual(curState.activeTeam, prevTeam);
  assert.equal(curState.phase, 'clue');

  // Re-enter game cleanly and check progressive difficulty escalates on Match 2 (MEDIUM 75/50s) and resets to EASY
  engine.handleAction(hostId, 'game:start', { gameId: 'codenames' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  gs = engine.getRoom().gameState;
  assert.equal(gs?.gameId, 'codenames');
  if (gs?.gameId !== 'codenames') return;
  assert.equal(gs.effectiveDifficulty, 'MEDIUM');
  engine.handleAction(hostId, 'codenames:start_round', {});
  assert.equal(engine.getRoom().phaseTotalSeconds, 75);

  engine.handleAction(hostId, 'codenames:reset_difficulty_counter', {});
  assert.equal(engine.getRoom().codenamesMatchesPlayed, 0);
});




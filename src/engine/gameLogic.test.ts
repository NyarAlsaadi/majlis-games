import test from 'node:test';
import assert from 'node:assert/strict';
import {
  balanceCodenamesTeams,
  balanceTabooTeams,
  bridgeWhisperChainOnRemoval,
  buildWhisperChains,
  cleanBluffFormatting,
  computeNoseyStats,
  generateCodenamesBoard,
  generateCourtCase,
  generateCrimeSceneSetup,
  generateMarketRoundSetup,
  getCourtTeamSize,
  getNoseyOutsiderCount,
  getTimeBombVetoThreshold,
  isDuplicateLie,
  isTruthMatch,
  normalizeArabicText,
  pickFairRolePlayer,
  recordRoleAssignment,
  scoreConvincingLieFunniest,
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
  validateAndExecuteTrade,
  validateCodenamesClue
} from './gameLogic.ts';
import {
  advanceRoleRound,
  buildNoStreakTurnQueue,
  drawFromPersistentDeck,
  drawMultipleFromDeck,
  pickBalancedRolePlayer,
  saveRoleAssignment
} from './smartRandom.ts';
import { HostGameEngine } from './hostEngine.ts';
import { NOSEY_QUESTIONS } from '../shared/datasets/noseyQuestions.ts';
import { CONVINCING_LIES } from '../shared/datasets/convincingLies.ts';
import { FREQUENCY_SPECTRUMS } from '../shared/datasets/frequencySpectrums.ts';
import { TABOO_CARDS } from '../shared/datasets/tabooCards.ts';
import { TIME_BOMB_PROMPTS } from '../shared/datasets/timeBombPrompts.ts';
import { WHISPER_STARTERS } from '../shared/datasets/whisperStarters.ts';
import { CODENAMES_WORDS } from '../shared/datasets/codenamesWords.ts';
import { COURT_CASES_POOL } from '../shared/datasets/alHadhbCourt.ts';
import { normalizeNumericInput, parseNormalizedNumber, sanitizeNumericField } from '../utils/digits.ts';
import { GAMES_META, type RoomClientSnapshot } from '../shared/types.ts';

test('all 11 games metadata and expanded datasets meet uniqueness and size requirements', () => {
  assert.equal(GAMES_META.length, 11);
  assert.equal(new Set(GAMES_META.map((g) => g.id)).size, 11);

  assert.ok(NOSEY_QUESTIONS.length >= 125);
  assert.ok(CONVINCING_LIES.length >= 100);
  assert.ok(FREQUENCY_SPECTRUMS.length >= 125);
  assert.ok(TABOO_CARDS.length >= 125);
  assert.ok(TIME_BOMB_PROMPTS.length >= 125);
  assert.ok(WHISPER_STARTERS.length >= 40);
  assert.ok(CODENAMES_WORDS.length >= 300);
  assert.equal(COURT_CASES_POOL.length, 105);
  assert.equal(new Set(COURT_CASES_POOL.map((c) => c.id)).size, COURT_CASES_POOL.length);
  assert.equal(new Set(COURT_CASES_POOL.map((c) => c.caseNumber)).size, COURT_CASES_POOL.length);
  for (const c of COURT_CASES_POOL) {
    assert.ok(c.title.length > 5 && c.facts.length > 20);
    assert.equal(c.prosecutionEvidence.length, 3);
    assert.equal(c.defenseEvidence.length, 3);
  }

  assert.equal(new Set(NOSEY_QUESTIONS.map((q) => q.id)).size, NOSEY_QUESTIONS.length);
  assert.equal(new Set(CONVINCING_LIES.map((q) => q.id)).size, CONVINCING_LIES.length);
  assert.equal(new Set(FREQUENCY_SPECTRUMS.map((q) => q.id)).size, FREQUENCY_SPECTRUMS.length);
  assert.equal(new Set(TABOO_CARDS.map((q) => q.id)).size, TABOO_CARDS.length);
  assert.equal(new Set(TIME_BOMB_PROMPTS.map((q) => q.id)).size, TIME_BOMB_PROMPTS.length);
  assert.equal(new Set(CODENAMES_WORDS.map((q) => q.id)).size, CODENAMES_WORDS.length);
  assert.equal(new Set(CODENAMES_WORDS.map((q) => q.word)).size, CODENAMES_WORDS.length);

  // Frequency Spectrums balanced across tiers 1, 2, 3 (>= 40 each)
  const tier1 = FREQUENCY_SPECTRUMS.filter((f) => f.difficulty === 1);
  const tier2 = FREQUENCY_SPECTRUMS.filter((f) => f.difficulty === 2);
  const tier3 = FREQUENCY_SPECTRUMS.filter((f) => f.difficulty === 3);
  assert.ok(tier1.length >= 40 && tier2.length >= 40 && tier3.length >= 40);

  for (const nq of NOSEY_QUESTIONS) {
    assert.ok(nq.real.length > 5 && nq.decoy.length > 5);
    assert.notEqual(nq.real, nq.decoy);
    assert.equal(nq.distractors.length, 3);
  }

  for (const tc of TABOO_CARDS) {
    assert.ok(tc.word.length >= 2);
    assert.equal(tc.forbidden.length, 4);
    assert.equal(new Set(tc.forbidden).size, 4);
  }

  for (const cn of CODENAMES_WORDS) {
    assert.equal(/\s/.test(cn.word.trim()), false, `Codenames word should be single-word: ${cn.word}`);
  }
});

test('normalizeArabicText, cleanBluffFormatting, and isTruthMatch normalize punctuation cleanly', () => {
  assert.equal(normalizeArabicText('أحمد وإيمان وآدم'), 'احمد وايمان وادم');
  assert.equal(normalizeArabicText('القطة الكبيرة'), 'القطه الكبيره');
  assert.equal(cleanBluffFormatting('  "أوراق اللعب."  '), 'أوراق اللعب');
  assert.equal(cleanBluffFormatting('السالفة الغريبة...؟'), 'السالفة الغريبة');
  assert.equal(isTruthMatch('أوراق اللعب', 'اوراق اللعب'), true);
  assert.equal(isTruthMatch('الفَراعِنَة', 'الفراعنه'), true);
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
  assert.equal(d3.resetPool, false);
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

test('pickFairRolePlayer uses weighted selection (10x/3x/0x) and avoids back-to-back repeats', () => {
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

test('Nosey scales outsiders (1/2/3), computes stats, and scores multi-suspect deduction + tie escape', () => {
  assert.equal(getNoseyOutsiderCount(3), 1);
  assert.equal(getNoseyOutsiderCount(5), 1);
  assert.equal(getNoseyOutsiderCount(6), 2);
  assert.equal(getNoseyOutsiderCount(9), 2);
  assert.equal(getNoseyOutsiderCount(10), 3);
  assert.equal(getNoseyOutsiderCount(15), 3);

  const statsOdd = computeNoseyStats([2, 10, 4]);
  assert.equal(statsOdd.median, 4);
  assert.equal(statsOdd.average, 5.3);

  const statsEven = computeNoseyStats([2, 4, 8, 10]);
  assert.equal(statsEven.median, 6);
  assert.equal(statsEven.average, 6);

  // 2 outsiders in 6-player game: p3 catches both (+80), p4 catches 1 + 1 innocent (+30), p2 catches none (-20 -> clamped >=0)
  // Top-2 cutoff catches p1 (2 votes) while p6 (0 votes) escapes (+75)
  const multiScored = scoreNoseyRound({
    outsiderIds: ['p1', 'p6'],
    playerIds: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'],
    votes: [
      { voterId: 'p3', targetIds: ['p1', 'p6'] },
      { voterId: 'p4', targetIds: ['p1', 'p2'] },
      { voterId: 'p5', targetIds: ['p2', 'p3'] }
    ]
  });
  assert.equal(multiScored.caughtOutsiderIds.includes('p1'), true);
  assert.equal(multiScored.escapedOutsiderIds.includes('p6'), true);
  assert.equal(multiScored.pointsEarned['p3'], 80); // 40 * 2
  assert.equal(multiScored.pointsEarned['p4'], 30); // +40 - 10
  assert.equal(multiScored.pointsEarned['p5'], -20); // -10 * 2
  assert.equal(multiScored.pointsEarned['p6'], 75);

  // Tie at the top-1 cutoff lets outsider escape cleanly
  const noseyTie = scoreNoseyRound({
    outsiderIds: ['p1'],
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    votes: [
      { voterId: 'p2', targetIds: ['p1'] },
      { voterId: 'p3', targetIds: ['p4'] }
    ]
  });
  assert.deepEqual(noseyTie.caughtOutsiderIds, []);
  assert.equal(noseyTie.escapedByTie, true);
  assert.equal(noseyTie.pointsEarned['p1'], 75);
});

test('scoreConvincingLieRound (+60 truth/+50 fooled) and scoreConvincingLieFunniest (+15)', () => {
  const entries = [
    { id: 'truth', isTruth: true },
    { id: 'l1', isTruth: false, authorId: 'p1' },
    { id: 'l2', isTruth: false, authorId: 'p2' }
  ];
  const pts = scoreConvincingLieRound({
    playerIds: ['p1', 'p2', 'p3'],
    entries,
    votes: [
      { voterId: 'p1', choiceId: 'truth' },
      { voterId: 'p2', choiceId: 'l1' },
      { voterId: 'p3', choiceId: 'l1' }
    ]
  });
  assert.equal(pts['p1'], 60 + 50 + 50);
  assert.equal(pts['p2'], 0);

  const funniest = scoreConvincingLieFunniest({
    entries,
    funnyVotes: { p1: 'l2', p3: 'l2', p2: 'l1' }
  });
  assert.deepEqual(funniest.funniestEntryIds, ['l2']);
  assert.equal(funniest.bonusByPlayer['p2'], 15);
});

test('scoreFrequencyRound uses ±6/±14/±22 thresholds and pure accuracy scoring without multiplier', () => {
  assert.equal(scoreFrequencyGuess(50, 56), 100);
  assert.equal(scoreFrequencyGuess(50, 57), 60);
  assert.equal(scoreFrequencyGuess(50, 64), 60);
  assert.equal(scoreFrequencyGuess(50, 65), 30);
  assert.equal(scoreFrequencyGuess(50, 72), 30);
  assert.equal(scoreFrequencyGuess(50, 73), 0);

  const round = scoreFrequencyRound({
    transmitterId: 'p1',
    secretTarget: 50,
    guesses: [
      { playerId: 'p2', value: 52 },
      { playerId: 'p3', value: 64 }
    ]
  });
  assert.equal(round.guessResults[0].points, 100);
  assert.equal(round.guessResults[1].points, 60);
  assert.equal(round.transmitterPoints, 80);
});

test('generateCrimeSceneSetup includes Accomplice only at 8+ players and scores Accomplice win cleanly', () => {
  const players6 = Array.from({ length: 6 }, (_, i) => ({
    id: `p${i + 1}`,
    name: `لاعب ${i + 1}`,
    avatar: '🦁'
  }));
  const setup6 = generateCrimeSceneSetup(players6, {});
  assert.equal(setup6.accompliceId, undefined);

  const players10 = Array.from({ length: 10 }, (_, i) => ({
    id: `p${i + 1}`,
    name: `لاعب ${i + 1}`,
    avatar: '🦁'
  }));
  const setup10 = generateCrimeSceneSetup(players10, {});
  assert.ok(setup10.accompliceId);
  assert.equal(
    new Set([setup10.murdererId, setup10.accompliceId, setup10.eyewitnessId]).size,
    3
  );
  assert.equal(setup10.profiles.length, 10);
  assert.equal(setup10.forensicTiles.length, 24);

  // Accomplice wins +250 alongside murderer when detectives miss
  const escapedWithAccomplice = scoreCrimeSceneRound({
    playerIds: players10.map((p) => p.id),
    murdererId: 'p1',
    accompliceId: 'p2',
    eyewitnessId: 'p3',
    trueCrimeTool: 'سكين',
    votes: [
      { voterId: 'p4', suspectId: 'p5', tool: 'حبل' },
      { voterId: 'p2', suspectId: 'p5', tool: 'حبل' }
    ]
  });
  assert.equal(escapedWithAccomplice.detectivesCaughtMurdererAndTool, false);
  assert.equal(escapedWithAccomplice.pointsEarned['p1'], 250);
  assert.equal(escapedWithAccomplice.pointsEarned['p2'], 250);
  assert.equal(escapedWithAccomplice.pointsEarned['p3'], 0);

  // Detectives catch Murderer + tool -> majority of 7 detectives (4+) wins
  const caught = scoreCrimeSceneRound({
    playerIds: players10.map((p) => p.id),
    murdererId: 'p1',
    accompliceId: 'p2',
    eyewitnessId: 'p3',
    trueCrimeTool: 'سكين',
    votes: [
      { voterId: 'p4', suspectId: 'p1', tool: 'سكين' },
      { voterId: 'p5', suspectId: 'p1', tool: 'سكين' },
      { voterId: 'p6', suspectId: 'p1', tool: 'سكين' },
      { voterId: 'p7', suspectId: 'p1', tool: 'سكين' },
      { voterId: 'p2', suspectId: 'p5', tool: 'حبل' }
    ]
  });
  assert.equal(caught.detectivesCaughtMurdererAndTool, true);
  assert.equal(caught.pointsEarned['p4'], 150);
  assert.equal(caught.pointsEarned['p3'], 150);
  assert.equal(caught.pointsEarned['p1'], 0);
  assert.equal(caught.pointsEarned['p2'], 0);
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

test('Al-Hadhb Court scales roles (4/8/12), deals confidential exhibits, and scores Judge 2x + Jurors 1x + Best Advocate', () => {
  assert.equal(getCourtTeamSize(4), 1);
  assert.equal(getCourtTeamSize(5), 1);
  assert.equal(getCourtTeamSize(8), 2);
  assert.equal(getCourtTeamSize(11), 2);
  assert.equal(getCourtTeamSize(12), 3);

  for (const count of [4, 8, 12]) {
    const players = Array.from({ length: count }, (_, i) => ({
      id: `p${i + 1}`,
      name: `لاعب ${i + 1}`
    }));
    const court = generateCourtCase(players, {});
    const allAssigned = [
      court.judgeId,
      ...court.prosecutionIds,
      ...court.defenseIds,
      ...court.jurorIds
    ];
    assert.equal(allAssigned.length, count);
    assert.equal(new Set(allAssigned).size, count);
    assert.equal(court.prosecutionExhibits.length, 3);
    assert.equal(court.defenseExhibits.length, 3);
  }

  // Tie-breaker test: 2 Jurors vote prosecution (2 pts), Judge votes defense (2 pts) -> Judge breaks tie to defense!
  const tieScored = scoreCourtRound({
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
  assert.equal(tieScored.prosecutionWeightedVotes, 2);
  assert.equal(tieScored.defenseWeightedVotes, 2);
  assert.equal(tieScored.winningSide, 'defense');
  assert.equal(tieScored.bestAdvocateId, 'd1');
  assert.equal(tieScored.pointsEarned['d1'], 80 + 30);
  assert.equal(tieScored.pointsEarned['j'], 60);
  assert.equal(tieScored.pointsEarned['jur1'], 0);
  assert.equal(tieScored.pointsEarned['jur2'], 0);
});

test('Taboo, TimeBomb, WhisperChain, and Codenames pure helpers work accurately', () => {
  // Taboo balanced teams
  const tabooTeams = balanceTabooTeams(['p1', 'p2', 'p3', 'p4', 'p5']);
  const falcons = Object.values(tabooTeams).filter((t) => t === 'falcons').length;
  const wolves = Object.values(tabooTeams).filter((t) => t === 'wolves').length;
  assert.ok(Math.abs(falcons - wolves) <= 1);

  // TimeBomb veto threshold scaling
  assert.equal(getTimeBombVetoThreshold(3), 1);
  assert.equal(getTimeBombVetoThreshold(4), 2);
  assert.equal(getTimeBombVetoThreshold(12), 2);

  // WhisperChain 6-step cap + derangement + kick bridging
  const wc10 = buildWhisperChains(Array.from({ length: 10 }, (_, i) => `p${i + 1}`));
  assert.equal(wc10.totalSteps, 6);
  for (const ch of wc10.chains) {
    assert.equal(ch.assigneeOrder.length, 6);
    assert.equal(new Set(ch.assigneeOrder).size, 6);
  }
  bridgeWhisperChainOnRemoval(wc10.chains, 2, 'p3', ['p1', 'p2', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10']);
  assert.equal(wc10.chains.some((c) => c.assigneeOrder[2] === 'p3'), false);

  // Codenames teams, 25-tile counts, and clue validation
  const cnTeams = balanceCodenamesTeams(['p1', 'p2', 'p3', 'p4', 'p5']);
  const redC = Object.values(cnTeams).filter((t) => t === 'red').length;
  const blueC = Object.values(cnTeams).filter((t) => t === 'blue').length;
  assert.ok(Math.abs(redC - blueC) <= 1);

  const board = generateCodenamesBoard(CODENAMES_WORDS, [], 'red');
  assert.equal(board.tiles.length, 25);
  assert.equal(board.tiles.filter((t) => t.color === 'red').length, 8);
  assert.equal(board.tiles.filter((t) => t.color === 'blue').length, 7);
  assert.equal(board.tiles.filter((t) => t.color === 'neutral').length, 9);
  assert.equal(board.tiles.filter((t) => t.color === 'bomb').length, 1);

  assert.equal(validateCodenamesClue('كلمتين ثنتين', 2, board.tiles).ok, false);
  assert.equal(validateCodenamesClue(board.tiles[0].word, 2, board.tiles).ok, false);
  assert.equal(validateCodenamesClue('طبيعة', 3, board.tiles).ok, true);
});

test('HostGameEngine enforces timerless creative phases, instant auto-advance, Host timer adjustment on timed debates, and funny vote +15', () => {
  const snapshots = new Map<string, RoomClientSnapshot>();
  const timerEvents: Array<{ deltaSeconds: number }> = [];
  const engine = new HostGameEngine(
    {
      roomCode: 'ABCD',
      hostPeerId: 'majlis-ABCD',
      hostName: 'سعد',
      hostAvatar: '🦁',
      flashDelayMs: 0
    },
    {
      sendToPlayer: (playerId, event, payload) => {
        if (event === 'room:state') snapshots.set(playerId, payload as RoomClientSnapshot);
        if (event === 'timer:adjusted') timerEvents.push(payload as { deltaSeconds: number });
      },
      onHistorySync: () => {}
    }
  );

  const j1 = engine.handleJoin('peer-2', 'فهد', '🦊');
  const j2 = engine.handleJoin('peer-3', 'نورة', '🐼');
  const hostId = engine.getRoom().hostId;
  const p2Id = j1.snapshot!.myPlayerId;
  const p3Id = j2.snapshot!.myPlayerId;

  engine.handleAction(hostId, 'room:set_rounds', { totalRounds: 1 });
  engine.handleAction(hostId, 'game:start', { gameId: 'convincing_lie' });
  engine.handleAction(hostId, 'how_to_play:skip', {});

  // Creative bluff phase has NO countdown timer
  assert.equal(engine.getRoom().phaseEndsAt, null);
  assert.equal(engine.getRoom().phaseTotalSeconds, 0);

  engine.handleAction(hostId, 'lie:submit', { text: 'أرنب سحري' });
  engine.handleAction(p2Id, 'lie:submit', { text: 'قطار سريع' });
  engine.handleAction(p3Id, 'lie:submit', { text: 'بطيخة طائرة' });

  // Vote phase also has NO countdown timer
  assert.equal(engine.getRoom().phaseEndsAt, null);
  const choices = (snapshots.get(hostId)!.gameState as { phase: string; choices?: Array<{ id: string; isMine: boolean }> });
  assert.equal(choices.phase, 'vote');
  engine.handleAction(hostId, 'lie:vote', { choiceId: choices.choices!.find((c) => !c.isMine)!.id });
  engine.handleAction(p2Id, 'lie:vote', { choiceId: (snapshots.get(p2Id)!.gameState as typeof choices).choices!.find((c) => !c.isMine)!.id });
  engine.handleAction(p3Id, 'lie:vote', { choiceId: (snapshots.get(p3Id)!.gameState as typeof choices).choices!.find((c) => !c.isMine)!.id });

  const resState = snapshots.get(hostId)!.gameState as {
    phase: string;
    roundResult?: { entries: Array<{ id: string; isTruth: boolean; authorId?: string }> };
  };
  assert.equal(resState.phase, 'round_result');
  assert.equal(engine.getRoom().phaseEndsAt, null);
  const p2LieEntry = resState.roundResult!.entries.find((e) => !e.isTruth && e.authorId === p2Id)!;
  const p2ScoreBefore = engine.getRoom().players.find((p) => p.id === p2Id)!.score;
  engine.handleAction(hostId, 'lie:funny_vote', { choiceId: p2LieEntry.id });
  const p2ScoreAfter = engine.getRoom().players.find((p) => p.id === p2Id)!.score;
  assert.equal(p2ScoreAfter - p2ScoreBefore, 15);

  // Host advances manually from round_result -> podium
  engine.handleAction(hostId, 'host:skip_phase', {});
  assert.equal(engine.getRoom().status, 'podium');

  // Timed debate (Nosey interrogate = 120s) supports Host timer adjustment
  engine.handleAction(hostId, 'podium:return_lobby', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'nosey' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  for (const pid of [hostId, p2Id, p3Id]) {
    engine.handleAction(pid, 'nosey:submit_number', { value: 15 });
  }
  assert.equal(engine.getRoom().phaseTotalSeconds, 120);
  const beforeEnds = engine.getRoom().phaseEndsAt!;
  engine.handleAction(hostId, 'host:adjust_timer', { deltaSeconds: 30 });
  assert.ok(engine.getRoom().phaseEndsAt! > beforeEnds);
  assert.ok(timerEvents.length >= 3);

  engine.destroy();
});

test('End-to-end HostGameEngine simulations for Taboo, TimeBomb, WhisperChain, Codenames, Frequency, CrimeScene, and Court', (t) => {
  const snapshots = new Map<string, RoomClientSnapshot>();
  const engine = new HostGameEngine(
    { roomCode: 'NEWG', hostPeerId: 'h0', hostName: 'الهوست', hostAvatar: '🦁', flashDelayMs: 0 },
    {
      sendToPlayer: (playerId, event, payload) => {
        if (event === 'room:state') snapshots.set(playerId, payload as RoomClientSnapshot);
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

  // 1. Taboo: setup -> 75s turn -> correct -> buzz cooldown
  engine.handleAction(hostId, 'game:start', { gameId: 'taboo' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  assert.equal(engine.getRoom().phaseEndsAt, null);
  engine.handleAction(hostId, 'taboo:start_round', {});
  assert.equal(engine.getRoom().phaseTotalSeconds, 75);
  const tb = engine.getRoom().gameState;
  assert.equal(tb?.gameId, 'taboo');
  if (tb?.gameId === 'taboo') {
    assert.equal(tb.phase, 'turn');
    engine.handleAction(tb.describerId, 'taboo:correct', {});
    assert.equal(tb.turnPoints, 1);
    const opponent = playerIds.find((id) => tb.teams[id] !== tb.activeTeam)!;
    let firstBuzzOk = false;
    engine.handleAction(opponent, 'taboo:buzz', {}, (res) => (firstBuzzOk = res.ok));
    assert.equal(firstBuzzOk, true);
    assert.equal(tb.turnPoints, 0);
    let secondBuzzOk = true;
    engine.handleAction(opponent, 'taboo:buzz', {}, (res) => (secondBuzzOk = res.ok));
    assert.equal(secondBuzzOk, false);
  }

  // 2. Time Bomb: hidden 28-48s fuse + 800ms lock + veto snap-back
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'time_bomb' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const bomb = engine.getRoom().gameState;
  assert.equal(bomb?.gameId, 'time_bomb');
  if (bomb?.gameId === 'time_bomb') {
    assert.equal(engine.getRoom().phaseEndsAt, null); // Fuse stays secret!
    const holder = bomb.bombHolderId;
    bomb.receiveLockedUntil = Date.now() - 10; // Unlock pass
    const target = playerIds.find((id) => id !== holder)!;
    engine.handleAction(holder, 'bomb:pass', { targetId: target });
    assert.equal(bomb.bombHolderId, target);
    // Collective veto snaps bomb back to lastPasser (threshold 2 for 8 connected players)
    const voters = playerIds.filter((id) => id !== holder).slice(0, 2);
    for (const v of voters) engine.handleAction(v, 'bomb:veto', {});
    assert.equal(bomb.bombHolderId, holder);
  }

  // 3. Whisper Chain: timerless rumor -> 14s memory flash -> early close -> rewrite -> reveal
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'whisper_chain' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  assert.equal(engine.getRoom().phaseEndsAt, null);
  const wc = engine.getRoom().gameState;
  assert.equal(wc?.gameId, 'whisper_chain');
  if (wc?.gameId === 'whisper_chain') {
    assert.equal(wc.totalSteps, 6);
    for (const pid of playerIds) {
      engine.handleAction(pid, 'whisper:submit_rumor', { text: `إشاعة خطيرة من ${pid}` });
    }
    assert.equal(wc.phase, 'relay_step');
    assert.equal(engine.getRoom().phaseEndsAt, null);
    const step1Assignee = wc.chains[0].assigneeOrder[wc.currentStep];
    engine.handleAction(step1Assignee, 'whisper:open_flash', {});
    const snap = snapshots.get(step1Assignee)!.gameState as { incomingText?: string; flashExpiresAt?: number };
    assert.ok(snap.incomingText && snap.incomingText.length > 0);
    assert.ok(snap.flashExpiresAt && snap.flashExpiresAt - Date.now() > 10_000);
    engine.handleAction(step1Assignee, 'whisper:close_flash', {});
    const snapClosed = snapshots.get(step1Assignee)!.gameState as { incomingText?: string };
    assert.equal(snapClosed.incomingText, undefined);
  }

  // 4. Codenames: timerless setup/clue/guess -> reveal bomb ends game immediately
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'codenames' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  engine.handleAction(hostId, 'codenames:start_round', {});
  assert.equal(engine.getRoom().phaseEndsAt, null);
  const cn = engine.getRoom().gameState;
  assert.equal(cn?.gameId, 'codenames');
  if (cn?.gameId === 'codenames') {
    const spyId = cn.activeTeam === 'red' ? cn.redSpymasterId : cn.blueSpymasterId;
    const opId = playerIds.find((id) => cn.teams[id] === cn.activeTeam && id !== spyId)!;
    // Operative must NOT see unrevealed colors in snapshot
    const opSnap = snapshots.get(opId)!.gameState as { board: Array<{ color?: string }> };
    assert.equal(opSnap.board.every((t) => t.color === undefined), true);

    engine.handleAction(spyId, 'codenames:submit_clue', { word: 'مستحيل', number: 2 });
    assert.equal(cn.phase, 'guess');
    assert.equal(engine.getRoom().phaseEndsAt, null);
    const bombTile = cn.board.find((t) => t.color === 'bomb')!;
    const losingTeam = cn.activeTeam;
    engine.handleAction(opId, 'codenames:confirm_reveal', { index: bombTile.index });
    assert.equal(cn.phase, 'round_result');
    assert.equal(cn.roundResult?.reason, 'bomb');
    assert.notEqual(cn.roundResult?.winnerTeam, losingTeam);
  }

  // 5. Nosey 8-player (2 outsiders) + 120s debate + Host End Discussion Early
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'nosey' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const ns = engine.getRoom().gameState;
  if (ns?.gameId === 'nosey') {
    assert.equal(ns.outsiderIds.length, 2);
    for (const pid of playerIds) {
      engine.handleAction(pid, 'nosey:submit_number', { value: '١٢' });
    }
    assert.equal(ns.phase, 'interrogate');
    assert.equal(engine.getRoom().phaseTotalSeconds, 120);
    engine.handleAction(hostId, 'host:end_discussion', {});
    assert.equal(ns.phase, 'vote');
    assert.equal(engine.getRoom().phaseEndsAt, null);
  }

  // 6. Crime Scene 8-player has Accomplice + timerless night/clues/vote + 120s interrogation
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'crime_scene' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const cs = engine.getRoom().gameState;
  if (cs?.gameId === 'crime_scene') {
    assert.ok(cs.accompliceId);
    assert.equal(cs.phase, 'night');
    assert.equal(engine.getRoom().phaseEndsAt, null);
    for (const pid of playerIds) engine.handleAction(pid, 'crime:ready_night', {});
    assert.equal(cs.phase, 'clue_1');
  }

  // 7. Trading Market: timerless leaks -> ready -> 135s market
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'trading_market' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const tm = engine.getRoom().gameState;
  if (tm?.gameId === 'trading_market') {
    assert.equal(tm.phase, 'leaks');
    assert.equal(engine.getRoom().phaseEndsAt, null);
    for (const pid of playerIds) engine.handleAction(pid, 'market:ready_leaks', {});
    assert.equal(tm.phase, 'trading');
    assert.equal(engine.getRoom().phaseTotalSeconds, 135);
  }

  // 8. Al-Hadhb Court 8-player: confidential exhibits, indictment briefs, 150s pleading + exhibits + objection + spotlight + impartial verdict
  engine.handleAction(hostId, 'host:end_game', {});
  engine.handleAction(hostId, 'game:start', { gameId: 'al_hadhb_court' });
  engine.handleAction(hostId, 'how_to_play:skip', {});
  const court = engine.getRoom().gameState;
  if (court?.gameId === 'al_hadhb_court') {
    assert.equal(court.phase, 'indictment');
    assert.equal(engine.getRoom().phaseEndsAt, null);
    assert.equal(court.prosecutionIds.length, 2);
    assert.equal(court.defenseIds.length, 2);
    assert.equal(court.jurorIds.length, 3);

    // Confidential check: prosecution team sees prosecution exhibits only, juror sees none
    const prosSnap = snapshots.get(court.prosecutionIds[0])!.gameState as {
      mySideExhibits: Array<{ side: string }>;
    };
    const defSnap = snapshots.get(court.defenseIds[0])!.gameState as {
      mySideExhibits: Array<{ side: string }>;
    };
    const jurorSnap = snapshots.get(court.jurorIds[0])!.gameState as {
      mySideExhibits: Array<{ side: string }>;
    };
    assert.equal(prosSnap.mySideExhibits.length, 3);
    assert.equal(prosSnap.mySideExhibits.every((e) => e.side === 'prosecution'), true);
    assert.equal(defSnap.mySideExhibits.every((e) => e.side === 'defense'), true);
    assert.equal(jurorSnap.mySideExhibits.length, 0);

    for (const pid of playerIds) {
      engine.handleAction(pid, 'court:submit_brief', { text: `مذكرة نظامية مفصلة من ${pid}` });
    }
    assert.equal(court.phase, 'pleading');
    assert.equal(engine.getRoom().phaseTotalSeconds, 150);

    engine.handleAction(court.prosecutionIds[0], 'court:present_exhibit', { exhibitId: 'ex_p_1' });
    assert.equal(court.presentedExhibits.length, 1);
    engine.handleAction(court.judgeId, 'court:spotlight_question', {});
    assert.equal(court.judgeQuestionSpotlighted, true);

    engine.handleAction(hostId, 'host:skip_phase', {});
    assert.equal(court.phase, 'verdict');
    assert.equal(engine.getRoom().phaseEndsAt, null);

    const bestPros = court.prosecutionIds[0];
    engine.handleAction(court.judgeId, 'court:cast_verdict', {
      judgment: 'prosecution',
      bestAdvocateId: bestPros
    });
    for (const jid of court.jurorIds) {
      engine.handleAction(jid, 'court:cast_verdict', {
        judgment: 'prosecution',
        bestAdvocateId: bestPros
      });
    }
    assert.equal(court.phase, 'round_result');
    assert.equal(court.roundResult?.winningSide, 'prosecution');
    assert.equal(court.roundResult?.pointsEarned[bestPros], 80 + 30);
    assert.equal(court.roundResult?.pointsEarned[court.judgeId], 60);
  }
});

test('Multi-size simulations (4p & 12p) complete Frequency, Photographer Stories, and Courtroom cleanly', (t) => {
  for (const playerCount of [4, 12]) {
    const snapshots = new Map<string, RoomClientSnapshot>();
    const engine = new HostGameEngine(
      { roomCode: `SZ${playerCount}`.slice(0, 4), hostPeerId: `h-${playerCount}`, hostName: 'مضيف', hostAvatar: '🦁', flashDelayMs: 0 },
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

    // Photographer Stories Mode (timerless upload/discuss/vote/result)
    engine.handleAction(hostId, 'room:set_photographer_mode', { mode: 'stories' });
    engine.handleAction(hostId, 'game:start', { gameId: 'photographer' });
    engine.handleAction(hostId, 'how_to_play:skip', {});
    assert.equal(engine.getRoom().phaseEndsAt, null);
    for (const pid of ids) {
      const st = engine.getRoom().gameState;
      if (st?.gameId === 'photographer') {
        for (let k = 0; k < st.requiredPhotos; k++) {
          engine.handleAction(pid, 'photographer:submit_story', { text: `سالفة مضحكة رقم ${k} من ${pid}` });
        }
      }
    }
    assert.equal(engine.getRoom().gameState?.phase, 'reveal_discuss');
    assert.equal(engine.getRoom().phaseEndsAt, null);
    engine.handleAction(hostId, 'host:skip_phase', {});
    assert.equal(engine.getRoom().gameState?.phase, 'vote');
    assert.equal(engine.getRoom().phaseEndsAt, null);

    // Frequency (timerless clue/guess/reveal)
    engine.handleAction(hostId, 'host:end_game', {});
    engine.handleAction(hostId, 'game:start', { gameId: 'frequency' });
    engine.handleAction(hostId, 'how_to_play:skip', {});
    const fq = engine.getRoom().gameState;
    if (fq?.gameId === 'frequency') {
      assert.equal(engine.getRoom().phaseEndsAt, null);
      engine.handleAction(fq.transmitterId, 'frequency:submit_clue', { clue: 'متوازن جداً' });
      assert.equal(fq.phase, 'guess');
      assert.equal(engine.getRoom().phaseEndsAt, null);
      for (const pid of ids) {
        if (pid !== fq.transmitterId) {
          engine.handleAction(pid, 'frequency:submit_guess', { value: 50 });
        }
      }
      assert.equal(fq.phase, 'reveal');
      assert.equal(engine.getRoom().phaseEndsAt, null);
    }

    // Al-Hadhb Court role scaling check at 4p and 12p
    engine.handleAction(hostId, 'host:end_game', {});
    engine.handleAction(hostId, 'game:start', { gameId: 'al_hadhb_court' });
    engine.handleAction(hostId, 'how_to_play:skip', {});
    const ct = engine.getRoom().gameState;
    if (ct?.gameId === 'al_hadhb_court') {
      assert.equal(ct.prosecutionIds.length, playerCount === 4 ? 1 : 3);
      assert.equal(ct.defenseIds.length, playerCount === 4 ? 1 : 3);
      assert.equal(ct.jurorIds.length, playerCount === 4 ? 1 : 5);
    }
  }
});

test('digit utilities and Arabic duplicates work reliably', () => {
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

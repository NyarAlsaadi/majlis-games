import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BS_SIZE,
  createDotsBoxesState,
  createEmptyShotsGrid,
  playDotsBoxesEdge,
  type PlacedShip
} from './familyGamesLogic.ts';
import {
  BOT_DIFFICULTIES,
  BOT_DIFFICULTY_META,
  decideSeenJeemBotPrePerks,
  pickBattleshipAIMoveByDifficulty,
  pickDotsBoxesAIMoveByDifficulty,
  pickMemoryBotPair,
  pickMuhaibisBotHideHand,
  pickMuhaibisBotSeekMove,
  pickSeenJeemBotFreezeTarget,
  pickSeenJeemBotSlot,
  rememberMemoryCard,
  shouldSeenJeemBotUseHint,
  simulateSeenJeemBotAnswer,
  type MemoryDeckLite
} from './botSystem.ts';
import {
  composeSeenJeemBoard,
  createSeenJeemTeam,
  getClassicMajlisPresetIds,
  type SeenJeemActiveQuestionState
} from './seenJeemLogic.ts';

function makeSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('bot difficulty metadata defines unique Saudi personas for easy/medium/hard', () => {
  const names = new Set(BOT_DIFFICULTIES.map((d) => BOT_DIFFICULTY_META[d].name));
  assert.equal(names.size, 3);
  for (const d of BOT_DIFFICULTIES) {
    assert.ok(BOT_DIFFICULTY_META[d].label.length > 0);
    assert.ok(BOT_DIFFICULTY_META[d].emoji.length > 0);
  }
});

test('Dots & Boxes bot captures completed box on medium and hard', () => {
  let st = createDotsBoxesState(3);
  st = playDotsBoxesEdge(st, { orientation: 'h', row: 0, col: 0 })!.nextState;
  st = playDotsBoxesEdge(st, { orientation: 'h', row: 1, col: 0 })!.nextState;
  st = playDotsBoxesEdge(st, { orientation: 'v', row: 0, col: 0 })!.nextState;
  // Remaining edge to close (0,0) is vertical (0,1)
  for (const diff of ['medium', 'hard'] as const) {
    const move = pickDotsBoxesAIMoveByDifficulty(st, diff, makeSeededRng(10));
    assert.deepEqual(move, { orientation: 'v', row: 0, col: 1 });
  }
});

test('Dots & Boxes hard bot avoids giving a 3-sided box when safe moves exist', () => {
  let st = createDotsBoxesState(3);
  st = playDotsBoxesEdge(st, { orientation: 'h', row: 0, col: 0 })!.nextState;
  st = playDotsBoxesEdge(st, { orientation: 'h', row: 1, col: 0 })!.nextState;
  const move = pickDotsBoxesAIMoveByDifficulty(st, 'hard', makeSeededRng(7));
  assert.ok(move);
  const res = playDotsBoxesEdge(st, move)!;
  const edgesInBox00 =
    (res.nextState.hEdges[0][0] ? 1 : 0) +
    (res.nextState.hEdges[1][0] ? 1 : 0) +
    (res.nextState.vEdges[0][0] ? 1 : 0) +
    (res.nextState.vEdges[0][1] ? 1 : 0);
  assert.ok(edgesInBox00 < 3, 'Hard bot should not gift a 3-sided box when safe moves exist');
});

test('Battleship hard bot continues aligned hit axis and uses checkerboard parity on empty grid', () => {
  const fleet: PlacedShip[] = [
    {
      id: 'carrier',
      name: 'حاملة',
      cells: [
        [2, 1],
        [2, 2],
        [2, 3],
        [2, 4]
      ]
    }
  ];

  // Empty grid parity check
  const emptyShots = createEmptyShotsGrid();
  const parityShot = pickBattleshipAIMoveByDifficulty(emptyShots, fleet, 'hard', makeSeededRng(99));
  assert.ok(parityShot);
  assert.equal((parityShot[0] + parityShot[1]) % 2, 0);

  // Axis continuation check
  const shots = createEmptyShotsGrid();
  shots[2][2] = 'hit';
  shots[2][3] = 'hit';
  const next = pickBattleshipAIMoveByDifficulty(shots, fleet, 'hard', makeSeededRng(12));
  assert.ok(next);
  assert.equal(next[0], 2);
  assert.ok(next[1] === 1 || next[1] === 4, `Expected col 1 or 4, got ${next[1]}`);
  assert.ok(next[0] >= 0 && next[0] < BS_SIZE && next[1] >= 0 && next[1] < BS_SIZE);
});

test('Memory Match hard bot has 100% recall and immediately matches known pairs', () => {
  const deck: MemoryDeckLite[] = [
    { pairKey: 'coffee', flipped: false, matched: false },
    { pairKey: 'dates', flipped: false, matched: false },
    { pairKey: 'camel', flipped: false, matched: false },
    { pairKey: 'coffee', flipped: false, matched: false }
  ];
  let mem: Record<number, string> = {};
  mem = rememberMemoryCard(mem, 0, 'coffee', 'hard', () => 0.99);
  mem = rememberMemoryCard(mem, 3, 'coffee', 'hard', () => 0.99);
  assert.equal(mem[0], 'coffee');
  assert.equal(mem[3], 'coffee');

  const pair = pickMemoryBotPair(deck, mem, 'hard', makeSeededRng(3));
  assert.ok(pair);
  assert.deepEqual([...pair].sort((a, b) => a - b), [0, 3]);
});

test('Muhaibis bot hides in range and hard bot sweeps safely until 2 hands remain', () => {
  const rng = makeSeededRng(5);
  for (const diff of BOT_DIFFICULTIES) {
    const idx = pickMuhaibisBotHideHand(6, diff, rng);
    assert.ok(idx >= 0 && idx < 6);
  }
  const moveWith4 = pickMuhaibisBotSeekMove(new Set([0, 1]), 6, 'hard', rng);
  assert.ok(moveWith4);
  assert.equal(moveWith4.mode, 'sweep');

  const moveWith2 = pickMuhaibisBotSeekMove(new Set([0, 1, 2, 3]), 6, 'hard', rng);
  assert.ok(moveWith2);
  assert.equal(moveWith2.mode, 'guess');
});

test('Seen Jeem bot strategy: slot preference, pre-perks, freeze target, and monotonic accuracy', () => {
  const slots = composeSeenJeemBoard(getClassicMajlisPresetIds(), '6x3', new Set(), makeSeededRng(1));
  const hardPick = pickSeenJeemBotSlot(slots, 'hard', () => 0.1);
  assert.ok(hardPick);
  assert.equal(hardPick.tierPoints, 600);

  const easyPick = pickSeenJeemBotSlot(slots, 'easy', () => 0.1);
  assert.ok(easyPick);
  assert.equal(easyPick.tierPoints, 200);

  const botA = createSeenJeemTeam(0, { selectedPerks: ['double', 'hint'], isBot: true, botDifficulty: 'hard' });
  const botB = createSeenJeemTeam(1, { name: 'المتصدر' });
  const botC = createSeenJeemTeam(2, { name: 'الثالث' });

  const pre = decideSeenJeemBotPrePerks(botA, 600, 'hard', () => 0.5);
  assert.equal(pre.armDouble, true);

  const freezeTarget = pickSeenJeemBotFreezeTarget(botA.id, [botA, botB, botC], {
    [botA.id]: 400,
    [botB.id]: 1200,
    [botC.id]: 600
  });
  assert.equal(freezeTarget, botB.id);

  const fakeActive: SeenJeemActiveQuestionState = {
    slotId: slots[0].slotId,
    originalTeamId: botA.id,
    basePoints: 600,
    effectivePoints: 600,
    doubleActive: false,
    shieldActive: false,
    hintShown: false,
    frozenTeamId: null,
    pickingFreezeTarget: false,
    usedPerksThisQuestion: [],
    swappedCount: 0,
    answerShown: false,
    hostOverrideFrozen: false
  };
  assert.equal(shouldSeenJeemBotUseHint(botA, fakeActive, 'hard', () => 0.5), true);

  // Monotonic accuracy: easy < medium < hard across 2,000 simulated rounds
  const trials = 2000;
  const rate = (diff: 'easy' | 'medium' | 'hard') => {
    const r = makeSeededRng(diff === 'easy' ? 11 : diff === 'medium' ? 22 : 33);
    let ok = 0;
    for (let i = 0; i < trials; i++) {
      if (simulateSeenJeemBotAnswer(400, diff, false, r)) ok++;
    }
    return ok / trials;
  };
  const easyRate = rate('easy');
  const medRate = rate('medium');
  const hardRate = rate('hard');
  assert.ok(easyRate < medRate, `Expected easy (${easyRate}) < medium (${medRate})`);
  assert.ok(medRate < hardRate, `Expected medium (${medRate}) < hard (${hardRate})`);
});

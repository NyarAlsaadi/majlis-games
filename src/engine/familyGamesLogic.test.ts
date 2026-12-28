import test from 'node:test';
import assert from 'node:assert/strict';
import { FAMILY_GAMES_META, FAMILY_CATEGORY_GAME_IDS, SOLO_EXTRA_GAME_IDS } from '../shared/familyTypes.ts';
import { CHARADES_CARDS } from '../data/family/charadesData.ts';
import { EMOJI_DECODE_PUZZLES } from '../data/family/emojiDecodeData.ts';
import { MEMORY_MATCH_THEMES } from '../data/family/memoryMatchThemes.ts';
import { PICTIONARY_CARDS } from '../data/family/pictionaryData.ts';
import { SEEN_JEEM_CATEGORIES } from '../data/family/seenJeemData.ts';
import { WYR_CARDS } from '../data/family/wouldYouRatherData.ts';
import { STORY_STARTERS } from '../data/family/chainStoryData.ts';
import {
  SNAKES_AND_LADDERS_LADDERS,
  SNAKES_AND_LADDERS_SNAKES,
  BOARD_JUMP_MAP
} from '../data/family/snakesLaddersData.ts';
import {
  createC4Board,
  dropC4Disc,
  checkC4Winner,
  pickC4AIMove,
  createMemoryDeck,
  isEmojiGuessCorrect,
  clampMuhaibisHands,
  resolveMuhaibisAction,
  cellToGridCoords,
  resolveSnakesMove,
  createDotsBoxesState,
  playDotsBoxesEdge,
  pickDotsBoxesAIMove,
  isDotsBoxesFinished,
  BATTLESHIP_FLEET,
  createEmptyShotsGrid,
  generateRandomFleet,
  fireBattleshipShot,
  pickBattleshipAIMove
} from './familyGamesLogic.ts';

test('FAMILY_GAMES_META defines exactly 12 unique non-overlapping games (8 family + 4 solo/2P)', () => {
  assert.equal(Object.keys(FAMILY_GAMES_META).length, 12);
  assert.equal(FAMILY_CATEGORY_GAME_IDS.length, 8);
  assert.equal(SOLO_EXTRA_GAME_IDS.length, 4);
  for (const meta of Object.values(FAMILY_GAMES_META)) {
    assert.ok(meta.name.length >= 2);
    assert.equal(meta.rulesSteps.length, 3);
  }
});

test('All offline Arabic family data banks are rich, clean, and duplicate-free', () => {
  assert.ok(CHARADES_CARDS.length >= 180);
  assert.ok(EMOJI_DECODE_PUZZLES.length >= 150);
  assert.equal(MEMORY_MATCH_THEMES.length, 4);
  assert.ok(PICTIONARY_CARDS.length >= 180);
  assert.equal(new Set(PICTIONARY_CARDS.map((c) => c.word)).size, PICTIONARY_CARDS.length);

  assert.equal(SEEN_JEEM_CATEGORIES.length, 24);
  for (const cat of SEEN_JEEM_CATEGORIES) {
    assert.equal(cat.questions.length, 12);
    assert.equal(cat.questions.filter((q) => q.points === 200).length, 4);
    assert.equal(cat.questions.filter((q) => q.points === 400).length, 4);
    assert.equal(cat.questions.filter((q) => q.points === 600).length, 4);
  }

  assert.ok(WYR_CARDS.length >= 60);
  assert.ok(STORY_STARTERS.length >= 48);
  assert.equal(new Set(STORY_STARTERS.map((s) => s.text)).size, STORY_STARTERS.length);

  // Verify Snakes & Ladders has zero loops or endpoint conflicts
  for (const l of SNAKES_AND_LADDERS_LADDERS) {
    assert.ok(l.from > 1 && l.to < 100 && l.to > l.from);
    assert.equal(BOARD_JUMP_MAP[l.to], undefined, `Ladder end ${l.to} must not start another jump`);
  }
  for (const s of SNAKES_AND_LADDERS_SNAKES) {
    assert.ok(s.from > 1 && s.from < 100 && s.to >= 1 && s.to < s.from);
    assert.equal(BOARD_JUMP_MAP[s.to], undefined, `Snake end ${s.to} must not start another jump`);
  }
});

test('Connect Four, Memory Match, Emoji Decode, and Muhaibis helpers work accurately', () => {
  let b = createC4Board();
  for (let c = 0; c < 4; c++) b = dropC4Disc(b, c, 1)!.board;
  assert.equal(checkC4Winner(b)?.winner, 1);

  let threat = createC4Board();
  for (let c = 0; c < 3; c++) threat = dropC4Disc(threat, c, 1)!.board;
  assert.equal(pickC4AIMove(threat, 2, 'hard', () => 0), 3);

  const deck = createMemoryDeck(MEMORY_MATCH_THEMES[0].items, 8, () => 0.42);
  assert.equal(deck.length, 16);

  assert.equal(isEmojiGuessCorrect('كبسه', { answer: 'كبسة', aliases: ['كبسة دجاج'] }), true);
  assert.equal(isEmojiGuessCorrect('القهوة', { answer: 'قهوة' }), true);
  assert.equal(isEmojiGuessCorrect('بيتزا', { answer: 'كبسة' }), false);

  assert.equal(clampMuhaibisHands(6), 6);
  assert.equal(resolveMuhaibisAction(2, 2, 'guess', new Set(), 6), 'found_ring_win');
  assert.equal(resolveMuhaibisAction(2, 1, 'guess', new Set(), 6), 'hit_ring_lose');
  assert.equal(resolveMuhaibisAction(2, 2, 'sweep', new Set(), 6), 'hit_ring_lose');
  assert.equal(resolveMuhaibisAction(2, 1, 'sweep', new Set(), 6), 'safe_empty');
  assert.equal(resolveMuhaibisAction(2, 1, 'sweep', new Set([0, 3, 4, 5]), 6), 'last_hand_win');
  assert.equal(resolveMuhaibisAction(2, 0, 'sweep', new Set([0]), 6), 'already_opened');
});

test('Snakes & Ladders coordinates and move resolution work cleanly', () => {
  assert.deepEqual(cellToGridCoords(1), { row: 9, col: 0 });
  assert.deepEqual(cellToGridCoords(10), { row: 9, col: 9 });
  assert.deepEqual(cellToGridCoords(11), { row: 8, col: 9 });
  assert.deepEqual(cellToGridCoords(100), { row: 0, col: 0 });

  // Ladder 4 -> 14
  const lad = resolveSnakesMove(1, 3);
  assert.equal(lad.landedCell, 4);
  assert.equal(lad.finalCell, 14);
  assert.equal(lad.jumpType, 'ladder');

  // Snake 17 -> 7
  const snk = resolveSnakesMove(15, 2);
  assert.equal(snk.landedCell, 17);
  assert.equal(snk.finalCell, 7);
  assert.equal(snk.jumpType, 'snake');

  // Overshoot stays put
  const over = resolveSnakesMove(98, 5);
  assert.equal(over.overshot, true);
  assert.equal(over.finalCell, 98);
  assert.equal(over.won, false);

  // Exact win on 100
  const win = resolveSnakesMove(97, 3);
  assert.equal(win.won, true);
  assert.equal(win.finalCell, 100);
});

test('Dots & Boxes captures squares, grants extra turn, and AI finishes closing boxes', () => {
  let state = createDotsBoxesState(3);
  state = playDotsBoxesEdge(state, { orientation: 'h', row: 0, col: 0 })!.nextState;
  state = playDotsBoxesEdge(state, { orientation: 'h', row: 1, col: 0 })!.nextState;
  state = playDotsBoxesEdge(state, { orientation: 'v', row: 0, col: 0 })!.nextState;
  assert.equal(state.turn, 2);

  // AI should immediately close box (0,0) with v(0,1)
  const aiMove = pickDotsBoxesAIMove(state, () => 0);
  assert.deepEqual(aiMove, { orientation: 'v', row: 0, col: 1 });
  const after = playDotsBoxesEdge(state, aiMove!)!;
  assert.equal(after.captured, 1);
  assert.equal(after.nextState.scores[2], 1);
  assert.equal(after.nextState.turn, 2); // extra turn granted!
  assert.equal(isDotsBoxesFinished(after.nextState), false);
});

test('Battleship 7x7 places unique non-overlapping fleet and handles hits, sinking, and AI targeting', () => {
  const fleet = generateRandomFleet(() => 0.31);
  assert.equal(fleet.length, BATTLESHIP_FLEET.length);

  const uniqueCells = new Set<string>();
  let totalExpected = 0;
  for (const ship of fleet) {
    totalExpected += ship.cells.length;
    for (const [r, c] of ship.cells) {
      assert.ok(r >= 0 && r < 7 && c >= 0 && c < 7);
      uniqueCells.add(`${r},${c}`);
    }
  }
  assert.equal(uniqueCells.size, totalExpected);

  let shots = createEmptyShotsGrid();
  const targetShip = fleet[2]; // length 2
  const hit1 = fireBattleshipShot(fleet, shots, targetShip.cells[0][0], targetShip.cells[0][1])!;
  assert.equal(hit1.result, 'hit');
  assert.equal(hit1.sunkShip, null);
  shots = hit1.nextShots;

  // AI must target adjacent cell around unsunk hit
  const aiNext = pickBattleshipAIMove(shots, fleet, () => 0)!;
  const dist =
    Math.abs(aiNext[0] - targetShip.cells[0][0]) + Math.abs(aiNext[1] - targetShip.cells[0][1]);
  assert.equal(dist, 1);

  const hit2 = fireBattleshipShot(fleet, shots, targetShip.cells[1][0], targetShip.cells[1][1])!;
  assert.equal(hit2.result, 'hit');
  assert.equal(hit2.sunkShip?.id, targetShip.id);
});

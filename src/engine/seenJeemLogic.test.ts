import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEEN_JEEM_CATEGORIES,
  SEEN_JEEM_FAMILY_CATEGORIES,
  SEEN_JEEM_PERKS,
  SEEN_JEEM_TEAM_PALETTES
} from '../data/family/seenJeemData.ts';
import { SEEN_JEEM_KIDS_CATEGORIES } from '../data/family/seenJeemKidsData.ts';
import {
  activateInQuestionPerk,
  addManualScoreAdjustment,
  cancelActiveQuestion,
  composeSeenJeemBoard,
  createDefaultTeams,
  deriveTeamScores,
  getFamilyMixPresetIds,
  getKidsNightPresetIds,
  hasAvailablePerk,
  openBoardSlot,
  rankTeamsWithTies,
  reassignLedgerEntryWinner,
  resizeTeamsList,
  resolveActiveQuestion,
  toggleTeamPerk,
  undoLastLedgerEntry,
  type SeenJeemMatchSnapshot
} from './seenJeemLogic.ts';

function makeSnapshot(teamCount: number, boardSize: '6x3' | '6x6' = '6x3'): SeenJeemMatchSnapshot {
  const teams = createDefaultTeams(teamCount);
  const selectedCategoryIds = SEEN_JEEM_CATEGORIES.slice(0, 6).map((c) => c.id);
  const boardSlots = composeSeenJeemBoard(selectedCategoryIds, boardSize, new Set(), () => 0.15);
  return {
    version: 2,
    phase: 'board',
    boardSize,
    timerSeconds: 30,
    teams,
    selectedCategoryIds,
    turnIndex: 0,
    boardSlots,
    ledger: [],
    armedDouble: false,
    armedShield: false,
    activeQuestion: null,
    savedAt: 1
  };
}

test('Seen Jeem bank has 24 categories (16 family + 8 kids), 288 unique questions, hints, and zero malformed prompts', () => {
  assert.equal(SEEN_JEEM_FAMILY_CATEGORIES.length, 16);
  assert.equal(SEEN_JEEM_KIDS_CATEGORIES.length, 8);
  assert.equal(SEEN_JEEM_CATEGORIES.length, 24);
  assert.equal(SEEN_JEEM_PERKS.length, 6);
  assert.equal(SEEN_JEEM_TEAM_PALETTES.length, 6);

  const catIds = new Set<string>();
  const qIds = new Set<string>();
  let total = 0;

  for (const cat of SEEN_JEEM_CATEGORIES) {
    assert.ok(!catIds.has(cat.id), `Duplicate category id: ${cat.id}`);
    catIds.add(cat.id);
    assert.equal(cat.questions.length, 12);
    assert.equal(cat.questions.filter((q) => q.points === 200).length, 4);
    assert.equal(cat.questions.filter((q) => q.points === 400).length, 4);
    assert.equal(cat.questions.filter((q) => q.points === 600).length, 4);

    for (const q of cat.questions) {
      total++;
      assert.ok(!qIds.has(q.id), `Duplicate question id: ${q.id}`);
      qIds.add(q.id);
      assert.ok(q.question.trim().length >= 8, `Short question: ${q.id}`);
      assert.ok(q.answer.trim().length >= 1, `Empty answer: ${q.id}`);
      assert.ok(q.hint.trim().length >= 4, `Missing hint: ${q.id}`);
      assert.ok(!q.question.includes('؟ (اذكر'), `Double prompt found in ${q.id}`);
      assert.ok(!q.question.includes('؟ لا،'), `Malformed prompt found in ${q.id}`);
    }
  }
  assert.equal(total, 288);
});

test('Teams resize cleanly 2..6, perks enforce exactly 2 distinct picks, and presets select 6 categories', () => {
  let teams = createDefaultTeams(2);
  assert.equal(teams.length, 2);
  teams = resizeTeamsList(teams, 6);
  assert.equal(teams.length, 6);
  assert.equal(new Set(teams.map((t) => t.id)).size, 6);
  assert.equal(resizeTeamsList(teams, 10).length, 6);
  assert.equal(resizeTeamsList(teams, 1).length, 2);

  // Perk swap keeps 2 distinct perks
  const resSame = toggleTeamPerk(teams[0], teams[0].selectedPerks[0]);
  assert.equal(resSame.changed, false);
  const resNew = toggleTeamPerk(teams[0], 'freeze');
  assert.equal(resNew.changed, true);
  assert.equal(resNew.team.selectedPerks.length, 2);
  assert.equal(new Set(resNew.team.selectedPerks).size, 2);
  assert.ok(resNew.team.selectedPerks.includes('freeze'));

  const kidsIds = getKidsNightPresetIds();
  assert.equal(kidsIds.length, 6);
  assert.ok(kidsIds.every((id) => SEEN_JEEM_KIDS_CATEGORIES.some((c) => c.id === id)));

  const mixIds = getFamilyMixPresetIds(() => 0.25);
  assert.equal(mixIds.length, 6);
  assert.equal(new Set(mixIds).size, 6);
});

test('Board composer builds 6x3 (18) and 6x6 (36) boards, avoids seen questions, and supplies reserves for swap', () => {
  const catIds = SEEN_JEEM_CATEGORIES.slice(0, 6).map((c) => c.id);
  const board3 = composeSeenJeemBoard(catIds, '6x3', new Set(), () => 0.3);
  assert.equal(board3.length, 18);
  assert.ok(board3.every((s) => s.reserveQueue.length === 3));

  const firstRunIds = new Set(board3.map((s) => s.activeQuestion.id));
  const board6 = composeSeenJeemBoard(catIds, '6x6', firstRunIds, () => 0.3);
  assert.equal(board6.length, 36);
  assert.ok(board6.every((s) => s.reserveQueue.length === 2));

  // Unseen questions must be prioritized ahead of already-used questions
  const overlap = board6.filter((s) => firstRunIds.has(s.activeQuestion.id)).length;
  assert.equal(overlap, 0, 'All 36 slots should be 100% unseen if 54 unseen remain across 6 categories');
});

test('Perk arming, cancel refund, shield block, freeze lockout, swap question, and hint all work without loopholes', () => {
  let snap = makeSnapshot(3, '6x3');
  snap.teams[0].selectedPerks = ['double', 'shield'];
  snap.teams[1].selectedPerks = ['hint', 'swap'];
  snap.teams[2].selectedPerks = ['freeze', 'extra_time'];

  // Team 1 arms Double + Shield, opens tile, then cancels via X -> BOTH perks refunded!
  snap = { ...snap, armedDouble: true, armedShield: true };
  snap = openBoardSlot(snap, snap.boardSlots[0].slotId);
  assert.equal(snap.activeQuestion?.effectivePoints, 400);
  assert.equal(snap.activeQuestion?.shieldActive, true);
  assert.equal(hasAvailablePerk(snap.teams[0], 'double'), false);
  snap = cancelActiveQuestion(snap);
  assert.equal(snap.activeQuestion, null);
  assert.equal(hasAvailablePerk(snap.teams[0], 'double'), true);
  assert.equal(hasAvailablePerk(snap.teams[0], 'shield'), true);
  assert.equal(snap.boardSlots[0].resolved, false);

  // Shield prevents rival steal unless hostOverrideFrozen is true
  snap = { ...snap, armedDouble: true, armedShield: true };
  snap = openBoardSlot(snap, snap.boardSlots[0].slotId);
  snap = resolveActiveQuestion(snap, snap.teams[1].id);
  let scores = deriveTeamScores(snap.teams, snap.ledger);
  assert.equal(scores[snap.teams[1].id], 0, 'Shield blocked rival team from stealing');
  assert.equal(snap.turnIndex, 1);

  // Team 2 uses Swap Question + Hint
  const slot1 = snap.boardSlots[1];
  const oldQId = slot1.activeQuestion.id;
  snap = openBoardSlot(snap, slot1.slotId);
  const sw = activateInQuestionPerk(snap, 'swap');
  assert.equal(sw.ok, true);
  snap = sw.snapshot;
  assert.notEqual(snap.boardSlots[1].activeQuestion.id, oldQId);

  const hn = activateInQuestionPerk(snap, 'hint');
  assert.equal(hn.ok, true);
  snap = hn.snapshot;
  assert.equal(snap.activeQuestion?.hintShown, true);
  snap = resolveActiveQuestion(snap, snap.teams[1].id);
  assert.equal(snap.turnIndex, 2);

  // Team 3 freezes Team 1 -> Team 1 blocked from scoring on that question
  const slot2 = snap.boardSlots[2];
  snap = openBoardSlot(snap, slot2.slotId);
  const fr = activateInQuestionPerk(snap, 'freeze', snap.teams[0].id);
  assert.equal(fr.ok, true);
  snap = fr.snapshot;
  snap = resolveActiveQuestion(snap, snap.teams[0].id);
  scores = deriveTeamScores(snap.teams, snap.ledger);
  assert.equal(scores[snap.teams[0].id], 0, 'Frozen team blocked from scoring');
  assert.equal(snap.turnIndex, 0);
});

test('Ledger undo, past-question winner reassign, manual adjustments, and tie rankings stay exact', () => {
  let snap = makeSnapshot(4, '6x3');
  snap = openBoardSlot(snap, snap.boardSlots[0].slotId);
  snap = resolveActiveQuestion(snap, snap.teams[0].id); // +200 team 1

  snap = openBoardSlot(snap, snap.boardSlots[1].slotId); // 400
  snap = resolveActiveQuestion(snap, snap.teams[1].id); // +400 team 2

  let scores = deriveTeamScores(snap.teams, snap.ledger);
  assert.equal(scores[snap.teams[0].id], 200);
  assert.equal(scores[snap.teams[1].id], 400);

  // Mis-click fix: reassign question #1 from team 1 -> team 3!
  snap = reassignLedgerEntryWinner(snap, snap.ledger[0].id, snap.teams[2].id);
  scores = deriveTeamScores(snap.teams, snap.ledger);
  assert.equal(scores[snap.teams[0].id], 0);
  assert.equal(scores[snap.teams[2].id], 200);

  // Manual score boost +200 to team 3 -> ties team 2 at 400
  snap = addManualScoreAdjustment(snap, snap.teams[2].id, 200, 'تعويض سؤال سابق');
  const ranked = rankTeamsWithTies(snap.teams, snap.ledger);
  assert.equal(ranked[0].score, 400);
  assert.equal(ranked[1].score, 400);
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].rank, 1);
  assert.equal(ranked[0].tied, true);

  // Undo manual adjustment, then undo question #2 (re-opens tile & restores turn!)
  snap = undoLastLedgerEntry(snap);
  assert.equal(deriveTeamScores(snap.teams, snap.ledger)[snap.teams[2].id], 200);
  snap = undoLastLedgerEntry(snap);
  assert.equal(snap.boardSlots[1].resolved, false);
  assert.equal(deriveTeamScores(snap.teams, snap.ledger)[snap.teams[1].id], 0);
  assert.equal(snap.turnIndex, 1);
});

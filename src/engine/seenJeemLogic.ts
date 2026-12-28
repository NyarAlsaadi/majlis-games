import {
  SEEN_JEEM_CATEGORIES,
  SEEN_JEEM_CATEGORY_MAP,
  SEEN_JEEM_TEAM_PALETTES,
  type SeenJeemCategory,
  type SeenJeemPerkId,
  type SeenJeemPoints,
  type SeenJeemQuestion
} from '../data/family/seenJeemData.ts';
import { SEEN_JEEM_KIDS_CATEGORIES } from '../data/family/seenJeemKidsData.ts';
import { shuffleArray } from './familyGamesLogic.ts';

const SEEN_JEEM_KIDS_CATEGORIES_FALLBACK_IDS = SEEN_JEEM_KIDS_CATEGORIES.map((c) => c.id);

export type SeenJeemBoardSize = '6x3' | '6x6';
export type SeenJeemTimerOption = 0 | 20 | 30 | 45;

export interface SeenJeemTeam {
  id: string;
  name: string;
  colorKey: string;
  icon: string;
  selectedPerks: [SeenJeemPerkId, SeenJeemPerkId];
  usedPerks: SeenJeemPerkId[];
  isBot?: boolean;
  botDifficulty?: 'easy' | 'medium' | 'hard';
}

export interface SeenJeemBoardSlot {
  slotId: string;
  categoryId: string;
  categoryTitle: string;
  categoryEmoji: string;
  tierPoints: SeenJeemPoints;
  tierIndex: 0 | 1;
  activeQuestion: SeenJeemQuestion;
  reserveQueue: SeenJeemQuestion[];
  resolved: boolean;
  winnerTeamId: string | 'none' | null;
  awardedPoints: number;
}

export interface SeenJeemAwardEntry {
  id: string;
  type: 'question_award';
  timestamp: number;
  slotId: string;
  categoryTitle: string;
  categoryEmoji: string;
  questionText: string;
  answerText: string;
  points: number;
  originalTeamId: string;
  prevTurnIndex: number;
  winnerTeamId: string | 'none';
  consumedPerks: Array<{ teamId: string; perkId: SeenJeemPerkId }>;
  doubleApplied: boolean;
  shieldApplied: boolean;
  frozenTeamId: string | null;
}

export interface SeenJeemManualAdjustEntry {
  id: string;
  type: 'manual_adjust';
  timestamp: number;
  teamId: string;
  delta: number;
  note: string;
}

export type SeenJeemLedgerEntry = SeenJeemAwardEntry | SeenJeemManualAdjustEntry;

export interface SeenJeemActiveQuestionState {
  slotId: string;
  originalTeamId: string;
  basePoints: SeenJeemPoints;
  effectivePoints: number;
  doubleActive: boolean;
  shieldActive: boolean;
  hintShown: boolean;
  frozenTeamId: string | null;
  pickingFreezeTarget: boolean;
  usedPerksThisQuestion: Array<{ teamId: string; perkId: SeenJeemPerkId }>;
  swappedCount: number;
  answerShown: boolean;
  hostOverrideFrozen: boolean;
}

export interface SeenJeemMatchSnapshot {
  version: 2;
  phase: 'setup' | 'board' | 'podium';
  boardSize: SeenJeemBoardSize;
  timerSeconds: SeenJeemTimerOption;
  teams: SeenJeemTeam[];
  selectedCategoryIds: string[];
  turnIndex: number;
  boardSlots: SeenJeemBoardSlot[];
  ledger: SeenJeemLedgerEntry[];
  armedDouble: boolean;
  armedShield: boolean;
  activeQuestion: SeenJeemActiveQuestionState | null;
  savedAt: number;
}

export const SEEN_JEEM_MIN_TEAMS = 2;
export const SEEN_JEEM_MAX_TEAMS = 6;
export const SEEN_JEEM_REQUIRED_CATEGORIES = 6;

const DEFAULT_PERK_PAIRS: Array<[SeenJeemPerkId, SeenJeemPerkId]> = [
  ['double', 'hint'],
  ['double', 'swap'],
  ['extra_time', 'shield'],
  ['double', 'freeze'],
  ['hint', 'shield'],
  ['swap', 'extra_time']
];

export const SEEN_JEEM_STORAGE_MATCH_KEY = 'majlis_seen_jeem_v2_match';
export const SEEN_JEEM_STORAGE_USED_KEY = 'majlis_seen_jeem_v2_used_qs';

export function createSeenJeemTeam(index: number, overrides?: Partial<SeenJeemTeam>): SeenJeemTeam {
  const palette = SEEN_JEEM_TEAM_PALETTES[index % SEEN_JEEM_TEAM_PALETTES.length];
  const pair = DEFAULT_PERK_PAIRS[index % DEFAULT_PERK_PAIRS.length];
  return {
    id: overrides?.id ?? `team_${index + 1}`,
    name: overrides?.name ?? palette.defaultName,
    colorKey: overrides?.colorKey ?? palette.key,
    icon: overrides?.icon ?? palette.defaultIcon,
    selectedPerks: overrides?.selectedPerks ?? [pair[0], pair[1]],
    usedPerks: overrides?.usedPerks ?? [],
    ...(overrides?.isBot !== undefined ? { isBot: overrides.isBot } : {}),
    ...(overrides?.botDifficulty ? { botDifficulty: overrides.botDifficulty } : {})
  };
}

export function createDefaultTeams(count: number): SeenJeemTeam[] {
  const clamped = Math.max(SEEN_JEEM_MIN_TEAMS, Math.min(SEEN_JEEM_MAX_TEAMS, Math.floor(count)));
  return Array.from({ length: clamped }, (_, i) => createSeenJeemTeam(i));
}

export function resizeTeamsList(current: SeenJeemTeam[], nextCount: number): SeenJeemTeam[] {
  const clamped = Math.max(SEEN_JEEM_MIN_TEAMS, Math.min(SEEN_JEEM_MAX_TEAMS, Math.floor(nextCount)));
  if (clamped === current.length) return current;
  if (clamped < current.length) return current.slice(0, clamped);
  const next = [...current];
  while (next.length < clamped) {
    const idx = next.length;
    const usedIds = new Set(next.map((t) => t.id));
    let id = `team_${idx + 1}`;
    let bump = idx + 1;
    while (usedIds.has(id)) {
      bump++;
      id = `team_${bump}`;
    }
    next.push(createSeenJeemTeam(idx, { id }));
  }
  return next;
}

export function toggleTeamPerk(
  team: SeenJeemTeam,
  perkId: SeenJeemPerkId
): { team: SeenJeemTeam; changed: boolean } {
  const [a, b] = team.selectedPerks;
  if (a === perkId || b === perkId) {
    // Keep selection intact if user tries to drop below 2; swap when selecting a new perk instead
    return { team, changed: false };
  }
  return {
    team: {
      ...team,
      selectedPerks: [b, perkId]
    },
    changed: true
  };
}

export function getKidsNightPresetIds(): string[] {
  return SEEN_JEEM_KIDS_CATEGORIES_FALLBACK_IDS.slice(0, 6);
}

export function getFamilyMixPresetIds(rng: () => number = Math.random): string[] {
  const kids = shuffleArray(
    SEEN_JEEM_CATEGORIES.filter((c) => c.audience === 'kids'),
    rng
  ).slice(0, 3);
  const family = shuffleArray(
    SEEN_JEEM_CATEGORIES.filter((c) => c.audience === 'family'),
    rng
  ).slice(0, 3);
  return [...kids, ...family].map((c) => c.id);
}

export function getClassicMajlisPresetIds(): string[] {
  return ['saudi', 'gulf', 'islamic', 'sports', 'cinema', 'heritage'];
}

export function getRandomCategoryIds(
  categories: readonly SeenJeemCategory[] = SEEN_JEEM_CATEGORIES,
  rng: () => number = Math.random
): string[] {
  return shuffleArray(categories, rng)
    .slice(0, SEEN_JEEM_REQUIRED_CATEGORIES)
    .map((c) => c.id);
}

export function hasAvailablePerk(team: SeenJeemTeam, perkId: SeenJeemPerkId): boolean {
  return team.selectedPerks.includes(perkId) && !team.usedPerks.includes(perkId);
}

export function composeSeenJeemBoard(
  categoryIds: readonly string[],
  boardSize: SeenJeemBoardSize,
  usedQuestionIds: ReadonlySet<string> = new Set(),
  rng: () => number = Math.random
): SeenJeemBoardSlot[] {
  const rowsPerTier = boardSize === '6x6' ? 2 : 1;
  const tiers: SeenJeemPoints[] = [200, 400, 600];
  const slots: SeenJeemBoardSlot[] = [];

  for (const catId of categoryIds) {
    const cat = SEEN_JEEM_CATEGORY_MAP[catId];
    if (!cat) continue;

    for (const tierPoints of tiers) {
      const pool = cat.questions.filter((q) => q.points === tierPoints);
      const unseen = shuffleArray(
        pool.filter((q) => !usedQuestionIds.has(q.id)),
        rng
      );
      const seen = shuffleArray(
        pool.filter((q) => usedQuestionIds.has(q.id)),
        rng
      );
      const ordered = [...unseen, ...seen];

      for (let tierIdx = 0; tierIdx < rowsPerTier; tierIdx++) {
        const chosen = ordered[tierIdx];
        if (!chosen) continue;
        // Reserve pool contains the remaining questions of this exact category & tier not already placed on any slot
        const placedIds = new Set(ordered.slice(0, rowsPerTier).map((x) => x.id));
        const reserves = ordered.filter((x) => !placedIds.has(x.id));
        slots.push({
          slotId: `${cat.id}_${tierPoints}_${tierIdx}`,
          categoryId: cat.id,
          categoryTitle: cat.title,
          categoryEmoji: cat.emoji,
          tierPoints,
          tierIndex: tierIdx as 0 | 1,
          activeQuestion: chosen,
          reserveQueue: reserves,
          resolved: false,
          winnerTeamId: null,
          awardedPoints: 0
        });
      }
    }
  }

  return slots;
}

export function swapSlotQuestion(
  slots: SeenJeemBoardSlot[],
  slotId: string
): { slots: SeenJeemBoardSlot[]; nextQuestion: SeenJeemQuestion | null; replacedId: string | null } {
  const idx = slots.findIndex((s) => s.slotId === slotId);
  if (idx === -1) return { slots, nextQuestion: null, replacedId: null };
  const target = slots[idx];
  if (target.reserveQueue.length === 0) {
    return { slots, nextQuestion: null, replacedId: null };
  }
  const [nextQuestion, ...remaining] = target.reserveQueue;
  const updated = [...slots];
  updated[idx] = {
    ...target,
    activeQuestion: nextQuestion,
    reserveQueue: remaining
  };
  return { slots: updated, nextQuestion, replacedId: target.activeQuestion.id };
}

export function deriveTeamScores(
  teams: readonly SeenJeemTeam[],
  ledger: readonly SeenJeemLedgerEntry[]
): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const t of teams) scores[t.id] = 0;

  for (const entry of ledger) {
    if (entry.type === 'manual_adjust') {
      if (scores[entry.teamId] !== undefined) {
        scores[entry.teamId] += entry.delta;
      }
    } else if (entry.winnerTeamId !== 'none' && scores[entry.winnerTeamId] !== undefined) {
      scores[entry.winnerTeamId] += entry.points;
    }
  }
  return scores;
}

export interface SeenJeemTeamStats {
  teamId: string;
  name: string;
  colorKey: string;
  icon: string;
  score: number;
  wins: number;
  steals: number;
  perksUsed: number;
  rank: number;
  tied: boolean;
}

export function rankTeamsWithTies(
  teams: readonly SeenJeemTeam[],
  ledger: readonly SeenJeemLedgerEntry[]
): SeenJeemTeamStats[] {
  const scores = deriveTeamScores(teams, ledger);
  const wins: Record<string, number> = {};
  const steals: Record<string, number> = {};
  for (const t of teams) {
    wins[t.id] = 0;
    steals[t.id] = 0;
  }

  for (const entry of ledger) {
    if (entry.type === 'question_award' && entry.winnerTeamId !== 'none') {
      if (wins[entry.winnerTeamId] !== undefined) wins[entry.winnerTeamId]++;
      if (entry.winnerTeamId !== entry.originalTeamId && steals[entry.winnerTeamId] !== undefined) {
        steals[entry.winnerTeamId]++;
      }
    }
  }

  const sorted = teams
    .map((t) => ({
      teamId: t.id,
      name: t.name,
      colorKey: t.colorKey,
      icon: t.icon,
      score: scores[t.id] ?? 0,
      wins: wins[t.id] ?? 0,
      steals: steals[t.id] ?? 0,
      perksUsed: t.usedPerks.length,
      rank: 1,
      tied: false
    }))
    .sort((a, b) => b.score - a.score || b.wins - a.wins);

  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i].score === sorted[i - 1].score) {
      sorted[i].rank = sorted[i - 1].rank;
      sorted[i].tied = true;
      sorted[i - 1].tied = true;
    } else {
      sorted[i].rank = i + 1;
    }
  }
  return sorted;
}

export function openBoardSlot(
  snapshot: SeenJeemMatchSnapshot,
  slotId: string
): SeenJeemMatchSnapshot {
  if (snapshot.activeQuestion) return snapshot;
  const slot = snapshot.boardSlots.find((s) => s.slotId === slotId);
  if (!slot || slot.resolved) return snapshot;

  const currentTeam = snapshot.teams[snapshot.turnIndex % snapshot.teams.length];
  if (!currentTeam) return snapshot;

  const useDouble = snapshot.armedDouble && hasAvailablePerk(currentTeam, 'double');
  const useShield = snapshot.armedShield && hasAvailablePerk(currentTeam, 'shield');

  const consumedNow: Array<{ teamId: string; perkId: SeenJeemPerkId }> = [];
  if (useDouble) consumedNow.push({ teamId: currentTeam.id, perkId: 'double' });
  if (useShield) consumedNow.push({ teamId: currentTeam.id, perkId: 'shield' });

  const teams = consumedNow.length
    ? snapshot.teams.map((t) =>
        t.id === currentTeam.id
          ? {
              ...t,
              usedPerks: Array.from(
                new Set([...t.usedPerks, ...consumedNow.map((c) => c.perkId)])
              )
            }
          : t
      )
    : snapshot.teams;

  return {
    ...snapshot,
    teams,
    armedDouble: false,
    armedShield: false,
    activeQuestion: {
      slotId: slot.slotId,
      originalTeamId: currentTeam.id,
      basePoints: slot.tierPoints,
      effectivePoints: useDouble ? slot.tierPoints * 2 : slot.tierPoints,
      doubleActive: useDouble,
      shieldActive: useShield,
      hintShown: false,
      frozenTeamId: null,
      pickingFreezeTarget: false,
      usedPerksThisQuestion: consumedNow,
      swappedCount: 0,
      answerShown: false,
      hostOverrideFrozen: false
    },
    savedAt: Date.now()
  };
}

export function cancelActiveQuestion(snapshot: SeenJeemMatchSnapshot): SeenJeemMatchSnapshot {
  const active = snapshot.activeQuestion;
  if (!active) return snapshot;

  // Refund perks consumed strictly during this canceled question (except swap if question was already replaced — keep board fair by refunding double/shield/freeze/extra_time/hint!)
  const refundable = active.usedPerksThisQuestion.filter((c) => c.perkId !== 'swap');
  const teams = snapshot.teams.map((t) => {
    const toRefund = new Set(refundable.filter((r) => r.teamId === t.id).map((r) => r.perkId));
    if (toRefund.size === 0) return t;
    return {
      ...t,
      usedPerks: t.usedPerks.filter((p) => !toRefund.has(p))
    };
  });

  return {
    ...snapshot,
    teams,
    activeQuestion: null,
    savedAt: Date.now()
  };
}

export function activateInQuestionPerk(
  snapshot: SeenJeemMatchSnapshot,
  perkId: Exclude<SeenJeemPerkId, 'double' | 'shield'>,
  freezeTargetTeamId?: string
): { snapshot: SeenJeemMatchSnapshot; ok: boolean; reason?: string } {
  const active = snapshot.activeQuestion;
  if (!active) return { snapshot, ok: false, reason: 'no_active_question' };

  const owner = snapshot.teams.find((t) => t.id === active.originalTeamId);
  if (!owner || !hasAvailablePerk(owner, perkId)) {
    return { snapshot, ok: false, reason: 'perk_unavailable' };
  }

  let nextSlots = snapshot.boardSlots;
  let nextActive: SeenJeemActiveQuestionState = { ...active };

  if (perkId === 'hint') {
    if (active.hintShown) return { snapshot, ok: false, reason: 'already_shown' };
    nextActive.hintShown = true;
  } else if (perkId === 'swap') {
    const swapped = swapSlotQuestion(snapshot.boardSlots, active.slotId);
    if (!swapped.nextQuestion) return { snapshot, ok: false, reason: 'no_reserve' };
    nextSlots = swapped.slots;
    nextActive.swappedCount = active.swappedCount + 1;
    nextActive.hintShown = false;
    nextActive.answerShown = false;
  } else if (perkId === 'freeze') {
    if (!freezeTargetTeamId || freezeTargetTeamId === owner.id) {
      return { snapshot, ok: false, reason: 'invalid_target' };
    }
    nextActive.frozenTeamId = freezeTargetTeamId;
    nextActive.pickingFreezeTarget = false;
  }

  const nextTeams = snapshot.teams.map((t) =>
    t.id === owner.id ? { ...t, usedPerks: [...t.usedPerks, perkId] } : t
  );
  nextActive.usedPerksThisQuestion = [
    ...active.usedPerksThisQuestion,
    { teamId: owner.id, perkId }
  ];

  return {
    ok: true,
    snapshot: {
      ...snapshot,
      teams: nextTeams,
      boardSlots: nextSlots,
      activeQuestion: nextActive,
      savedAt: Date.now()
    }
  };
}

export function resolveActiveQuestion(
  snapshot: SeenJeemMatchSnapshot,
  winnerTeamId: string | 'none'
): SeenJeemMatchSnapshot {
  const active = snapshot.activeQuestion;
  if (!active) return snapshot;
  const slot = snapshot.boardSlots.find((s) => s.slotId === active.slotId);
  if (!slot || slot.resolved) return snapshot;

  // Enforce shield & freeze rules unless hostOverrideFrozen is enabled
  let validWinner: string | 'none' = winnerTeamId;
  if (validWinner !== 'none') {
    if (active.shieldActive && validWinner !== active.originalTeamId && !active.hostOverrideFrozen) {
      validWinner = 'none';
    }
    if (active.frozenTeamId === validWinner && !active.hostOverrideFrozen) {
      validWinner = 'none';
    }
  }

  const entry: SeenJeemAwardEntry = {
    id: `led_${Date.now()}_${snapshot.ledger.length}`,
    type: 'question_award',
    timestamp: Date.now(),
    slotId: slot.slotId,
    categoryTitle: slot.categoryTitle,
    categoryEmoji: slot.categoryEmoji,
    questionText: slot.activeQuestion.question,
    answerText: slot.activeQuestion.answer,
    points: active.effectivePoints,
    originalTeamId: active.originalTeamId,
    prevTurnIndex: snapshot.turnIndex,
    winnerTeamId: validWinner,
    consumedPerks: active.usedPerksThisQuestion,
    doubleApplied: active.doubleActive,
    shieldApplied: active.shieldActive,
    frozenTeamId: active.frozenTeamId
  };

  const boardSlots = snapshot.boardSlots.map((s) =>
    s.slotId === slot.slotId
      ? {
          ...s,
          resolved: true,
          winnerTeamId: validWinner,
          awardedPoints: validWinner === 'none' ? 0 : active.effectivePoints
        }
      : s
  );

  const allDone = boardSlots.length > 0 && boardSlots.every((s) => s.resolved);
  const nextTurn = (snapshot.turnIndex + 1) % snapshot.teams.length;

  return {
    ...snapshot,
    boardSlots,
    ledger: [...snapshot.ledger, entry],
    turnIndex: allDone ? snapshot.turnIndex : nextTurn,
    activeQuestion: null,
    phase: allDone ? 'podium' : 'board',
    savedAt: Date.now()
  };
}

export function undoLastLedgerEntry(snapshot: SeenJeemMatchSnapshot): SeenJeemMatchSnapshot {
  if (snapshot.ledger.length === 0) return snapshot;
  const last = snapshot.ledger[snapshot.ledger.length - 1];
  const remaining = snapshot.ledger.slice(0, -1);

  if (last.type === 'manual_adjust') {
    return {
      ...snapshot,
      ledger: remaining,
      savedAt: Date.now()
    };
  }

  // Revert question award: re-open slot, restore turn, refund perks used strictly on that question
  const boardSlots = snapshot.boardSlots.map((s) =>
    s.slotId === last.slotId
      ? { ...s, resolved: false, winnerTeamId: null, awardedPoints: 0 }
      : s
  );

  const teams = snapshot.teams.map((t) => {
    const refunded = new Set(
      last.consumedPerks.filter((c) => c.teamId === t.id).map((c) => c.perkId)
    );
    if (refunded.size === 0) return t;
    return { ...t, usedPerks: t.usedPerks.filter((p) => !refunded.has(p)) };
  });

  return {
    ...snapshot,
    teams,
    boardSlots,
    ledger: remaining,
    turnIndex: last.prevTurnIndex,
    phase: 'board',
    activeQuestion: null,
    savedAt: Date.now()
  };
}

export function reassignLedgerEntryWinner(
  snapshot: SeenJeemMatchSnapshot,
  entryId: string,
  nextWinnerTeamId: string | 'none'
): SeenJeemMatchSnapshot {
  const idx = snapshot.ledger.findIndex((e) => e.id === entryId);
  if (idx === -1) return snapshot;
  const target = snapshot.ledger[idx];
  if (target.type !== 'question_award') return snapshot;

  const updatedLedger = [...snapshot.ledger];
  updatedLedger[idx] = { ...target, winnerTeamId: nextWinnerTeamId };

  const boardSlots = snapshot.boardSlots.map((s) =>
    s.slotId === target.slotId
      ? {
          ...s,
          winnerTeamId: nextWinnerTeamId,
          awardedPoints: nextWinnerTeamId === 'none' ? 0 : target.points
        }
      : s
  );

  return {
    ...snapshot,
    ledger: updatedLedger,
    boardSlots,
    savedAt: Date.now()
  };
}

export function addManualScoreAdjustment(
  snapshot: SeenJeemMatchSnapshot,
  teamId: string,
  delta: number,
  note = 'تعديل يدوي من الحكم'
): SeenJeemMatchSnapshot {
  if (!Number.isFinite(delta) || delta === 0) return snapshot;
  if (!snapshot.teams.some((t) => t.id === teamId)) return snapshot;
  const entry: SeenJeemManualAdjustEntry = {
    id: `adj_${Date.now()}_${snapshot.ledger.length}`,
    type: 'manual_adjust',
    timestamp: Date.now(),
    teamId,
    delta: Math.round(delta),
    note: note.trim() || 'تعديل يدوي من الحكم'
  };
  return {
    ...snapshot,
    ledger: [...snapshot.ledger, entry],
    savedAt: Date.now()
  };
}

export function removeLedgerEntry(
  snapshot: SeenJeemMatchSnapshot,
  entryId: string
): SeenJeemMatchSnapshot {
  const target = snapshot.ledger.find((e) => e.id === entryId);
  if (!target || target.type !== 'manual_adjust') return snapshot;
  return {
    ...snapshot,
    ledger: snapshot.ledger.filter((e) => e.id !== entryId),
    savedAt: Date.now()
  };
}

export function loadUsedQuestionIds(): Set<string> {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const raw = localStorage.getItem(SEEN_JEEM_STORAGE_USED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function saveUsedQuestionIds(ids: ReadonlySet<string>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SEEN_JEEM_STORAGE_USED_KEY, JSON.stringify([...ids]));
  } catch {
    // ignore quota errors
  }
}

export function clearUsedQuestionIds(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(SEEN_JEEM_STORAGE_USED_KEY);
  } catch {
    // ignore
  }
}

export function saveMatchSnapshot(snapshot: SeenJeemMatchSnapshot): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SEEN_JEEM_STORAGE_MATCH_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore
  }
}

export function loadMatchSnapshot(): SeenJeemMatchSnapshot | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SEEN_JEEM_STORAGE_MATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SeenJeemMatchSnapshot;
    if (
      parsed &&
      parsed.version === 2 &&
      Array.isArray(parsed.teams) &&
      parsed.teams.length >= SEEN_JEEM_MIN_TEAMS &&
      Array.isArray(parsed.boardSlots)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearMatchSnapshot(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(SEEN_JEEM_STORAGE_MATCH_KEY);
  } catch {
    // ignore
  }
}

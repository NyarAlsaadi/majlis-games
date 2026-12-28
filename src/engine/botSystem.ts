import {
  BS_SIZE,
  countBoxEdges,
  getAvailableDotsEdges,
  isShipSunk,
  playDotsBoxesEdge,
  type DotsBoxesState,
  type DotsEdge,
  type PlacedShip,
  type ShotsGrid
} from './familyGamesLogic.ts';
import type {
  SeenJeemActiveQuestionState,
  SeenJeemBoardSlot,
  SeenJeemTeam
} from './seenJeemLogic.ts';
import type { SeenJeemPoints } from '../data/family/seenJeemData.ts';

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export interface BotPersona {
  difficulty: BotDifficulty;
  label: string;
  name: string;
  shortName: string;
  emoji: string;
  tagline: string;
  accentClass: string;
}

export const BOT_DIFFICULTY_META: Record<BotDifficulty, BotPersona> = {
  easy: {
    difficulty: 'easy',
    label: 'سهل',
    name: 'سعد المبتدئ',
    shortName: 'سعد',
    emoji: '😊',
    tagline: 'لعب هادئ وممتع للصغار والمبتدئين',
    accentClass: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
  },
  medium: {
    difficulty: 'medium',
    label: 'متوسط',
    name: 'سلمان الفهيم',
    shortName: 'سلمان',
    emoji: '😎',
    tagline: 'متوازن ويفكر قبل كل حركة',
    accentClass: 'border-[#D4A359]/55 bg-[#D4A359]/15 text-[#E9C686]'
  },
  hard: {
    difficulty: 'hard',
    label: 'صعب',
    name: 'خالد الأسطورة',
    shortName: 'خالد',
    emoji: '🤖',
    tagline: 'تكتيك ذكي وذاكرة حديدية!',
    accentClass: 'border-rose-400/55 bg-rose-500/15 text-rose-300'
  }
};

export const BOT_DIFFICULTIES: BotDifficulty[] = ['easy', 'medium', 'hard'];

export const EXTRA_BOT_ROSTER: Array<{ name: string; emoji: string }> = [
  { name: 'سلمان البوت', emoji: '🤖' },
  { name: 'نورة الذكية', emoji: '🧠' },
  { name: 'بندر الجريء', emoji: '⚡' },
  { name: 'فهد المحترف', emoji: '👑' },
  { name: 'ريم السريعة', emoji: '✨' }
];

// ==========================================
// 1. Dots & Boxes (Easy / Medium / Hard)
// ==========================================
function estimateBoxChainLength(state: DotsBoxesState, startR: number, startC: number): number {
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [[startR, startC]];
  let count = 0;

  while (queue.length > 0 && count < 20) {
    const [r, c] = queue.shift()!;
    const key = `${r},${c}`;
    if (visited.has(key)) continue;
    visited.add(key);
    if (r < 0 || r >= state.size || c < 0 || c >= state.size) continue;
    if (state.boxes[r][c] !== 0) continue;
    if (countBoxEdges(state, r, c) < 2) continue;
    count++;
    if (!state.hEdges[r][c]) queue.push([r - 1, c]);
    if (!state.hEdges[r + 1][c]) queue.push([r + 1, c]);
    if (!state.vEdges[r][c]) queue.push([r, c - 1]);
    if (!state.vEdges[r][c + 1]) queue.push([r, c + 1]);
  }
  return count;
}

export function pickDotsBoxesAIMoveByDifficulty(
  state: DotsBoxesState,
  difficulty: BotDifficulty,
  rng: () => number = Math.random
): DotsEdge | null {
  const edges = getAvailableDotsEdges(state);
  if (edges.length === 0) return null;
  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];

  const scoring: DotsEdge[] = [];
  const safe: DotsEdge[] = [];
  const risky: Array<{ edge: DotsEdge; chainSize: number }> = [];

  for (const edge of edges) {
    const res = playDotsBoxesEdge(state, edge)!;
    if (res.captured > 0) {
      scoring.push(edge);
      continue;
    }
    let maxChain = 0;
    let createsThree = false;
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        if (res.nextState.boxes[r][c] === 0 && countBoxEdges(res.nextState, r, c) === 3) {
          createsThree = true;
          const chain = estimateBoxChainLength(res.nextState, r, c);
          if (chain > maxChain) maxChain = chain;
        }
      }
    }
    if (!createsThree) safe.push(edge);
    else risky.push({ edge, chainSize: maxChain });
  }

  if (difficulty === 'easy') {
    if (scoring.length > 0 && rng() < 0.55) return pick(scoring);
    return pick(edges);
  }

  if (scoring.length > 0) return pick(scoring);
  if (safe.length > 0) return pick(safe);

  if (difficulty === 'hard') {
    risky.sort((a, b) => a.chainSize - b.chainSize);
    const minChain = risky[0].chainSize;
    return pick(risky.filter((x) => x.chainSize === minChain)).edge;
  }

  return pick(risky).edge;
}

// ==========================================
// 2. Battleship 7x7 (Easy / Medium / Hard)
// ==========================================
export function pickBattleshipAIMoveByDifficulty(
  shots: ShotsGrid,
  playerFleet: readonly PlacedShip[],
  difficulty: BotDifficulty,
  rng: () => number = Math.random
): [number, number] | null {
  const open: Array<[number, number]> = [];
  for (let r = 0; r < BS_SIZE; r++) {
    for (let c = 0; c < BS_SIZE; c++) {
      if (shots[r][c] === null) open.push([r, c]);
    }
  }
  if (open.length === 0) return null;
  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];

  if (difficulty === 'easy') {
    // Mostly random, occasionally checks adjacent
    if (rng() > 0.35) return pick(open);
  }

  const sunkSet = new Set<string>();
  for (const ship of playerFleet) {
    if (isShipSunk(ship, shots)) {
      ship.cells.forEach(([r, c]) => sunkSet.add(`${r},${c}`));
    }
  }

  const unsunkHits: Array<[number, number]> = [];
  for (let r = 0; r < BS_SIZE; r++) {
    for (let c = 0; c < BS_SIZE; c++) {
      if (shots[r][c] === 'hit' && !sunkSet.has(`${r},${c}`)) {
        unsunkHits.push([r, c]);
      }
    }
  }

  // Hard mode: if 2+ unsunk hits share a row or column, prioritize continuing that axis!
  if (difficulty === 'hard' && unsunkHits.length >= 2) {
    const axisTargets: Array<[number, number]> = [];
    const seenAxis = new Set<string>();
    for (let i = 0; i < unsunkHits.length; i++) {
      for (let j = i + 1; j < unsunkHits.length; j++) {
        const [r1, c1] = unsunkHits[i];
        const [r2, c2] = unsunkHits[j];
        if (r1 === r2 && Math.abs(c1 - c2) === 1) {
          for (const nc of [Math.min(c1, c2) - 1, Math.max(c1, c2) + 1]) {
            if (nc >= 0 && nc < BS_SIZE && shots[r1][nc] === null) {
              const k = `${r1},${nc}`;
              if (!seenAxis.has(k)) {
                seenAxis.add(k);
                axisTargets.push([r1, nc]);
              }
            }
          }
        } else if (c1 === c2 && Math.abs(r1 - r2) === 1) {
          for (const nr of [Math.min(r1, r2) - 1, Math.max(r1, r2) + 1]) {
            if (nr >= 0 && nr < BS_SIZE && shots[nr][c1] === null) {
              const k = `${nr},${c1}`;
              if (!seenAxis.has(k)) {
                seenAxis.add(k);
                axisTargets.push([nr, c1]);
              }
            }
          }
        }
      }
    }
    if (axisTargets.length > 0) return pick(axisTargets);
  }

  // Standard Hunt adjacent targets around unsunk hits
  const adjTargets: Array<[number, number]> = [];
  const seenAdj = new Set<string>();
  for (const [r, c] of unsunkHits) {
    for (const [nr, nc] of [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1]
    ]) {
      if (nr >= 0 && nr < BS_SIZE && nc >= 0 && nc < BS_SIZE && shots[nr][nc] === null) {
        const k = `${nr},${nc}`;
        if (!seenAdj.has(k)) {
          seenAdj.add(k);
          adjTargets.push([nr, nc]);
        }
      }
    }
  }
  if (adjTargets.length > 0) return pick(adjTargets);

  // Hard mode parity checkerboard search (every ship has length >= 2!)
  if (difficulty === 'hard') {
    const parity = open.filter(([r, c]) => (r + c) % 2 === 0);
    if (parity.length > 0) return pick(parity);
  }

  return pick(open);
}

// ==========================================
// 3. Memory Match Bot (Real Working Memory!)
// ==========================================
export interface MemoryDeckLite {
  pairKey: string;
  flipped: boolean;
  matched: boolean;
}

export function rememberMemoryCard(
  memory: Record<number, string>,
  index: number,
  pairKey: string,
  difficulty: BotDifficulty,
  rng: () => number = Math.random
): Record<number, string> {
  const recallProb = difficulty === 'hard' ? 1.0 : difficulty === 'medium' ? 0.65 : 0.28;
  if (rng() > recallProb) return memory;
  return { ...memory, [index]: pairKey };
}

export function pickMemoryBotPair(
  deck: readonly MemoryDeckLite[],
  memory: Readonly<Record<number, string>>,
  difficulty: BotDifficulty,
  rng: () => number = Math.random
): [number, number] | null {
  const available: number[] = [];
  for (let i = 0; i < deck.length; i++) {
    if (!deck[i].matched && !deck[i].flipped) available.push(i);
  }
  if (available.length < 2) return null;
  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];

  // 1. Check if bot remembers ANY matching pair among available cards
  const byKey: Record<string, number[]> = {};
  for (const idx of available) {
    const key = memory[idx];
    if (key) {
      if (!byKey[key]) byKey[key] = [];
      byKey[key].push(idx);
    }
  }
  const knownPairs = Object.values(byKey).filter((list) => list.length >= 2);
  if (knownPairs.length > 0) {
    const useMemory = difficulty === 'hard' ? true : difficulty === 'medium' ? rng() < 0.8 : rng() < 0.45;
    if (useMemory) {
      const pair = pick(knownPairs);
      return [pair[0], pair[1]];
    }
  }

  // 2. Pick an unseen card first (in medium/hard) to expand memory efficiently
  const unseen = available.filter((i) => !memory[i]);
  const firstPool = difficulty !== 'easy' && unseen.length > 0 ? unseen : available;
  const first = pick(firstPool);
  const actualKey = deck[first].pairKey;

  // 3. If bot already remembers the twin of the first card, match it!
  const twin = available.find((i) => i !== first && memory[i] === actualKey);
  if (twin !== undefined) {
    const matchProb = difficulty === 'hard' ? 1.0 : difficulty === 'medium' ? 0.72 : 0.35;
    if (rng() < matchProb) return [first, twin];
  }

  const secondPool = available.filter((i) => i !== first && (difficulty === 'easy' || !memory[i]));
  const second = pick(secondPool.length > 0 ? secondPool : available.filter((i) => i !== first));
  return [first, second];
}

// ==========================================
// 4. Muhaibis Bot (Hiding & Seeking/Bluffing)
// ==========================================
export function pickMuhaibisBotHideHand(
  handCount: number,
  difficulty: BotDifficulty,
  rng: () => number = Math.random
): number {
  if (difficulty === 'easy') {
    // Easy slightly favors middle hands
    const mid = Math.floor(handCount / 2);
    return rng() < 0.55 ? mid : Math.floor(rng() * handCount);
  }
  return Math.floor(rng() * handCount);
}

export function pickMuhaibisBotSeekMove(
  openedSet: ReadonlySet<number>,
  handCount: number,
  difficulty: BotDifficulty,
  rng: () => number = Math.random
): { index: number; mode: 'sweep' | 'guess' } | null {
  const closed: number[] = [];
  for (let i = 0; i < handCount; i++) {
    if (!openedSet.has(i)) closed.push(i);
  }
  if (closed.length === 0) return null;

  const index = closed[Math.floor(rng() * closed.length)];
  if (closed.length === 1) return { index, mode: 'guess' };

  let mode: 'sweep' | 'guess' = 'sweep';
  if (difficulty === 'easy') {
    // Sometimes guesses too early!
    if (closed.length <= 3 || rng() < 0.3) mode = 'guess';
  } else if (difficulty === 'medium') {
    if (closed.length === 2 && rng() < 0.55) mode = 'guess';
  } else {
    // Hard sweeps safely until only 2 hands left (50/50 guess optimal)
    if (closed.length === 2) mode = 'guess';
  }
  return { index, mode };
}

// ==========================================
// 5. Seen Jeem Bot Contestant Strategy
// ==========================================
export function pickSeenJeemBotSlot(
  slots: readonly SeenJeemBoardSlot[],
  difficulty: BotDifficulty,
  rng: () => number = Math.random
): SeenJeemBoardSlot | null {
  const open = slots.filter((s) => !s.resolved);
  if (open.length === 0) return null;
  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];

  if (difficulty === 'easy') {
    const low = open.filter((s) => s.tierPoints === 200);
    if (low.length > 0 && rng() < 0.65) return pick(low);
    return pick(open);
  }

  if (difficulty === 'hard') {
    const high = open.filter((s) => s.tierPoints === 600);
    if (high.length > 0 && rng() < 0.72) return pick(high);
    const mid = open.filter((s) => s.tierPoints === 400);
    if (mid.length > 0) return pick(mid);
  }

  return pick(open);
}

export function decideSeenJeemBotPrePerks(
  team: SeenJeemTeam,
  chosenTier: SeenJeemPoints,
  difficulty: BotDifficulty,
  rng: () => number = Math.random
): { armDouble: boolean; armShield: boolean } {
  const canDouble = team.selectedPerks.includes('double') && !team.usedPerks.includes('double');
  const canShield = team.selectedPerks.includes('shield') && !team.usedPerks.includes('shield');

  let armDouble = false;
  let armShield = false;

  if (canDouble) {
    if (difficulty === 'hard') armDouble = chosenTier === 600;
    else if (difficulty === 'medium') armDouble = chosenTier >= 400 && rng() < 0.65;
    else armDouble = rng() < 0.35;
  }
  if (canShield) {
    if (difficulty === 'hard') armShield = chosenTier >= 400 && rng() < 0.7;
    else if (difficulty === 'medium') armShield = rng() < 0.45;
    else armShield = rng() < 0.3;
  }
  return { armDouble, armShield };
}

export function pickSeenJeemBotFreezeTarget(
  botTeamId: string,
  teams: readonly SeenJeemTeam[],
  scores: Readonly<Record<string, number>>
): string | null {
  const rivals = teams.filter((t) => t.id !== botTeamId);
  if (rivals.length === 0) return null;
  rivals.sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));
  return rivals[0].id;
}

export function simulateSeenJeemBotAnswer(
  tierPoints: SeenJeemPoints,
  difficulty: BotDifficulty,
  usedHint: boolean,
  rng: () => number = Math.random
): boolean {
  const table: Record<BotDifficulty, Record<SeenJeemPoints, number>> = {
    easy: { 200: 0.62, 400: 0.42, 600: 0.25 },
    medium: { 200: 0.85, 400: 0.65, 600: 0.48 },
    hard: { 200: 0.96, 400: 0.88, 600: 0.78 }
  };
  let prob = table[difficulty][tierPoints];
  if (usedHint) prob = Math.min(0.98, prob + 0.14);
  return rng() < prob;
}

export function shouldSeenJeemBotUseHint(
  team: SeenJeemTeam,
  active: SeenJeemActiveQuestionState,
  difficulty: BotDifficulty,
  rng: () => number = Math.random
): boolean {
  if (active.hintShown) return false;
  if (!team.selectedPerks.includes('hint') || team.usedPerks.includes('hint')) return false;
  if (difficulty === 'hard') return active.basePoints === 600;
  if (difficulty === 'medium') return active.basePoints >= 400 && rng() < 0.6;
  return rng() < 0.4;
}

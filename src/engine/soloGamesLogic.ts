import {
  WORDLE_DICTIONARY_SET,
  WORDLE_TARGETS
} from '../shared/datasets/wordleWords';
import {
  MILLIONAIRE_QUESTIONS,
  MillionaireQuestion
} from '../shared/datasets/millionaireQuestions';
import {
  GUESS_PLACES,
  GuessPlaceItem
} from '../shared/datasets/guessPlaces';
import {
  FACT_OR_RUMOR_ITEMS,
  FactOrRumorItem
} from '../shared/datasets/factOrRumor';
import {
  DuelProgressUpdate,
  SoloGameId,
  SudokuDifficulty
} from '../shared/soloTypes';
import {
  isFuzzyArabicMatch,
  normalizeArabicWord
} from '../utils/arabicNormalize';
import { seededInt, seededShuffle } from '../utils/seededRandom';

// ============================================================================
// 1. ARABIC WORDLE
// ============================================================================
export const WORDLE_WORD_LENGTH = 5;
export const WORDLE_MAX_GUESSES = 6;

export type WordleLetterEvaluation = 'correct' | 'present' | 'absent';

export function pickWordleTarget(rng: () => number): string {
  const idx = seededInt(rng, 0, WORDLE_TARGETS.length - 1);
  return WORDLE_TARGETS[idx];
}

export function normalizeWordleInput(input: string): string {
  return normalizeArabicWord(input, { stripAl: false }).replace(/\s+/g, '');
}

export function isValidWordleGuess(word: string): boolean {
  const norm = normalizeWordleInput(word);
  return norm.length === WORDLE_WORD_LENGTH && WORDLE_DICTIONARY_SET.has(norm);
}

/**
 * Exact 2-pass Wordle evaluation:
 * Pass 1 marks exact matches ('correct') and counts remaining unmatched target characters.
 * Pass 2 marks misplaced matches ('present') ONLY up to the remaining frequency in target.
 */
export function evaluateWordleGuess(
  guessInput: string,
  targetInput: string
): WordleLetterEvaluation[] {
  const guess = Array.from(normalizeWordleInput(guessInput));
  const target = Array.from(normalizeWordleInput(targetInput));
  const len = target.length;
  const result: WordleLetterEvaluation[] = Array(len).fill('absent');
  const remainingCounts: Record<string, number> = {};

  for (let i = 0; i < len; i++) {
    if (guess[i] === target[i]) {
      result[i] = 'correct';
    } else {
      const ch = target[i];
      remainingCounts[ch] = (remainingCounts[ch] || 0) + 1;
    }
  }

  for (let i = 0; i < len; i++) {
    if (result[i] === 'correct') continue;
    const ch = guess[i];
    if (ch && remainingCounts[ch] > 0) {
      result[i] = 'present';
      remainingCounts[ch] -= 1;
    }
  }

  return result;
}

export function mergeWordleKeyboardStates(
  guesses: string[],
  target: string
): Record<string, WordleLetterEvaluation> {
  const priority: Record<WordleLetterEvaluation, number> = {
    absent: 1,
    present: 2,
    correct: 3
  };
  const map: Record<string, WordleLetterEvaluation> = {};

  for (const rawGuess of guesses) {
    const chars = Array.from(normalizeWordleInput(rawGuess));
    const evals = evaluateWordleGuess(rawGuess, target);
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const next = evals[i];
      const prev = map[ch];
      if (!prev || priority[next] > priority[prev]) {
        map[ch] = next;
      }
    }
  }
  return map;
}

// ============================================================================
// 2. SUDOKU (9x9 UNIQUE-SOLUTION GENERATOR)
// ============================================================================
export const SUDOKU_EMPTY_COUNTS: Record<SudokuDifficulty, number> = {
  easy: 36,
  medium: 45,
  hard: 53
};
export const SUDOKU_MAX_MISTAKES = 3;

export interface SudokuPuzzle {
  difficulty: SudokuDifficulty;
  puzzle: number[]; // 81 cells, 0 = empty
  solution: number[]; // 81 solved cells 1..9
}

function generateSolvedSudokuGrid(rng: () => number): number[] {
  const digits = seededShuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
  const rowBands = seededShuffle([0, 1, 2], rng);
  const colBands = seededShuffle([0, 1, 2], rng);

  const rowOrder: number[] = [];
  for (const b of rowBands) {
    for (const r of seededShuffle([0, 1, 2], rng)) {
      rowOrder.push(b * 3 + r);
    }
  }

  const colOrder: number[] = [];
  for (const b of colBands) {
    for (const c of seededShuffle([0, 1, 2], rng)) {
      colOrder.push(b * 3 + c);
    }
  }

  const transpose = rng() < 0.5;
  const grid = Array(81).fill(0);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const baseRow = rowOrder[r];
      const baseCol = colOrder[c];
      const patternVal = ((baseRow % 3) * 3 + Math.floor(baseRow / 3) + baseCol) % 9;
      const val = digits[patternVal];
      const idx = transpose ? c * 9 + r : r * 9 + c;
      grid[idx] = val;
    }
  }
  return grid;
}

export function countSudokuSolutions(board: number[], limit = 2): number {
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  const empties: number[] = [];

  for (let i = 0; i < 81; i++) {
    const val = board[i];
    if (val === 0) {
      empties.push(i);
      continue;
    }
    const r = Math.floor(i / 9);
    const c = i % 9;
    const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
    const bit = 1 << val;
    if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) {
      return 0;
    }
    rowMask[r] |= bit;
    colMask[c] |= bit;
    boxMask[b] |= bit;
  }

  let solutions = 0;
  const ALL_DIGITS = 0b1111111110; // bits 1..9

  function popCount9(mask: number): number {
    let n = 0;
    let m = mask;
    while (m) {
      m &= m - 1;
      n++;
    }
    return n;
  }

  function dfs(placed: number): void {
    if (solutions >= limit) return;
    if (placed === empties.length) {
      solutions++;
      return;
    }

    // MRV heuristic: pick unassigned empty slot with minimum candidates
    let bestEmptyIdx = -1;
    let bestCandMask = 0;
    let bestCount = 10;

    for (let k = placed; k < empties.length; k++) {
      const cell = empties[k];
      const r = Math.floor(cell / 9);
      const c = cell % 9;
      const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      const used = rowMask[r] | colMask[c] | boxMask[b];
      const cand = ALL_DIGITS & ~used;
      const cnt = popCount9(cand);
      if (cnt === 0) return;
      if (cnt < bestCount) {
        bestCount = cnt;
        bestEmptyIdx = k;
        bestCandMask = cand;
        if (cnt === 1) break;
      }
    }

    // Swap chosen empty cell into position `placed`
    const chosenCell = empties[bestEmptyIdx];
    empties[bestEmptyIdx] = empties[placed];
    empties[placed] = chosenCell;

    const r = Math.floor(chosenCell / 9);
    const c = chosenCell % 9;
    const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;
      if (!(bestCandMask & bit)) continue;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      dfs(placed + 1);
      rowMask[r] &= ~bit;
      colMask[c] &= ~bit;
      boxMask[b] &= ~bit;
      if (solutions >= limit) break;
    }

    // Restore swap
    empties[placed] = empties[bestEmptyIdx];
    empties[bestEmptyIdx] = chosenCell;
  }

  dfs(0);
  return solutions;
}

export function generateSudokuPuzzle(
  difficulty: SudokuDifficulty,
  rng: () => number
): SudokuPuzzle {
  const solution = generateSolvedSudokuGrid(rng);
  const puzzle = [...solution];
  const targetEmpty = SUDOKU_EMPTY_COUNTS[difficulty];
  const order = seededShuffle(
    Array.from({ length: 81 }, (_, i) => i),
    rng
  );

  let removed = 0;
  for (const idx of order) {
    if (removed >= targetEmpty) break;
    const backup = puzzle[idx];
    puzzle[idx] = 0;
    if (countSudokuSolutions(puzzle, 2) === 1) {
      removed++;
    } else {
      puzzle[idx] = backup;
    }
  }

  return { difficulty, puzzle, solution };
}

export function getRelatedSudokuIndices(index: number): Set<number> {
  const related = new Set<number>();
  const r = Math.floor(index / 9);
  const c = index % 9;
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;

  for (let i = 0; i < 9; i++) {
    related.add(r * 9 + i);
    related.add(i * 9 + c);
  }
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      related.add((br + dr) * 9 + (bc + dc));
    }
  }
  return related;
}

export function autoClearPencilNotes(
  notes: number[][],
  index: number,
  digit: number
): number[][] {
  const related = getRelatedSudokuIndices(index);
  return notes.map((cellNotes, idx) => {
    if (idx === index) return [];
    if (related.has(idx)) {
      return cellNotes.filter((n) => n !== digit);
    }
    return cellNotes;
  });
}

export function isSudokuCompleteAndValid(
  board: number[],
  solution: number[]
): boolean {
  return board.length === 81 && board.every((v, idx) => v === solution[idx]);
}

// ============================================================================
// 3. DALLAH 2048
// ============================================================================
export type SwipeDirection = 'left' | 'right' | 'up' | 'down';
export const DALLAH_DUEL_DURATION_SEC = 90;

export interface DallahTierInfo {
  label: string;
  emoji: string;
  bgClass: string;
  textClass: string;
}

export const DALLAH_TIERS: Record<number, DallahTierInfo> = {
  2: { label: 'فنجان', emoji: '☕', bgClass: 'bg-slate-800 border-slate-700', textClass: 'text-slate-100' },
  4: { label: 'تمرة', emoji: '🌴', bgClass: 'bg-amber-950/90 border-amber-700/60', textClass: 'text-amber-100' },
  8: { label: 'هيل', emoji: '🌿', bgClass: 'bg-emerald-950/90 border-emerald-700/60', textClass: 'text-emerald-100' },
  16: { label: 'قهوة', emoji: '🫖', bgClass: 'bg-orange-950/90 border-orange-600/60', textClass: 'text-orange-100' },
  32: { label: 'عود', emoji: '🪵', bgClass: 'bg-rose-950/90 border-rose-600/60', textClass: 'text-rose-100' },
  64: { label: 'مبخرة', emoji: '🔥', bgClass: 'bg-red-900/90 border-red-500/70', textClass: 'text-white' },
  128: { label: 'سدو', emoji: '🧶', bgClass: 'bg-indigo-900/90 border-indigo-500/70', textClass: 'text-indigo-100' },
  256: { label: 'خيمة', emoji: '⛺', bgClass: 'bg-cyan-900/90 border-cyan-400/70', textClass: 'text-cyan-50' },
  512: { label: 'مجلس', emoji: '🛋️', bgClass: 'bg-violet-900/90 border-violet-400/70', textClass: 'text-violet-50' },
  1024: { label: 'بيت الشعر', emoji: '⛺✨', bgClass: 'bg-amber-700 border-amber-400', textClass: 'text-white' },
  2048: { label: 'الدلة الذهبية', emoji: '👑', bgClass: 'bg-gradient-to-br from-amber-400 to-yellow-600 border-yellow-200', textClass: 'text-slate-950' },
  4096: { label: 'كرم الضيافة', emoji: '💎', bgClass: 'bg-gradient-to-br from-emerald-400 to-teal-600 border-emerald-200', textClass: 'text-slate-950' }
};

export function spawn2048Tile(board: number[], rng: () => number): number[] {
  const emptyIndices: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === 0) emptyIndices.push(i);
  }
  if (emptyIndices.length === 0) return board;
  const pick = emptyIndices[seededInt(rng, 0, emptyIndices.length - 1)];
  const val = rng() < 0.9 ? 2 : 4;
  const next = [...board];
  next[pick] = val;
  return next;
}

export function create2048Board(rng: () => number): number[] {
  let board = Array(16).fill(0);
  board = spawn2048Tile(board, rng);
  board = spawn2048Tile(board, rng);
  return board;
}

function slideLineLeft(line: number[]): { result: number[]; gained: number } {
  const nonZero = line.filter((n) => n !== 0);
  const merged: number[] = [];
  let gained = 0;

  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const doubled = nonZero[i] * 2;
      merged.push(doubled);
      gained += doubled;
      i++; // Skip next because each tile merges at most once per move
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  return { result: merged, gained };
}

export function slide2048Board(
  board: number[],
  dir: SwipeDirection
): { board: number[]; moved: boolean; scoreGained: number; maxTile: number } {
  const next = Array(16).fill(0);
  let scoreGained = 0;

  for (let lineIdx = 0; lineIdx < 4; lineIdx++) {
    const indices: number[] = [];
    for (let k = 0; k < 4; k++) {
      if (dir === 'left') indices.push(lineIdx * 4 + k);
      else if (dir === 'right') indices.push(lineIdx * 4 + (3 - k));
      else if (dir === 'up') indices.push(k * 4 + lineIdx);
      else indices.push((3 - k) * 4 + lineIdx);
    }
    const line = indices.map((idx) => board[idx]);
    const { result, gained } = slideLineLeft(line);
    scoreGained += gained;
    indices.forEach((idx, pos) => {
      next[idx] = result[pos];
    });
  }

  let moved = false;
  let maxTile = 0;
  for (let i = 0; i < 16; i++) {
    if (next[i] !== board[i]) moved = true;
    if (next[i] > maxTile) maxTile = next[i];
  }

  return { board: next, moved, scoreGained, maxTile };
}

export function has2048Moves(board: number[]): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const v = board[r * 4 + c];
      if (v === 0) return true;
      if (c < 3 && board[r * 4 + c + 1] === v) return true;
      if (r < 3 && board[(r + 1) * 4 + c] === v) return true;
    }
  }
  return false;
}

// ============================================================================
// 4. CHIMP TEST (5x8 GRID)
// ============================================================================
export const CHIMP_ROWS = 5;
export const CHIMP_COLS = 8;
export const CHIMP_TOTAL_CELLS = CHIMP_ROWS * CHIMP_COLS; // 40
export const CHIMP_MIN_LEVEL = 4;
export const CHIMP_MAX_LEVEL = 12;
export const CHIMP_PREVIEW_TIMEOUT_MS = 3000;

export interface ChimpTile {
  cellIndex: number;
  value: number;
}

export function generateChimpTiles(count: number, rng: () => number): ChimpTile[] {
  const clamped = Math.max(1, Math.min(CHIMP_TOTAL_CELLS, count));
  const cells = seededShuffle(
    Array.from({ length: CHIMP_TOTAL_CELLS }, (_, i) => i),
    rng
  ).slice(0, clamped);
  return cells.map((cellIndex, idx) => ({
    cellIndex,
    value: idx + 1
  }));
}

// ============================================================================
// 5. SIMON SAYS (ACCELERATING SEQUENCE)
// ============================================================================
export const SIMON_PADS = [
  { id: 0, label: 'أخضر', activeBg: 'bg-emerald-400', baseBg: 'bg-emerald-800/80 border-emerald-500/40', freq: 392 },
  { id: 1, label: 'أحمر', activeBg: 'bg-rose-400', baseBg: 'bg-rose-800/80 border-rose-500/40', freq: 440 },
  { id: 2, label: 'أصفر', activeBg: 'bg-amber-300', baseBg: 'bg-amber-700/80 border-amber-400/40', freq: 523.25 },
  { id: 3, label: 'أزرق', activeBg: 'bg-sky-400', baseBg: 'bg-sky-800/80 border-sky-500/40', freq: 587.33 }
] as const;

export function generateSimonSequence(length: number, rng: () => number): number[] {
  return Array.from({ length }, () => seededInt(rng, 0, 3));
}

export function getSimonTempoMs(round: number): { stepMs: number; gapMs: number } {
  if (round >= 9) return { stepMs: 380, gapMs: 110 };
  if (round >= 5) return { stepMs: 480, gapMs: 130 };
  return { stepMs: 600, gapMs: 160 };
}

// ============================================================================
// 6. STROOP EFFECT (100% MISMATCH SPRINT)
// ============================================================================
export type StroopColorId = 'red' | 'blue' | 'green' | 'yellow';

export interface StroopColorMeta {
  id: StroopColorId;
  label: string;
  textClass: string;
  buttonClass: string;
}

export const STROOP_COLORS: StroopColorMeta[] = [
  {
    id: 'red',
    label: 'أحمر',
    textClass: 'text-red-400',
    buttonClass: 'bg-red-600/20 hover:bg-red-600/35 border-red-500/60 text-red-200'
  },
  {
    id: 'blue',
    label: 'أزرق',
    textClass: 'text-sky-400',
    buttonClass: 'bg-sky-600/20 hover:bg-sky-600/35 border-sky-500/60 text-sky-200'
  },
  {
    id: 'green',
    label: 'أخضر',
    textClass: 'text-emerald-400',
    buttonClass: 'bg-emerald-600/20 hover:bg-emerald-600/35 border-emerald-500/60 text-emerald-200'
  },
  {
    id: 'yellow',
    label: 'أصفر',
    textClass: 'text-amber-300',
    buttonClass: 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/60 text-amber-200'
  }
];

export const STROOP_DUEL_DURATION_SEC = 45;
export const STROOP_CORRECT_POINTS = 10;
export const STROOP_WRONG_PENALTY = 5;
export const STROOP_PENALTY_COOLDOWN_MS = 350;

export interface StroopCard {
  wordColorId: StroopColorId;
  wordText: string;
  inkColorId: StroopColorId;
  inkClass: string;
}

export function generateStroopCard(rng: () => number): StroopCard {
  const wordIdx = seededInt(rng, 0, STROOP_COLORS.length - 1);
  const remaining = STROOP_COLORS.filter((_, idx) => idx !== wordIdx);
  const ink = remaining[seededInt(rng, 0, remaining.length - 1)];
  const word = STROOP_COLORS[wordIdx];
  return {
    wordColorId: word.id,
    wordText: word.label,
    inkColorId: ink.id,
    inkClass: ink.textClass
  };
}

export function generateStroopDeck(count: number, rng: () => number): StroopCard[] {
  return Array.from({ length: count }, () => generateStroopCard(rng));
}

// ============================================================================
// 7. MILLIONAIRE QUIZ
// ============================================================================
export const MILLIONAIRE_PRIZE_LADDER: number[] = [
  100, 200, 300, 500, 1000,
  2000, 4000, 8000, 16000, 32000,
  64000, 125000, 250000, 500000, 1000000
];

export interface ShuffledMillionaireQuestion {
  id: string;
  tier: 1 | 2 | 3;
  category: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

export function shuffleMillionaireOptions(
  q: MillionaireQuestion,
  rng: () => number
): ShuffledMillionaireQuestion {
  const tagged = q.options.map((text, idx) => ({
    text,
    isCorrect: idx === q.correctIndex
  }));
  const mixed = seededShuffle(tagged, rng);
  const correctIdx = mixed.findIndex((item) => item.isCorrect) as 0 | 1 | 2 | 3;
  return {
    id: q.id,
    tier: q.tier,
    category: q.category,
    question: q.question,
    options: [mixed[0].text, mixed[1].text, mixed[2].text, mixed[3].text],
    correctIndex: correctIdx
  };
}

export interface MillionaireRun {
  questions: ShuffledMillionaireQuestion[]; // length 15
  backups: Record<1 | 2 | 3, ShuffledMillionaireQuestion>;
}

export function buildMillionaireRun(rng: () => number): MillionaireRun {
  const tier1 = seededShuffle(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 1), rng);
  const tier2 = seededShuffle(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 2), rng);
  const tier3 = seededShuffle(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 3), rng);

  const selected = [
    ...tier1.slice(0, 5),
    ...tier2.slice(0, 5),
    ...tier3.slice(0, 5)
  ].map((q) => shuffleMillionaireOptions(q, rng));

  const backups: Record<1 | 2 | 3, ShuffledMillionaireQuestion> = {
    1: shuffleMillionaireOptions(tier1[5], rng),
    2: shuffleMillionaireOptions(tier2[5], rng),
    3: shuffleMillionaireOptions(tier3[5], rng)
  };

  return { questions: selected, backups };
}

export function getMillionaireFiftyFiftyEliminated(
  question: ShuffledMillionaireQuestion,
  rng: () => number
): number[] {
  const wrongIndices = [0, 1, 2, 3].filter((idx) => idx !== question.correctIndex);
  return seededShuffle(wrongIndices, rng).slice(0, 2);
}

export function getMillionaireSafeHaven(answeredCount: number): number {
  if (answeredCount >= 15) return MILLIONAIRE_PRIZE_LADDER[14];
  if (answeredCount >= 10) return MILLIONAIRE_PRIZE_LADDER[9]; // 32,000
  if (answeredCount >= 5) return MILLIONAIRE_PRIZE_LADDER[4]; // 1,000
  return 0;
}

// ============================================================================
// 8. GUESS PLACE (120+ COUNTRIES & CITIES)
// ============================================================================
export const GUESS_PLACE_CLUE_POINTS = [100, 80, 60, 40, 20] as const;
export const GUESS_PLACE_MAX_STRIKES = 3;
export const GUESS_PLACE_STRIKE_PENALTY = 5;
export const GUESS_PLACE_HINT_COST = 20;
export const GUESS_PLACE_DUEL_ROUNDS = 5;

export function buildGuessPlaceDeck(
  rng: () => number,
  count: number
): GuessPlaceItem[] {
  return seededShuffle(GUESS_PLACES, rng).slice(0, Math.min(count, GUESS_PLACES.length));
}

export function isGuessPlaceCorrect(
  guessInput: string,
  place: GuessPlaceItem
): boolean {
  const normGuess = normalizeArabicWord(guessInput, { stripAl: true });
  if (!normGuess) return false;
  const targets = [place.canonicalName, ...place.acceptedAliases];
  for (const target of targets) {
    const normTarget = normalizeArabicWord(target, { stripAl: true });
    if (!normTarget) continue;
    if (normGuess === normTarget) return true;
    if (normGuess.length >= 5 && normTarget.length >= 5 && isFuzzyArabicMatch(normGuess, normTarget)) {
      return true;
    }
  }
  return false;
}

export function filterGuessPlaceSuggestions(
  query: string,
  limit = 6
): GuessPlaceItem[] {
  const norm = normalizeArabicWord(query, { stripAl: false });
  if (!norm) return [];
  const stemmed = normalizeArabicWord(query, { stripAl: true });
  const matches = GUESS_PLACES.filter((place) => {
    const canon = normalizeArabicWord(place.canonicalName, { stripAl: false });
    const canonStem = normalizeArabicWord(place.canonicalName, { stripAl: true });
    if (canon.includes(norm) || (stemmed && canonStem.includes(stemmed))) return true;
    return place.acceptedAliases.some((a) =>
      normalizeArabicWord(a, { stripAl: false }).includes(norm)
    );
  });
  return matches.slice(0, limit);
}

// ============================================================================
// 9. FACT OR RUMOR (حقيقة أم إشاعة؟)
// ============================================================================
export const FACT_OR_RUMOR_DUEL_COUNT = 10;
export const FACT_OR_RUMOR_DUEL_TIMER_SEC = 12;
export const FACT_OR_RUMOR_SOLO_LIVES = 3;
export const FACT_OR_RUMOR_BASE_PTS = 15;
export const FACT_OR_RUMOR_STREAK_BONUS = 5;

export function buildFactOrRumorDeck(
  rng: () => number,
  count: number
): FactOrRumorItem[] {
  return seededShuffle(FACT_OR_RUMOR_ITEMS, rng).slice(0, Math.min(count, FACT_OR_RUMOR_ITEMS.length));
}

export function scoreFactOrRumorAnswer(
  isCorrect: boolean,
  currentStreak: number
): { points: number; nextStreak: number } {
  if (!isCorrect) {
    return { points: 0, nextStreak: 0 };
  }
  const bonus = currentStreak >= 1 ? FACT_OR_RUMOR_STREAK_BONUS : 0;
  return {
    points: FACT_OR_RUMOR_BASE_PTS + bonus,
    nextStreak: currentStreak + 1
  };
}

// ============================================================================
// 10. 1v1 DUEL WINNER RESOLUTION
// ============================================================================
export function resolveDuelWinner(
  gameId: SoloGameId,
  challengerId: string,
  challenger: DuelProgressUpdate,
  opponentId: string,
  opponent: DuelProgressUpdate,
  disconnectedForfeitId?: string
): { winnerId: string | 'draw'; reason: 'normal' | 'forfeit' | 'draw' } {
  if (disconnectedForfeitId) {
    if (disconnectedForfeitId === challengerId) {
      return { winnerId: opponentId, reason: 'forfeit' };
    }
    if (disconnectedForfeitId === opponentId) {
      return { winnerId: challengerId, reason: 'forfeit' };
    }
  }

  if (gameId === 'wordle' || gameId === 'sudoku') {
    const cWon = Boolean(challenger.won);
    const oWon = Boolean(opponent.won);
    if (cWon && !oWon) return { winnerId: challengerId, reason: 'normal' };
    if (oWon && !cWon) return { winnerId: opponentId, reason: 'normal' };
    if (!cWon && !oWon) {
      // Both failed: compare progress score if distinct, else draw
      if (challenger.score > opponent.score) return { winnerId: challengerId, reason: 'normal' };
      if (opponent.score > challenger.score) return { winnerId: opponentId, reason: 'normal' };
      return { winnerId: 'draw', reason: 'draw' };
    }
    // Both solved! Compare tieValue (e.g. -attempts for Wordle, or -elapsedMs), then elapsedMs
    const cTie = challenger.tieValue ?? 0;
    const oTie = opponent.tieValue ?? 0;
    if (cTie > oTie) return { winnerId: challengerId, reason: 'normal' };
    if (oTie > cTie) return { winnerId: opponentId, reason: 'normal' };
    const cTime = challenger.elapsedMs ?? Number.MAX_SAFE_INTEGER;
    const oTime = opponent.elapsedMs ?? Number.MAX_SAFE_INTEGER;
    if (cTime < oTime) return { winnerId: challengerId, reason: 'normal' };
    if (oTime < cTime) return { winnerId: opponentId, reason: 'normal' };
    return { winnerId: 'draw', reason: 'draw' };
  }

  // Score-based games (2048, Chimp, Simon, Stroop, Millionaire, GuessPlace, FactOrRumor)
  if (challenger.score > opponent.score) return { winnerId: challengerId, reason: 'normal' };
  if (opponent.score > challenger.score) return { winnerId: opponentId, reason: 'normal' };

  const cTie = challenger.tieValue ?? 0;
  const oTie = opponent.tieValue ?? 0;
  if (cTie > oTie) return { winnerId: challengerId, reason: 'normal' };
  if (oTie > cTie) return { winnerId: opponentId, reason: 'normal' };

  const cTime = challenger.elapsedMs ?? 0;
  const oTime = opponent.elapsedMs ?? 0;
  if (cTime > 0 && oTime > 0 && cTime !== oTime) {
    return cTime < oTime
      ? { winnerId: challengerId, reason: 'normal' }
      : { winnerId: opponentId, reason: 'normal' };
  }

  return { winnerId: 'draw', reason: 'draw' };
}

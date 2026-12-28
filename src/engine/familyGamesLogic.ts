import { normalizeArabicWord } from '../utils/arabicNormalize.ts';
import { BOARD_JUMP_MAP } from '../data/family/snakesLaddersData.ts';

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ==========================================
// 1. Connect Four (7x6) + Smart AI
// ==========================================
export type C4Cell = 0 | 1 | 2;
export type C4Board = C4Cell[][];
export type C4Difficulty = 'easy' | 'medium' | 'hard';
export const C4_ROWS = 6;
export const C4_COLS = 7;

export function createC4Board(): C4Board {
  return Array.from({ length: C4_ROWS }, () => Array<C4Cell>(C4_COLS).fill(0));
}

export function getC4DropRow(board: C4Board, col: number): number {
  if (col < 0 || col >= C4_COLS) return -1;
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) return r;
  }
  return -1;
}

export function getC4ValidCols(board: C4Board): number[] {
  const cols: number[] = [];
  for (let c = 0; c < C4_COLS; c++) {
    if (board[0][c] === 0) cols.push(c);
  }
  return cols;
}

export function dropC4Disc(
  board: C4Board,
  col: number,
  player: 1 | 2
): { board: C4Board; row: number } | null {
  const row = getC4DropRow(board, col);
  if (row === -1) return null;
  const next = board.map((r) => [...r]);
  next[row][col] = player;
  return { board: next, row };
}

export function checkC4Winner(
  board: C4Board
): { winner: 1 | 2; cells: Array<[number, number]> } | null {
  const dirs: Array<[number, number]> = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1]
  ];
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const p = board[r][c];
      if (p === 0) continue;
      for (const [dr, dc] of dirs) {
        const cells: Array<[number, number]> = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= C4_ROWS || nc < 0 || nc >= C4_COLS || board[nr][nc] !== p) {
            break;
          }
          cells.push([nr, nc]);
        }
        if (cells.length === 4) return { winner: p, cells };
      }
    }
  }
  return null;
}

export function isC4Draw(board: C4Board): boolean {
  return getC4ValidCols(board).length === 0 && !checkC4Winner(board);
}

function scoreC4Window(win: C4Cell[], player: 1 | 2): number {
  const opp: C4Cell = player === 1 ? 2 : 1;
  let pCount = 0;
  let oCount = 0;
  let empty = 0;
  for (const cell of win) {
    if (cell === player) pCount++;
    else if (cell === opp) oCount++;
    else empty++;
  }
  if (pCount === 4) return 10000;
  if (pCount === 3 && empty === 1) return 18;
  if (pCount === 2 && empty === 2) return 4;
  if (oCount === 3 && empty === 1) return -24;
  return 0;
}

function evaluateC4Board(board: C4Board, player: 1 | 2): number {
  let score = 0;
  const centerCol = Math.floor(C4_COLS / 2);
  let centerCount = 0;
  for (let r = 0; r < C4_ROWS; r++) {
    if (board[r][centerCol] === player) centerCount++;
  }
  score += centerCount * 6;

  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c <= C4_COLS - 4; c++) {
      score += scoreC4Window([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]], player);
    }
  }
  for (let c = 0; c < C4_COLS; c++) {
    for (let r = 0; r <= C4_ROWS - 4; r++) {
      score += scoreC4Window([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]], player);
    }
  }
  for (let r = 0; r <= C4_ROWS - 4; r++) {
    for (let c = 0; c <= C4_COLS - 4; c++) {
      score += scoreC4Window(
        [board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]],
        player
      );
      score += scoreC4Window(
        [board[r + 3][c], board[r + 2][c + 1], board[r + 1][c + 2], board[r][c + 3]],
        player
      );
    }
  }
  return score;
}

function minimaxC4(
  board: C4Board,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiPlayer: 1 | 2
): number {
  const win = checkC4Winner(board);
  if (win) return win.winner === aiPlayer ? 100000 + depth : -100000 - depth;
  const validCols = getC4ValidCols(board);
  if (validCols.length === 0) return 0;
  if (depth === 0) return evaluateC4Board(board, aiPlayer);

  const opp: 1 | 2 = aiPlayer === 1 ? 2 : 1;
  const ordered = [...validCols].sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3));

  if (maximizing) {
    let best = -Infinity;
    for (const col of ordered) {
      const moved = dropC4Disc(board, col, aiPlayer)!;
      const val = minimaxC4(moved.board, depth - 1, alpha, beta, false, aiPlayer);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const col of ordered) {
      const moved = dropC4Disc(board, col, opp)!;
      const val = minimaxC4(moved.board, depth - 1, alpha, beta, true, aiPlayer);
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (alpha >= beta) break;
    }
    return best;
  }
}

export function pickC4AIMove(
  board: C4Board,
  aiPlayer: 1 | 2 = 2,
  difficulty: C4Difficulty = 'medium',
  rng: () => number = Math.random
): number {
  const validCols = getC4ValidCols(board);
  if (validCols.length === 0) return -1;
  const opp: 1 | 2 = aiPlayer === 1 ? 2 : 1;

  for (const col of validCols) {
    const res = dropC4Disc(board, col, aiPlayer);
    if (res && checkC4Winner(res.board)?.winner === aiPlayer) return col;
  }
  for (const col of validCols) {
    const res = dropC4Disc(board, col, opp);
    if (res && checkC4Winner(res.board)?.winner === opp) {
      if (difficulty !== 'easy' || rng() < 0.65) return col;
    }
  }

  if (difficulty === 'easy') {
    return validCols[Math.floor(rng() * validCols.length)];
  }

  const depth = difficulty === 'medium' ? 2 : 4;
  let bestScore = -Infinity;
  let bestCols: number[] = [validCols[0]];

  for (const col of validCols) {
    const moved = dropC4Disc(board, col, aiPlayer)!;
    const score = minimaxC4(moved.board, depth - 1, -Infinity, Infinity, false, aiPlayer);
    if (score > bestScore) {
      bestScore = score;
      bestCols = [col];
    } else if (score === bestScore) {
      bestCols.push(col);
    }
  }
  return bestCols[Math.floor(rng() * bestCols.length)];
}

// ==========================================
// 2. Memory Match Deck Builder
// ==========================================
export interface MemoryDeckInputItem {
  key: string;
  emoji: string;
  label: string;
}

export interface MemoryCardItem {
  id: string;
  pairKey: string;
  emoji: string;
  label: string;
  flipped: boolean;
  matched: boolean;
}

export function createMemoryDeck(
  items: readonly MemoryDeckInputItem[],
  pairCount: number,
  rng: () => number = Math.random
): MemoryCardItem[] {
  const selected = shuffleArray(items, rng).slice(0, pairCount);
  const doubled: MemoryCardItem[] = [];
  for (const item of selected) {
    doubled.push({
      id: `${item.key}_a`,
      pairKey: item.key,
      emoji: item.emoji,
      label: item.label,
      flipped: false,
      matched: false
    });
    doubled.push({
      id: `${item.key}_b`,
      pairKey: item.key,
      emoji: item.emoji,
      label: item.label,
      flipped: false,
      matched: false
    });
  }
  return shuffleArray(doubled, rng);
}

// ==========================================
// 3. Emoji Decode Matcher
// ==========================================
export function isEmojiGuessCorrect(
  input: string,
  puzzle: { answer: string; aliases?: readonly string[] }
): boolean {
  const clean = normalizeArabicWord(input, { stripAl: true });
  if (!clean) return false;
  const targets = [puzzle.answer, ...(puzzle.aliases ?? [])].map((t) =>
    normalizeArabicWord(t, { stripAl: true })
  );
  return targets.some((t) => t === clean);
}

// ==========================================
// 4. Muhaibis Helpers
// ==========================================
export function clampMuhaibisHands(count: number): 4 | 6 | 8 | 10 {
  if (count <= 4) return 4;
  if (count <= 6) return 6;
  if (count <= 8) return 8;
  return 10;
}

export type MuhaibisOutcome =
  | 'already_opened'
  | 'safe_empty'
  | 'found_ring_win'
  | 'last_hand_win'
  | 'hit_ring_lose';

export function resolveMuhaibisAction(
  ringHand: number,
  tappedIndex: number,
  mode: 'sweep' | 'guess',
  openedSet: ReadonlySet<number>,
  handCount: number
): MuhaibisOutcome {
  if (openedSet.has(tappedIndex)) return 'already_opened';
  const hasRing = tappedIndex === ringHand;
  if (mode === 'guess') return hasRing ? 'found_ring_win' : 'hit_ring_lose';
  if (hasRing) return 'hit_ring_lose';
  return openedSet.size + 1 >= handCount - 1 ? 'last_hand_win' : 'safe_empty';
}

// ==========================================
// 5. Snakes & Ladders Helpers (1..100)
// ==========================================
export function cellToGridCoords(cell: number): { row: number; col: number } {
  const clamped = Math.max(1, Math.min(100, cell));
  const zeroBased = clamped - 1;
  const rowFromBottom = Math.floor(zeroBased / 10);
  const posInRow = zeroBased % 10;
  const col = rowFromBottom % 2 === 0 ? posInRow : 9 - posInRow;
  const row = 9 - rowFromBottom;
  return { row, col };
}

export interface SnakesMoveResult {
  landedCell: number;
  finalCell: number;
  jumpType: 'ladder' | 'snake' | null;
  won: boolean;
  overshot: boolean;
}

export function resolveSnakesMove(currentPos: number, roll: number): SnakesMoveResult {
  const target = currentPos + roll;
  if (target > 100) {
    return {
      landedCell: currentPos,
      finalCell: currentPos,
      jumpType: null,
      won: false,
      overshot: true
    };
  }
  const jump = BOARD_JUMP_MAP[target];
  if (jump) {
    return {
      landedCell: target,
      finalCell: jump.to,
      jumpType: jump.type,
      won: jump.to === 100,
      overshot: false
    };
  }
  return {
    landedCell: target,
    finalCell: target,
    jumpType: null,
    won: target === 100,
    overshot: false
  };
}

// ==========================================
// 6. Dots & Boxes Engine
// ==========================================
export interface DotsBoxesState {
  /** Number of boxes per side (e.g. 3 => 3x3 boxes, 4x4 dots) */
  size: number;
  /** hEdges[row][col]: row in 0..size, col in 0..size-1 */
  hEdges: boolean[][];
  /** vEdges[row][col]: row in 0..size-1, col in 0..size */
  vEdges: boolean[][];
  /** boxes[row][col]: 0 empty, 1 player1, 2 player2 */
  boxes: (0 | 1 | 2)[][];
  turn: 1 | 2;
  scores: { 1: number; 2: number };
}

export interface DotsEdge {
  orientation: 'h' | 'v';
  row: number;
  col: number;
}

export function createDotsBoxesState(size: 3 | 4 = 3): DotsBoxesState {
  return {
    size,
    hEdges: Array.from({ length: size + 1 }, () => Array<boolean>(size).fill(false)),
    vEdges: Array.from({ length: size }, () => Array<boolean>(size + 1).fill(false)),
    boxes: Array.from({ length: size }, () => Array<0 | 1 | 2>(size).fill(0)),
    turn: 1,
    scores: { 1: 0, 2: 0 }
  };
}

export function countBoxEdges(state: DotsBoxesState, r: number, c: number): number {
  let n = 0;
  if (state.hEdges[r][c]) n++;
  if (state.hEdges[r + 1][c]) n++;
  if (state.vEdges[r][c]) n++;
  if (state.vEdges[r][c + 1]) n++;
  return n;
}

export function playDotsBoxesEdge(
  state: DotsBoxesState,
  edge: DotsEdge
): { nextState: DotsBoxesState; captured: number } | null {
  const { orientation, row, col } = edge;
  if (orientation === 'h') {
    if (row < 0 || row > state.size || col < 0 || col >= state.size || state.hEdges[row][col]) {
      return null;
    }
  } else {
    if (row < 0 || row >= state.size || col < 0 || col > state.size || state.vEdges[row][col]) {
      return null;
    }
  }

  const hEdges = state.hEdges.map((r) => [...r]);
  const vEdges = state.vEdges.map((r) => [...r]);
  const boxes = state.boxes.map((r) => [...r]);
  const scores = { ...state.scores };

  if (orientation === 'h') hEdges[row][col] = true;
  else vEdges[row][col] = true;

  const temp: DotsBoxesState = { ...state, hEdges, vEdges, boxes, scores };
  let captured = 0;
  for (let r = 0; r < state.size; r++) {
    for (let c = 0; c < state.size; c++) {
      if (boxes[r][c] === 0 && countBoxEdges(temp, r, c) === 4) {
        boxes[r][c] = state.turn;
        scores[state.turn]++;
        captured++;
      }
    }
  }

  return {
    nextState: {
      size: state.size,
      hEdges,
      vEdges,
      boxes,
      scores,
      turn: captured > 0 ? state.turn : state.turn === 1 ? 2 : 1
    },
    captured
  };
}

export function getAvailableDotsEdges(state: DotsBoxesState): DotsEdge[] {
  const list: DotsEdge[] = [];
  for (let r = 0; r <= state.size; r++) {
    for (let c = 0; c < state.size; c++) {
      if (!state.hEdges[r][c]) list.push({ orientation: 'h', row: r, col: c });
    }
  }
  for (let r = 0; r < state.size; r++) {
    for (let c = 0; c <= state.size; c++) {
      if (!state.vEdges[r][c]) list.push({ orientation: 'v', row: r, col: c });
    }
  }
  return list;
}

export function isDotsBoxesFinished(state: DotsBoxesState): boolean {
  return state.scores[1] + state.scores[2] === state.size * state.size;
}

export function pickDotsBoxesAIMove(
  state: DotsBoxesState,
  rng: () => number = Math.random
): DotsEdge | null {
  const edges = getAvailableDotsEdges(state);
  if (edges.length === 0) return null;

  // 1. Always take an edge that captures a box
  const scoring: DotsEdge[] = [];
  const safe: DotsEdge[] = [];
  const risky: DotsEdge[] = [];

  for (const edge of edges) {
    const res = playDotsBoxesEdge(state, edge)!;
    if (res.captured > 0) {
      scoring.push(edge);
      continue;
    }
    let createsThree = false;
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        if (res.nextState.boxes[r][c] === 0 && countBoxEdges(res.nextState, r, c) === 3) {
          createsThree = true;
          break;
        }
      }
      if (createsThree) break;
    }
    if (!createsThree) safe.push(edge);
    else risky.push(edge);
  }

  const pick = (arr: DotsEdge[]) => arr[Math.floor(rng() * arr.length)];
  if (scoring.length > 0) return pick(scoring);
  if (safe.length > 0) return pick(safe);
  return pick(risky);
}

// ==========================================
// 7. Battleship 7x7 Engine
// ==========================================
export const BS_SIZE = 7;

export interface BattleshipShipSpec {
  id: string;
  name: string;
  length: number;
}

export const BATTLESHIP_FLEET: BattleshipShipSpec[] = [
  { id: 'carrier', name: 'حاملة الطائرات', length: 4 },
  { id: 'destroyer', name: 'المدمرة', length: 3 },
  { id: 'sub', name: 'الغواصة', length: 2 },
  { id: 'patrol', name: 'زورق الدورية', length: 2 }
];

export interface PlacedShip {
  id: string;
  name: string;
  cells: Array<[number, number]>;
}

export type ShotResult = 'hit' | 'miss';
export type ShotsGrid = (ShotResult | null)[][];

export function createEmptyShotsGrid(): ShotsGrid {
  return Array.from({ length: BS_SIZE }, () => Array<ShotResult | null>(BS_SIZE).fill(null));
}

export function generateRandomFleet(rng: () => number = Math.random): PlacedShip[] {
  const occupied = new Set<string>();
  const placed: PlacedShip[] = [];

  for (const spec of BATTLESHIP_FLEET) {
    let success = false;
    for (let attempt = 0; attempt < 250; attempt++) {
      const horizontal = rng() < 0.5;
      const r0 = Math.floor(rng() * (horizontal ? BS_SIZE : BS_SIZE - spec.length + 1));
      const c0 = Math.floor(rng() * (horizontal ? BS_SIZE - spec.length + 1 : BS_SIZE));
      const cells: Array<[number, number]> = [];
      let clash = false;
      for (let i = 0; i < spec.length; i++) {
        const r = horizontal ? r0 : r0 + i;
        const c = horizontal ? c0 + i : c0;
        const key = `${r},${c}`;
        if (occupied.has(key)) {
          clash = true;
          break;
        }
        cells.push([r, c]);
      }
      if (!clash) {
        cells.forEach(([r, c]) => occupied.add(`${r},${c}`));
        placed.push({ id: spec.id, name: spec.name, cells });
        success = true;
        break;
      }
    }
    if (!success) {
      // Deterministic clash-free scan across the entire grid
      outer: for (let horizontal = 1; horizontal >= 0; horizontal--) {
        const isH = horizontal === 1;
        const maxR = isH ? BS_SIZE : BS_SIZE - spec.length + 1;
        const maxC = isH ? BS_SIZE - spec.length + 1 : BS_SIZE;
        for (let r0 = 0; r0 < maxR; r0++) {
          for (let c0 = 0; c0 < maxC; c0++) {
            const cells: Array<[number, number]> = [];
            let clash = false;
            for (let i = 0; i < spec.length; i++) {
              const r = isH ? r0 : r0 + i;
              const c = isH ? c0 + i : c0;
              if (occupied.has(`${r},${c}`)) {
                clash = true;
                break;
              }
              cells.push([r, c]);
            }
            if (!clash) {
              cells.forEach(([r, c]) => occupied.add(`${r},${c}`));
              placed.push({ id: spec.id, name: spec.name, cells });
              success = true;
              break outer;
            }
          }
        }
      }
    }
  }
  return placed;
}

export function isShipSunk(ship: PlacedShip, shots: ShotsGrid): boolean {
  return ship.cells.every(([r, c]) => shots[r][c] === 'hit');
}

export function isFleetDestroyed(fleet: readonly PlacedShip[], shots: ShotsGrid): boolean {
  return fleet.every((ship) => isShipSunk(ship, shots));
}

export function fireBattleshipShot(
  fleet: readonly PlacedShip[],
  shots: ShotsGrid,
  row: number,
  col: number
): { nextShots: ShotsGrid; result: ShotResult; sunkShip: PlacedShip | null; allSunk: boolean } | null {
  if (row < 0 || row >= BS_SIZE || col < 0 || col >= BS_SIZE || shots[row][col] !== null) {
    return null;
  }
  const hitShip = fleet.find((s) => s.cells.some(([r, c]) => r === row && c === col)) ?? null;
  const result: ShotResult = hitShip ? 'hit' : 'miss';
  const nextShots = shots.map((r) => [...r]);
  nextShots[row][col] = result;
  const sunkShip = hitShip && isShipSunk(hitShip, nextShots) ? hitShip : null;
  const allSunk = isFleetDestroyed(fleet, nextShots);
  return { nextShots, result, sunkShip, allSunk };
}

export function pickBattleshipAIMove(
  shots: ShotsGrid,
  playerFleet: readonly PlacedShip[],
  rng: () => number = Math.random
): [number, number] | null {
  // Hunt adjacent cells of unsunk hits first
  const targets: Array<[number, number]> = [];
  const seen = new Set<string>();
  const sunkSet = new Set<string>();

  for (const ship of playerFleet) {
    if (isShipSunk(ship, shots)) {
      ship.cells.forEach(([r, c]) => sunkSet.add(`${r},${c}`));
    }
  }

  for (let r = 0; r < BS_SIZE; r++) {
    for (let c = 0; c < BS_SIZE; c++) {
      if (shots[r][c] === 'hit' && !sunkSet.has(`${r},${c}`)) {
        const adj: Array<[number, number]> = [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1]
        ];
        for (const [nr, nc] of adj) {
          if (nr >= 0 && nr < BS_SIZE && nc >= 0 && nc < BS_SIZE && shots[nr][nc] === null) {
            const key = `${nr},${nc}`;
            if (!seen.has(key)) {
              seen.add(key);
              targets.push([nr, nc]);
            }
          }
        }
      }
    }
  }

  if (targets.length > 0) {
    return targets[Math.floor(rng() * targets.length)];
  }

  const open: Array<[number, number]> = [];
  for (let r = 0; r < BS_SIZE; r++) {
    for (let c = 0; c < BS_SIZE; c++) {
      if (shots[r][c] === null) open.push([r, c]);
    }
  }
  if (open.length === 0) return null;
  return open[Math.floor(rng() * open.length)];
}

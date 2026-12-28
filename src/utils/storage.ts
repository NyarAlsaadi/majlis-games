import type { GameId, PlayedHistory } from '../shared/types';
import type { RoomInternal } from '../engine/hostEngine';

const HISTORY_KEY = 'majlis_played_history_v1';
const SESSION_KEY = 'majlis_session_v1';
const HOST_ROOM_KEY = 'majlis_host_room_v1';
const PLAYER_PROFILE_KEY = 'majlis_player_profile_v1';
const PERSISTENT_PLAYER_ID_KEY = 'majlis_persistent_player_id_v1';
const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

export interface SavedPlayerProfile {
  name: string;
  avatar: string;
}

export interface StoredSession {
  roomCode: string;
  playerId: string;
  playerName: string;
  avatar: string;
  isHost?: boolean;
  timestamp: number;
}

export function createEmptyHistory(): PlayedHistory {
  return {
    photographer: [],
    frequency: [],
    time_bomb: [],
    herd_mentality: [],
    mind_reader: [],
    categories_stop: [],
    nosey: [],
    crime_scene: [],
    al_hadhb_court: [],
    taboo: [],
    codenames: [],
    chess_clock: []
  };
}

export function loadPlayedHistory(): PlayedHistory {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return createEmptyHistory();
    const parsed = JSON.parse(raw) as Partial<PlayedHistory>;
    const base = createEmptyHistory();
    for (const key of Object.keys(base) as GameId[]) {
      if (Array.isArray(parsed[key])) {
        base[key] = parsed[key]!.filter((x): x is string => typeof x === 'string');
      }
    }
    return base;
  } catch {
    return createEmptyHistory();
  }
}

export function savePlayedHistory(history: PlayedHistory): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    const ts = typeof parsed.timestamp === 'number' ? parsed.timestamp : 0;
    if (!ts || Date.now() - ts > SESSION_TTL_MS) {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(HOST_ROOM_KEY);
      return null;
    }
    if (parsed.roomCode && parsed.playerId && parsed.playerName) {
      return {
        roomCode: parsed.roomCode,
        playerId: parsed.playerId,
        playerName: parsed.playerName,
        avatar: parsed.avatar || '🦁',
        isHost: Boolean(parsed.isHost),
        timestamp: ts
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: Omit<StoredSession, 'timestamp'> & { timestamp?: number }): void {
  try {
    const payload: StoredSession = {
      ...session,
      timestamp: session.timestamp ?? Date.now()
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(HOST_ROOM_KEY);
  } catch {
    // ignore
  }
}

export function saveHostRoomState(room: RoomInternal): void {
  try {
    localStorage.setItem(HOST_ROOM_KEY, JSON.stringify({ room, timestamp: Date.now() }));
  } catch {
    // Quota fallback: strip heavy base64 images while preserving scores & metadata
    try {
      const safeRoom =
        room.gameState?.gameId === 'photographer'
          ? {
              ...room,
              gameState: {
                ...room.gameState,
                uploadedPhotos: {},
                itemQueue: []
              }
            }
          : room;
      localStorage.setItem(HOST_ROOM_KEY, JSON.stringify({ room: safeRoom, timestamp: Date.now() }));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function loadHostRoomState(): RoomInternal | null {
  try {
    const raw = localStorage.getItem(HOST_ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { room?: RoomInternal; timestamp?: number };
    const ts = typeof parsed.timestamp === 'number' ? parsed.timestamp : 0;
    if (!ts || Date.now() - ts > SESSION_TTL_MS) {
      localStorage.removeItem(HOST_ROOM_KEY);
      return null;
    }
    if (parsed.room && typeof parsed.room.code === 'string' && Array.isArray(parsed.room.players)) {
      return parsed.room;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearHostRoomState(): void {
  try {
    localStorage.removeItem(HOST_ROOM_KEY);
  } catch {
    // ignore
  }
}

export function loadPlayerProfile(): SavedPlayerProfile {
  try {
    const raw = localStorage.getItem(PLAYER_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedPlayerProfile>;
      if (typeof parsed.name === 'string' || typeof parsed.avatar === 'string') {
        return {
          name: (parsed.name || '').trim().slice(0, 20),
          avatar: parsed.avatar || '🦁'
        };
      }
    }
    const session = loadSession();
    if (session?.playerName) {
      return {
        name: session.playerName.trim().slice(0, 20),
        avatar: session.avatar || '🦁'
      };
    }
  } catch {
    // ignore storage errors
  }
  return { name: '', avatar: '🦁' };
}

export function savePlayerProfile(profile: SavedPlayerProfile): SavedPlayerProfile {
  const clean: SavedPlayerProfile = {
    name: profile.name.trim().slice(0, 20),
    avatar: profile.avatar || '🦁'
  };
  try {
    localStorage.setItem(PLAYER_PROFILE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  return clean;
}

export function getOrCreatePlayerId(): string {
  try {
    const existing = localStorage.getItem(PERSISTENT_PLAYER_ID_KEY);
    if (existing && existing.trim().length >= 6) return existing;
    const next =
      typeof globalThis.crypto?.randomUUID === 'function'
        ? globalThis.crypto.randomUUID()
        : `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(PERSISTENT_PLAYER_ID_KEY, next);
    return next;
  } catch {
    return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export type DetectiveSuspectMark = 'unknown' | 'cleared' | 'suspect';

export interface CrimeDetectiveLocalNotes {
  suspects: Record<string, DetectiveSuspectMark>;
  clues: Record<string, DetectiveSuspectMark>;
  memo: string;
}

export function loadCrimeDetectiveNotes(roomCode: string, round: number): CrimeDetectiveLocalNotes {
  const empty: CrimeDetectiveLocalNotes = { suspects: {}, clues: {}, memo: '' };
  try {
    const raw = localStorage.getItem(`majlis_crime_notes_${roomCode}_${round}`);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<CrimeDetectiveLocalNotes>;
    return {
      suspects: parsed.suspects && typeof parsed.suspects === 'object' ? parsed.suspects : {},
      clues: parsed.clues && typeof parsed.clues === 'object' ? parsed.clues : {},
      memo: typeof parsed.memo === 'string' ? parsed.memo.slice(0, 160) : ''
    };
  } catch {
    return empty;
  }
}

export function saveCrimeDetectiveNotes(roomCode: string, round: number, notes: CrimeDetectiveLocalNotes): void {
  try {
    localStorage.setItem(`majlis_crime_notes_${roomCode}_${round}`, JSON.stringify(notes));
  } catch {
    // ignore storage errors
  }
}

export interface DailyWordleProgress {
  dateKey: string;
  target: string;
  guesses: string[];
  status: 'playing' | 'won' | 'lost';
}

export function loadWordleProgress(dateKey: string): DailyWordleProgress | null {
  try {
    const raw = localStorage.getItem(`majlis_wordle_daily_${dateKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DailyWordleProgress>;
    if (
      parsed.dateKey === dateKey &&
      typeof parsed.target === 'string' &&
      Array.isArray(parsed.guesses) &&
      (parsed.status === 'playing' || parsed.status === 'won' || parsed.status === 'lost')
    ) {
      return {
        dateKey,
        target: parsed.target,
        guesses: parsed.guesses.filter((g): g is string => typeof g === 'string').slice(0, 6),
        status: parsed.status
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveWordleProgress(progress: DailyWordleProgress): void {
  try {
    localStorage.setItem(`majlis_wordle_daily_${progress.dateKey}`, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

export type WordleGuessDistribution = Record<'1' | '2' | '3' | '4' | '5' | '6' | 'losses', number>;

const EMPTY_WORDLE_DIST: WordleGuessDistribution = {
  '1': 0,
  '2': 0,
  '3': 0,
  '4': 0,
  '5': 0,
  '6': 0,
  losses: 0
};

export function loadWordleDistribution(): WordleGuessDistribution {
  try {
    const raw = localStorage.getItem('majlis_wordle_dist_v1');
    if (!raw) return { ...EMPTY_WORDLE_DIST };
    const parsed = JSON.parse(raw) as Partial<WordleGuessDistribution>;
    return {
      '1': Number(parsed['1']) || 0,
      '2': Number(parsed['2']) || 0,
      '3': Number(parsed['3']) || 0,
      '4': Number(parsed['4']) || 0,
      '5': Number(parsed['5']) || 0,
      '6': Number(parsed['6']) || 0,
      losses: Number(parsed.losses) || 0
    };
  } catch {
    return { ...EMPTY_WORDLE_DIST };
  }
}

export function recordWordleWinDistribution(won: boolean, guessesCount: number): WordleGuessDistribution {
  const current = loadWordleDistribution();
  if (!won) {
    current.losses += 1;
  } else {
    const clamped = Math.max(1, Math.min(6, Math.floor(guessesCount))) as 1 | 2 | 3 | 4 | 5 | 6;
    const key = String(clamped) as '1' | '2' | '3' | '4' | '5' | '6';
    current[key] += 1;
  }
  try {
    localStorage.setItem('majlis_wordle_dist_v1', JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
  return current;
}

export interface SudokuAutosaveState {
  difficulty: 'easy' | 'medium' | 'hard';
  puzzle: number[][];
  solution: number[][];
  board: number[][];
  notes: number[][][];
  mistakes: number;
  elapsedMs: number;
  savedAt: number;
}

const SUDOKU_AUTOSAVE_KEY = 'majlis_sudoku_autosave_v1';

export function loadSudokuAutosave(difficulty?: 'easy' | 'medium' | 'hard'): SudokuAutosaveState | null {
  try {
    const raw = localStorage.getItem(SUDOKU_AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SudokuAutosaveState>;
    if (
      parsed &&
      Array.isArray(parsed.puzzle) &&
      Array.isArray(parsed.solution) &&
      Array.isArray(parsed.board) &&
      Array.isArray(parsed.notes) &&
      parsed.puzzle.length === 9 &&
      parsed.board.length === 9 &&
      (!difficulty || parsed.difficulty === difficulty)
    ) {
      return {
        difficulty: parsed.difficulty || 'medium',
        puzzle: parsed.puzzle,
        solution: parsed.solution,
        board: parsed.board,
        notes: parsed.notes,
        mistakes: Number(parsed.mistakes) || 0,
        elapsedMs: Number(parsed.elapsedMs) || 0,
        savedAt: Number(parsed.savedAt) || Date.now()
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSudokuAutosave(state: SudokuAutosaveState): void {
  try {
    localStorage.setItem(SUDOKU_AUTOSAVE_KEY, JSON.stringify({ ...state, savedAt: Date.now() }));
  } catch {
    // ignore storage errors
  }
}

export function clearSudokuAutosave(): void {
  try {
    localStorage.removeItem(SUDOKU_AUTOSAVE_KEY);
  } catch {
    // ignore storage errors
  }
}

// ============================================================================
// SPELLING BEE (خلية الحروف) AUTOSAVE & DAILY/SOLO STATS
// ============================================================================
const SPELLING_BEE_AUTOSAVE_KEY = 'majlis_spelling_bee_autosave_v1';
const SPELLING_BEE_STATS_KEY = 'majlis_spelling_bee_stats_v1';

export interface SpellingBeeAutosaveState {
  puzzleId: string;
  modeKey: 'daily' | 'open' | 'timed';
  dateKey?: string;
  timerMinutes?: number;
  foundNormalized: string[];
  score: number;
  elapsedMs: number;
  updatedAt: number;
}

export interface SpellingBeeSoloStats {
  gamesPlayed: number;
  bestScore: number;
  bestRankLabel: string;
  queensCount: number;
  currentStreak: number;
  bestStreak: number;
  lastDailyDateKey?: string;
}

export function loadSpellingBeeAutosave(
  validPuzzleIds: ReadonlySet<string>,
  modeKey?: 'daily' | 'open' | 'timed',
  dateKey?: string
): SpellingBeeAutosaveState | null {
  try {
    const raw = localStorage.getItem(SPELLING_BEE_AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SpellingBeeAutosaveState>;
    if (!parsed || typeof parsed.puzzleId !== 'string' || !validPuzzleIds.has(parsed.puzzleId)) {
      return null;
    }
    if (modeKey && parsed.modeKey !== modeKey) return null;
    if (dateKey && parsed.dateKey !== dateKey) return null;
    const foundNormalized = Array.isArray(parsed.foundNormalized)
      ? parsed.foundNormalized.filter((w): w is string => typeof w === 'string' && w.length >= 3)
      : [];
    return {
      puzzleId: parsed.puzzleId,
      modeKey: parsed.modeKey === 'daily' || parsed.modeKey === 'timed' ? parsed.modeKey : 'open',
      dateKey: typeof parsed.dateKey === 'string' ? parsed.dateKey : undefined,
      timerMinutes: Number.isFinite(parsed.timerMinutes) ? Number(parsed.timerMinutes) : undefined,
      foundNormalized,
      score: Number.isFinite(parsed.score) ? Math.max(0, Math.round(Number(parsed.score))) : 0,
      elapsedMs: Number.isFinite(parsed.elapsedMs) ? Math.max(0, Math.round(Number(parsed.elapsedMs))) : 0,
      updatedAt: Number.isFinite(parsed.updatedAt) ? Number(parsed.updatedAt) : Date.now()
    };
  } catch {
    return null;
  }
}

export function saveSpellingBeeAutosave(state: SpellingBeeAutosaveState): void {
  try {
    localStorage.setItem(SPELLING_BEE_AUTOSAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function clearSpellingBeeAutosave(): void {
  try {
    localStorage.removeItem(SPELLING_BEE_AUTOSAVE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadSpellingBeeStats(): SpellingBeeSoloStats {
  const empty: SpellingBeeSoloStats = {
    gamesPlayed: 0,
    bestScore: 0,
    bestRankLabel: 'مبتدئ',
    queensCount: 0,
    currentStreak: 0,
    bestStreak: 0
  };
  try {
    const raw = localStorage.getItem(SPELLING_BEE_STATS_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<SpellingBeeSoloStats>;
    return {
      gamesPlayed: Math.max(0, Number(parsed.gamesPlayed) || 0),
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      bestRankLabel: typeof parsed.bestRankLabel === 'string' ? parsed.bestRankLabel : 'مبتدئ',
      queensCount: Math.max(0, Number(parsed.queensCount) || 0),
      currentStreak: Math.max(0, Number(parsed.currentStreak) || 0),
      bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
      lastDailyDateKey: typeof parsed.lastDailyDateKey === 'string' ? parsed.lastDailyDateKey : undefined
    };
  } catch {
    return empty;
  }
}

export function recordSpellingBeeOutcome(params: {
  score: number;
  rankLabel: string;
  isQueen: boolean;
  isDaily?: boolean;
  dateKey?: string;
}): SpellingBeeSoloStats {
  const cur = loadSpellingBeeStats();
  let nextStreak = cur.currentStreak;
  let lastDailyDateKey = cur.lastDailyDateKey;

  if (params.isDaily && params.dateKey && cur.lastDailyDateKey !== params.dateKey) {
    nextStreak = params.score > 0 ? cur.currentStreak + 1 : 0;
    lastDailyDateKey = params.dateKey;
  }

  const next: SpellingBeeSoloStats = {
    gamesPlayed: cur.gamesPlayed + 1,
    bestScore: Math.max(cur.bestScore, Math.round(params.score)),
    bestRankLabel: params.score >= cur.bestScore ? params.rankLabel : cur.bestRankLabel,
    queensCount: cur.queensCount + (params.isQueen ? 1 : 0),
    currentStreak: nextStreak,
    bestStreak: Math.max(cur.bestStreak, nextStreak),
    lastDailyDateKey
  };
  try {
    localStorage.setItem(SPELLING_BEE_STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}



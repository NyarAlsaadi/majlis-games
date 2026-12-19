import { mulberry32 } from '../utils/seededRandom';
import {
  buildFactOrRumorDeck,
  buildGuessPlaceDeck,
  buildMillionaireRun,
  FACT_OR_RUMOR_BASE_PTS,
  GUESS_PLACE_CLUE_POINTS,
  MILLIONAIRE_PRIZE_LADDER
} from './soloGamesLogic';
import {
  buildHigherLowerDeck,
  formatMetricValue,
  getMetricGroupMeta,
  HIGHER_LOWER_BASE_PTS
} from './higherLowerLogic';
import { getHigherLowerItems } from '../shared/datasets/datasetCache';
import type {
  DuelPacingMode,
  DuelPlayerRoundSubmission,
  DuelRoundResolvedPayload,
  DuelSubmissionPayload,
  DuelSyncSnapshot,
  SoloGameId
} from '../shared/soloTypes';

export const WORDLE_GRACE_MS = 30_000;
export const SUDOKU_GRACE_MS = 60_000;
export const CONNECTIONS_GRACE_MS = 45_000;
export const GUESS_PLACE_CLUE_INTERVAL_MS = 9_000;
export const GUESS_PLACE_ROUND_MS = 45_000;
export const MILLIONAIRE_ROUND_MS = 25_000;
export const FACT_OR_RUMOR_ROUND_MS = 12_000;
export const HIGHER_LOWER_ROUND_MS = 10_000;
export const HIGHER_LOWER_BUZZ_HOLD_MS = 2_200;
export const HIGHER_LOWER_SYNC_HOLD_MS = 2_500;
export const ROUND_RESULT_HOLD_MS = 2_600;

export interface DuelQuestionMeta {
  roundSeq: number;
  correctAnswer: string;
  correctIndex?: number;
  correctBool?: boolean;
  fact?: string;
  pointsForIndex?: number;
}

export interface DuelEngineRuntimeState {
  gameId: SoloGameId;
  duelMode: DuelPacingMode;
  matchSeed: number;
  playerIds: [string, string];
  playerNames: Record<string, string>;
  totalQuestions: number;
  roundSeq: number;
  phase: 'active' | 'round_resolved' | 'grace_countdown' | 'finished';
  roundStartedAt: number;
  roundEndsAt: number | null;
  roundSubmissions: Record<string, DuelPlayerRoundSubmission>;
  submittedPlayerIds: string[];
  passedPlayerIds: string[];
  lockedWrongPlayerIds: string[];
  resolved: DuelRoundResolvedPayload | null;
  graceTriggeredById?: string;
  graceTriggeredByName?: string;
  graceStartedAt?: number | null;
  graceEndsAt?: number | null;
  scores: Record<string, number>;
  elapsedTotals: Record<string, number>;
  correctCounts: Record<string, number>;
  streaks: Record<string, number>;
  questionMetaList: DuelQuestionMeta[];
}

export function getRoundDurationMsForGame(
  gameId: SoloGameId,
  duelMode: DuelPacingMode
): number | null {
  if (duelMode === 'INDEPENDENT') return null;
  if (gameId === 'guess_place') return GUESS_PLACE_ROUND_MS;
  if (gameId === 'millionaire') return MILLIONAIRE_ROUND_MS;
  if (gameId === 'fact_or_rumor') return FACT_OR_RUMOR_ROUND_MS;
  if (gameId === 'higher_lower') return HIGHER_LOWER_ROUND_MS;
  return null;
}

export function computeGuessPlaceClockClue(
  roundStartedAt: number,
  clockNow: number
): { unlockedHints: number; pointsAvailable: number } {
  const elapsed = Math.max(0, clockNow - roundStartedAt);
  const unlockedHints = Math.min(5, 1 + Math.floor(elapsed / GUESS_PLACE_CLUE_INTERVAL_MS));
  const pointsAvailable = GUESS_PLACE_CLUE_POINTS[unlockedHints - 1] ?? 20;
  return { unlockedHints, pointsAvailable };
}

export function buildDuelQuestionMetaList(params: {
  gameId: SoloGameId;
  matchSeed: number;
  selectedCategories?: string[];
  totalRounds?: number | null;
}): DuelQuestionMeta[] {
  const { gameId, matchSeed, selectedCategories, totalRounds } = params;
  const rng = mulberry32(matchSeed);

  if (gameId === 'guess_place') {
    const count = typeof totalRounds === 'number' && totalRounds > 0 ? totalRounds : 5;
    const deck = buildGuessPlaceDeck(rng, count, selectedCategories);
    return deck.map((item, idx) => ({
      roundSeq: idx,
      correctAnswer: item.canonicalName,
      fact: item.summary
    }));
  }

  if (gameId === 'millionaire') {
    const run = buildMillionaireRun(rng, selectedCategories);
    const count =
      typeof totalRounds === 'number' && totalRounds > 0
        ? Math.min(totalRounds, run.questions.length)
        : run.questions.length;
    return run.questions.slice(0, count).map((q, idx) => ({
      roundSeq: idx,
      correctAnswer: q.options[q.correctIndex] ?? '',
      correctIndex: q.correctIndex,
      pointsForIndex:
        idx === 0
          ? MILLIONAIRE_PRIZE_LADDER[0]
          : MILLIONAIRE_PRIZE_LADDER[idx] - MILLIONAIRE_PRIZE_LADDER[idx - 1]
    }));
  }

  if (gameId === 'fact_or_rumor') {
    const count = typeof totalRounds === 'number' && totalRounds > 0 ? totalRounds : 10;
    const deck = buildFactOrRumorDeck(rng, count, selectedCategories);
    return deck.map((item, idx) => ({
      roundSeq: idx,
      correctAnswer: item.isFact ? 'حقيقة ✓' : 'إشاعة ✗',
      correctBool: item.isFact,
      fact: item.explanation
    }));
  }

  if (gameId === 'higher_lower') {
    const count = typeof totalRounds === 'number' && totalRounds > 0 ? totalRounds : 10;
    const deck = buildHigherLowerDeck({
      items: getHigherLowerItems(),
      rng,
      count,
      selectedCategories,
      usePersistentBag: false
    });
    return deck.map((pair, idx) => {
      const meta = getMetricGroupMeta(pair.metricGroup);
      const dirText =
        pair.correctDirection === 'higher' ? meta.higherShort : meta.lowerShort;
      return {
        roundSeq: idx,
        correctAnswer: `${dirText} (${formatMetricValue(pair.itemB.numericValue, pair.itemB.unitDisplay)})`,
        correctBool: pair.correctDirection === 'higher',
        fact: pair.itemB.shortFact
      };
    });
  }

  return [];
}

export function createDuelEngineRuntimeState(params: {
  gameId: SoloGameId;
  duelMode: DuelPacingMode;
  matchSeed: number;
  playerIds: [string, string];
  playerNames?: Record<string, string>;
  selectedCategories?: string[];
  totalRounds?: number | null;
  startedAt: number;
}): DuelEngineRuntimeState {
  const {
    gameId,
    duelMode,
    matchSeed,
    playerIds,
    playerNames = {},
    selectedCategories,
    totalRounds,
    startedAt
  } = params;
  const questionMetaList = buildDuelQuestionMetaList({
    gameId,
    matchSeed,
    selectedCategories,
    totalRounds
  });
  const totalQuestions = questionMetaList.length;
  const durationMs = getRoundDurationMsForGame(gameId, duelMode);
  const [p1, p2] = playerIds;

  return {
    gameId,
    duelMode,
    matchSeed,
    playerIds,
    playerNames,
    totalQuestions,
    roundSeq: 0,
    phase: 'active',
    roundStartedAt: startedAt,
    roundEndsAt: durationMs ? startedAt + durationMs : null,
    roundSubmissions: {},
    submittedPlayerIds: [],
    passedPlayerIds: [],
    lockedWrongPlayerIds: [],
    resolved: null,
    graceTriggeredById: undefined,
    graceTriggeredByName: undefined,
    graceStartedAt: null,
    graceEndsAt: null,
    scores: { [p1]: 0, [p2]: 0 },
    elapsedTotals: { [p1]: 0, [p2]: 0 },
    correctCounts: { [p1]: 0, [p2]: 0 },
    streaks: { [p1]: 0, [p2]: 0 },
    questionMetaList
  };
}

export function toDuelSyncSnapshot(
  state: DuelEngineRuntimeState,
  now = Date.now()
): DuelSyncSnapshot {
  return {
    duelMode: state.duelMode,
    roundSeq: state.roundSeq,
    totalQuestions: state.totalQuestions,
    phase: state.phase,
    roundStartedAt: state.roundStartedAt,
    roundEndsAt: state.roundEndsAt,
    serverNow: now,
    submittedPlayerIds: [...state.submittedPlayerIds],
    passedPlayerIds: [...state.passedPlayerIds],
    lockedWrongPlayerIds: [...state.lockedWrongPlayerIds],
    resolved: state.resolved,
    graceTriggeredById: state.graceTriggeredById,
    graceTriggeredByName: state.graceTriggeredByName,
    graceStartedAt: state.graceStartedAt ?? null,
    graceEndsAt: state.graceEndsAt ?? null,
    scores: { ...state.scores },
    elapsedTotals: { ...state.elapsedTotals },
    correctCounts: { ...state.correctCounts }
  };
}

function computePointsAwarded(
  state: DuelEngineRuntimeState,
  meta: DuelQuestionMeta | undefined,
  payload: DuelSubmissionPayload,
  now: number
): number {
  if (!payload.isCorrect || payload.isPass) return 0;

  if (state.gameId === 'guess_place') {
    if (state.duelMode === 'BUZZ_RACE' || state.duelMode === 'SYNC_ROUND') {
      const { pointsAvailable } = computeGuessPlaceClockClue(state.roundStartedAt, now);
      return pointsAvailable;
    }
    return typeof payload.scoreDelta === 'number' && payload.scoreDelta > 0
      ? payload.scoreDelta
      : 100;
  }

  if (state.gameId === 'millionaire') {
    const stepDelta = meta?.pointsForIndex ?? MILLIONAIRE_PRIZE_LADDER[state.roundSeq] ?? 100;
    return typeof payload.scoreDelta === 'number' && payload.scoreDelta > 0
      ? payload.scoreDelta
      : stepDelta;
  }

  if (state.gameId === 'fact_or_rumor') {
    const currentStreak = state.streaks[payload.playerId] ?? 0;
    return currentStreak >= 1 ? FACT_OR_RUMOR_BASE_PTS + 5 : FACT_OR_RUMOR_BASE_PTS;
  }

  if (state.gameId === 'higher_lower') {
    return HIGHER_LOWER_BASE_PTS;
  }

  return typeof payload.scoreDelta === 'number' ? Math.max(0, payload.scoreDelta) : 10;
}

function resolveRound(
  state: DuelEngineRuntimeState,
  winnerPlayerId: string | null,
  reason: DuelRoundResolvedPayload['reason'],
  now: number
): DuelEngineRuntimeState {
  const meta = state.questionMetaList[state.roundSeq];
  const holdMs =
    state.gameId === 'higher_lower'
      ? state.duelMode === 'BUZZ_RACE'
        ? HIGHER_LOWER_BUZZ_HOLD_MS
        : HIGHER_LOWER_SYNC_HOLD_MS
      : ROUND_RESULT_HOLD_MS;
  const resolved: DuelRoundResolvedPayload = {
    roundSeq: state.roundSeq,
    winnerPlayerId,
    winnerName: winnerPlayerId ? state.playerNames[winnerPlayerId] ?? null : null,
    correctAnswer: meta?.correctAnswer ?? '',
    correctIndex: meta?.correctIndex,
    correctBool: meta?.correctBool,
    fact: meta?.fact,
    reason,
    scores: { ...state.scores },
    elapsedTotals: { ...state.elapsedTotals },
    submissions: { ...state.roundSubmissions },
    nextAdvanceAt: now + holdMs
  };
  return {
    ...state,
    phase: 'round_resolved',
    resolved
  };
}

export function processDuelSubmission(
  state: DuelEngineRuntimeState,
  payload: DuelSubmissionPayload,
  now = Date.now()
): {
  nextState: DuelEngineRuntimeState;
  didResolveRound: boolean;
  ignoredReason?: string;
} {
  if (state.duelMode === 'INDEPENDENT') {
    return { nextState: state, didResolveRound: false, ignoredReason: 'independent_mode' };
  }
  if (state.phase !== 'active') {
    return { nextState: state, didResolveRound: false, ignoredReason: 'phase_not_active' };
  }
  if (payload.roundSeq !== state.roundSeq) {
    return { nextState: state, didResolveRound: false, ignoredReason: 'stale_round_seq' };
  }
  if (!state.playerIds.includes(payload.playerId)) {
    return { nextState: state, didResolveRound: false, ignoredReason: 'unknown_player' };
  }
  if (state.submittedPlayerIds.includes(payload.playerId)) {
    return { nextState: state, didResolveRound: false, ignoredReason: 'duplicate_submission' };
  }

  const meta = state.questionMetaList[state.roundSeq];
  const safeElapsed = Math.max(50, Math.round(payload.elapsedMs || now - state.roundStartedAt));

  // Verify correctness authoritatively from questionMeta when index/bool provided, falling back to payload.isCorrect
  let authoritativeCorrect = Boolean(payload.isCorrect) && !payload.isPass;
  if (payload.isPass) {
    authoritativeCorrect = false;
  } else if (state.gameId === 'millionaire' && typeof payload.answer === 'number' && meta?.correctIndex !== undefined) {
    authoritativeCorrect = payload.answer === meta.correctIndex;
  } else if (
    (state.gameId === 'fact_or_rumor' || state.gameId === 'higher_lower') &&
    typeof payload.answer === 'boolean' &&
    meta?.correctBool !== undefined
  ) {
    authoritativeCorrect = payload.answer === meta.correctBool;
  }

  const scoreDelta = authoritativeCorrect
    ? computePointsAwarded(state, meta, { ...payload, isCorrect: true }, now)
    : 0;

  const nextScores = {
    ...state.scores,
    [payload.playerId]: (state.scores[payload.playerId] ?? 0) + scoreDelta
  };
  const nextElapsedTotals = {
    ...state.elapsedTotals,
    [payload.playerId]: (state.elapsedTotals[payload.playerId] ?? 0) + safeElapsed
  };
  const nextCorrectCounts = {
    ...state.correctCounts,
    [payload.playerId]: (state.correctCounts[payload.playerId] ?? 0) + (authoritativeCorrect ? 1 : 0)
  };
  const nextStreaks = {
    ...state.streaks,
    [payload.playerId]: authoritativeCorrect ? (state.streaks[payload.playerId] ?? 0) + 1 : 0
  };

  const nextSubmissions: Record<string, DuelPlayerRoundSubmission> = {
    ...state.roundSubmissions,
    [payload.playerId]: {
      isCorrect: authoritativeCorrect,
      isPass: payload.isPass,
      scoreDelta,
      elapsedMs: safeElapsed
    }
  };
  const nextSubmittedIds = [...state.submittedPlayerIds, payload.playerId];
  const nextPassedIds = payload.isPass
    ? [...state.passedPlayerIds, payload.playerId]
    : [...state.passedPlayerIds];
  const nextLockedWrongIds = !authoritativeCorrect
    ? [...state.lockedWrongPlayerIds, payload.playerId]
    : [...state.lockedWrongPlayerIds];

  const updatedState: DuelEngineRuntimeState = {
    ...state,
    roundSubmissions: nextSubmissions,
    submittedPlayerIds: nextSubmittedIds,
    passedPlayerIds: nextPassedIds,
    lockedWrongPlayerIds: nextLockedWrongIds,
    scores: nextScores,
    elapsedTotals: nextElapsedTotals,
    correctCounts: nextCorrectCounts,
    streaks: nextStreaks
  };

  if (state.duelMode === 'BUZZ_RACE') {
    if (authoritativeCorrect) {
      // First valid correct steals the round immediately!
      return {
        nextState: resolveRound(updatedState, payload.playerId, 'buzzed', now),
        didResolveRound: true
      };
    }
    // Wrong answer or Pass locks ONLY this player. Wait if rival still hasn't acted.
    if (nextSubmittedIds.length >= 2) {
      const bothPassed = nextPassedIds.length >= 2;
      return {
        nextState: resolveRound(
          updatedState,
          null,
          bothPassed ? 'both_passed' : 'both_resolved',
          now
        ),
        didResolveRound: true
      };
    }
    return { nextState: updatedState, didResolveRound: false };
  }

  // SYNC_ROUND: wait unlocked until both players submit/pass
  if (nextSubmittedIds.length >= 2) {
    const [p1, p2] = state.playerIds;
    const s1 = nextSubmissions[p1];
    const s2 = nextSubmissions[p2];
    let roundWinner: string | null = null;
    if (s1?.isCorrect && !s2?.isCorrect) roundWinner = p1;
    else if (s2?.isCorrect && !s1?.isCorrect) roundWinner = p2;
    else if (s1?.isCorrect && s2?.isCorrect) {
      roundWinner = s1.elapsedMs <= s2.elapsedMs ? p1 : p2;
    }
    const bothPassed = nextPassedIds.length >= 2;
    return {
      nextState: resolveRound(
        updatedState,
        roundWinner,
        bothPassed ? 'both_passed' : 'both_resolved',
        now
      ),
      didResolveRound: true
    };
  }

  return { nextState: updatedState, didResolveRound: false };
}

export function checkDuelRoundTimeout(
  state: DuelEngineRuntimeState,
  now = Date.now()
): { nextState: DuelEngineRuntimeState; didResolveRound: boolean } {
  if (
    state.duelMode === 'INDEPENDENT' ||
    state.phase !== 'active' ||
    state.roundEndsAt === null ||
    now < state.roundEndsAt
  ) {
    return { nextState: state, didResolveRound: false };
  }

  const [p1, p2] = state.playerIds;
  const s1 = state.roundSubmissions[p1];
  const s2 = state.roundSubmissions[p2];
  let roundWinner: string | null = null;
  if (s1?.isCorrect && !s2?.isCorrect) roundWinner = p1;
  else if (s2?.isCorrect && !s1?.isCorrect) roundWinner = p2;
  else if (s1?.isCorrect && s2?.isCorrect) {
    roundWinner = s1.elapsedMs <= s2.elapsedMs ? p1 : p2;
  }

  return {
    nextState: resolveRound(state, roundWinner, 'timeout', now),
    didResolveRound: true
  };
}

export function advanceToNextDuelRound(
  state: DuelEngineRuntimeState,
  now = Date.now()
): { nextState: DuelEngineRuntimeState; didFinishMatch: boolean } {
  if (state.phase === 'finished') {
    return { nextState: state, didFinishMatch: true };
  }
  const nextSeq = state.roundSeq + 1;
  if (nextSeq >= state.totalQuestions) {
    return {
      nextState: {
        ...state,
        phase: 'finished',
        roundEndsAt: null
      },
      didFinishMatch: true
    };
  }
  const durationMs = getRoundDurationMsForGame(state.gameId, state.duelMode);
  return {
    nextState: {
      ...state,
      roundSeq: nextSeq,
      phase: 'active',
      roundStartedAt: now,
      roundEndsAt: durationMs ? now + durationMs : null,
      roundSubmissions: {},
      submittedPlayerIds: [],
      passedPlayerIds: [],
      lockedWrongPlayerIds: [],
      resolved: null
    },
    didFinishMatch: false
  };
}

export function triggerPuzzleGraceCountdown(
  state: DuelEngineRuntimeState,
  triggeredByPlayerId: string,
  now = Date.now()
): { nextState: DuelEngineRuntimeState; triggered: boolean } {
  if (state.gameId !== 'wordle' && state.gameId !== 'sudoku' && state.gameId !== 'connections') {
    return { nextState: state, triggered: false };
  }
  if (state.graceEndsAt || state.phase === 'finished') {
    return { nextState: state, triggered: false };
  }
  const graceMs =
    state.gameId === 'wordle'
      ? WORDLE_GRACE_MS
      : state.gameId === 'connections'
        ? CONNECTIONS_GRACE_MS
        : SUDOKU_GRACE_MS;
  return {
    nextState: {
      ...state,
      phase: 'grace_countdown',
      graceTriggeredById: triggeredByPlayerId,
      graceTriggeredByName: state.playerNames[triggeredByPlayerId] ?? undefined,
      graceStartedAt: now,
      graceEndsAt: now + graceMs
    },
    triggered: true
  };
}

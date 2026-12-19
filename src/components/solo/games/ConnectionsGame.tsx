import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Flag, Lightbulb, RotateCw, Shuffle, Timer, X } from 'lucide-react';
import {
  getConnectionsLocalDateKey,
  getConnectionsPuzzleById,
  getConnectionsPuzzleNumber,
  pickDailyConnectionsPuzzle,
  pickDiverseSoloConnectionsPuzzle,
  pickSeededConnectionsPuzzle,
  type ConnectionGroup,
  type ConnectionsPuzzle
} from '../../../data/connectionsData';
import {
  buildConnectionsShareText,
  buildPuzzleTiles,
  CONNECTIONS_MAX_MISTAKES,
  CONNECTIONS_TIER_EMOJI,
  CONNECTIONS_TIER_META,
  evaluateConnectionsGuess,
  formatConnectionsDuration,
  pickHintTileIds,
  resolveConnectionsTiebreaker,
  shuffleUnsolvedTiles,
  type ConnectionTier,
  type ConnectionsTile
} from '../../../engine/connectionsLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import {
  clearConnectionsAutosave,
  loadConnectionsAutosave,
  loadConnectionsDailyRecord,
  loadConnectionsSoloStats,
  recordConnectionsSoloOutcome,
  saveConnectionsAutosave,
  saveConnectionsDailyRecord,
  type ConnectionsSoloStats
} from '../../../utils/storage';
import {
  feedbackBuzzer,
  feedbackFreezeChime,
  feedbackLockClick,
  feedbackSuccess
} from '../../../utils/soundHaptics';
import { toArabicDigits } from '../../../engine/gameLogic';
import { OfficialStamp } from '../../OfficialStamp';
import type { SoloGameComponentProps } from '../soloGameProps';

interface ToastState {
  text: string;
  tone: 'amber' | 'emerald' | 'rose' | 'neutral';
}

interface InitialConnectionsState {
  puzzle: ConnectionsPuzzle;
  puzzleNumber: number;
  isDaily: boolean;
  dateKey?: string;
  tiles: ConnectionsTile[];
  solvedGroupIds: string[];
  mistakes: number;
  triedCombos: string[];
  guessHistory: ConnectionTier[][];
  hintUsed: boolean;
  elapsedMs: number;
  status: 'playing' | 'won' | 'lost' | 'gave_up';
  dailyAlreadyDone: boolean;
}

function createInitialState(
  mode: 'solo' | 'duel',
  matchSeed: number,
  connectionsDailyMode: boolean
): InitialConnectionsState {
  const todayKey = getConnectionsLocalDateKey();

  if (mode === 'duel') {
    const picked = pickSeededConnectionsPuzzle(matchSeed);
    const rng = mulberry32((matchSeed ^ 0x9e3779b9) >>> 0);
    return {
      puzzle: picked.puzzle,
      puzzleNumber: picked.puzzleNumber,
      isDaily: false,
      tiles: buildPuzzleTiles(picked.puzzle, rng),
      solvedGroupIds: [],
      mistakes: 0,
      triedCombos: [],
      guessHistory: [],
      hintUsed: false,
      elapsedMs: 0,
      status: 'playing',
      dailyAlreadyDone: false
    };
  }

  // Solo Daily Mode
  if (connectionsDailyMode) {
    const daily = pickDailyConnectionsPuzzle(todayKey);
    const completed = loadConnectionsDailyRecord(todayKey);
    if (completed && completed.puzzleId === daily.puzzle.id) {
      return {
        puzzle: daily.puzzle,
        puzzleNumber: daily.puzzleNumber,
        isDaily: true,
        dateKey: todayKey,
        tiles: [],
        solvedGroupIds: daily.puzzle.groups.map((g) => g.id),
        mistakes: completed.mistakes,
        triedCombos: [],
        guessHistory: completed.guessHistory as ConnectionTier[][],
        hintUsed: completed.hintUsed,
        elapsedMs: completed.elapsedMs,
        status: completed.won ? 'won' : completed.gaveUp ? 'gave_up' : 'lost',
        dailyAlreadyDone: true
      };
    }

    const autosave = loadConnectionsAutosave();
    if (autosave && autosave.isDaily && autosave.dateKey === todayKey) {
      const savedPuzzle = getConnectionsPuzzleById(autosave.puzzleId);
      if (savedPuzzle && savedPuzzle.id === daily.puzzle.id) {
        const allTiles = buildPuzzleTiles(savedPuzzle, mulberry32(daily.seed));
        const tileById = new Map(allTiles.map((t) => [t.id, t]));
        const orderedTiles: ConnectionsTile[] = [];
        const seenIds = new Set<string>();
        for (const id of autosave.tileOrderIds) {
          const found = tileById.get(id);
          if (found && !seenIds.has(id)) {
            orderedTiles.push(found);
            seenIds.add(id);
          }
        }
        for (const t of allTiles) {
          if (!seenIds.has(t.id)) orderedTiles.push(t);
        }
        const solvedSet = new Set(autosave.solvedGroupIds);
        return {
          puzzle: savedPuzzle,
          puzzleNumber: daily.puzzleNumber,
          isDaily: true,
          dateKey: todayKey,
          tiles: orderedTiles.filter((t) => !solvedSet.has(t.groupId)),
          solvedGroupIds: autosave.solvedGroupIds,
          mistakes: autosave.mistakes,
          triedCombos: autosave.triedCombos,
          guessHistory: autosave.guessHistory as ConnectionTier[][],
          hintUsed: autosave.hintUsed,
          elapsedMs: autosave.elapsedMs,
          status: 'playing',
          dailyAlreadyDone: false
        };
      }
    }

    return {
      puzzle: daily.puzzle,
      puzzleNumber: daily.puzzleNumber,
      isDaily: true,
      dateKey: todayKey,
      tiles: buildPuzzleTiles(daily.puzzle, mulberry32((daily.seed ^ 0x51a7f21) >>> 0)),
      solvedGroupIds: [],
      mistakes: 0,
      triedCombos: [],
      guessHistory: [],
      hintUsed: false,
      elapsedMs: 0,
      status: 'playing',
      dailyAlreadyDone: false
    };
  }

  // Solo Diverse Mode: resume valid non-daily autosave if present, otherwise draw from persistent shuffle-bag
  const autosave = loadConnectionsAutosave();
  if (autosave && !autosave.isDaily) {
    const savedPuzzle = getConnectionsPuzzleById(autosave.puzzleId);
    if (savedPuzzle && autosave.solvedGroupIds.length < 4 && autosave.mistakes < CONNECTIONS_MAX_MISTAKES) {
      const allTiles = buildPuzzleTiles(savedPuzzle, mulberry32(matchSeed));
      const tileById = new Map(allTiles.map((t) => [t.id, t]));
      const orderedTiles: ConnectionsTile[] = [];
      const seenIds = new Set<string>();
      for (const id of autosave.tileOrderIds) {
        const found = tileById.get(id);
        if (found && !seenIds.has(id)) {
          orderedTiles.push(found);
          seenIds.add(id);
        }
      }
      for (const t of allTiles) {
        if (!seenIds.has(t.id)) orderedTiles.push(t);
      }
      const solvedSet = new Set(autosave.solvedGroupIds);
      return {
        puzzle: savedPuzzle,
        puzzleNumber: getConnectionsPuzzleNumber(savedPuzzle.id),
        isDaily: false,
        tiles: orderedTiles.filter((t) => !solvedSet.has(t.groupId)),
        solvedGroupIds: autosave.solvedGroupIds,
        mistakes: autosave.mistakes,
        triedCombos: autosave.triedCombos,
        guessHistory: autosave.guessHistory as ConnectionTier[][],
        hintUsed: autosave.hintUsed,
        elapsedMs: autosave.elapsedMs,
        status: 'playing',
        dailyAlreadyDone: false
      };
    }
  }

  const picked = pickDiverseSoloConnectionsPuzzle();
  return {
    puzzle: picked.puzzle,
    puzzleNumber: picked.puzzleNumber,
    isDaily: false,
    tiles: buildPuzzleTiles(picked.puzzle, Math.random),
    solvedGroupIds: [],
    mistakes: 0,
    triedCombos: [],
    guessHistory: [],
    hintUsed: false,
    elapsedMs: 0,
    status: 'playing',
    dailyAlreadyDone: false
  };
}

export function ConnectionsGame({
  mode,
  matchSeed,
  connectionsDailyMode = true,
  duelStartedAt,
  duelFinished = false,
  duelWinner = null,
  duelWinReason = null,
  opponentName = 'المنافس',
  opponentAvatar = '🦅',
  opponentProgress,
  opponentConnected = true,
  rematchRequestedByMe = false,
  rematchRequestedByOpponent = false,
  onProgress,
  onSoloComplete,
  onRestartSolo,
  onRequestRematch,
  onExit
}: SoloGameComponentProps) {
  const initial = useMemo(
    () => createInitialState(mode, matchSeed, connectionsDailyMode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, matchSeed, connectionsDailyMode]
  );

  const [puzzle] = useState<ConnectionsPuzzle>(initial.puzzle);
  const [puzzleNumber] = useState<number>(initial.puzzleNumber);
  const [isDaily] = useState<boolean>(initial.isDaily);
  const [dateKey] = useState<string | undefined>(initial.dateKey);

  const [remainingTiles, setRemainingTiles] = useState<ConnectionsTile[]>(initial.tiles);
  const [solvedGroupIds, setSolvedGroupIds] = useState<string[]>(initial.solvedGroupIds);
  const [revealedMissedIds, setRevealedMissedIds] = useState<string[]>(() =>
    initial.dailyAlreadyDone ? initial.puzzle.groups.map((g) => g.id) : []
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hintTileIds, setHintTileIds] = useState<string[]>([]);
  const [hintUsed, setHintUsed] = useState<boolean>(initial.hintUsed);

  const [mistakes, setMistakes] = useState<number>(initial.mistakes);
  const [triedCombos, setTriedCombos] = useState<string[]>(initial.triedCombos);
  const [guessHistory, setGuessHistory] = useState<ConnectionTier[][]>(initial.guessHistory);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost' | 'gave_up'>(initial.status);

  const [elapsedMs, setElapsedMs] = useState<number>(initial.elapsedMs);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [shaking, setShaking] = useState<boolean>(false);
  const [bumpMax, setBumpMax] = useState<boolean>(false);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [confirmSurrender, setConfirmSurrender] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [soloStats, setSoloStats] = useState<ConnectionsSoloStats>(() => loadConnectionsSoloStats());

  const isEvaluatingRef = useRef<boolean>(false);
  const startedClockRef = useRef<number>(Date.now() - initial.elapsedMs);
  const reportedFinishRef = useRef<boolean>(false);
  const soloRecordedRef = useRef<boolean>(initial.dailyAlreadyDone);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const evalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const surrenderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((text: string, tone: ToastState['tone'] = 'neutral', ms = 2200) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ text, tone });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, ms);
  }, []);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (evalTimerRef.current) clearTimeout(evalTimerRef.current);
      if (surrenderTimerRef.current) clearTimeout(surrenderTimerRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      revealTimersRef.current.forEach((t) => clearTimeout(t));
      isEvaluatingRef.current = false;
    };
  }, []);

  // Authoritative duel start alignment
  useEffect(() => {
    if (mode === 'duel' && duelStartedAt && status === 'playing') {
      startedClockRef.current = duelStartedAt;
    }
  }, [duelStartedAt, mode, status]);

  // Live timer (runs strictly while actively playing)
  useEffect(() => {
    if (status !== 'playing') return;
    if (mode === 'duel' && duelFinished) return;
    const id = setInterval(() => {
      setElapsedMs(Math.max(0, Date.now() - startedClockRef.current));
    }, 500);
    return () => clearInterval(id);
  }, [duelFinished, mode, status]);

  // Report initial progress on duel start
  useEffect(() => {
    if (mode !== 'duel' || !onProgress) return;
    onProgress({
      stageLabel: `حلّ ${toArabicDigits(solvedGroupIds.length)}/${toArabicDigits(4)} • أخطاء ${toArabicDigits(mistakes)}/${toArabicDigits(CONNECTIONS_MAX_MISTAKES)}`,
      score: solvedGroupIds.length,
      tieValue: solvedGroupIds.length,
      mistakes,
      elapsedMs,
      finished: false,
      won: false,
      gaveUp: false
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Persist Solo autosave on every meaningful change
  useEffect(() => {
    if (mode !== 'solo' || status !== 'playing' || initial.dailyAlreadyDone) return;
    saveConnectionsAutosave({
      puzzleId: puzzle.id,
      isDaily,
      dateKey,
      solvedGroupIds,
      mistakes,
      triedCombos,
      guessHistory,
      hintUsed,
      elapsedMs,
      tileOrderIds: remainingTiles.map((t) => t.id),
      savedAt: Date.now()
    });
  }, [
    dateKey,
    elapsedMs,
    guessHistory,
    hintUsed,
    initial.dailyAlreadyDone,
    isDaily,
    mistakes,
    mode,
    puzzle.id,
    remainingTiles,
    solvedGroupIds,
    status,
    triedCombos
  ]);

  // Sequential stagger reveal of unsolved groups ONLY when safe to reveal:
  // - Solo: immediately upon loss or surrender
  // - 1v1: strictly ONLY once duelFinished is true (anti-leak!)
  const canRevealAllGroups =
    status === 'won' || (mode === 'solo' && status !== 'playing') || (mode === 'duel' && duelFinished);

  useEffect(() => {
    if (!canRevealAllGroups) return;
    const solvedSet = new Set(solvedGroupIds);
    const missing = puzzle.groups
      .filter((g) => !solvedSet.has(g.id))
      .sort((a, b) => a.tier - b.tier);
    if (missing.length === 0) return;

    revealTimersRef.current.forEach((t) => clearTimeout(t));
    revealTimersRef.current = [];

    if (mode === 'duel') {
      // Reveal immediately alongside final comparison screen
      setRevealedMissedIds(missing.map((g) => g.id));
      return;
    }

    missing.forEach((grp, idx) => {
      const timer = setTimeout(() => {
        setRevealedMissedIds((prev) => (prev.includes(grp.id) ? prev : [...prev, grp.id]));
      }, idx * 280);
      revealTimersRef.current.push(timer);
    });
  }, [canRevealAllGroups, mode, puzzle.groups, solvedGroupIds]);

  // Finalize Solo stats + daily record once
  const finalizeSoloGame = useCallback(
    (finalStatus: 'won' | 'lost' | 'gave_up', finalSolvedCount: number, finalMistakes: number, finalHistory: ConnectionTier[][], finalElapsed: number) => {
      if (mode !== 'solo' || soloRecordedRef.current) return;
      soloRecordedRef.current = true;
      clearConnectionsAutosave();
      const won = finalStatus === 'won';
      if (isDaily && dateKey) {
        saveConnectionsDailyRecord({
          dateKey,
          puzzleId: puzzle.id,
          won,
          gaveUp: finalStatus === 'gave_up',
          groupsSolved: finalSolvedCount,
          mistakes: finalMistakes,
          elapsedMs: finalElapsed,
          hintUsed,
          guessHistory: finalHistory,
          completedAt: Date.now()
        });
      }
      const updatedStats = recordConnectionsSoloOutcome({ won, isDaily, dateKey });
      setSoloStats(updatedStats);
      const score = finalSolvedCount * 25 + (won ? Math.max(0, 4 - finalMistakes) * 15 : 0);
      onSoloComplete?.(score, updatedStats.currentStreak);
    },
    [dateKey, hintUsed, isDaily, mode, onSoloComplete, puzzle.id]
  );

  // Report duel progress helper
  const reportDuelState = useCallback(
    (params: {
      groupsSolved: number;
      mistakes: number;
      elapsedMs: number;
      finished: boolean;
      won?: boolean;
      gaveUp?: boolean;
    }) => {
      if (mode !== 'duel' || !onProgress) return;
      if (params.finished && reportedFinishRef.current) return;
      if (params.finished) reportedFinishRef.current = true;

      const stageLabel = params.finished
        ? params.won
          ? `أنهى ٤/٤ ✅`
          : params.gaveUp
            ? `استسلم (${toArabicDigits(params.groupsSolved)}/٤)`
            : `انتهت المحاولات (${toArabicDigits(params.groupsSolved)}/٤)`
        : `حلّ ${toArabicDigits(params.groupsSolved)}/٤ • أخطاء ${toArabicDigits(params.mistakes)}/٤`;

      const detailText = `${toArabicDigits(params.groupsSolved)}/٤ مجموعات • ${toArabicDigits(params.mistakes)} أخطاء • ${formatConnectionsDuration(params.elapsedMs)}`;

      onProgress({
        stageLabel,
        score: params.groupsSolved,
        tieValue: params.groupsSolved,
        mistakes: params.mistakes,
        elapsedMs: params.elapsedMs,
        finished: params.finished,
        won: params.won,
        gaveUp: params.gaveUp,
        detailText
      });
    },
    [mode, onProgress]
  );

  // Sync final status if duel ended externally (e.g. grace timeout / forfeit)
  useEffect(() => {
    if (mode === 'duel' && duelFinished && status === 'playing') {
      setStatus('lost');
    }
  }, [duelFinished, mode, status]);

  const handleTileTap = (tileId: string) => {
    if (status !== 'playing' || isEvaluatingRef.current || (mode === 'duel' && duelFinished)) return;
    setSelectedIds((prev) => {
      if (prev.includes(tileId)) {
        feedbackLockClick();
        return prev.filter((id) => id !== tileId);
      }
      if (prev.length >= 4) {
        setBumpMax(true);
        setTimeout(() => setBumpMax(false), 260);
        return prev;
      }
      feedbackLockClick();
      return [...prev, tileId];
    });
  };

  const handleShuffle = () => {
    if (status !== 'playing' || isEvaluatingRef.current) return;
    feedbackLockClick();
    setRemainingTiles((prev) => shuffleUnsolvedTiles(prev, Math.random));
  };

  const handleClearSelection = () => {
    if (selectedIds.length === 0 || isEvaluatingRef.current) return;
    feedbackLockClick();
    setSelectedIds([]);
  };

  const handleUseHint = () => {
    if (mode !== 'solo' || hintUsed || status !== 'playing' || isEvaluatingRef.current) return;
    const solvedSet = new Set(solvedGroupIds);
    const picked = pickHintTileIds(puzzle, remainingTiles, solvedSet, Math.random);
    if (picked.length === 0) return;
    setHintTileIds(picked);
    setHintUsed(true);
    feedbackFreezeChime();
    showToast('تم تظليل كلمتين من نفس المجموعة!', 'amber', 2600);
  };

  const handleSurrenderTap = () => {
    if (status !== 'playing' || isEvaluatingRef.current || (mode === 'duel' && duelFinished)) return;
    if (!confirmSurrender) {
      setConfirmSurrender(true);
      feedbackLockClick();
      if (surrenderTimerRef.current) clearTimeout(surrenderTimerRef.current);
      surrenderTimerRef.current = setTimeout(() => {
        setConfirmSurrender(false);
      }, 4000);
      return;
    }

    if (surrenderTimerRef.current) clearTimeout(surrenderTimerRef.current);
    setConfirmSurrender(false);
    setSelectedIds([]);
    setHintTileIds([]);
    const finalElapsed = Math.max(0, Date.now() - startedClockRef.current);
    setElapsedMs(finalElapsed);
    setStatus('gave_up');
    feedbackBuzzer();

    if (mode === 'solo') {
      finalizeSoloGame('gave_up', solvedGroupIds.length, mistakes, guessHistory, finalElapsed);
    } else {
      reportDuelState({
        groupsSolved: solvedGroupIds.length,
        mistakes,
        elapsedMs: finalElapsed,
        finished: true,
        won: false,
        gaveUp: true
      });
    }
  };

  const handleSubmitGuess = () => {
    if (
      status !== 'playing' ||
      selectedIds.length !== 4 ||
      isEvaluatingRef.current ||
      (mode === 'duel' && duelFinished)
    ) {
      return;
    }

    const tileMap = new Map(remainingTiles.map((t) => [t.id, t]));
    const pickedTiles = selectedIds
      .map((id) => tileMap.get(id))
      .filter((t): t is ConnectionsTile => Boolean(t));
    if (pickedTiles.length !== 4) return;

    const solvedSet = new Set(solvedGroupIds);
    const triedSet = new Set(triedCombos);
    const evalResult = evaluateConnectionsGuess(
      puzzle,
      pickedTiles.map((t) => t.word),
      solvedSet,
      triedSet
    );

    if (evalResult.status === 'duplicate') {
      feedbackLockClick();
      showToast('جرّبت هذه المجموعة مسبقاً — لم يُخصم من محاولاتك', 'amber', 2400);
      return;
    }

    if (evalResult.status === 'invalid') return;

    isEvaluatingRef.current = true;
    setIsEvaluating(true);

    const releaseGuard = () => {
      isEvaluatingRef.current = false;
      setIsEvaluating(false);
    };

    try {
      const currentElapsed = Math.max(0, Date.now() - startedClockRef.current);
      setElapsedMs(currentElapsed);

      if (evalResult.status === 'correct' && evalResult.matchedGroup) {
        const matched = evalResult.matchedGroup;
        const nextHistory = [...guessHistory, evalResult.tileTiers];
        const nextSolved = [...solvedGroupIds, matched.id];
        const nextTried = [...triedCombos, evalResult.comboKey];

        feedbackSuccess();
        showToast(`مجموعة صحيحة: ${matched.title}`, 'emerald', 2100);

        evalTimerRef.current = setTimeout(() => {
          try {
            setGuessHistory(nextHistory);
            setSolvedGroupIds(nextSolved);
            setTriedCombos(nextTried);
            setRemainingTiles((prev) => prev.filter((t) => t.groupId !== matched.id));
            setSelectedIds([]);
            setHintTileIds((prev) =>
              prev.filter((id) => !pickedTiles.some((pt) => pt.id === id))
            );

            const wonNow = nextSolved.length === 4;
            if (wonNow) {
              setStatus('won');
              if (mode === 'solo') {
                finalizeSoloGame('won', 4, mistakes, nextHistory, currentElapsed);
              } else {
                reportDuelState({
                  groupsSolved: 4,
                  mistakes,
                  elapsedMs: currentElapsed,
                  finished: true,
                  won: true,
                  gaveUp: false
                });
              }
            } else if (mode === 'duel') {
              reportDuelState({
                groupsSolved: nextSolved.length,
                mistakes,
                elapsedMs: currentElapsed,
                finished: false
              });
            }
          } finally {
            releaseGuard();
          }
        }, 380);
        return;
      }

      // Wrong or One-Away
      const nextMistakes = mistakes + 1;
      const nextHistory = [...guessHistory, evalResult.tileTiers];
      const nextTried = [...triedCombos, evalResult.comboKey];

      setShaking(true);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = setTimeout(() => setShaking(false), 450);

      if (evalResult.status === 'one_away') {
        feedbackFreezeChime();
        showToast('باقي كلمة وحدة! ✨', 'amber', 2500);
      } else {
        feedbackBuzzer();
        showToast('ليست مجموعة صحيحة — جرّب زاوية أخرى', 'rose', 2000);
      }

      evalTimerRef.current = setTimeout(() => {
        try {
          setMistakes(nextMistakes);
          setGuessHistory(nextHistory);
          setTriedCombos(nextTried);

          const lostNow = nextMistakes >= CONNECTIONS_MAX_MISTAKES;
          if (lostNow) {
            setSelectedIds([]);
            setHintTileIds([]);
            setStatus('lost');
            if (mode === 'solo') {
              finalizeSoloGame('lost', solvedGroupIds.length, nextMistakes, nextHistory, currentElapsed);
            } else {
              reportDuelState({
                groupsSolved: solvedGroupIds.length,
                mistakes: nextMistakes,
                elapsedMs: currentElapsed,
                finished: true,
                won: false,
                gaveUp: false
              });
            }
          } else if (mode === 'duel') {
            reportDuelState({
              groupsSolved: solvedGroupIds.length,
              mistakes: nextMistakes,
              elapsedMs: currentElapsed,
              finished: false
            });
          }
        } finally {
          releaseGuard();
        }
      }, 420);
    } catch {
      releaseGuard();
    }
  };

  const handleCopyShare = async () => {
    const shareText = buildConnectionsShareText({
      puzzleNumber,
      isDaily,
      dateKey,
      won: status === 'won',
      gaveUp: status === 'gave_up',
      groupsSolved: solvedGroupIds.length,
      mistakes,
      elapsedMs,
      hintUsed,
      guessHistory
    });
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedShare(true);
      feedbackSuccess();
      setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      showToast('تعذّر النسخ التلقائي', 'rose', 1800);
    }
  };

  const groupMap = useMemo(() => new Map(puzzle.groups.map((g) => [g.id, g])), [puzzle.groups]);
  const orderedSolvedGroups: ConnectionGroup[] = useMemo(
    () =>
      solvedGroupIds
        .map((id) => groupMap.get(id))
        .filter((g): g is ConnectionGroup => Boolean(g)),
    [groupMap, solvedGroupIds]
  );
  const revealedMissedGroups: ConnectionGroup[] = useMemo(
    () =>
      revealedMissedIds
        .filter((id) => !solvedGroupIds.includes(id))
        .map((id) => groupMap.get(id))
        .filter((g): g is ConnectionGroup => Boolean(g))
        .sort((a, b) => a.tier - b.tier),
    [groupMap, revealedMissedIds, solvedGroupIds]
  );

  // Authoritative 1v1 tiebreaker explanation (for finished end card)
  const duelTiebreaker = useMemo(() => {
    if (mode !== 'duel' || !duelFinished) return null;
    if (duelWinReason === 'forfeit') {
      return {
        reasonArabic: 'بسبب انسحاب أو انقطاع اتصال الخصم'
      };
    }
    return resolveConnectionsTiebreaker(
      {
        groupsSolved: solvedGroupIds.length,
        mistakes,
        elapsedMs,
        gaveUp: status === 'gave_up',
        won: status === 'won'
      },
      {
        groupsSolved: opponentProgress?.tieValue ?? opponentProgress?.score ?? 0,
        mistakes: opponentProgress?.mistakes ?? 0,
        elapsedMs: opponentProgress?.elapsedMs ?? 0,
        gaveUp: opponentProgress?.gaveUp,
        won: opponentProgress?.won
      }
    );
  }, [duelFinished, duelWinReason, elapsedMs, mistakes, mode, opponentProgress, solvedGroupIds.length, status]);

  const remainingMistakes = Math.max(0, CONNECTIONS_MAX_MISTAKES - mistakes);
  const selectedSet = new Set(selectedIds);
  const hintSet = new Set(hintTileIds);

  // Strict 1v1 Anti-Leak waiting screen when player finished (lost/surrendered) before rival
  const isWaitingForRivalReveal =
    mode === 'duel' && status !== 'playing' && !duelFinished;

  const isGameFullyEnded =
    (mode === 'solo' && status !== 'playing') || (mode === 'duel' && duelFinished);

  const stampConfig =
    mode === 'duel' && duelFinished
      ? duelWinner === 'me'
        ? { label: 'فائز التحدي', variant: 'gold' as const }
        : duelWinner === 'draw'
          ? { label: 'تعادل متكافئ', variant: 'emerald' as const }
          : { label: 'حظ أوفر', variant: 'crimson' as const }
      : status === 'won'
        ? { label: 'مكتمل بنجاح', variant: 'gold' as const }
        : status === 'gave_up'
          ? { label: 'تم الكشف', variant: 'crimson' as const }
          : { label: 'انتهت المحاولات', variant: 'crimson' as const };

  return (
    <div
      data-testid="connections-game-root"
      className="flex h-full min-h-0 flex-1 flex-col justify-between gap-2 overflow-y-auto px-0.5 pb-1 text-right"
    >
      {/* Slim In-Board Top Bar: Puzzle Label + Timer */}
      <div className="shrink-0 space-y-1.5">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0E1117]/90 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-xs font-extrabold text-[#E9C686] sm:text-sm">
              {isDaily ? `تحدّي اليوم` : `لغز #${toArabicDigits(puzzleNumber)}`}
            </span>
            {mode === 'solo' && (
              <span className="text-[11px] font-bold text-slate-400">
                · {isDaily ? 'موحّد' : 'متنوع'}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 text-xs font-extrabold text-slate-200 tabular-nums">
            <Timer className="h-3.5 w-3.5 text-[#D4A359]" />
            <span dir="ltr">{formatConnectionsDuration(elapsedMs)}</span>
          </div>
        </div>

        {/* 1v1 ONLY Slim Read-Only Rival HUD */}
        {mode === 'duel' && (
          <div
            data-testid="connections-rival-hud"
            className="flex items-center justify-between gap-2 rounded-xl border border-[#D4A359]/20 bg-[#0A0D13]/95 px-3 py-1.5 text-[11px] font-bold text-slate-300"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span>{opponentAvatar}</span>
              <span className="truncate text-sky-300">{opponentName}:</span>
              <span className="whitespace-nowrap tabular-nums text-slate-200">
                حلّ {toArabicDigits(opponentProgress?.tieValue ?? opponentProgress?.score ?? 0)}/٤
                {' • '}
                أخطاء {toArabicDigits(opponentProgress?.mistakes ?? 0)}/٤
              </span>
            </div>
            <span
              className={`shrink-0 whitespace-nowrap font-extrabold ${
                opponentProgress?.finished
                  ? 'text-[#E9C686]'
                  : opponentConnected
                    ? 'text-emerald-400'
                    : 'text-rose-400'
              }`}
            >
              {opponentProgress?.finished
                ? 'أنهى'
                : opponentConnected
                  ? 'متصل'
                  : 'منقطع'}
            </span>
          </div>
        )}
      </div>

      {/* Center Stage: Solved Banners + Active 4x4 Grid OR Anti-Leak Waiting Card */}
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-2">
        {/* Pinned Solved Group Banners */}
        {orderedSolvedGroups.length > 0 && (
          <div className="space-y-1.5">
            {orderedSolvedGroups.map((group) => {
              const meta = CONNECTIONS_TIER_META[group.tier];
              return (
                <div
                  key={group.id}
                  data-testid={`connections-solved-${group.tier}`}
                  className={`animate-pop-in rounded-xl border px-3 py-2 text-center ${meta.bannerBg} ${meta.bannerBorder}`}
                >
                  <p className={`text-xs font-black sm:text-sm ${meta.bannerText}`}>
                    {meta.emoji} {group.title}
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold text-slate-100 sm:text-xs">
                    {group.words.join(' · ')}
                  </p>
                  {group.explanation && (
                    <p className={`mt-0.5 text-[10px] font-medium leading-snug ${meta.explanationText}`}>
                      {group.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Revealed Missed Groups (strictly hidden until solo end or duelFinished) */}
        {canRevealAllGroups && revealedMissedGroups.length > 0 && (
          <div className="space-y-1.5">
            {revealedMissedGroups.map((group) => {
              const meta = CONNECTIONS_TIER_META[group.tier];
              return (
                <div
                  key={group.id}
                  data-testid={`connections-revealed-${group.tier}`}
                  className={`animate-pop-in rounded-xl border border-dashed px-3 py-2 text-center opacity-95 ${meta.bannerBg} ${meta.bannerBorder}`}
                >
                  <p className={`text-xs font-black sm:text-sm ${meta.bannerText}`}>
                    {meta.emoji} {group.title}
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold text-slate-100 sm:text-xs">
                    {group.words.join(' · ')}
                  </p>
                  {group.explanation && (
                    <p className={`mt-0.5 text-[10px] font-medium leading-snug ${meta.explanationText}`}>
                      {group.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Strict 1v1 Anti-Leak Waiting Card */}
        {isWaitingForRivalReveal && (
          <div
            data-testid="connections-anti-leak-wait"
            className="majlis-card majlis-accent-duel rounded-2xl border border-[#D4A359]/30 bg-[#0E1117] p-6 text-center"
          >
            <p className="text-base font-black text-white">
              {status === 'won'
                ? 'أحسنت! حللت المجموعات الأربع ✅'
                : status === 'gave_up'
                  ? 'استسلمت — بانتظار خصمك'
                  : 'انتهت محاولاتك — بانتظار خصمك'}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {status === 'won'
                ? 'سيتم إعلان النتيجة والمقارنة فور إنهاء خصمك أو انتهاء مهلة الفرصة.'
                : 'ستنكشف المجموعات المتبقية والنتيجة النهائية فور إنهاء خصمك.'}
            </p>
            <p className="mt-3 animate-pulse text-[11px] font-extrabold text-[#E9C686]">
              نحافظ على سرية المجموعات حتى نهاية الجولة...
            </p>
          </div>
        )}

        {/* Active 4×4 Tile Grid */}
        {status === 'playing' && remainingTiles.length > 0 && (
          <div
            data-testid="connections-tile-grid"
            className={`grid grid-cols-4 gap-1.5 sm:gap-2 ${
              shaking ? 'animate-shake' : ''
            } ${bumpMax ? 'scale-[0.99] transition-transform' : ''}`}
          >
            {remainingTiles.map((tile) => {
              const isSelected = selectedSet.has(tile.id);
              const isHinted = hintSet.has(tile.id) && !isSelected;
              const isTwoWords = tile.word.includes(' ') || tile.word.length >= 8;

              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => handleTileTap(tile.id)}
                  aria-pressed={isSelected}
                  data-testid={`connections-tile-${tile.id}`}
                  className={`flex min-h-[58px] items-center justify-center rounded-xl border px-1.5 py-2 text-center font-extrabold leading-tight transition-all duration-150 select-none active:scale-[0.96] sm:min-h-[64px] sm:px-2 ${
                    isTwoWords ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                  } ${
                    isSelected
                      ? 'border-[#D4A359] bg-[#D4A359]/22 text-[#FFF3D1] shadow-[0_0_0_1px_rgba(212,163,89,0.5)]'
                      : isHinted
                        ? 'animate-pulse border-dashed border-2 border-[#D4A359] bg-[#161A22] text-slate-100'
                        : 'border-white/10 bg-[#121620] text-slate-100 hover:border-[#D4A359]/45 hover:bg-[#171C28]'
                  }`}
                >
                  <span className="break-words">{tile.word}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Inline Feedback Toast */}
        {toast && !isGameFullyEnded && (
          <div
            role="status"
            data-testid="connections-toast"
            className={`mx-auto rounded-xl border px-3.5 py-1.5 text-center text-xs font-extrabold ${
              toast.tone === 'emerald'
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                : toast.tone === 'amber'
                  ? 'border-[#D4A359]/60 bg-[#D4A359]/18 text-[#F8E2A6]'
                  : toast.tone === 'rose'
                    ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                    : 'border-white/15 bg-[#121620] text-slate-200'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Full End Summary Card (Solo or Finished 1v1) */}
        {isGameFullyEnded && (
          <div
            data-testid="connections-end-card"
            className="majlis-card majlis-accent-duel foil-shimmer animate-pop-in space-y-3 rounded-2xl p-4 text-center sm:p-5"
          >
            <div className="flex flex-col items-center gap-2">
              <OfficialStamp label={stampConfig.label} variant={stampConfig.variant} />
              <p className="text-sm font-black text-white sm:text-base">
                {mode === 'duel'
                  ? duelWinner === 'me'
                    ? 'أنت الفائز في تحدي روابط! 🏆'
                    : duelWinner === 'opponent'
                      ? `فاز ${opponentName} في هذا التحدي`
                      : 'تعادل كامل!'
                  : status === 'won'
                    ? 'ممتاز! فككت جميع الروابط'
                    : status === 'gave_up'
                      ? 'تم كشف المجموعات الأربع'
                      : 'حظاً أوفر في اللغز القادم'}
              </p>
              {mode === 'duel' && duelTiebreaker && (
                <p className="text-xs font-bold text-[#E9C686]">
                  حُسمت النتيجة {duelTiebreaker.reasonArabic}
                </p>
              )}
            </div>

            {/* Compact Score & Guess Emoji Rows */}
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-slate-300 tabular-nums">
              <span>المجموعات: {toArabicDigits(solvedGroupIds.length)}/٤</span>
              <span>·</span>
              <span>الأخطاء: {toArabicDigits(mistakes)}/٤</span>
              <span>·</span>
              <span dir="ltr">⏱ {formatConnectionsDuration(elapsedMs)}</span>
              {hintUsed && <span className="text-[#E9C686]">· مع تلميح</span>}
            </div>

            {mode === 'duel' && opponentProgress && (
              <p className="rounded-xl border border-white/10 bg-[#07080B]/80 px-3 py-2 text-[11px] font-bold text-slate-300 tabular-nums">
                {opponentAvatar} {opponentName}:{' '}
                {opponentProgress.detailText ||
                  `${toArabicDigits(opponentProgress.tieValue ?? opponentProgress.score)}/٤ مجموعات • ${toArabicDigits(opponentProgress.mistakes ?? 0)} أخطاء`}
              </p>
            )}

            {guessHistory.length > 0 && (
              <div className="flex flex-col items-center gap-1 py-1" aria-label="سجل المحاولات">
                {guessHistory.map((row, rIdx) => (
                  <div key={rIdx} className="text-base leading-none tracking-widest">
                    {row.map((tier) => CONNECTIONS_TIER_EMOJI[tier]).join('')}
                  </div>
                ))}
              </div>
            )}

            {mode === 'solo' && (
              <p className="text-[11px] font-bold text-slate-400 tabular-nums">
                السلسلة الحالية: <span className="text-[#E9C686]">{toArabicDigits(soloStats.currentStreak)}</span>
                {' · '}
                الأفضل: <span className="text-slate-200">{toArabicDigits(soloStats.bestStreak)}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyShare}
                data-testid="connections-share-btn"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4A359]/45 bg-[#07080B] px-4 text-xs font-extrabold text-[#F3D79B] hover:bg-[#D4A359]/15"
              >
                {copiedShare ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                <span>{copiedShare ? 'تم نسخ النتيجة!' : '📋 نسخ النتيجة'}</span>
              </button>

              {mode === 'solo' && onRestartSolo && (
                <button
                  type="button"
                  onClick={onRestartSolo}
                  data-testid="connections-new-puzzle-btn"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D4A359] px-5 text-xs font-extrabold text-[#07080B] hover:bg-[#E2B870]"
                >
                  <RotateCw className="h-4 w-4" />
                  <span>لغز جديد 🔄</span>
                </button>
              )}

              {mode === 'duel' && onRequestRematch && (
                <button
                  type="button"
                  disabled={rematchRequestedByMe && !rematchRequestedByOpponent}
                  onClick={onRequestRematch}
                  data-testid="connections-rematch-btn"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D4A359] px-5 text-xs font-extrabold text-[#07080B] hover:bg-[#E2B870] disabled:opacity-60"
                >
                  <RotateCw className="h-4 w-4" />
                  <span>
                    {rematchRequestedByOpponent && !rematchRequestedByMe
                      ? 'قبول إعادة التحدي 🔁'
                      : rematchRequestedByMe && !rematchRequestedByOpponent
                        ? 'بانتظار الخصم...'
                        : 'تحدي جديد 🔁'}
                  </span>
                </button>
              )}

              {mode === 'duel' && onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-white/15 bg-[#0A0D13] px-4 text-xs font-extrabold text-slate-200 hover:bg-slate-800"
                >
                  <span>إنهاء والعودة</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lower-Third Thumb-Zone Controls (hidden when round finished) */}
      {status === 'playing' && (
        <div className="shrink-0 space-y-2 border-t border-white/10 pt-2.5">
          {/* Mistakes Meter */}
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-300">
            <span>المحاولات المتبقية:</span>
            <div className="flex items-center gap-1.5" aria-label={`المتبقي ${remainingMistakes} من ${CONNECTIONS_MAX_MISTAKES}`}>
              {Array.from({ length: CONNECTIONS_MAX_MISTAKES }, (_, idx) => {
                const active = idx < remainingMistakes;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full transition-all duration-200 ${
                      active
                        ? 'bg-[#D4A359] shadow-[0_0_8px_rgba(212,163,89,0.75)]'
                        : 'bg-slate-800 ring-1 ring-white/10'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Row 1: Shuffle / Clear / Submit */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleShuffle}
              disabled={isEvaluating}
              data-testid="connections-shuffle-btn"
              className="flex min-h-[46px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-white/12 bg-[#121620] px-2 text-xs font-extrabold text-slate-200 transition-colors hover:border-[#D4A359]/45 disabled:opacity-45"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>خلط</span>
            </button>

            <button
              type="button"
              onClick={handleClearSelection}
              disabled={selectedIds.length === 0 || isEvaluating}
              data-testid="connections-clear-btn"
              className="flex min-h-[46px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-white/12 bg-[#121620] px-2 text-xs font-extrabold text-slate-200 transition-colors hover:border-white/30 disabled:opacity-40"
            >
              <X className="h-3.5 w-3.5" />
              <span>إلغاء التحديد</span>
            </button>

            <button
              type="button"
              onClick={handleSubmitGuess}
              disabled={selectedIds.length !== 4 || isEvaluating}
              data-testid="connections-submit-btn"
              className="flex min-h-[46px] items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#D4A359] px-2 text-xs font-black text-[#07080B] transition-colors hover:bg-[#E2B870] disabled:bg-slate-800 disabled:text-slate-500"
            >
              <Check className="h-4 w-4" />
              <span>تحقّق</span>
            </button>
          </div>

          {/* Row 2: Solo-Only Hint + Inline 2-Tap Surrender */}
          <div className={`grid gap-2 ${mode === 'solo' ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {mode === 'solo' && (
              <button
                type="button"
                onClick={handleUseHint}
                disabled={hintUsed || isEvaluating}
                data-testid="connections-hint-btn"
                className="flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4A359]/30 bg-[#0E1117] px-3 text-xs font-extrabold text-[#E9C686] transition-colors hover:bg-[#D4A359]/12 disabled:opacity-40"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>{hintUsed ? 'تم استخدام التلميح' : 'تلميح؟'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSurrenderTap}
              disabled={isEvaluating}
              data-testid="connections-surrender-btn"
              className={`flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                confirmSurrender
                  ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                  : 'border-white/10 bg-[#0E1117] text-slate-400 hover:border-rose-500/40 hover:text-rose-200'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>
                {confirmSurrender
                  ? 'تأكيد الاستسلام وكشف المجموعات؟'
                  : 'استسلم واكشف المجموعات'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

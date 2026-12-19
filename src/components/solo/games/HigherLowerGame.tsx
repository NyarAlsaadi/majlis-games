import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Flag, Flame, RotateCw, Timer } from 'lucide-react';
import { HIGHER_LOWER_ITEMS } from '../../../data/higherLowerData';
import {
  buildHigherLowerDeck,
  buildHigherLowerShareText,
  evaluateHigherLowerAnswer,
  formatMetricValue,
  getMetricGroupMeta,
  HIGHER_LOWER_BASE_PTS,
  HIGHER_LOWER_DUEL_DEFAULT_COUNT,
  HIGHER_LOWER_TIMER_SEC,
  makeNormalizedPairKey,
  pickNextEndlessPair,
  type HigherLowerChoice,
  type HigherLowerPair
} from '../../../engine/higherLowerLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import {
  loadHigherLowerBestStreaks,
  saveHigherLowerBestStreak
} from '../../../utils/storage';
import { feedbackBuzzer, feedbackLockClick, feedbackSuccess } from '../../../utils/soundHaptics';
import { toArabicDigits } from '../../../engine/gameLogic';
import { OfficialStamp } from '../../OfficialStamp';
import type { SoloGameComponentProps } from '../soloGameProps';

function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

export function HigherLowerGame({
  mode,
  matchSeed,
  selectedCategories,
  totalRounds,
  higherLowerEndlessMode = true,
  higherLowerTimerEnabled = false,
  duelStartedAt,
  duelMode = 'INDEPENDENT',
  myPlayerId,
  duelSyncState,
  clockOffsetMs = 0,
  onDuelSubmit,
  onDuelAdvanceRound,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const categoriesKey = (selectedCategories ?? ['all']).join(',');
  const activeCategoryKey = (selectedCategories?.[0] || 'all');
  const stableCategories = useMemo(
    () => (categoriesKey ? categoriesKey.split(',') : ['all']),
    [categoriesKey]
  );

  const isEndlessSolo = mode === 'solo' && higherLowerEndlessMode;
  const isSyncedMode =
    mode === 'duel' &&
    (duelMode === 'BUZZ_RACE' || duelMode === 'SYNC_ROUND') &&
    Boolean(duelSyncState);

  const fixedCount =
    typeof totalRounds === 'number' && totalRounds > 0
      ? totalRounds
      : HIGHER_LOWER_DUEL_DEFAULT_COUNT;

  // Deterministic deck for Fixed Solo & ALL 1v1 duels (bypasses localStorage!)
  const fixedDeck = useMemo(
    () =>
      buildHigherLowerDeck({
        items: HIGHER_LOWER_ITEMS,
        count: fixedCount,
        rng: mulberry32(matchSeed),
        selectedCategories: stableCategories,
        usePersistentBag: false
      }),
    [fixedCount, matchSeed, stableCategories]
  );

  // Endless mode state
  const usedEndlessKeysRef = useRef<Set<string>>(new Set());
  const [endlessPair, setEndlessPair] = useState<HigherLowerPair | null>(() => {
    if (!isEndlessSolo) return null;
    const first = buildHigherLowerDeck({
      items: HIGHER_LOWER_ITEMS,
      count: 1,
      rng: Math.random,
      selectedCategories: stableCategories,
      usePersistentBag: true
    })[0];
    if (first) {
      usedEndlessKeysRef.current = new Set([makeNormalizedPairKey(first.itemA.id, first.itemB.id)]);
    }
    return first ?? null;
  });

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreakRun, setBestStreakRun] = useState(0);
  const [savedBest, setSavedBest] = useState<number>(
    () => loadHigherLowerBestStreaks()[activeCategoryKey] ?? 0
  );
  const [isNewRecord, setIsNewRecord] = useState(false);

  const [secondsLeft, setSecondsLeft] = useState(HIGHER_LOWER_TIMER_SEC);
  const [answered, setAnswered] = useState<{
    choice: HigherLowerChoice;
    isCorrect: boolean;
    isPass: boolean;
    pointsEarned: number;
  } | null>(null);
  const [animatedRevealVal, setAnimatedRevealVal] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [localSubmittedSeq, setLocalSubmittedSeq] = useState<number | null>(null);
  const [showFallbackAdvance, setShowFallbackAdvance] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const startRef = useRef<number>(duelStartedAt || Date.now());
  const reportedRef = useRef(false);
  const submittedRoundGuardRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  // Refs keep timers completely insulated from rival HUD packet updates
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onSoloCompleteRef = useRef(onSoloComplete);
  onSoloCompleteRef.current = onSoloComplete;
  const onDuelSubmitRef = useRef(onDuelSubmit);
  onDuelSubmitRef.current = onDuelSubmit;
  const onDuelAdvanceRef = useRef(onDuelAdvanceRound);
  onDuelAdvanceRef.current = onDuelAdvanceRound;

  const stopRevealAnim = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const runCountUpReveal = useCallback(
    (targetValue: number) => {
      stopRevealAnim();
      if (prefersReducedMotion()) {
        setAnimatedRevealVal(targetValue);
        return;
      }
      const startVal = targetValue > 1000 ? Math.floor(targetValue * 0.65) : Math.max(0, targetValue - 40);
      const durationMs = 450;
      const startTime = performance.now();

      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const cur = Math.round(startVal + (targetValue - startVal) * eased);
        setAnimatedRevealVal(cur);
        if (progress < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          setAnimatedRevealVal(targetValue);
          rafRef.current = null;
        }
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [stopRevealAnim]
  );

  useEffect(() => () => stopRevealAnim(), [stopRevealAnim]);

  // Reset cleanly on new matchSeed / rematch
  useEffect(() => {
    stopRevealAnim();
    setIdx(0);
    setScore(0);
    setStreak(0);
    setBestStreakRun(0);
    setIsNewRecord(false);
    setSavedBest(loadHigherLowerBestStreaks()[activeCategoryKey] ?? 0);
    setSecondsLeft(HIGHER_LOWER_TIMER_SEC);
    setAnswered(null);
    setAnimatedRevealVal(null);
    setFinished(false);
    setLocalSubmittedSeq(null);
    setShowFallbackAdvance(false);
    submittedRoundGuardRef.current = null;
    startRef.current = duelStartedAt || Date.now();
    reportedRef.current = false;

    if (isEndlessSolo) {
      const first = buildHigherLowerDeck({
        items: HIGHER_LOWER_ITEMS,
        count: 1,
        rng: Math.random,
        selectedCategories: stableCategories,
        usePersistentBag: true
      })[0];
      usedEndlessKeysRef.current = first
        ? new Set([makeNormalizedPairKey(first.itemA.id, first.itemB.id)])
        : new Set();
      setEndlessPair(first ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchSeed, categoriesKey, fixedCount, isEndlessSolo]);

  const syncRoundSeq = duelSyncState?.roundSeq ?? 0;
  const syncPhase = duelSyncState?.phase;

  useEffect(() => {
    if (!isSyncedMode) return;
    setLocalSubmittedSeq(null);
    setShowFallbackAdvance(false);
    setAnimatedRevealVal(null);
    submittedRoundGuardRef.current = null;
  }, [isSyncedMode, syncRoundSeq]);

  const effectiveIdx = isSyncedMode
    ? Math.min(syncRoundSeq, Math.max(0, fixedDeck.length - 1))
    : idx;
  const currentPair: HigherLowerPair | null = isEndlessSolo
    ? endlessPair
    : fixedDeck[effectiveIdx] ?? null;

  // Trigger count-up reveal + sound on synced round resolution
  const lastSoundRoundRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isSyncedMode || syncPhase !== 'round_resolved' || !duelSyncState?.resolved || !currentPair) {
      return;
    }
    if (lastSoundRoundRef.current === duelSyncState.resolved.roundSeq) return;
    lastSoundRoundRef.current = duelSyncState.resolved.roundSeq;
    runCountUpReveal(currentPair.itemB.numericValue);
    if (duelSyncState.resolved.winnerPlayerId === myPlayerId) {
      feedbackSuccess();
    } else {
      feedbackBuzzer();
    }
  }, [currentPair, duelSyncState?.resolved, isSyncedMode, myPlayerId, runCountUpReveal, syncPhase]);

  // Safety manual "التالي" button after 3s if auto-advance ever stalls
  useEffect(() => {
    if (!isSyncedMode || syncPhase !== 'round_resolved') {
      setShowFallbackAdvance(false);
      return;
    }
    const t = setTimeout(() => setShowFallbackAdvance(true), 3000);
    return () => clearTimeout(t);
  }, [isSyncedMode, syncPhase, syncRoundSeq]);

  const finishMatch = useCallback(
    (finalScore: number, finalBestStreak: number, finalCorrectCount: number) => {
      setFinished(true);
      const elapsedMs = Math.max(100, Date.now() - startRef.current);

      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        const streakRes = saveHigherLowerBestStreak(activeCategoryKey, finalBestStreak);
        setSavedBest(streakRes.best);
        setIsNewRecord(streakRes.isNewRecord);
        onSoloCompleteRef.current?.(finalScore, finalBestStreak);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgressRef.current?.({
          stageLabel: `أنهى ${fixedDeck.length}/${fixedDeck.length}`,
          score: finalScore,
          finished: true,
          tieValue: finalBestStreak,
          elapsedMs,
          detailText: `${finalCorrectCount}/${fixedDeck.length} صحيحة (${finalScore} نقطة)`
        });
      }
    },
    [activeCategoryKey, fixedDeck.length, mode]
  );

  // Refs for local timers so incoming rival HUD updates never reset countdowns
  const localStateRef = useRef({ score, streak, bestStreakRun, idx, answered, finished });
  localStateRef.current = { score, streak, bestStreakRun, idx, answered, finished };

  const resolveChoice = useCallback(
    (choice: HigherLowerChoice) => {
      if (!currentPair) return;

      if (isSyncedMode && duelSyncState) {
        if (
          duelSyncState.phase !== 'active' ||
          submittedRoundGuardRef.current === syncRoundSeq ||
          (myPlayerId && duelSyncState.submittedPlayerIds.includes(myPlayerId))
        ) {
          return;
        }
        submittedRoundGuardRef.current = syncRoundSeq;
        setLocalSubmittedSeq(syncRoundSeq);
        const evalRes = evaluateHigherLowerAnswer(currentPair, choice);
        const elapsedMs = Math.max(
          80,
          Date.now() + clockOffsetMs - duelSyncState.roundStartedAt
        );
        if (evalRes.isCorrect) feedbackLockClick();
        else feedbackBuzzer();

        onDuelSubmitRef.current?.({
          roundSeq: syncRoundSeq,
          answer: evalRes.isPass ? null : choice === 'higher',
          isCorrect: evalRes.isCorrect,
          isPass: evalRes.isPass,
          elapsedMs
        });
        return;
      }

      const st = localStateRef.current;
      if (st.answered || st.finished || submittedRoundGuardRef.current === effectiveIdx) return;
      submittedRoundGuardRef.current = effectiveIdx;

      try {
        const evalRes = evaluateHigherLowerAnswer(currentPair, choice);
        const nextScore = st.score + evalRes.pointsEarned;
        const nextStreak = evalRes.isCorrect ? st.streak + 1 : 0;
        const nextBest = Math.max(st.bestStreakRun, nextStreak);

        setScore(nextScore);
        setStreak(nextStreak);
        setBestStreakRun(nextBest);
        setAnswered({
          choice,
          isCorrect: evalRes.isCorrect,
          isPass: evalRes.isPass,
          pointsEarned: evalRes.pointsEarned
        });
        runCountUpReveal(currentPair.itemB.numericValue);

        if (evalRes.isCorrect) feedbackSuccess();
        else feedbackBuzzer();

        if (mode === 'duel') {
          onProgressRef.current?.({
            stageLabel: `مقارنة ${toArabicDigits(st.idx + 1)}/${toArabicDigits(fixedDeck.length)}`,
            score: nextScore,
            finished: false,
            tieValue: nextBest
          });
        }
      } catch {
        submittedRoundGuardRef.current = null;
      }
    },
    [
      clockOffsetMs,
      currentPair,
      duelSyncState,
      effectiveIdx,
      fixedDeck.length,
      isSyncedMode,
      mode,
      myPlayerId,
      runCountUpReveal,
      syncRoundSeq
    ]
  );

  // Synced countdown display from authoritative Host roundEndsAt
  useEffect(() => {
    if (!isSyncedMode || !duelSyncState?.roundEndsAt || syncPhase !== 'active') return;
    const deadline = duelSyncState.roundEndsAt;
    const update = () => {
      const left = Math.max(0, Math.ceil((deadline - (Date.now() + clockOffsetMs)) / 1000));
      setSecondsLeft(left);
    };
    update();
    const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, [clockOffsetMs, duelSyncState?.roundEndsAt, isSyncedMode, syncPhase, syncRoundSeq]);

  // Optional 10s timer for Solo (NEVER resets on rival HUD changes)
  const localTimerActive = mode === 'solo' && higherLowerTimerEnabled && !answered && !finished && Boolean(currentPair);
  useEffect(() => {
    if (!localTimerActive) return;
    setSecondsLeft(HIGHER_LOWER_TIMER_SEC);
    const deadline = Date.now() + HIGHER_LOWER_TIMER_SEC * 1000;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        clearInterval(timer);
        resolveChoice('timeout');
      }
    }, 200);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localTimerActive, effectiveIdx, streak]);

  const handleNext = () => {
    if (!answered || finished || !currentPair) return;
    stopRevealAnim();
    setAnimatedRevealVal(null);
    submittedRoundGuardRef.current = null;

    if (isEndlessSolo) {
      if (!answered.isCorrect) {
        finishMatch(score, bestStreakRun, Math.round(score / HIGHER_LOWER_BASE_PTS));
        return;
      }
      const nextEndless = pickNextEndlessPair({
        items: HIGHER_LOWER_ITEMS,
        previousItemB: currentPair.itemB,
        usedPairKeys: usedEndlessKeysRef.current,
        selectedCategories: stableCategories,
        rng: Math.random,
        streakIndex: streak,
        allowGroupSwitch: activeCategoryKey === 'all'
      });
      if (!nextEndless) {
        finishMatch(score, bestStreakRun, Math.round(score / HIGHER_LOWER_BASE_PTS));
        return;
      }
      usedEndlessKeysRef.current.add(nextEndless.pairKey);
      setEndlessPair(nextEndless.pair);
      setIdx((p) => p + 1);
      setAnswered(null);
      return;
    }

    // Fixed Solo or INDEPENDENT 1v1
    if (idx + 1 >= fixedDeck.length) {
      finishMatch(score, bestStreakRun, Math.round(score / HIGHER_LOWER_BASE_PTS));
      return;
    }
    setIdx((p) => p + 1);
    setAnswered(null);
  };

  const handleCopyShare = async () => {
    const label =
      activeCategoryKey === 'all'
        ? undefined
        : getMetricGroupMeta(activeCategoryKey as Parameters<typeof getMetricGroupMeta>[0]).shortLabel;
    const text = buildHigherLowerShareText({
      modeLabel: isEndlessSolo ? 'سلسلة لا نهائية' : `جولة ${fixedDeck.length}`,
      streak: bestStreakRun,
      bestStreak: Math.max(savedBest, bestStreakRun),
      correctCount: isEndlessSolo ? undefined : Math.round(score / HIGHER_LOWER_BASE_PTS),
      totalRounds: isEndlessSolo ? undefined : fixedDeck.length,
      categoryLabel: label
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      feedbackSuccess();
      setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      setCopiedShare(false);
    }
  };

  if (!currentPair) return null;

  const groupMeta = getMetricGroupMeta(currentPair.metricGroup);
  const displayedScore =
    isSyncedMode && duelSyncState && myPlayerId
      ? duelSyncState.scores[myPlayerId] ?? 0
      : score;

  const mySyncedSubmitted = Boolean(
    isSyncedMode &&
      duelSyncState &&
      ((myPlayerId && duelSyncState.submittedPlayerIds.includes(myPlayerId)) ||
        localSubmittedSeq === syncRoundSeq)
  );
  const isSyncedResolved =
    isSyncedMode && duelSyncState?.phase === 'round_resolved' && Boolean(duelSyncState.resolved);
  const isSyncedWaiting = isSyncedMode && duelSyncState?.phase === 'active' && mySyncedSubmitted;
  const isRevealed = isSyncedResolved || Boolean(answered);
  const canPick = isSyncedMode
    ? duelSyncState?.phase === 'active' && !mySyncedSubmitted
    : !answered && !finished;

  const showTimerBadge =
    (isSyncedMode && syncPhase === 'active') || (mode === 'solo' && higherLowerTimerEnabled && !answered && !finished);

  const revealStatus: 'neutral' | 'correct' | 'wrong' = !isRevealed
    ? 'neutral'
    : isSyncedResolved
      ? duelSyncState?.resolved?.winnerPlayerId === myPlayerId
        ? 'correct'
        : 'wrong'
      : answered?.isCorrect
        ? 'correct'
        : 'wrong';

  const revealedValueFormatted = formatMetricValue(
    animatedRevealVal ?? currentPair.itemB.numericValue,
    currentPair.itemB.unitDisplay
  );

  // Solo End Summary Card
  if (finished && mode === 'solo') {
    const finalCorrect = Math.round(score / HIGHER_LOWER_BASE_PTS);
    return (
      <div
        data-testid="hl-end-card"
        className={`majlis-card majlis-accent-duel animate-pop-in mx-auto my-auto flex w-full max-w-md flex-col items-center gap-4 rounded-3xl p-6 text-center ${
          isNewRecord ? 'foil-shimmer' : ''
        }`}
      >
        <OfficialStamp
          label={isNewRecord ? 'رقم قياسي جديد!' : isEndlessSolo ? 'انتهت السلسلة' : 'اكتملت الجولة'}
          variant={isNewRecord ? 'gold' : 'emerald'}
        />

        <div className="space-y-1">
          <p className="text-xl font-black text-white tabular-nums">
            {isEndlessSolo
              ? `وصلت إلى سلسلة ${toArabicDigits(bestStreakRun)}`
              : `نتيجتك: ${toArabicDigits(finalCorrect)} / ${toArabicDigits(fixedDeck.length)}`}
          </p>
          <p className="text-xs font-bold text-slate-300 tabular-nums">
            النقاط: <span className="text-[#E9C686]">{score}</span>
            {' · '}
            أعلى رقم مسجّل: <span className="text-[#F3D79B]">{toArabicDigits(savedBest)}</span>
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopyShare}
            data-testid="hl-share-btn"
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4A359]/45 bg-[#07080B] px-4 text-xs font-extrabold text-[#F3D79B] hover:bg-[#D4A359]/15"
          >
            {copiedShare ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            <span>{copiedShare ? 'تم نسخ النتيجة!' : '📋 نسخ النتيجة'}</span>
          </button>

          {onRestartSolo && (
            <button
              type="button"
              onClick={onRestartSolo}
              data-testid="hl-restart-btn"
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D4A359] px-4 text-xs font-black text-[#07080B] hover:bg-[#E2B870]"
            >
              <RotateCw className="h-4 w-4" />
              <span>جولة جديدة 🔁</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="higher-lower-game-root"
      className="mx-auto flex h-full min-h-0 w-full max-w-lg flex-1 flex-col justify-between gap-2 pb-1 text-right"
    >
      {/* Slim Top Telemetry Strip */}
      <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0E1117]/95 px-3 py-2 text-xs font-bold">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-extrabold text-[#E9C686]">
            {isEndlessSolo
              ? `سلسلة #${toArabicDigits(idx + 1)}`
              : `مقارنة ${toArabicDigits(effectiveIdx + 1)}/${toArabicDigits(fixedDeck.length)}`}
          </span>
          <span className="hidden text-slate-500 sm:inline">·</span>
          <span className="hidden truncate text-slate-300 sm:inline">{groupMeta.shortLabel}</span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
          {!isSyncedMode && streak >= 1 && (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <Flame className="h-3.5 w-3.5" />
              {toArabicDigits(streak)}
            </span>
          )}
          <span className="text-slate-300">
            <strong className="text-[#F3D79B]">{displayedScore}</strong> نقطة
          </span>
          {showTimerBadge && (
            <span
              className={`inline-flex items-center gap-1 font-extrabold ${
                secondsLeft <= 3 ? 'animate-pulse text-rose-400' : 'text-slate-200'
              }`}
            >
              <Timer className="h-3.5 w-3.5 text-[#D4A359]" />
              {toArabicDigits(secondsLeft)}ث
            </span>
          )}
        </div>
      </div>

      {/* Stacked One-Handed Comparison Cards */}
      <div className="relative flex min-h-0 flex-1 flex-col justify-center gap-2">
        {/* Card A — Known Reference */}
        <article
          data-testid="hl-card-a"
          className="majlis-card rounded-2xl border border-white/12 bg-[#0E1117] px-4 py-3.5 text-center sm:py-5"
        >
          <div className="flex items-center justify-center gap-2">
            <span className="text-xl sm:text-2xl" aria-hidden="true">
              {currentPair.itemA.icon}
            </span>
            <h2 className="text-base font-black text-white sm:text-xl">
              {currentPair.itemA.title}
            </h2>
          </div>
          <p className="mt-1 line-clamp-1 text-xs font-medium text-slate-400">
            {currentPair.itemA.subtitle}
          </p>
          <p
            dir="ltr"
            data-testid="hl-value-a"
            className="mt-2.5 text-2xl font-black tracking-tight text-[#F3D79B] tabular-nums sm:text-3xl"
          >
            {formatMetricValue(currentPair.itemA.numericValue, currentPair.itemA.unitDisplay)}
          </p>
        </article>

        {/* Center Medallion + Crisp 1-Line Prompt */}
        <div className="flex shrink-0 flex-col items-center gap-1 py-0.5 text-center">
          <span className="inline-flex items-center rounded-full border border-[#D4A359]/50 bg-[#07080B] px-3 py-0.5 text-[11px] font-black text-[#E9C686]">
            مقابل
          </span>
          <p
            data-testid="hl-prompt"
            className="text-xs font-extrabold text-slate-200 sm:text-sm"
          >
            {groupMeta.prompt}
          </p>
        </div>

        {/* Card B — Challenger Card */}
        <article
          data-testid="hl-card-b"
          className={`majlis-card rounded-2xl border px-4 py-3.5 text-center transition-colors duration-200 sm:py-5 ${
            revealStatus === 'correct'
              ? 'border-emerald-400/70 bg-emerald-950/35'
              : revealStatus === 'wrong'
                ? 'border-rose-400/70 bg-rose-950/35'
                : 'border-[#D4A359]/25 bg-[#121620]'
          }`}
        >
          <div className="flex items-center justify-center gap-2">
            <span className="text-xl sm:text-2xl" aria-hidden="true">
              {currentPair.itemB.icon}
            </span>
            <h2 className="text-base font-black text-white sm:text-xl">
              {currentPair.itemB.title}
            </h2>
          </div>
          <p className="mt-1 line-clamp-1 text-xs font-medium text-slate-400">
            {currentPair.itemB.subtitle}
          </p>

          <p
            dir="ltr"
            data-testid="hl-value-b"
            className={`mt-2.5 text-2xl font-black tracking-tight tabular-nums sm:text-3xl ${
              revealStatus === 'correct'
                ? 'text-emerald-300'
                : revealStatus === 'wrong'
                  ? 'text-rose-300'
                  : 'text-slate-400'
            }`}
          >
            {isRevealed ? revealedValueFormatted : '؟؟؟'}
          </p>

          {isRevealed && (
            <p className="mt-1.5 text-[11px] font-semibold leading-snug text-slate-200 sm:text-xs">
              {currentPair.itemB.shortFact}
            </p>
          )}
        </article>
      </div>

      {/* Lower-Third Giant Thumb-Zone Controls */}
      <div className="shrink-0 space-y-2 pt-1">
        {canPick && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => resolveChoice('higher')}
                data-testid="hl-btn-higher"
                className="flex min-h-[78px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-emerald-400/65 bg-emerald-500/15 px-3 text-base font-black text-emerald-200 transition-transform active:scale-[0.97] hover:bg-emerald-500/25 sm:text-lg"
              >
                <span>{groupMeta.higherLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => resolveChoice('lower')}
                data-testid="hl-btn-lower"
                className="flex min-h-[78px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-rose-400/65 bg-rose-500/15 px-3 text-base font-black text-rose-200 transition-transform active:scale-[0.97] hover:bg-rose-500/25 sm:text-lg"
              >
                <span>{groupMeta.lowerLabel}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => resolveChoice('give_up')}
              data-testid="hl-btn-reveal"
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/12 bg-[#0E1117] px-4 text-xs font-bold text-slate-300 transition-colors hover:border-[#D4A359]/45 hover:text-[#F3D79B]"
            >
              <Flag className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isSyncedMode
                  ? 'لا أعرف • تمرير 🏳️'
                  : 'لا أعرف • اكشف الإجابة 🏳️'}
              </span>
            </button>
          </>
        )}

        {/* Synced Waiting Banner */}
        {isSyncedWaiting && (
          <div
            data-testid="hl-synced-waiting"
            className="animate-pop-in rounded-2xl border border-[#D4A359]/40 bg-[#0E1117] px-4 py-4 text-center text-sm font-extrabold text-[#F3D79B]"
          >
            {duelMode === 'BUZZ_RACE'
              ? 'تم قفل اختيارك — بانتظار محاولة خصمك ⚡'
              : `تم حفظ اختيارك — بانتظار خصمك (${toArabicDigits(secondsLeft)}ث)`}
          </div>
        )}

        {/* Synced Resolved Footer */}
        {isSyncedResolved && duelSyncState?.resolved && (
          <div
            data-testid="hl-synced-resolved"
            className="flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-[#0E1117] px-4 py-3 text-xs font-extrabold"
          >
            <span className={revealStatus === 'correct' ? 'text-emerald-300' : 'text-rose-300'}>
              {duelSyncState.resolved.winnerPlayerId === myPlayerId
                ? 'إجابة صحيحة وخطف النقاط! ⚡'
                : duelSyncState.resolved.winnerPlayerId
                  ? `سبقك ${duelSyncState.resolved.winnerName || 'خصمك'}!`
                  : 'انتهت المقارنة بلا فائز'}
            </span>
            {showFallbackAdvance ? (
              <button
                type="button"
                onClick={() => onDuelAdvanceRef.current?.(duelSyncState.resolved!.roundSeq)}
                data-testid="hl-synced-manual-next"
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#D4A359] px-4 text-xs font-black text-[#07080B]"
              >
                <span>التالي</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span className="text-slate-400">التالي تلقائياً...</span>
            )}
          </div>
        )}

        {/* Local Solo / INDEPENDENT Next Button */}
        {!isSyncedMode && answered && !finished && (
          <button
            type="button"
            onClick={handleNext}
            data-testid="hl-btn-next"
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#D4A359] px-6 text-base font-black text-[#07080B] transition-colors hover:bg-[#E2B870]"
          >
            <span>
              {isEndlessSolo && !answered.isCorrect
                ? 'عرض النتيجة'
                : !isEndlessSolo && idx + 1 >= fixedDeck.length
                  ? 'عرض النتيجة'
                  : 'التالي ➡️'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

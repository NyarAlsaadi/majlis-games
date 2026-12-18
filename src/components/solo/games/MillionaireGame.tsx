import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flag,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  Scissors,
  Timer,
  Trophy
} from 'lucide-react';
import {
  buildMillionaireRun,
  getMillionaireFiftyFiftyEliminated,
  getMillionaireSafeHaven,
  MILLIONAIRE_PRIZE_LADDER
} from '../../../engine/soloGamesLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import type { SoloGameComponentProps } from '../soloGameProps';

const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د'];

export function MillionaireGame({
  mode,
  matchSeed,
  selectedCategories,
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
  const categoriesKey = (selectedCategories ?? []).join(',');
  const stableCategories = useMemo(
    () => (categoriesKey ? categoriesKey.split(',') : undefined),
    [categoriesKey]
  );

  const run = useMemo(
    () => buildMillionaireRun(mulberry32(matchSeed), stableCategories),
    [matchSeed, stableCategories]
  );

  const isSyncedMode =
    mode === 'duel' &&
    (duelMode === 'BUZZ_RACE' || duelMode === 'SYNC_ROUND') &&
    Boolean(duelSyncState);

  const [qIndex, setQIndex] = useState(0);
  const [swappedThisIndex, setSwappedThisIndex] = useState<Record<number, boolean>>({});
  const [usedFifty, setUsedFifty] = useState(false);
  const [usedSwap, setUsedSwap] = useState(false);
  const [usedFloorLock, setUsedFloorLock] = useState(false);
  const [lockedFloor, setLockedFloor] = useState(0);
  const [eliminatedIndices, setEliminatedIndices] = useState<number[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [revealState, setRevealState] = useState<'idle' | 'locking' | 'revealed'>('idle');
  const [revealedByGiveUp, setRevealedByGiveUp] = useState(false);
  const [finishedInfo, setFinishedInfo] = useState<{
    outcome: 'million' | 'cashed_out' | 'wrong' | 'gave_up';
    finalPrize: number;
  } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [localSubmittedSeq, setLocalSubmittedSeq] = useState<number | null>(null);
  const [showFallbackAdvance, setShowFallbackAdvance] = useState(false);

  const startTimeRef = useRef<number>(duelStartedAt || Date.now());
  const reportedRef = useRef(false);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const submittedRoundGuardRef = useRef<number | null>(null);

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onSoloCompleteRef = useRef(onSoloComplete);
  onSoloCompleteRef.current = onSoloComplete;
  const onDuelSubmitRef = useRef(onDuelSubmit);
  onDuelSubmitRef.current = onDuelSubmit;
  const onDuelAdvanceRef = useRef(onDuelAdvanceRound);
  onDuelAdvanceRef.current = onDuelAdvanceRound;

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) clearTimeout(t);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    clearTimers();
    setQIndex(0);
    setSwappedThisIndex({});
    setUsedFifty(false);
    setUsedSwap(false);
    setUsedFloorLock(false);
    setLockedFloor(0);
    setEliminatedIndices([]);
    setSelectedIdx(null);
    setRevealState('idle');
    setRevealedByGiveUp(false);
    setFinishedInfo(null);
    setLocalSubmittedSeq(null);
    setShowFallbackAdvance(false);
    submittedRoundGuardRef.current = null;
    startTimeRef.current = duelStartedAt || Date.now();
    reportedRef.current = false;
    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearTimers, matchSeed, categoriesKey]);

  const syncRoundSeq = duelSyncState?.roundSeq ?? 0;
  const syncPhase = duelSyncState?.phase;

  useEffect(() => {
    if (!isSyncedMode) return;
    setEliminatedIndices([]);
    setSelectedIdx(null);
    setLocalSubmittedSeq(null);
    setShowFallbackAdvance(false);
    submittedRoundGuardRef.current = null;
  }, [isSyncedMode, syncRoundSeq]);

  const lastSoundRoundRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isSyncedMode || syncPhase !== 'round_resolved' || !duelSyncState?.resolved) return;
    if (lastSoundRoundRef.current === duelSyncState.resolved.roundSeq) return;
    lastSoundRoundRef.current = duelSyncState.resolved.roundSeq;
    if (duelSyncState.resolved.winnerPlayerId === myPlayerId) {
      soundFX.playSuccess();
    } else {
      soundFX.playBuzzer();
    }
  }, [duelSyncState?.resolved, isSyncedMode, myPlayerId, syncPhase]);

  useEffect(() => {
    if (!isSyncedMode || syncPhase !== 'round_resolved') {
      setShowFallbackAdvance(false);
      return;
    }
    const t = setTimeout(() => setShowFallbackAdvance(true), 2900);
    return () => clearTimeout(t);
  }, [isSyncedMode, syncPhase, syncRoundSeq]);

  useEffect(() => {
    if (!isSyncedMode || !duelSyncState?.roundEndsAt || syncPhase !== 'active') {
      setSecondsLeft(null);
      return;
    }
    const deadline = duelSyncState.roundEndsAt;
    const update = () => {
      setSecondsLeft(Math.max(0, Math.ceil((deadline - (Date.now() + clockOffsetMs)) / 1000)));
    };
    update();
    const id = setInterval(update, 200);
    return () => clearInterval(id);
  }, [clockOffsetMs, duelSyncState?.roundEndsAt, isSyncedMode, syncPhase, syncRoundSeq]);

  const effectiveIndex = isSyncedMode
    ? Math.min(syncRoundSeq, run.questions.length - 1)
    : qIndex;

  const baseQuestion = run.questions[effectiveIndex];
  const activeQuestion =
    !isSyncedMode && swappedThisIndex[qIndex]
      ? run.backups[baseQuestion.tier]
      : baseQuestion;

  const currentEarned = qIndex > 0 ? MILLIONAIRE_PRIZE_LADDER[qIndex - 1] : 0;
  const currentTargetPrize = MILLIONAIRE_PRIZE_LADDER[effectiveIndex] ?? MILLIONAIRE_PRIZE_LADDER[14];
  const guaranteedFloor = Math.max(getMillionaireSafeHaven(qIndex), lockedFloor);

  const finalizeRun = useCallback(
    (
      outcome: 'million' | 'cashed_out' | 'wrong' | 'gave_up',
      finalPrize: number,
      answeredCount: number
    ) => {
      setFinishedInfo({ outcome, finalPrize });
      const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        onSoloCompleteRef.current?.(finalPrize, answeredCount);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgressRef.current?.({
          stageLabel: `${finalPrize.toLocaleString('en-US')} نقطة`,
          score: finalPrize,
          finished: true,
          won: outcome === 'million',
          gaveUp: outcome === 'gave_up',
          tieValue: answeredCount,
          elapsedMs,
          detailText:
            outcome === 'million'
              ? 'وصل إلى المليون!'
              : outcome === 'cashed_out'
                ? `انسحب برصيد ${finalPrize.toLocaleString('en-US')}`
                : `رصيد الأمان ${finalPrize.toLocaleString('en-US')}`
        });
      }
    },
    [mode]
  );

  const mySyncedSubmitted = Boolean(
    isSyncedMode &&
      duelSyncState &&
      ((myPlayerId && duelSyncState.submittedPlayerIds.includes(myPlayerId)) ||
        localSubmittedSeq === syncRoundSeq)
  );

  const handleUseFifty = () => {
    if (usedFifty || (!isSyncedMode && revealState !== 'idle') || finishedInfo) return;
    if (isSyncedMode && (duelSyncState?.phase !== 'active' || mySyncedSubmitted)) return;
    const seed =
      (matchSeed ^ (effectiveIndex * 997 + (!isSyncedMode && swappedThisIndex[qIndex] ? 71 : 31))) >>>
      0;
    const toRemove = getMillionaireFiftyFiftyEliminated(activeQuestion, mulberry32(seed));
    setEliminatedIndices(toRemove);
    setUsedFifty(true);
    soundFX.playTick();
  };

  const handleUseSwap = () => {
    if (isSyncedMode) return; // Disabled in BUZZ_RACE / SYNC_ROUND so questions stay identical
    if (usedSwap || revealState !== 'idle' || finishedInfo) return;
    setUsedSwap(true);
    setSwappedThisIndex((prev) => ({ ...prev, [qIndex]: true }));
    setEliminatedIndices([]);
    soundFX.playReveal();
  };

  const handleLockFloor = () => {
    if (isSyncedMode || usedFloorLock || currentEarned <= 0 || revealState !== 'idle' || finishedInfo) {
      return;
    }
    setUsedFloorLock(true);
    setLockedFloor(currentEarned);
    soundFX.playSuccess();
  };

  const handleCashOut = () => {
    if (isSyncedMode || currentEarned <= 0 || revealState !== 'idle' || finishedInfo) return;
    soundFX.playReveal();
    finalizeRun('cashed_out', currentEarned, qIndex);
  };

  const handleRevealGiveUp = () => {
    if (isSyncedMode && duelSyncState) {
      if (
        duelSyncState.phase !== 'active' ||
        mySyncedSubmitted ||
        submittedRoundGuardRef.current === syncRoundSeq
      ) {
        return;
      }
      submittedRoundGuardRef.current = syncRoundSeq;
      setLocalSubmittedSeq(syncRoundSeq);
      soundFX.playBuzzer();
      onDuelSubmitRef.current?.({
        roundSeq: syncRoundSeq,
        answer: null,
        isCorrect: false,
        isPass: true,
        elapsedMs: Math.max(
          80,
          Date.now() + clockOffsetMs - duelSyncState.roundStartedAt
        )
      });
      return;
    }

    if (revealState !== 'idle' || finishedInfo) return;
    setRevealedByGiveUp(true);
    setRevealState('revealed');
    soundFX.playBuzzer();
    const t = setTimeout(() => {
      finalizeRun('gave_up', guaranteedFloor, qIndex);
    }, 1500);
    timersRef.current.push(t);
  };

  const handleOptionTap = (idx: number) => {
    if (eliminatedIndices.includes(idx) || finishedInfo) return;

    if (isSyncedMode && duelSyncState) {
      if (
        duelSyncState.phase !== 'active' ||
        mySyncedSubmitted ||
        submittedRoundGuardRef.current === syncRoundSeq
      ) {
        return;
      }
      submittedRoundGuardRef.current = syncRoundSeq;
      setSelectedIdx(idx);
      setLocalSubmittedSeq(syncRoundSeq);
      const isCorrect = idx === activeQuestion.correctIndex;
      if (isCorrect) soundFX.playTick();
      else soundFX.playBuzzer();
      onDuelSubmitRef.current?.({
        roundSeq: syncRoundSeq,
        answer: idx,
        isCorrect,
        isPass: false,
        elapsedMs: Math.max(
          80,
          Date.now() + clockOffsetMs - duelSyncState.roundStartedAt
        )
      });
      return;
    }

    if (revealState !== 'idle') return;
    setSelectedIdx(idx);
    setRevealState('locking');
    soundFX.playTick();

    const t1 = setTimeout(() => {
      setRevealState('revealed');
      const isCorrect = idx === activeQuestion.correctIndex;
      if (isCorrect) {
        soundFX.playSuccess();
        const wonPrize = MILLIONAIRE_PRIZE_LADDER[qIndex];
        const nextCount = qIndex + 1;
        if (mode === 'duel') {
          onProgressRef.current?.({
            stageLabel: `سؤال ${nextCount}/١٥`,
            score: wonPrize,
            finished: false,
            tieValue: nextCount
          });
        }
        const t2 = setTimeout(() => {
          if (nextCount >= MILLIONAIRE_PRIZE_LADDER.length) {
            finalizeRun('million', MILLIONAIRE_PRIZE_LADDER[14], 15);
          } else {
            setQIndex(nextCount);
            setSelectedIdx(null);
            setEliminatedIndices([]);
            setRevealState('idle');
          }
        }, 1000);
        timersRef.current.push(t2);
      } else {
        soundFX.playBuzzer();
        const t2 = setTimeout(() => {
          finalizeRun('wrong', guaranteedFloor, qIndex);
        }, 1250);
        timersRef.current.push(t2);
      }
    }, 520);
    timersRef.current.push(t1);
  };

  const isSyncedResolved =
    isSyncedMode && duelSyncState?.phase === 'round_resolved' && Boolean(duelSyncState.resolved);
  const isSyncedWaiting = isSyncedMode && duelSyncState?.phase === 'active' && mySyncedSubmitted;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3">
      {/* Top Prize Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-400">
        <span className="tabular-nums">
          السؤال <strong className="text-amber-400">{effectiveIndex + 1} / ١٥</strong> ·{' '}
          {activeQuestion.category}
        </span>
        <div className="flex items-center gap-3">
          {secondsLeft !== null && duelSyncState?.phase === 'active' && (
            <span
              className={`flex items-center gap-1 tabular-nums ${
                secondsLeft <= 6 ? 'text-rose-400 animate-pulse' : 'text-sky-300'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {secondsLeft}ث
            </span>
          )}
          <span className="tabular-nums">
            الهدف:{' '}
            <strong className="text-emerald-400">
              {currentTargetPrize.toLocaleString('en-US')}
            </strong>
            {!isSyncedMode && guaranteedFloor > 0 && (
              <span className="text-amber-300">
                {' · '}مضمون: {guaranteedFloor.toLocaleString('en-US')}
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Compact Ladder Bar */}
      <div dir="ltr" className="grid grid-cols-15 gap-1">
        {MILLIONAIRE_PRIZE_LADDER.map((amt, i) => {
          const isSafe = i === 4 || i === 9 || i === 14;
          const passed = i < effectiveIndex;
          const active = i === effectiveIndex && !finishedInfo;
          return (
            <div
              key={amt}
              title={amt.toLocaleString('en-US')}
              className={`h-2 rounded-full transition-colors ${
                active
                  ? 'bg-amber-400'
                  : passed
                    ? 'bg-emerald-500'
                    : isSafe
                      ? 'bg-sky-500/70'
                      : 'bg-slate-800'
              }`}
            />
          );
        })}
      </div>

      {/* Lifelines */}
      {!finishedInfo && (
        <div className="space-y-1">
          <div className={`grid gap-2 ${isSyncedMode ? 'grid-cols-2' : 'grid-cols-4'}`}>
            <button
              type="button"
              disabled={
                usedFifty ||
                (isSyncedMode ? duelSyncState?.phase !== 'active' || mySyncedSubmitted : revealState !== 'idle')
              }
              onClick={handleUseFifty}
              className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2 text-xs font-bold text-slate-100 hover:border-amber-400 disabled:opacity-40"
            >
              <Scissors className="h-3.5 w-3.5 text-amber-400" />
              <span>٥٠:٥٠</span>
            </button>
            <button
              type="button"
              disabled={isSyncedMode || usedSwap || revealState !== 'idle'}
              onClick={handleUseSwap}
              className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2 text-xs font-bold text-slate-100 hover:border-sky-400 disabled:opacity-40"
            >
              <RefreshCw className="h-3.5 w-3.5 text-sky-400" />
              <span>تبديل</span>
            </button>
            {!isSyncedMode && (
              <>
                <button
                  type="button"
                  disabled={usedFloorLock || currentEarned <= 0 || revealState !== 'idle'}
                  onClick={handleLockFloor}
                  className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2 text-xs font-bold text-slate-100 hover:border-emerald-400 disabled:opacity-40"
                >
                  <Lock className="h-3.5 w-3.5 text-emerald-400" />
                  <span>تثبيت</span>
                </button>
                <button
                  type="button"
                  disabled={currentEarned <= 0 || revealState !== 'idle'}
                  onClick={handleCashOut}
                  className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2 text-xs font-bold text-amber-300 hover:border-amber-400 disabled:opacity-40"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>انسحاب</span>
                </button>
              </>
            )}
          </div>
          {isSyncedMode && (
            <p className="text-center text-[11px] font-semibold text-slate-400">
              في هذا النمط الأسئلة متطابقة للطرفين — التبديل معطّل وتتوفر ٥٠:٥٠ محلياً
            </p>
          )}
        </div>
      )}

      {/* Metallic Gold & Indigo Quiz-Stage Question Card */}
      <div className="rounded-3xl border border-[#D4A359]/45 bg-gradient-to-b from-[#161B30] to-[#0E1117] p-4 text-center shadow-[inset_0_1px_0_rgba(212,163,89,0.3),0_12px_28px_-14px_rgba(0,0,0,0.85)] sm:p-6">
        <p className="text-base font-extrabold leading-relaxed text-white sm:text-xl">
          {activeQuestion.question}
        </p>
      </div>

      {/* 4 Metallic Quiz-Stage Option Pills */}
      <div className="grid gap-2 sm:grid-cols-2">
        {activeQuestion.options.map((opt, idx) => {
          const isEliminated = eliminatedIndices.includes(idx);
          const isSelected = selectedIdx === idx;
          const isCorrect = idx === activeQuestion.correctIndex;
          const showResolvedHighlight = isSyncedResolved || (!isSyncedMode && revealState === 'revealed');

          let btnStyle =
            'border-indigo-400/30 bg-gradient-to-b from-[#151A2E] to-[#0D101B] text-slate-100 shadow-[inset_0_1px_0_rgba(212,163,89,0.16)] hover:border-[#D4A359]/75';
          if (isEliminated) {
            btnStyle = 'border-slate-900 bg-slate-950 text-slate-700 opacity-30';
          } else if (
            (!isSyncedMode && revealState === 'locking' && isSelected) ||
            (isSyncedWaiting && isSelected)
          ) {
            btnStyle = 'border-amber-400 bg-amber-500 text-slate-950';
          } else if (showResolvedHighlight) {
            if (isCorrect) {
              btnStyle = 'border-emerald-400 bg-emerald-600 text-white';
            } else if (isSelected) {
              btnStyle = 'border-rose-400 bg-rose-600 text-white';
            }
          }

          const disabled =
            isEliminated ||
            Boolean(finishedInfo) ||
            (isSyncedMode ? duelSyncState?.phase !== 'active' || mySyncedSubmitted : revealState !== 'idle');

          return (
            <button
              key={idx}
              type="button"
              disabled={disabled}
              onClick={() => handleOptionTap(idx)}
              className={`flex min-h-[50px] items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-right text-sm font-bold transition-transform active:scale-[0.98] sm:text-base ${btnStyle}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#D4A359]/40 bg-[#07080B]/80 text-xs font-extrabold text-[#E9C686]">
                {OPTION_LETTERS[idx]}
              </span>
              <span className="flex-1">{opt}</span>
            </button>
          );
        })}
      </div>

      {/* Always-Visible 1-Tap Reveal / Pass Button */}
      {!finishedInfo &&
        ((isSyncedMode && duelSyncState?.phase === 'active' && !mySyncedSubmitted) ||
          (!isSyncedMode && revealState === 'idle')) && (
          <button
            type="button"
            onClick={handleRevealGiveUp}
            data-testid="millionaire-reveal-btn"
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950 px-4 text-xs font-bold text-rose-300/90 transition-colors hover:border-rose-500/50 hover:text-rose-200"
          >
            <Flag className="h-3.5 w-3.5 shrink-0" />
            <span>
              {isSyncedMode
                ? 'لا أعرف • تمرير الجولة 🏳️'
                : 'لا أعرف • اكشف الإجابة 🏳️'}
            </span>
          </button>
        )}

      {/* Synced Waiting Banner */}
      {isSyncedWaiting && (
        <div
          data-testid="synced-waiting-banner"
          className="animate-pop-in rounded-2xl border border-sky-500/40 bg-sky-500/12 p-3.5 text-center text-xs font-extrabold text-sky-200 sm:text-sm"
        >
          {duelMode === 'BUZZ_RACE'
            ? 'تم قفل اختيارك — بانتظار محاولة منافسك ⚡'
            : 'تم تسجيل إجابتك — بانتظار خصمك أو انتهاء الوقت ⏱️'}
        </div>
      )}

      {/* Synced Resolved Banner */}
      {isSyncedResolved && duelSyncState?.resolved && (
        <div
          data-testid="synced-resolved-card"
          className="animate-pop-in rounded-2xl border border-amber-500/40 bg-slate-900/90 p-3.5 text-center"
        >
          <p className="text-sm font-extrabold text-white">
            {duelSyncState.resolved.winnerPlayerId === myPlayerId
              ? `إجابة صحيحة! خطفت النقاط ⚡`
              : duelSyncState.resolved.winnerPlayerId
                ? `فاز ${duelSyncState.resolved.winnerName || 'منافسك'} بالجولة! الصواب: ${duelSyncState.resolved.correctAnswer}`
                : `الإجابة الصحيحة: ${duelSyncState.resolved.correctAnswer}`}
          </p>
          <div className="mt-2 flex items-center justify-center">
            {showFallbackAdvance ? (
              <button
                type="button"
                onClick={() => onDuelAdvanceRef.current?.(duelSyncState.resolved!.roundSeq)}
                data-testid="synced-manual-next-btn"
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-5 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
              >
                <span>التالي</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <span className="text-xs font-bold text-slate-300">
                جاري الانتقال تلقائياً للسؤال التالي...
              </span>
            )}
          </div>
        </div>
      )}

      {finishedInfo && !isSyncedMode && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center">
          <div className="mb-1 flex items-center justify-center gap-2 text-amber-400">
            <Trophy className="h-5 w-5" />
            <span className="text-base font-extrabold">
              {finishedInfo.outcome === 'million'
                ? 'مبارك! ربحت المليون نقطة!'
                : finishedInfo.outcome === 'cashed_out'
                  ? `انسحبت بذكاء! رصيدك: ${finishedInfo.finalPrize.toLocaleString('en-US')}`
                  : revealedByGiveUp
                    ? `الإجابة الصحيحة: ${activeQuestion.options[activeQuestion.correctIndex]} · المضمون: ${finishedInfo.finalPrize.toLocaleString('en-US')}`
                    : `انتهت المحاولة — رصيد الأمان المضمون: ${finishedInfo.finalPrize.toLocaleString('en-US')}`}
            </span>
          </div>
          {mode === 'solo' && onRestartSolo && (
            <button
              type="button"
              onClick={onRestartSolo}
              className="mt-4 inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-bold text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              <span>محاولة جديدة</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

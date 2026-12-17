import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, LogOut, RefreshCw, RotateCcw, Scissors, Trophy } from 'lucide-react';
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
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const run = useMemo(
    () => buildMillionaireRun(mulberry32(matchSeed), selectedCategories),
    [matchSeed, selectedCategories]
  );

  const [qIndex, setQIndex] = useState(0);
  const [swappedThisIndex, setSwappedThisIndex] = useState<Record<number, boolean>>({});
  const [usedFifty, setUsedFifty] = useState(false);
  const [usedSwap, setUsedSwap] = useState(false);
  const [usedFloorLock, setUsedFloorLock] = useState(false);
  const [lockedFloor, setLockedFloor] = useState(0);
  const [eliminatedIndices, setEliminatedIndices] = useState<number[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [revealState, setRevealState] = useState<'idle' | 'locking' | 'revealed'>('idle');
  const [finishedInfo, setFinishedInfo] = useState<{
    outcome: 'million' | 'cashed_out' | 'wrong';
    finalPrize: number;
  } | null>(null);

  const startTimeRef = useRef<number>(duelStartedAt || Date.now());
  const reportedRef = useRef(false);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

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
    setFinishedInfo(null);
    startTimeRef.current = duelStartedAt || Date.now();
    reportedRef.current = false;
    return () => clearTimers();
  }, [clearTimers, duelStartedAt, matchSeed, selectedCategories]);

  const baseQuestion = run.questions[qIndex];
  const activeQuestion = swappedThisIndex[qIndex]
    ? run.backups[baseQuestion.tier]
    : baseQuestion;

  const currentEarned = qIndex > 0 ? MILLIONAIRE_PRIZE_LADDER[qIndex - 1] : 0;
  const currentTargetPrize = MILLIONAIRE_PRIZE_LADDER[qIndex] ?? MILLIONAIRE_PRIZE_LADDER[14];
  const guaranteedFloor = Math.max(getMillionaireSafeHaven(qIndex), lockedFloor);

  const finalizeRun = useCallback(
    (outcome: 'million' | 'cashed_out' | 'wrong', finalPrize: number, answeredCount: number) => {
      setFinishedInfo({ outcome, finalPrize });
      const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        onSoloComplete?.(finalPrize, answeredCount);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgress?.({
          stageLabel: `${finalPrize.toLocaleString('en-US')} نقطة`,
          score: finalPrize,
          finished: true,
          won: outcome === 'million',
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
    [mode, onProgress, onSoloComplete]
  );

  const handleUseFifty = () => {
    if (usedFifty || revealState !== 'idle' || finishedInfo) return;
    const seed = (matchSeed ^ (qIndex * 997 + (swappedThisIndex[qIndex] ? 71 : 31))) >>> 0;
    const toRemove = getMillionaireFiftyFiftyEliminated(activeQuestion, mulberry32(seed));
    setEliminatedIndices(toRemove);
    setUsedFifty(true);
    soundFX.playTick();
  };

  const handleUseSwap = () => {
    if (usedSwap || revealState !== 'idle' || finishedInfo) return;
    setUsedSwap(true);
    setSwappedThisIndex((prev) => ({ ...prev, [qIndex]: true }));
    setEliminatedIndices([]);
    soundFX.playReveal();
  };

  const handleLockFloor = () => {
    if (usedFloorLock || currentEarned <= 0 || revealState !== 'idle' || finishedInfo) return;
    setUsedFloorLock(true);
    setLockedFloor(currentEarned);
    soundFX.playSuccess();
  };

  const handleCashOut = () => {
    if (currentEarned <= 0 || revealState !== 'idle' || finishedInfo) return;
    soundFX.playReveal();
    finalizeRun('cashed_out', currentEarned, qIndex);
  };

  const handleOptionTap = (idx: number) => {
    if (revealState !== 'idle' || finishedInfo || eliminatedIndices.includes(idx)) return;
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
          onProgress?.({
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

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4">
      {/* Top Prize Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-400">
        <span className="tabular-nums">
          السؤال <strong className="text-amber-400">{qIndex + 1} / ١٥</strong> · {activeQuestion.category}
        </span>
        <span className="tabular-nums">
          الهدف:{' '}
          <strong className="text-emerald-400">{currentTargetPrize.toLocaleString('en-US')}</strong>
          {guaranteedFloor > 0 && (
            <span className="text-amber-300">
              {' · '}مضمون: {guaranteedFloor.toLocaleString('en-US')}
            </span>
          )}
        </span>
      </div>

      {/* Compact Ladder Bar */}
      <div dir="ltr" className="grid grid-cols-15 gap-1">
        {MILLIONAIRE_PRIZE_LADDER.map((amt, i) => {
          const isSafe = i === 4 || i === 9 || i === 14;
          const passed = i < qIndex;
          const active = i === qIndex && !finishedInfo;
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
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            disabled={usedFifty || revealState !== 'idle'}
            onClick={handleUseFifty}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2 text-xs font-bold text-slate-100 hover:border-amber-400 disabled:opacity-40"
          >
            <Scissors className="h-3.5 w-3.5 text-amber-400" />
            <span>٥٠:٥٠</span>
          </button>
          <button
            type="button"
            disabled={usedSwap || revealState !== 'idle'}
            onClick={handleUseSwap}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2 text-xs font-bold text-slate-100 hover:border-sky-400 disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5 text-sky-400" />
            <span>تبديل</span>
          </button>
          <button
            type="button"
            disabled={usedFloorLock || currentEarned <= 0 || revealState !== 'idle'}
            onClick={handleLockFloor}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2 text-xs font-bold text-slate-100 hover:border-emerald-400 disabled:opacity-40"
          >
            <Lock className="h-3.5 w-3.5 text-emerald-400" />
            <span>تثبيت</span>
          </button>
          <button
            type="button"
            disabled={currentEarned <= 0 || revealState !== 'idle'}
            onClick={handleCashOut}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2 text-xs font-bold text-amber-300 hover:border-amber-400 disabled:opacity-40"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>انسحاب</span>
          </button>
        </div>
      )}

      {/* Metallic Gold & Indigo Quiz-Stage Question Card */}
      <div className="rounded-3xl border border-[#D4A359]/45 bg-gradient-to-b from-[#161B30] to-[#0E1117] p-5 text-center shadow-[inset_0_1px_0_rgba(212,163,89,0.3),0_12px_28px_-14px_rgba(0,0,0,0.85)] sm:p-6">
        <p className="text-lg font-extrabold leading-relaxed text-white sm:text-xl">
          {activeQuestion.question}
        </p>
      </div>

      {/* 4 Metallic Quiz-Stage Option Pills */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {activeQuestion.options.map((opt, idx) => {
          const isEliminated = eliminatedIndices.includes(idx);
          const isSelected = selectedIdx === idx;
          const isCorrect = idx === activeQuestion.correctIndex;

          let btnStyle =
            'border-indigo-400/30 bg-gradient-to-b from-[#151A2E] to-[#0D101B] text-slate-100 shadow-[inset_0_1px_0_rgba(212,163,89,0.16)] hover:border-[#D4A359]/75';
          if (isEliminated) {
            btnStyle = 'border-slate-900 bg-slate-950 text-slate-700 opacity-30';
          } else if (revealState === 'locking' && isSelected) {
            btnStyle = 'border-amber-400 bg-amber-500 text-slate-950';
          } else if (revealState === 'revealed') {
            if (isCorrect) {
              btnStyle = 'border-emerald-400 bg-emerald-600 text-white';
            } else if (isSelected) {
              btnStyle = 'border-rose-400 bg-rose-600 text-white';
            }
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={isEliminated || revealState !== 'idle' || Boolean(finishedInfo)}
              onClick={() => handleOptionTap(idx)}
              className={`flex min-h-[54px] items-center gap-3 rounded-2xl border-2 px-4 py-3 text-right text-base font-bold transition-transform active:scale-[0.98] ${btnStyle}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#D4A359]/40 bg-[#07080B]/80 text-xs font-extrabold text-[#E9C686]">
                {OPTION_LETTERS[idx]}
              </span>
              <span className="flex-1">{opt}</span>
            </button>
          );
        })}
      </div>

      {finishedInfo && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center">
          <div className="mb-1 flex items-center justify-center gap-2 text-amber-400">
            <Trophy className="h-5 w-5" />
            <span className="text-base font-extrabold">
              {finishedInfo.outcome === 'million'
                ? 'مبارك! ربحت المليون نقطة!'
                : finishedInfo.outcome === 'cashed_out'
                  ? `انسحبت بذكاء! رصيدك: ${finishedInfo.finalPrize.toLocaleString('en-US')}`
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

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Flag, Heart, RotateCcw } from 'lucide-react';
import {
  CHIMP_MAX_LEVEL,
  CHIMP_MIN_LEVEL,
  CHIMP_PREVIEW_TIMEOUT_MS,
  CHIMP_TOTAL_CELLS,
  generateChimpTiles
} from '../../../engine/soloGamesLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import type { SoloGameComponentProps } from '../soloGameProps';

export function ChimpTestGame({
  mode,
  matchSeed,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const initialLives = mode === 'duel' ? 2 : 3;
  const [level, setLevel] = useState(CHIMP_MIN_LEVEL);
  const [roundNonce, setRoundNonce] = useState(0);
  const [lives, setLives] = useState(initialLives);
  const [bestCleared, setBestCleared] = useState(0);
  const [numbersHidden, setNumbersHidden] = useState(false);
  const [nextExpected, setNextExpected] = useState(1);
  const [clearedValues, setClearedValues] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<'idle' | 'hit' | 'miss' | 'finished'>('idle');
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onSoloCompleteRef = useRef(onSoloComplete);
  onSoloCompleteRef.current = onSoloComplete;

  const reportedRef = useRef(false);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearScheduledTimers = useCallback(() => {
    for (const t of timersRef.current) clearTimeout(t);
    timersRef.current = [];
  }, []);

  const tiles = useMemo(() => {
    const levelSeed = (matchSeed ^ (level * 7919 + roundNonce * 104729)) >>> 0;
    return generateChimpTiles(level, mulberry32(levelSeed));
  }, [level, matchSeed, roundNonce]);

  const tileByCell = useMemo(() => {
    const map = new Map<number, number>();
    for (const t of tiles) map.set(t.cellIndex, t.value);
    return map;
  }, [tiles]);

  useEffect(() => {
    clearScheduledTimers();
    setLevel(CHIMP_MIN_LEVEL);
    setRoundNonce(0);
    setLives(initialLives);
    setBestCleared(0);
    setNumbersHidden(false);
    setNextExpected(1);
    setClearedValues([]);
    setFeedback('idle');
    setConfirmGiveUp(false);
    setGaveUp(false);
    reportedRef.current = false;
    return () => clearScheduledTimers();
  }, [clearScheduledTimers, initialLives, matchSeed]);

  useEffect(() => {
    if (!confirmGiveUp) return;
    const t = setTimeout(() => setConfirmGiveUp(false), 4500);
    return () => clearTimeout(t);
  }, [confirmGiveUp]);

  // Anti-cheat 3.0s hard visibility cap on current round
  useEffect(() => {
    if (feedback !== 'idle' || numbersHidden) return;
    const timer = setTimeout(() => {
      setNumbersHidden(true);
    }, CHIMP_PREVIEW_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [feedback, level, numbersHidden, roundNonce]);

  const finalizeGame = useCallback(
    (finalBest: number, finalLives: number, didGiveUp = false) => {
      clearScheduledTimers();
      setFeedback('finished');
      setConfirmGiveUp(false);
      setGaveUp(didGiveUp);
      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        onSoloCompleteRef.current?.(finalBest, finalBest);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgressRef.current?.({
          stageLabel: didGiveUp ? 'انسحب 🏳️' : `المستوى ${finalBest}`,
          score: finalBest,
          finished: true,
          won: !didGiveUp && finalBest >= CHIMP_MAX_LEVEL,
          gaveUp: didGiveUp,
          tieValue: finalLives
        });
      }
    },
    [clearScheduledTimers, mode]
  );

  const handleGiveUpOrEnd = () => {
    if (feedback === 'finished') return;
    if (mode === 'duel' && !confirmGiveUp) {
      setConfirmGiveUp(true);
      return;
    }
    soundFX.playBuzzer();
    finalizeGame(bestCleared, 0, mode === 'duel');
  };

  const handleCellTap = (cellIdx: number) => {
    if (feedback !== 'idle') return;
    const val = tileByCell.get(cellIdx);
    if (!val || clearedValues.includes(val)) return;

    if (val === nextExpected) {
      if (val === 1) {
        setNumbersHidden(true);
      }
      const nextCleared = [...clearedValues, val];
      setClearedValues(nextCleared);
      soundFX.playTick();

      if (val === level) {
        const nextBest = Math.max(bestCleared, level);
        setBestCleared(nextBest);
        soundFX.playSuccess();

        if (mode === 'duel') {
          onProgressRef.current?.({
            stageLabel: `أتمّ ${level} أرقام`,
            score: nextBest,
            finished: false,
            tieValue: lives
          });
        }

        if (level >= CHIMP_MAX_LEVEL) {
          finalizeGame(nextBest, lives, false);
          return;
        }
        setFeedback('hit');
        const t = setTimeout(() => {
          setLevel((lv) => lv + 1);
          setRoundNonce((n) => n + 1);
          setNextExpected(1);
          setClearedValues([]);
          setNumbersHidden(false);
          setFeedback('idle');
        }, 650);
        timersRef.current.push(t);
      } else {
        setNextExpected(val + 1);
      }
    } else {
      // Mistake
      const nextLives = lives - 1;
      setLives(nextLives);
      setNumbersHidden(false);
      soundFX.playBuzzer();

      if (nextLives <= 0) {
        finalizeGame(bestCleared, 0, false);
      } else {
        setFeedback('miss');
        const t = setTimeout(() => {
          setRoundNonce((n) => n + 1);
          setNextExpected(1);
          setClearedValues([]);
          setNumbersHidden(false);
          setFeedback('idle');
        }, 900);
        timersRef.current.push(t);
      }
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 min-h-0 flex-col items-center justify-center gap-3.5">
      <div className="flex w-full items-center justify-between text-xs font-bold text-slate-400">
        <span className="tabular-nums">
          المستوى: <strong className="text-violet-400">{level} أرقام</strong> · أفضل: {bestCleared}
        </span>
        <span className="flex items-center gap-1 text-rose-400 tabular-nums">
          <Heart className="h-3.5 w-3.5 fill-current" />
          <span>{lives} فرص</span>
        </span>
      </div>

      <div className="flex w-full items-center justify-center gap-1.5 text-xs font-bold text-slate-300">
        <Eye className="h-4 w-4 text-amber-400" />
        <span>
          {numbersHidden
            ? `اضغط المربعات بالترتيب (${nextExpected}..${level})`
            : 'تختفي الأرقام بعد الضغط على ١ أو بعد ٣ ثوانٍ'}
        </span>
      </div>

      {/* 5x8 High-Contrast Grid (>= 44px touch cells on mobile) */}
      <div
        dir="ltr"
        className="grid w-full grid-cols-8 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/90 p-2.5 select-none"
      >
        {Array.from({ length: CHIMP_TOTAL_CELLS }).map((_, idx) => {
          const val = tileByCell.get(idx);
          const isCleared = val !== undefined && clearedValues.includes(val);
          const hasTile = val !== undefined && !isCleared;

          return (
            <button
              key={idx}
              type="button"
              disabled={!hasTile || feedback !== 'idle'}
              onClick={() => handleCellTap(idx)}
              className={`flex min-h-[44px] w-full items-center justify-center rounded-xl border text-base font-extrabold transition-all active:scale-95 ${
                hasTile
                  ? numbersHidden
                    ? 'border-slate-500 bg-slate-200 text-transparent'
                    : 'border-violet-400 bg-violet-600 text-white'
                  : 'border-transparent bg-slate-950/50 text-transparent pointer-events-none'
              }`}
            >
              {hasTile ? (numbersHidden ? '•' : val) : ''}
            </button>
          );
        })}
      </div>

      {feedback !== 'finished' ? (
        <button
          type="button"
          onClick={handleGiveUpOrEnd}
          data-testid="chimp-giveup-btn"
          className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-4 text-xs font-extrabold transition-colors ${
            confirmGiveUp
              ? 'border-rose-400 bg-rose-500 text-white'
              : 'border-slate-700 bg-slate-900/80 text-rose-300/90 hover:border-rose-500/60 hover:text-rose-200'
          }`}
        >
          <Flag className="h-3.5 w-3.5" />
          <span>
            {mode === 'duel'
              ? confirmGiveUp
                ? 'اضغط للتأكيد والانسحاب'
                : 'انسحاب 🏳️'
              : 'إنهاء وعرض النتيجة'}
          </span>
        </button>
      ) : (
        <div className="w-full rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center">
          <p className="text-base font-extrabold text-violet-300">
            {gaveUp
              ? `انسحبت — أعلى مستوى اجتزته: ${bestCleared} أرقام`
              : bestCleared >= CHIMP_MAX_LEVEL
                ? 'ذاكرة خارقة! أكملت أعلى مستوى (١٢ رقماً)!'
                : `أحسنت! أعلى مستوى اجتزته: ${bestCleared} أرقام`}
          </p>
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

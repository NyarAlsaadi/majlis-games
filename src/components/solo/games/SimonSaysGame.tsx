import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flag, RotateCcw, Volume2 } from 'lucide-react';
import {
  generateSimonSequence,
  getSimonTempoMs,
  SIMON_PADS
} from '../../../engine/soloGamesLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import type { SoloGameComponentProps } from '../soloGameProps';

const MAX_SEQUENCE_BUFFER = 50;

export function SimonSaysGame({
  mode,
  matchSeed,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const sequence = useMemo(
    () => generateSimonSequence(MAX_SEQUENCE_BUFFER, mulberry32(matchSeed)),
    [matchSeed]
  );

  const [round, setRound] = useState(1);
  const [stepIndex, setStepIndex] = useState(0);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [isPlayingSeq, setIsPlayingSeq] = useState(true);
  const [bestCleared, setBestCleared] = useState(0);
  const [finished, setFinished] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onSoloCompleteRef = useRef(onSoloComplete);
  onSoloCompleteRef.current = onSoloComplete;

  const playbackTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const reportedRef = useRef(false);

  const clearPlaybackTimers = useCallback(() => {
    for (const t of playbackTimersRef.current) clearTimeout(t);
    playbackTimersRef.current = [];
  }, []);

  const playSequence = useCallback(
    (targetLen: number) => {
      clearPlaybackTimers();
      setIsPlayingSeq(true);
      setActivePad(null);
      const { stepMs, gapMs } = getSimonTempoMs(targetLen);

      let cursor = 360;
      for (let i = 0; i < targetLen; i++) {
        const padIdx = sequence[i];
        const tOn = setTimeout(() => {
          setActivePad(padIdx);
          soundFX.playSimonTone(SIMON_PADS[padIdx].freq, stepMs * 0.72);
        }, cursor);
        const tOff = setTimeout(() => {
          setActivePad(null);
        }, cursor + stepMs);
        playbackTimersRef.current.push(tOn, tOff);
        cursor += stepMs + gapMs;
      }

      const tDone = setTimeout(() => {
        setIsPlayingSeq(false);
        setStepIndex(0);
      }, cursor);
      playbackTimersRef.current.push(tDone);
    },
    [clearPlaybackTimers, sequence]
  );

  useEffect(() => {
    setRound(1);
    setStepIndex(0);
    setBestCleared(0);
    setFinished(false);
    setGaveUp(false);
    setConfirmGiveUp(false);
    reportedRef.current = false;
    playSequence(1);
    return () => clearPlaybackTimers();
  }, [clearPlaybackTimers, matchSeed, playSequence]);

  useEffect(() => {
    if (!confirmGiveUp) return;
    const t = setTimeout(() => setConfirmGiveUp(false), 4500);
    return () => clearTimeout(t);
  }, [confirmGiveUp]);

  const handleGiveUpOrEnd = () => {
    if (finished) return;
    if (mode === 'duel' && !confirmGiveUp) {
      setConfirmGiveUp(true);
      return;
    }
    clearPlaybackTimers();
    setActivePad(null);
    setIsPlayingSeq(false);
    setConfirmGiveUp(false);
    setGaveUp(mode === 'duel');
    setFinished(true);
    soundFX.playBuzzer();
    if (mode === 'solo' && !reportedRef.current) {
      reportedRef.current = true;
      onSoloCompleteRef.current?.(bestCleared, bestCleared);
    } else if (mode === 'duel' && !reportedRef.current) {
      reportedRef.current = true;
      onProgressRef.current?.({
        stageLabel: 'انسحب 🏳️',
        score: bestCleared,
        finished: true,
        won: false,
        gaveUp: true,
        detailText: `انسحب عند سلسلة ${bestCleared}`
      });
    }
  };

  const handlePadTap = (padId: number) => {
    if (isPlayingSeq || finished) return;
    setActivePad(padId);
    soundFX.playSimonTone(SIMON_PADS[padId].freq, 220);
    const tTap = setTimeout(() => setActivePad((p) => (p === padId ? null : p)), 180);
    playbackTimersRef.current.push(tTap);

    const expected = sequence[stepIndex];
    if (padId !== expected) {
      clearPlaybackTimers();
      soundFX.playBuzzer();
      setFinished(true);
      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        onSoloCompleteRef.current?.(bestCleared, bestCleared);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgressRef.current?.({
          stageLabel: `سلسلة ${bestCleared}`,
          score: bestCleared,
          finished: true,
          won: false,
          gaveUp: false,
          detailText: `أتم تسلسلاً من ${bestCleared} إشارات`
        });
      }
      return;
    }

    const nextStep = stepIndex + 1;
    if (nextStep >= round) {
      const nextBest = round;
      setBestCleared(nextBest);
      if (mode === 'duel') {
        onProgressRef.current?.({
          stageLabel: `أتمّ ${nextBest}`,
          score: nextBest,
          finished: false
        });
      }
      if (round >= MAX_SEQUENCE_BUFFER) {
        clearPlaybackTimers();
        setFinished(true);
        if (mode === 'solo' && !reportedRef.current) {
          reportedRef.current = true;
          onSoloCompleteRef.current?.(nextBest, nextBest);
        } else if (mode === 'duel' && !reportedRef.current) {
          reportedRef.current = true;
          onProgressRef.current?.({
            stageLabel: `أتمّ ${nextBest}`,
            score: nextBest,
            finished: true,
            won: true,
            gaveUp: false
          });
        }
        return;
      }
      const nextRound = round + 1;
      setRound(nextRound);
      playSequence(nextRound);
    } else {
      setStepIndex(nextStep);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 min-h-0 flex-col items-center justify-center gap-3.5">
      <div className="flex w-full items-center justify-between text-xs font-bold text-slate-400">
        <span className="tabular-nums">
          الجولة الحالية: <strong className="text-cyan-400">{round}</strong>
        </span>
        <span className="tabular-nums">
          أطول سلسلة: <strong className="text-slate-200">{bestCleared}</strong>
        </span>
      </div>

      <div
        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold ${
          finished
            ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
            : isPlayingSeq
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
        }`}
      >
        <Volume2 className="h-4 w-4 shrink-0" />
        <span>
          {finished
            ? gaveUp
              ? 'تم تسجيل الانسحاب'
              : 'انتهى التسلسل عند أول خطأ'
            : isPlayingSeq
              ? 'شاهد واستمع للتسلسل... (الإدخال مقفل)'
              : `دورك الآن! كرر الإشارات (${stepIndex}/${round})`}
        </span>
      </div>

      {/* 4 Glowing Simon Pads */}
      <div className="grid w-full max-w-[310px] grid-cols-2 gap-3 select-none">
        {SIMON_PADS.map((pad) => {
          const isLit = activePad === pad.id;
          return (
            <button
              key={pad.id}
              type="button"
              disabled={isPlayingSeq || finished}
              onClick={() => handlePadTap(pad.id)}
              className={`flex aspect-square items-center justify-center rounded-2xl border-2 text-lg font-extrabold transition-all active:scale-95 ${
                isLit
                  ? `${pad.activeBg} border-white text-slate-950 scale-[1.03] shadow-lg`
                  : `${pad.baseBg} text-white hover:brightness-110 disabled:cursor-not-allowed`
              }`}
            >
              {pad.label}
            </button>
          );
        })}
      </div>

      {!finished ? (
        <button
          type="button"
          onClick={handleGiveUpOrEnd}
          data-testid="simon-giveup-btn"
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
          <p className="text-base font-extrabold text-cyan-300">
            سجلت سلسلة من {bestCleared} إشارات متتالية!
          </p>
          {mode === 'solo' && onRestartSolo && (
            <button
              type="button"
              onClick={onRestartSolo}
              className="mt-4 inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-bold text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              <span>سلسلة جديدة</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

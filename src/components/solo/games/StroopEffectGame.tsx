import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Flame, RotateCcw, Timer } from 'lucide-react';
import {
  generateStroopDeck,
  STROOP_COLORS,
  STROOP_CORRECT_POINTS,
  STROOP_DUEL_DURATION_SEC,
  STROOP_PENALTY_COOLDOWN_MS,
  STROOP_WRONG_PENALTY,
  type StroopColorId
} from '../../../engine/soloGamesLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import type { SoloGameComponentProps } from '../soloGameProps';

export function StroopEffectGame({
  mode,
  matchSeed,
  duelStartedAt,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const deck = useMemo(
    () => generateStroopDeck(220, mulberry32(matchSeed)),
    [matchSeed]
  );

  const [cardIdx, setCardIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(STROOP_DUEL_DURATION_SEC);
  const [cooldown, setCooldown] = useState(false);
  const [finished, setFinished] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);

  const duelStartedAtRef = useRef(duelStartedAt);
  duelStartedAtRef.current = duelStartedAt;
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onSoloCompleteRef = useRef(onSoloComplete);
  onSoloCompleteRef.current = onSoloComplete;

  const scoreRef = useRef(0);
  const bestStreakRef = useRef(0);
  const correctRef = useRef(0);
  const startRef = useRef<number>(duelStartedAt || Date.now());
  const reportedRef = useRef(false);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    setCardIdx(0);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setSecondsLeft(STROOP_DUEL_DURATION_SEC);
    setCooldown(false);
    setFinished(false);
    setGaveUp(false);
    setConfirmGiveUp(false);
    scoreRef.current = 0;
    bestStreakRef.current = 0;
    correctRef.current = 0;
    startRef.current = duelStartedAtRef.current || Date.now();
    reportedRef.current = false;
    return () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    };
  }, [matchSeed]);

  useEffect(() => {
    if (!confirmGiveUp) return;
    const t = setTimeout(() => setConfirmGiveUp(false), 4500);
    return () => clearTimeout(t);
  }, [confirmGiveUp]);

  const finishSprint = useCallback(
    (didGiveUp = false) => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
      setCooldown(false);
      setConfirmGiveUp(false);
      setGaveUp(didGiveUp);
      setFinished(true);
      const finalScore = scoreRef.current;
      const finalBestStreak = bestStreakRef.current;
      const finalCorrect = correctRef.current;
      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        onSoloCompleteRef.current?.(finalScore, finalBestStreak);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgressRef.current?.({
          stageLabel: didGiveUp ? 'انسحب 🏳️' : `${finalCorrect} إجابة صحيحة`,
          score: finalScore,
          finished: true,
          won: false,
          gaveUp: didGiveUp,
          tieValue: finalBestStreak,
          detailText: didGiveUp
            ? `انسحب برصيد ${finalScore}`
            : `أعلى سلسلة: ${finalBestStreak}`
        });
      }
    },
    [mode]
  );

  // Stable countdown timer that never resets on parent re-renders
  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startRef.current) / 1000);
      const left = Math.max(0, STROOP_DUEL_DURATION_SEC - elapsed);
      setSecondsLeft(left);
      if (left <= 0) {
        clearInterval(timer);
        finishSprint(false);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [finishSprint, finished]);

  const handleGiveUpOrEnd = () => {
    if (finished) return;
    if (mode === 'duel' && !confirmGiveUp) {
      setConfirmGiveUp(true);
      return;
    }
    soundFX.playBuzzer();
    finishSprint(mode === 'duel');
  };

  const currentCard = deck[cardIdx % deck.length];

  const handleColorPick = (colorId: StroopColorId) => {
    if (finished || cooldown) return;

    if (colorId === currentCard.inkColorId) {
      const nextScore = scoreRef.current + STROOP_CORRECT_POINTS;
      const nextStreak = streak + 1;
      const nextBest = Math.max(bestStreakRef.current, nextStreak);
      const nextCorrect = correctRef.current + 1;

      scoreRef.current = nextScore;
      bestStreakRef.current = nextBest;
      correctRef.current = nextCorrect;

      setScore(nextScore);
      setStreak(nextStreak);
      setBestStreak(nextBest);
      setCorrectCount(nextCorrect);
      setCardIdx((idx) => idx + 1);
      soundFX.playTick();

      if (mode === 'duel') {
        onProgressRef.current?.({
          stageLabel: `${nextCorrect} صحيحة`,
          score: nextScore,
          finished: false,
          tieValue: nextBest
        });
      }
    } else {
      const nextScore = Math.max(0, scoreRef.current - STROOP_WRONG_PENALTY);
      scoreRef.current = nextScore;
      setScore(nextScore);
      setStreak(0);
      setCooldown(true);
      soundFX.playBuzzer();

      if (mode === 'duel') {
        onProgressRef.current?.({
          stageLabel: `${correctRef.current} صحيحة`,
          score: nextScore,
          finished: false,
          tieValue: bestStreakRef.current
        });
      }

      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = setTimeout(() => {
        setCooldown(false);
      }, STROOP_PENALTY_COOLDOWN_MS);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 min-h-0 flex-col items-center justify-center gap-3.5">
      <div className="flex w-full items-center justify-between text-xs font-bold text-slate-400">
        <span className="flex items-center gap-1.5 tabular-nums">
          <span>النقاط:</span>
          <strong className="text-lg text-amber-400">{score}</strong>
          {streak >= 3 && (
            <span className="inline-flex items-center gap-0.5 text-emerald-400">
              <Flame className="h-3.5 w-3.5" />
              {streak}
            </span>
          )}
        </span>
        <span
          className={`flex items-center gap-1.5 font-extrabold tabular-nums ${
            secondsLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-slate-200'
          }`}
        >
          <Timer className="h-4 w-4" />
          <span>{secondsLeft} ثانية</span>
        </span>
      </div>

      <p className="text-center text-sm font-bold text-slate-300">
        اضغط على <strong className="text-white">لون الحبر المكتوب به</strong> وتجاهل معنى الكلمة
      </p>

      {/* Stroop Stimulus Card */}
      <div
        className={`flex min-h-[152px] w-full flex-col items-center justify-center rounded-2xl border-2 bg-slate-900/90 p-5 transition-colors ${
          cooldown ? 'border-rose-500 animate-shake' : 'border-slate-800'
        }`}
      >
        <span className={`text-5xl font-black tracking-wide select-none ${currentCard.inkClass}`}>
          {currentCard.wordText}
        </span>
        <span className="mt-3 text-xs font-bold text-slate-400 tabular-nums">
          +{STROOP_CORRECT_POINTS} صح · -{STROOP_WRONG_PENALTY} خطأ
        </span>
      </div>

      {/* 4 Color Buttons */}
      <div className="grid w-full grid-cols-2 gap-3">
        {STROOP_COLORS.map((color) => (
          <button
            key={color.id}
            type="button"
            disabled={finished || cooldown}
            onClick={() => handleColorPick(color.id)}
            className={`flex min-h-[58px] items-center justify-center whitespace-nowrap rounded-2xl border-2 text-lg font-extrabold transition-transform active:scale-95 disabled:opacity-60 ${color.buttonClass}`}
          >
            {color.label}
          </button>
        ))}
      </div>

      {!finished ? (
        <button
          type="button"
          onClick={handleGiveUpOrEnd}
          data-testid="stroop-giveup-btn"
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
          <p className="text-base font-extrabold text-rose-300">
            {gaveUp
              ? `انسحبت برصيد ${score} نقطة (${correctCount} إجابة صحيحة)`
              : `انتهى التحدي! جمعت ${score} نقطة (${correctCount} إجابة صحيحة)`}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">أطول سلسلة متواصلة: {bestStreak}</p>
          {mode === 'solo' && onRestartSolo && (
            <button
              type="button"
              onClick={onRestartSolo}
              className="mt-4 inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-bold text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              <span>سباق جديد</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

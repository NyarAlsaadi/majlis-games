import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Flame, Heart, RotateCcw, Timer, XCircle } from 'lucide-react';
import {
  buildFactOrRumorDeck,
  FACT_OR_RUMOR_DUEL_COUNT,
  FACT_OR_RUMOR_DUEL_TIMER_SEC,
  FACT_OR_RUMOR_SOLO_LIVES,
  scoreFactOrRumorAnswer
} from '../../../engine/soloGamesLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import type { SoloGameComponentProps } from '../soloGameProps';

export function FactOrRumorGame({
  mode,
  matchSeed,
  selectedCategories,
  totalRounds,
  duelStartedAt,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const deckSize =
    totalRounds === null
      ? 60
      : typeof totalRounds === 'number' && totalRounds > 0
        ? totalRounds
        : mode === 'duel'
          ? FACT_OR_RUMOR_DUEL_COUNT
          : 60;
  const deck = useMemo(
    () => buildFactOrRumorDeck(mulberry32(matchSeed), deckSize, selectedCategories),
    [deckSize, matchSeed, selectedCategories]
  );

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lives, setLives] = useState(FACT_OR_RUMOR_SOLO_LIVES);
  const [secondsLeft, setSecondsLeft] = useState(FACT_OR_RUMOR_DUEL_TIMER_SEC);
  const [answered, setAnswered] = useState<{
    picked: boolean | 'timeout';
    isCorrect: boolean;
    pointsEarned: number;
  } | null>(null);
  const [finished, setFinished] = useState(false);

  const startRef = useRef<number>(duelStartedAt || Date.now());
  const reportedRef = useRef(false);

  useEffect(() => {
    setIdx(0);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setLives(FACT_OR_RUMOR_SOLO_LIVES);
    setSecondsLeft(FACT_OR_RUMOR_DUEL_TIMER_SEC);
    setAnswered(null);
    setFinished(false);
    startRef.current = duelStartedAt || Date.now();
    reportedRef.current = false;
  }, [duelStartedAt, matchSeed, selectedCategories, totalRounds]);

  const currentItem = deck[idx];

  const finishMatch = useCallback(
    (finalScore: number, finalBestStreak: number) => {
      setFinished(true);
      const elapsedMs = Math.max(100, Date.now() - startRef.current);
      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        onSoloComplete?.(finalScore, finalBestStreak);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgress?.({
          stageLabel: `أنهى ${deck.length}/${deck.length}`,
          score: finalScore,
          finished: true,
          tieValue: finalBestStreak,
          elapsedMs,
          detailText: `أعلى سلسلة: ${finalBestStreak}`
        });
      }
    },
    [deck.length, mode, onProgress, onSoloComplete]
  );

  const resolveChoice = useCallback(
    (choice: boolean | 'timeout') => {
      if (!currentItem || answered || finished) return;
      const isCorrect = choice !== 'timeout' && choice === currentItem.isFact;
      const scored = scoreFactOrRumorAnswer(isCorrect, streak);
      const nextScore = score + scored.points;
      const nextBestStreak = Math.max(bestStreak, scored.nextStreak);
      const nextLives = mode === 'solo' && !isCorrect ? lives - 1 : lives;

      setScore(nextScore);
      setStreak(scored.nextStreak);
      setBestStreak(nextBestStreak);
      setLives(nextLives);
      setAnswered({
        picked: choice,
        isCorrect,
        pointsEarned: scored.points
      });

      if (isCorrect) {
        soundFX.playSuccess();
      } else {
        soundFX.playBuzzer();
      }

      if (mode === 'duel') {
        onProgress?.({
          stageLabel: `عبارة ${idx + 1}/${deck.length}`,
          score: nextScore,
          finished: false,
          tieValue: nextBestStreak
        });
      }
    },
    [answered, bestStreak, currentItem, deck.length, finished, idx, lives, mode, onProgress, score, streak]
  );

  // Per-statement 12s timer in 1v1 Duel
  useEffect(() => {
    if (mode !== 'duel' || answered || finished || !currentItem) return;
    setSecondsLeft(FACT_OR_RUMOR_DUEL_TIMER_SEC);
    const deadline = Date.now() + FACT_OR_RUMOR_DUEL_TIMER_SEC * 1000;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        clearInterval(timer);
        resolveChoice('timeout');
      }
    }, 200);
    return () => clearInterval(timer);
  }, [answered, currentItem, finished, idx, mode, resolveChoice]);

  const handleNext = () => {
    if (!answered || finished) return;
    const ranOutOfLives = mode === 'solo' && lives <= 0;
    const reachedDeckEnd = idx + 1 >= deck.length;
    if (ranOutOfLives || reachedDeckEnd) {
      finishMatch(score, bestStreak);
      return;
    }
    setIdx((prev) => prev + 1);
    setAnswered(null);
  };

  if (!currentItem) return null;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4">
      <div className="flex items-center justify-between text-xs font-bold text-slate-400">
        <span className="tabular-nums">
          {mode === 'duel'
            ? `العبارة ${idx + 1} / ${deck.length}`
            : typeof totalRounds === 'number' && totalRounds > 0
              ? `سؤال ${idx + 1} / ${deck.length}`
              : `سؤال #${idx + 1} • ♾️`}
          {' · '}
          <span className="text-fuchsia-300">{currentItem.topic}</span>
        </span>
        <div className="flex items-center gap-3">
          {streak >= 2 && (
            <span className="flex items-center gap-1 text-emerald-400 tabular-nums">
              <Flame className="h-3.5 w-3.5" />
              سلسلة {streak}
            </span>
          )}
          <span className="tabular-nums">
            النقاط: <strong className="text-amber-400">{score}</strong>
          </span>
          {mode === 'solo' ? (
            <span className="flex items-center gap-1 text-rose-400 tabular-nums">
              <Heart className="h-3.5 w-3.5 fill-current" />
              {lives}
            </span>
          ) : (
            <span
              className={`flex items-center gap-1 tabular-nums ${
                secondsLeft <= 4 ? 'text-rose-400 animate-pulse' : 'text-slate-200'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {secondsLeft}ث
            </span>
          )}
        </div>
      </div>

      {/* Statement Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center">
        <p className="text-lg font-extrabold leading-relaxed text-white sm:text-xl">
          «{currentItem.statement}»
        </p>
      </div>

      {/* Fact vs Rumor Buttons */}
      {!answered && !finished && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => resolveChoice(true)}
            className="flex min-h-[60px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl border-2 border-emerald-500/60 bg-emerald-600/20 text-base font-extrabold text-emerald-200 transition-transform hover:bg-emerald-600/35 active:scale-95"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>حقيقة مؤكدة</span>
          </button>
          <button
            type="button"
            onClick={() => resolveChoice(false)}
            className="flex min-h-[60px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl border-2 border-rose-500/60 bg-rose-600/20 text-base font-extrabold text-rose-200 transition-transform hover:bg-rose-600/35 active:scale-95"
          >
            <XCircle className="h-5 w-5" />
            <span>إشاعة متداولة</span>
          </button>
        </div>
      )}

      {/* Explanation & Next */}
      {answered && !finished && (
        <div
          className={`animate-pop-in rounded-2xl border p-5 text-center ${
            answered.isCorrect
              ? 'border-emerald-500/40 bg-emerald-500/15'
              : 'border-rose-500/40 bg-rose-500/15'
          }`}
        >
          <p className="text-base font-extrabold text-white">
            {answered.picked === 'timeout'
              ? `انتهى الوقت! هذه ${currentItem.isFact ? 'حقيقة مؤكدة' : 'إشاعة متداولة'}`
              : answered.isCorrect
                ? `إجابة صحيحة! +${answered.pointsEarned} نقطة (${currentItem.isFact ? 'حقيقة' : 'إشاعة'})`
                : `خطأ! الصواب أنها ${currentItem.isFact ? 'حقيقة مؤكدة' : 'إشاعة متداولة'}`}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-200">
            {currentItem.explanation}
          </p>
          <button
            type="button"
            onClick={handleNext}
            className="mt-4 min-h-[48px] whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-bold text-slate-950 hover:bg-amber-400"
          >
            {(mode === 'solo' && lives <= 0) || idx + 1 >= deck.length
              ? 'عرض النتيجة'
              : 'العبارة التالية'}
          </button>
        </div>
      )}

      {finished && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center">
          <p className="text-base font-extrabold text-fuchsia-300">
            انتهت الجولة! مجموعك: {score} نقطة · أعلى سلسلة: {bestStreak}
          </p>
          {mode === 'solo' && onRestartSolo && (
            <button
              type="button"
              onClick={onRestartSolo}
              className="mt-4 inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-bold text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              <span>لعب مجدداً</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

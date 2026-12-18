import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Flag,
  Flame,
  Heart,
  RotateCcw,
  Timer,
  XCircle
} from 'lucide-react';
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

  const deckSize =
    totalRounds === null
      ? 60
      : typeof totalRounds === 'number' && totalRounds > 0
        ? totalRounds
        : mode === 'duel'
          ? FACT_OR_RUMOR_DUEL_COUNT
          : 60;
  const deck = useMemo(
    () => buildFactOrRumorDeck(mulberry32(matchSeed), deckSize, stableCategories),
    [deckSize, matchSeed, stableCategories]
  );

  const isSyncedMode =
    mode === 'duel' &&
    (duelMode === 'BUZZ_RACE' || duelMode === 'SYNC_ROUND') &&
    Boolean(duelSyncState);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lives, setLives] = useState(FACT_OR_RUMOR_SOLO_LIVES);
  const [secondsLeft, setSecondsLeft] = useState(FACT_OR_RUMOR_DUEL_TIMER_SEC);
  const [answered, setAnswered] = useState<{
    picked: boolean | 'timeout' | 'give_up';
    isCorrect: boolean;
    pointsEarned: number;
  } | null>(null);
  const [finished, setFinished] = useState(false);
  const [localSubmittedSeq, setLocalSubmittedSeq] = useState<number | null>(null);
  const [showFallbackAdvance, setShowFallbackAdvance] = useState(false);

  const startRef = useRef<number>(duelStartedAt || Date.now());
  const reportedRef = useRef(false);
  const submittedRoundGuardRef = useRef<number | null>(null);

  // Refs prevent rival HUD updates from resetting the 12s countdown timer
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onSoloCompleteRef = useRef(onSoloComplete);
  onSoloCompleteRef.current = onSoloComplete;
  const onDuelSubmitRef = useRef(onDuelSubmit);
  onDuelSubmitRef.current = onDuelSubmit;
  const onDuelAdvanceRef = useRef(onDuelAdvanceRound);
  onDuelAdvanceRef.current = onDuelAdvanceRound;

  useEffect(() => {
    setIdx(0);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setLives(FACT_OR_RUMOR_SOLO_LIVES);
    setSecondsLeft(FACT_OR_RUMOR_DUEL_TIMER_SEC);
    setAnswered(null);
    setFinished(false);
    setLocalSubmittedSeq(null);
    setShowFallbackAdvance(false);
    submittedRoundGuardRef.current = null;
    startRef.current = duelStartedAt || Date.now();
    reportedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchSeed, categoriesKey, totalRounds]);

  const syncRoundSeq = duelSyncState?.roundSeq ?? 0;
  const syncPhase = duelSyncState?.phase;

  useEffect(() => {
    if (!isSyncedMode) return;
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

  const effectiveIdx = isSyncedMode ? Math.min(syncRoundSeq, Math.max(0, deck.length - 1)) : idx;
  const currentItem = deck[effectiveIdx];

  const finishMatch = useCallback(
    (finalScore: number, finalBestStreak: number) => {
      setFinished(true);
      const elapsedMs = Math.max(100, Date.now() - startRef.current);
      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        onSoloCompleteRef.current?.(finalScore, finalBestStreak);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgressRef.current?.({
          stageLabel: `أنهى ${deck.length}/${deck.length}`,
          score: finalScore,
          finished: true,
          tieValue: finalBestStreak,
          elapsedMs,
          detailText: `أعلى سلسلة: ${finalBestStreak}`
        });
      }
    },
    [deck.length, mode]
  );

  // Refs for local 12s timer so resolveChoice identity never restarts countdown!
  const localStateRef = useRef({ score, streak, bestStreak, lives, idx, answered, finished });
  localStateRef.current = { score, streak, bestStreak, lives, idx, answered, finished };

  const resolveChoice = useCallback(
    (choice: boolean | 'timeout' | 'give_up') => {
      if (!currentItem) return;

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
        const isPass = choice === 'give_up' || choice === 'timeout';
        const isCorrect = !isPass && choice === currentItem.isFact;
        const elapsedMs = Math.max(
          80,
          Date.now() + clockOffsetMs - duelSyncState.roundStartedAt
        );
        if (isCorrect) soundFX.playTick();
        else soundFX.playBuzzer();

        onDuelSubmitRef.current?.({
          roundSeq: syncRoundSeq,
          answer: isPass ? null : choice,
          isCorrect,
          isPass,
          elapsedMs
        });
        return;
      }

      const st = localStateRef.current;
      if (st.answered || st.finished) return;
      const isPass = choice === 'timeout' || choice === 'give_up';
      const isCorrect = !isPass && choice === currentItem.isFact;
      const scored = scoreFactOrRumorAnswer(isCorrect, st.streak);
      const nextScore = st.score + scored.points;
      const nextBestStreak = Math.max(st.bestStreak, scored.nextStreak);
      const nextLives = mode === 'solo' && !isCorrect ? st.lives - 1 : st.lives;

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
        onProgressRef.current?.({
          stageLabel: `عبارة ${st.idx + 1}/${deck.length}`,
          score: nextScore,
          finished: false,
          tieValue: nextBestStreak
        });
      }
    },
    [
      clockOffsetMs,
      currentItem,
      deck.length,
      duelSyncState,
      isSyncedMode,
      mode,
      myPlayerId,
      syncRoundSeq
    ]
  );

  // Synced mode countdown display driven from Host roundEndsAt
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

  // Independent 12s timer in 1v1 Duel (never resets when rival updates!)
  useEffect(() => {
    if (mode !== 'duel' || isSyncedMode || answered || finished || !currentItem) return;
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
    // Intentionally exclude unstable function deps so rival progress never resets timer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(answered), effectiveIdx, finished, isSyncedMode, mode]);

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
  const canPick = isSyncedMode
    ? duelSyncState?.phase === 'active' && !mySyncedSubmitted
    : !answered && !finished;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3.5">
      <div className="flex items-center justify-between text-xs font-bold text-slate-400">
        <span className="tabular-nums">
          {mode === 'duel'
            ? `العبارة ${effectiveIdx + 1} / ${deck.length}`
            : typeof totalRounds === 'number' && totalRounds > 0
              ? `سؤال ${idx + 1} / ${deck.length}`
              : `سؤال #${idx + 1} • ♾️`}
          {' · '}
          <span className="text-fuchsia-300">{currentItem.topic}</span>
        </span>
        <div className="flex items-center gap-3">
          {!isSyncedMode && streak >= 2 && (
            <span className="flex items-center gap-1 text-emerald-400 tabular-nums">
              <Flame className="h-3.5 w-3.5" />
              سلسلة {streak}
            </span>
          )}
          <span className="tabular-nums">
            النقاط: <strong className="text-amber-400">{displayedScore}</strong>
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
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center sm:p-6">
        <p className="text-lg font-extrabold leading-relaxed text-white sm:text-xl">
          «{currentItem.statement}»
        </p>
      </div>

      {/* Fact vs Rumor Buttons + 1-Tap Reveal/Pass */}
      {canPick && (
        <div className="space-y-2.5">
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
          <button
            type="button"
            onClick={() => resolveChoice('give_up')}
            data-testid="fact-reveal-btn"
            className="flex min-h-[42px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950 px-4 text-xs font-bold text-rose-300/90 transition-colors hover:border-rose-500/50 hover:text-rose-200"
          >
            <Flag className="h-3.5 w-3.5 shrink-0" />
            <span>
              {isSyncedMode
                ? 'لا أعرف • تمرير 🏳️'
                : 'لا أعرف • اكشف الإجابة 🏳️'}
            </span>
          </button>
        </div>
      )}

      {/* Synced Waiting Banner */}
      {isSyncedWaiting && (
        <div
          data-testid="synced-waiting-banner"
          className="animate-pop-in rounded-2xl border border-sky-500/40 bg-sky-500/12 p-4 text-center text-sm font-extrabold text-sky-200"
        >
          {duelMode === 'BUZZ_RACE'
            ? 'تم قفل إجابتك لهذه العبارة — بانتظار محاولة منافسك ⚡'
            : 'تم تسجيل اختيارك — بانتظار خصمك أو انتهاء المؤقت ⏱️'}
        </div>
      )}

      {/* Synced Resolved Banner */}
      {isSyncedResolved && duelSyncState?.resolved && (
        <div
          data-testid="synced-resolved-card"
          className={`animate-pop-in rounded-2xl border p-4 text-center ${
            duelSyncState.resolved.winnerPlayerId === myPlayerId
              ? 'border-emerald-500/45 bg-emerald-500/15'
              : 'border-rose-500/40 bg-rose-500/15'
          }`}
        >
          <p className="text-base font-extrabold text-white">
            {duelSyncState.resolved.winnerPlayerId === myPlayerId
              ? `صح عليك! ⚡ (${duelSyncState.resolved.correctAnswer})`
              : duelSyncState.resolved.winnerPlayerId
                ? `سبقك ${duelSyncState.resolved.winnerName || 'منافسك'}! الصواب: ${duelSyncState.resolved.correctAnswer}`
                : `الصواب أنها ${duelSyncState.resolved.correctAnswer}`}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
            {currentItem.explanation}
          </p>
          <div className="mt-3 flex items-center justify-center">
            {showFallbackAdvance ? (
              <button
                type="button"
                onClick={() => onDuelAdvanceRef.current?.(duelSyncState.resolved!.roundSeq)}
                data-testid="synced-manual-next-btn"
                className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-5 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
              >
                <span>التالي</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <span className="text-xs font-bold text-slate-300">
                جاري الانتقال تلقائياً...
              </span>
            )}
          </div>
        </div>
      )}

      {/* Local Explanation & Next */}
      {!isSyncedMode && answered && !finished && (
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
              : answered.picked === 'give_up'
                ? `الإجابة: ${currentItem.isFact ? 'حقيقة مؤكدة ✓' : 'إشاعة متداولة ✗'}`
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

      {finished && !isSyncedMode && (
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

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flag,
  Lightbulb,
  MapPin,
  RotateCcw,
  Send,
  Timer,
  XCircle
} from 'lucide-react';
import {
  buildGuessPlaceDeck,
  filterGuessPlaceSuggestions,
  GUESS_PLACE_CLUE_POINTS,
  GUESS_PLACE_DUEL_ROUNDS,
  GUESS_PLACE_MAX_STRIKES,
  GUESS_PLACE_STRIKE_PENALTY,
  isGuessPlaceCorrect
} from '../../../engine/soloGamesLogic';
import { computeGuessPlaceClockClue } from '../../../engine/duelSyncEngine';
import { GUESS_PLACE_CATEGORIES } from '../../../shared/categoryPacks';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import type { SoloGameComponentProps } from '../soloGameProps';

function getPlaceholderForCategory(categoryId?: string): string {
  switch (categoryId) {
    case 'football':
      return 'اكتب اسم اللاعب أو النادي...';
    case 'saudi_gulf':
      return 'اكتب اسم المدينة أو المعلم الخليجي...';
    case 'history':
      return 'اكتب اسم الشخصية التاريخية أو العالم...';
    case 'cinema':
      return 'اكتب اسم الفيلم أو المسلسل...';
    case 'countries':
      return 'اكتب اسم الدولة أو المدينة...';
    default:
      return 'اكتب الإجابة هنا...';
  }
}

export function GuessPlaceGame({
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
  const activeCategoryId = selectedCategories?.[0] || 'all';
  const deckSize =
    totalRounds === null
      ? 30
      : typeof totalRounds === 'number' && totalRounds > 0
        ? totalRounds
        : mode === 'duel'
          ? GUESS_PLACE_DUEL_ROUNDS
          : 10;

  const stableCategories = useMemo(
    () => (categoriesKey ? categoriesKey.split(',') : undefined),
    [categoriesKey]
  );

  const deck = useMemo(
    () => buildGuessPlaceDeck(mulberry32(matchSeed), deckSize, stableCategories),
    [deckSize, matchSeed, stableCategories]
  );

  const isSyncedMode =
    mode === 'duel' &&
    (duelMode === 'BUZZ_RACE' || duelMode === 'SYNC_ROUND') &&
    Boolean(duelSyncState);

  const [roundIdx, setRoundIdx] = useState(0);
  const [clueIdx, setClueIdx] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [score, setScore] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [query, setQuery] = useState('');
  const [roundOutcome, setRoundOutcome] = useState<{
    solved: boolean;
    gaveUp?: boolean;
    earned: number;
    answer: string;
    summary?: string;
  } | null>(null);
  const [finished, setFinished] = useState(false);

  // Synced-mode UI state (isolated from rival HUD renders)
  const [clockTick, setClockTick] = useState(() => Date.now());
  const [localSubmittedSeq, setLocalSubmittedSeq] = useState<number | null>(null);
  const [showFallbackAdvance, setShowFallbackAdvance] = useState(false);

  const startTimeRef = useRef<number>(duelStartedAt || Date.now());
  const localRoundStartedRef = useRef<number>(Date.now());
  const reportedRef = useRef(false);
  const submittedRoundGuardRef = useRef<number | null>(null);

  // Stable callback refs so parent rival updates NEVER reset local timers/effects
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onSoloCompleteRef = useRef(onSoloComplete);
  onSoloCompleteRef.current = onSoloComplete;
  const onDuelSubmitRef = useRef(onDuelSubmit);
  onDuelSubmitRef.current = onDuelSubmit;
  const onDuelAdvanceRef = useRef(onDuelAdvanceRound);
  onDuelAdvanceRef.current = onDuelAdvanceRound;

  // Full reset ONLY when matchSeed, categories, or totalRounds change
  useEffect(() => {
    setRoundIdx(0);
    setClueIdx(0);
    setStrikes(0);
    setScore(0);
    setSolvedCount(0);
    setQuery('');
    setRoundOutcome(null);
    setFinished(false);
    setLocalSubmittedSeq(null);
    setShowFallbackAdvance(false);
    submittedRoundGuardRef.current = null;
    startTimeRef.current = duelStartedAt || Date.now();
    localRoundStartedRef.current = Date.now();
    reportedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchSeed, categoriesKey, totalRounds]);

  // Reset per-question synced input state whenever authoritative roundSeq moves
  const syncRoundSeq = duelSyncState?.roundSeq ?? 0;
  useEffect(() => {
    if (!isSyncedMode) return;
    setQuery('');
    setStrikes(0);
    setLocalSubmittedSeq(null);
    setShowFallbackAdvance(false);
    submittedRoundGuardRef.current = null;
  }, [isSyncedMode, syncRoundSeq]);

  // Sound feedback when Host resolves a synced round
  const syncPhase = duelSyncState?.phase;
  const syncResolvedWinner = duelSyncState?.resolved?.winnerPlayerId;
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
  }, [duelSyncState?.resolved, isSyncedMode, myPlayerId, syncPhase, syncResolvedWinner]);

  // 250ms clock tick for synchronized progressive clues + round countdown + 3s manual safety fallback
  useEffect(() => {
    if (!isSyncedMode) return;
    setClockTick(Date.now());
    const id = setInterval(() => {
      setClockTick(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, [isSyncedMode, syncRoundSeq, syncPhase]);

  useEffect(() => {
    if (!isSyncedMode || syncPhase !== 'round_resolved') {
      setShowFallbackAdvance(false);
      return;
    }
    const timer = setTimeout(() => {
      setShowFallbackAdvance(true);
    }, 2900);
    return () => clearTimeout(timer);
  }, [isSyncedMode, syncPhase, syncRoundSeq]);

  const effectiveIdx = isSyncedMode ? Math.min(syncRoundSeq, Math.max(0, deck.length - 1)) : roundIdx;
  const currentPlace = deck[effectiveIdx];

  const suggestions = useMemo(
    () => filterGuessPlaceSuggestions(query, 6, stableCategories),
    [query, stableCategories]
  );

  const finishMatch = useCallback(
    (finalScore: number, finalSolved: number) => {
      setFinished(true);
      const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        onSoloCompleteRef.current?.(finalScore, finalSolved);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgressRef.current?.({
          stageLabel: `أنهى ${deck.length}/${deck.length}`,
          score: finalScore,
          finished: true,
          tieValue: finalSolved,
          elapsedMs,
          detailText: `أصاب ${finalSolved} من ${deck.length}`
        });
      }
    },
    [deck.length, mode]
  );

  const advanceRound = useCallback(() => {
    const nextIdx = roundIdx + 1;
    if (nextIdx >= deck.length) {
      finishMatch(score, solvedCount);
      return;
    }
    setRoundIdx(nextIdx);
    setClueIdx(0);
    setStrikes(0);
    setQuery('');
    setRoundOutcome(null);
    localRoundStartedRef.current = Date.now();
  }, [deck.length, finishMatch, roundIdx, score, solvedCount]);

  // Derived synchronized values
  const serverClockNow = clockTick + clockOffsetMs;
  const syncedClueState = useMemo(() => {
    if (!isSyncedMode || !duelSyncState) {
      return {
        unlockedHints: clueIdx + 1,
        pointsAvailable: GUESS_PLACE_CLUE_POINTS[clueIdx] ?? 20
      };
    }
    return computeGuessPlaceClockClue(duelSyncState.roundStartedAt, serverClockNow);
  }, [clueIdx, duelSyncState, isSyncedMode, serverClockNow]);

  const syncedSecondsLeft =
    isSyncedMode && duelSyncState?.roundEndsAt
      ? Math.max(0, Math.ceil((duelSyncState.roundEndsAt - serverClockNow) / 1000))
      : null;

  const mySyncedSubmitted = Boolean(
    isSyncedMode &&
      duelSyncState &&
      ((myPlayerId && duelSyncState.submittedPlayerIds.includes(myPlayerId)) ||
        localSubmittedSeq === syncRoundSeq)
  );

  const submitAnswer = (candidate: string) => {
    if (!currentPlace || finished) return;
    const trimmed = candidate.trim();
    if (!trimmed) return;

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
      const isCorrect = isGuessPlaceCorrect(trimmed, currentPlace);
      const elapsedMs = Math.max(80, serverClockNow - duelSyncState.roundStartedAt);
      if (isCorrect) {
        soundFX.playTick();
      } else {
        soundFX.playBuzzer();
      }
      setQuery('');
      onDuelSubmitRef.current?.({
        roundSeq: syncRoundSeq,
        answer: trimmed,
        isCorrect,
        isPass: false,
        elapsedMs,
        scoreDelta: isCorrect ? syncedClueState.pointsAvailable : 0,
        clueIndex: syncedClueState.unlockedHints - 1
      });
      return;
    }

    if (roundOutcome) return;
    if (isGuessPlaceCorrect(trimmed, currentPlace)) {
      const potential = GUESS_PLACE_CLUE_POINTS[clueIdx] ?? 20;
      const earned = Math.max(10, potential - strikes * GUESS_PLACE_STRIKE_PENALTY);
      const nextScore = score + earned;
      const nextSolved = solvedCount + 1;
      setScore(nextScore);
      setSolvedCount(nextSolved);
      setRoundOutcome({
        solved: true,
        earned,
        answer: currentPlace.canonicalName,
        summary: currentPlace.summary
      });
      soundFX.playSuccess();
      if (mode === 'duel') {
        onProgressRef.current?.({
          stageLabel: `جولة ${roundIdx + 1}/${deck.length}`,
          score: nextScore,
          finished: false,
          tieValue: nextSolved
        });
      }
    } else {
      const nextStrikes = strikes + 1;
      setStrikes(nextStrikes);
      setQuery('');
      soundFX.playBuzzer();
      if (nextStrikes >= GUESS_PLACE_MAX_STRIKES) {
        setRoundOutcome({
          solved: false,
          earned: 0,
          answer: currentPlace.canonicalName,
          summary: currentPlace.summary
        });
        if (mode === 'duel') {
          onProgressRef.current?.({
            stageLabel: `جولة ${roundIdx + 1}/${deck.length}`,
            score,
            finished: false,
            tieValue: solvedCount
          });
        }
      }
    }
  };

  const handleRevealOrPass = () => {
    if (!currentPlace || finished) return;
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
        elapsedMs: Math.max(80, serverClockNow - duelSyncState.roundStartedAt),
        scoreDelta: 0
      });
      return;
    }

    if (roundOutcome) return;
    soundFX.playBuzzer();
    setRoundOutcome({
      solved: false,
      gaveUp: true,
      earned: 0,
      answer: currentPlace.canonicalName,
      summary: currentPlace.summary
    });
    if (mode === 'duel') {
      onProgressRef.current?.({
        stageLabel: `جولة ${roundIdx + 1}/${deck.length}`,
        score,
        finished: false,
        tieValue: solvedCount
      });
    }
  };

  const handleRevealNextClue = () => {
    if (isSyncedMode || clueIdx >= 4 || roundOutcome || finished) return;
    setClueIdx((c) => c + 1);
    soundFX.playTick();
  };

  if (!currentPlace) return null;

  const visibleCluesCount = isSyncedMode ? syncedClueState.unlockedHints : clueIdx + 1;
  const currentCluePoints = isSyncedMode
    ? syncedClueState.pointsAvailable
    : GUESS_PLACE_CLUE_POINTS[clueIdx] ?? 20;
  const activeCatMeta = GUESS_PLACE_CATEGORIES.find((c) => c.id === activeCategoryId);
  const displayedScore =
    isSyncedMode && duelSyncState && myPlayerId
      ? duelSyncState.scores[myPlayerId] ?? 0
      : score;

  const isSyncedResolved =
    isSyncedMode && duelSyncState?.phase === 'round_resolved' && Boolean(duelSyncState.resolved);
  const isSyncedWaiting = isSyncedMode && duelSyncState?.phase === 'active' && mySyncedSubmitted;
  const isInputInteractive = isSyncedMode
    ? duelSyncState?.phase === 'active' && !mySyncedSubmitted
    : !roundOutcome && !finished;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-400">
        <span className="tabular-nums">
          التحدي{' '}
          <strong className="text-teal-400">
            {effectiveIdx + 1} / {deck.length}
          </strong>
          {' · '}
          <span className="text-teal-200">{currentPlace.kind}</span>
          {activeCatMeta && activeCatMeta.id !== 'all' && (
            <span className="hidden sm:inline"> · {activeCatMeta.label}</span>
          )}
        </span>
        <div className="flex items-center gap-3">
          {syncedSecondsLeft !== null && duelSyncState?.phase === 'active' && (
            <span
              className={`flex items-center gap-1 tabular-nums ${
                syncedSecondsLeft <= 9 ? 'text-rose-400 animate-pulse' : 'text-sky-300'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {syncedSecondsLeft}ث
            </span>
          )}
          <span className="tabular-nums">
            النقاط: <strong className="text-amber-400">{displayedScore}</strong>
          </span>
        </div>
      </div>

      {/* Strikes & Current Clue Value */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs font-bold sm:text-sm">
        <span className="text-slate-300">
          قيمة التخمين:{' '}
          <strong className="text-emerald-400 tabular-nums">{currentCluePoints} نقطة</strong>
        </span>
        {isSyncedMode ? (
          <span className="text-sky-300 tabular-nums">
            تلميحات مكشوفة: {visibleCluesCount}/5
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-rose-400 tabular-nums">
            <XCircle className="h-4 w-4" />
            أخطاء: {strikes}/{GUESS_PLACE_MAX_STRIKES}
          </span>
        )}
      </div>

      {/* Progressive Clues */}
      <div className="space-y-2">
        {currentPlace.clues.slice(0, visibleCluesCount).map((clue, i) => (
          <div
            key={i}
            className="animate-pop-in flex items-start gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3 text-sm font-semibold leading-relaxed text-slate-100 sm:text-base"
          >
            <MapPin className="mt-1 h-4 w-4 shrink-0 text-teal-400" />
            <span>
              <strong className="ml-1.5 text-xs font-extrabold text-teal-300">تلميح {i + 1}:</strong>
              {clue}
            </span>
          </div>
        ))}
      </div>

      {isInputInteractive && (
        <div className="space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitAnswer(query);
                }
              }}
              placeholder={getPlaceholderForCategory(activeCategoryId)}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base font-bold text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={!query.trim()}
              onClick={() => submitAnswer(query)}
              className="flex min-h-[48px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-500 px-5 text-base font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              <span>تخمين</span>
            </button>
          </div>

          {/* Autocomplete Suggestions */}
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => submitAnswer(s.canonicalName)}
                  className="min-h-[38px] whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900/90 px-3 text-xs font-bold text-slate-200 transition-colors hover:border-teal-400 hover:text-white sm:text-sm"
                >
                  {s.canonicalName}
                </button>
              ))}
            </div>
          )}

          {/* Action Row: Reveal Clue + Always-Visible Reveal/Pass */}
          <div className="flex flex-wrap items-center gap-2">
            {!isSyncedMode && clueIdx < 4 && (
              <button
                type="button"
                onClick={handleRevealNextClue}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900/90 px-3 text-xs font-bold text-amber-300 hover:border-amber-400"
              >
                <Lightbulb className="h-4 w-4 shrink-0" />
                <span>تلميح ({GUESS_PLACE_CLUE_POINTS[clueIdx + 1]} نقطة)</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRevealOrPass}
              data-testid="guess-place-reveal-btn"
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-bold text-rose-300/90 transition-colors hover:border-rose-500/50 hover:text-rose-200"
            >
              <Flag className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isSyncedMode
                  ? 'لا أعرف • تمرير 🏳️'
                  : 'لا أعرف • اكشف الإجابة 🏳️'}
              </span>
            </button>
          </div>
          {isSyncedMode && visibleCluesCount < 5 && (
            <p className="text-center text-[11px] font-semibold text-slate-400">
              يُكشف التلميح التالي تلقائياً للطرفين كل ٩ ثوانٍ ⏱️
            </p>
          )}
        </div>
      )}

      {/* Synced Waiting Banner (No early answer leak!) */}
      {isSyncedWaiting && (
        <div
          data-testid="synced-waiting-banner"
          className="animate-pop-in rounded-2xl border border-sky-500/40 bg-sky-500/12 p-4 text-center text-sm font-extrabold text-sky-200"
        >
          {duelMode === 'BUZZ_RACE'
            ? 'تم قفل إجابتك لهذه الجولة — بانتظار محاولة منافسك ⚡'
            : 'تم تسجيل إجابتك — بانتظار خصمك أو انتهاء الوقت ⏱️'}
        </div>
      )}

      {/* Synced Round Resolved Banner */}
      {isSyncedResolved && duelSyncState?.resolved && (
        <div
          data-testid="synced-resolved-card"
          className={`animate-pop-in rounded-2xl border p-4 text-center ${
            duelSyncState.resolved.winnerPlayerId === myPlayerId
              ? 'border-emerald-500/45 bg-emerald-500/15'
              : duelSyncState.resolved.winnerPlayerId
                ? 'border-amber-500/45 bg-amber-500/12'
                : 'border-rose-500/40 bg-rose-500/15'
          }`}
        >
          <p className="text-base font-extrabold text-white">
            {duelSyncState.resolved.winnerPlayerId === myPlayerId
              ? `أصبت! خطفت الجولة ⚡ — ${duelSyncState.resolved.correctAnswer}`
              : duelSyncState.resolved.winnerPlayerId
                ? `سبقك ${duelSyncState.resolved.winnerName || 'منافسك'}! الإجابة: ${duelSyncState.resolved.correctAnswer}`
                : duelSyncState.resolved.reason === 'timeout'
                  ? `انتهى الوقت! الإجابة الصحيحة: ${duelSyncState.resolved.correctAnswer}`
                  : `لم تُصَب — الإجابة الصحيحة: ${duelSyncState.resolved.correctAnswer}`}
          </p>
          {currentPlace.summary && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
              {currentPlace.summary}
            </p>
          )}
          <div className="mt-3 flex items-center justify-center gap-2">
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
                جاري الانتقال تلقائياً للسؤال التالي...
              </span>
            )}
          </div>
        </div>
      )}

      {/* Local (Solo & INDEPENDENT) Outcome Card */}
      {!isSyncedMode && roundOutcome && !finished && (
        <div
          className={`rounded-2xl border p-4 text-center ${
            roundOutcome.solved
              ? 'border-emerald-500/40 bg-emerald-500/15'
              : 'border-rose-500/40 bg-rose-500/15'
          }`}
        >
          <p className="text-base font-extrabold text-white">
            {roundOutcome.solved
              ? `إجابة صحيحة! ${roundOutcome.answer} (+${roundOutcome.earned} نقطة)`
              : roundOutcome.gaveUp
                ? `الإجابة الصحيحة هي: ${roundOutcome.answer}`
                : `انتهت المحاولات — الإجابة الصحيحة: ${roundOutcome.answer}`}
          </p>
          {roundOutcome.summary && (
            <p className="mt-1.5 text-sm text-slate-200">{roundOutcome.summary}</p>
          )}
          <button
            type="button"
            onClick={advanceRound}
            className="mt-3 min-h-[46px] whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3 text-base font-bold text-slate-950 hover:bg-amber-400"
          >
            {roundIdx + 1 >= deck.length ? 'عرض النتيجة النهائية' : 'التحدي التالي'}
          </button>
        </div>
      )}

      {finished && !isSyncedMode && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center">
          <p className="text-base font-extrabold text-teal-300">
            أحسنت! مجموعك النهائي: {score} نقطة (أصبت {solvedCount} من {deck.length})
          </p>
          {mode === 'solo' && onRestartSolo && (
            <button
              type="button"
              onClick={onRestartSolo}
              className="mt-4 inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-bold text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              <span>جولة جديدة</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

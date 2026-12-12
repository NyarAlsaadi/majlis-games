import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, MapPin, RotateCcw, Send, XCircle } from 'lucide-react';
import {
  buildGuessPlaceDeck,
  filterGuessPlaceSuggestions,
  GUESS_PLACE_CLUE_POINTS,
  GUESS_PLACE_DUEL_ROUNDS,
  GUESS_PLACE_MAX_STRIKES,
  GUESS_PLACE_STRIKE_PENALTY,
  isGuessPlaceCorrect
} from '../../../engine/soloGamesLogic';
import { GUESS_PLACE_CATEGORIES } from '../../../shared/categoryPacks';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import { CategorySelectorChips } from '../../ui/CategorySelectorChips';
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
  onCategoriesChange,
  duelStartedAt,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const activeCategoryId = selectedCategories?.[0] || 'all';
  const deckSize = mode === 'duel' ? GUESS_PLACE_DUEL_ROUNDS : 10;
  const deck = useMemo(
    () => buildGuessPlaceDeck(mulberry32(matchSeed), deckSize, selectedCategories),
    [deckSize, matchSeed, selectedCategories]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [clueIdx, setClueIdx] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [score, setScore] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [query, setQuery] = useState('');
  const [roundOutcome, setRoundOutcome] = useState<{
    solved: boolean;
    earned: number;
    answer: string;
    summary?: string;
  } | null>(null);
  const [finished, setFinished] = useState(false);

  const startTimeRef = useRef<number>(duelStartedAt || Date.now());
  const reportedRef = useRef(false);

  useEffect(() => {
    setRoundIdx(0);
    setClueIdx(0);
    setStrikes(0);
    setScore(0);
    setSolvedCount(0);
    setQuery('');
    setRoundOutcome(null);
    setFinished(false);
    startTimeRef.current = duelStartedAt || Date.now();
    reportedRef.current = false;
  }, [duelStartedAt, matchSeed, selectedCategories]);

  const currentPlace = deck[roundIdx];
  const suggestions = useMemo(
    () => filterGuessPlaceSuggestions(query, 6, selectedCategories),
    [query, selectedCategories]
  );

  const finishMatch = useCallback(
    (finalScore: number, finalSolved: number) => {
      setFinished(true);
      const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        onSoloComplete?.(finalScore, finalSolved);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgress?.({
          stageLabel: `أنهى ${deck.length}/${deck.length}`,
          score: finalScore,
          finished: true,
          tieValue: finalSolved,
          elapsedMs,
          detailText: `أصاب ${finalSolved} من ${deck.length}`
        });
      }
    },
    [deck.length, mode, onProgress, onSoloComplete]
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
  }, [deck.length, finishMatch, roundIdx, score, solvedCount]);

  const submitAnswer = (candidate: string) => {
    if (!currentPlace || roundOutcome || finished) return;
    const trimmed = candidate.trim();
    if (!trimmed) return;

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
        onProgress?.({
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
          onProgress?.({
            stageLabel: `جولة ${roundIdx + 1}/${deck.length}`,
            score,
            finished: false,
            tieValue: solvedCount
          });
        }
      }
    }
  };

  const handleRevealNextClue = () => {
    if (clueIdx >= 4 || roundOutcome || finished) return;
    setClueIdx((c) => c + 1);
    soundFX.playTick();
  };

  if (!currentPlace) return null;
  const currentCluePoints = GUESS_PLACE_CLUE_POINTS[clueIdx] ?? 20;
  const canEditCategoryInSolo =
    mode === 'solo' &&
    Boolean(onCategoriesChange) &&
    roundIdx === 0 &&
    clueIdx === 0 &&
    strikes === 0 &&
    !roundOutcome &&
    !finished;
  const activeCatMeta = GUESS_PLACE_CATEGORIES.find((c) => c.id === activeCategoryId);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3.5">
      {canEditCategoryInSolo && onCategoriesChange && (
        <CategorySelectorChips
          title="اختر الفئة:"
          packs={GUESS_PLACE_CATEGORIES}
          selectedIds={[activeCategoryId]}
          onChange={onCategoriesChange}
          singleSelect
          accent="teal"
        />
      )}

      <div className="flex items-center justify-between text-xs font-bold text-slate-300">
        <span className="flex items-center gap-2">
          <span>
            التحدي <strong className="text-teal-400 tabular-nums">{roundIdx + 1} / {deck.length}</strong>
          </span>
          <span className="rounded-lg border border-teal-500/35 bg-teal-500/15 px-2 py-0.5 text-[11px] font-extrabold text-teal-200">
            {currentPlace.kind}
          </span>
          {!canEditCategoryInSolo && activeCatMeta && activeCatMeta.id !== 'all' && (
            <span className="hidden text-[11px] text-slate-400 sm:inline">
              ({activeCatMeta.icon} {activeCatMeta.label})
            </span>
          )}
        </span>
        <span className="tabular-nums">
          النقاط: <strong className="text-amber-400">{score}</strong>
        </span>
      </div>

      {/* Strikes & Current Clue Value */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs font-bold">
        <span className="text-slate-300">
          قيمة التخمين الآن:{' '}
          <strong className="text-emerald-400 tabular-nums">{currentCluePoints} نقطة</strong>
        </span>
        <span className="flex items-center gap-1 text-rose-400 tabular-nums">
          <XCircle className="h-3.5 w-3.5" />
          أخطاء: {strikes}/{GUESS_PLACE_MAX_STRIKES}
        </span>
      </div>

      {/* Progressive Clues */}
      <div className="space-y-2">
        {currentPlace.clues.slice(0, clueIdx + 1).map((clue, i) => (
          <div
            key={i}
            className="animate-pop-in flex items-start gap-2.5 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-100"
          >
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
            <span>
              <strong className="ml-1 text-xs text-teal-300">تلميح {i + 1}:</strong>
              {clue}
            </span>
          </div>
        ))}
      </div>

      {!roundOutcome && !finished && (
        <>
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
              className="flex-1 rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm font-bold text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={!query.trim()}
              onClick={() => submitAnswer(query)}
              className="flex min-h-[48px] items-center gap-1.5 rounded-2xl bg-teal-500 px-4 text-sm font-extrabold text-slate-950 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              <span>تخمين</span>
            </button>
          </div>

          {/* Autocomplete Suggestions */}
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => submitAnswer(s.canonicalName)}
                  className="min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 transition-colors hover:border-teal-400 hover:text-white"
                >
                  {s.canonicalName}
                </button>
              ))}
            </div>
          )}

          {clueIdx < 4 && (
            <button
              type="button"
              onClick={handleRevealNextClue}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 text-xs font-extrabold text-amber-300 hover:border-amber-400"
            >
              <Lightbulb className="h-4 w-4" />
              <span>كشف التلميح التالي (تصبح القيمة {GUESS_PLACE_CLUE_POINTS[clueIdx + 1]} نقطة)</span>
            </button>
          )}
        </>
      )}

      {roundOutcome && !finished && (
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
              : `انتهت المحاولات — الإجابة الصحيحة: ${roundOutcome.answer}`}
          </p>
          {roundOutcome.summary && (
            <p className="mt-1 text-xs font-semibold text-slate-200">{roundOutcome.summary}</p>
          )}
          <button
            type="button"
            onClick={advanceRound}
            className="mt-3 min-h-[44px] rounded-xl bg-amber-500 px-6 text-sm font-extrabold text-slate-950"
          >
            {roundIdx + 1 >= deck.length ? 'عرض النتيجة النهائية' : 'التحدي التالي'}
          </button>
        </div>
      )}

      {finished && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-center">
          <p className="text-base font-extrabold text-teal-300">
            أحسنت! مجموعك النهائي: {score} نقطة (أصبت {solvedCount} من {deck.length})
          </p>
          {mode === 'solo' && onRestartSolo && (
            <button
              type="button"
              onClick={onRestartSolo}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-extrabold text-slate-950"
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

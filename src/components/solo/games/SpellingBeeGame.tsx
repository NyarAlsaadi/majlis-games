import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Delete,
  Flag,
  Grid2x2,
  RotateCw,
  Shuffle,
  Timer,
  Trophy,
  X
} from 'lucide-react';
import { SPELLING_BEE_PUZZLES, type SpellingBeePuzzle, type SpellingBeeWord } from '../../../data/spellingBeeData';
import {
  buildSpellingBeeHintMatrix,
  buildSpellingBeeShareText,
  computeSpellingBeeWordDiff,
  evaluateSpellingBeeGuess,
  formatMmSs,
  getLocalDateKey,
  getSpellingBeeRankProgress,
  pickDailySpellingBeePuzzle,
  pickNextSoloSpellingBeePuzzle,
  pickSeededSpellingBeePuzzle,
  resolveSpellingBeeTiebreaker,
  scoreSpellingBeeWord,
  SPELLING_BEE_DEFAULT_DUEL_MINUTES,
  SPELLING_BEE_MAX_TYPED,
  SPELLING_BEE_RANKS
} from '../../../engine/spellingBeeLogic';
import { normalizeArabicWord } from '../../../utils/arabicNormalize';
import { seededShuffle } from '../../../utils/seededRandom';
import {
  clearSpellingBeeAutosave,
  loadSpellingBeeAutosave,
  recordSpellingBeeOutcome,
  saveSpellingBeeAutosave
} from '../../../utils/storage';
import {
  feedbackBuzzer,
  feedbackFreezeChime,
  feedbackHoneycombTap,
  feedbackLockClick,
  feedbackSuccess
} from '../../../utils/soundHaptics';
import { toArabicDigits } from '../../../engine/gameLogic';
import { OfficialStamp } from '../../OfficialStamp';
import type { SoloGameComponentProps } from '../soloGameProps';

// Flat-top regular hex geometry inside 320x288 viewBox
const HEX_VB_W = 320;
const HEX_VB_H = 288;
const HEX_RADIUS = 45;
const HEX_DIST = Math.sqrt(3) * HEX_RADIUS + 7; // ~84.94
const HEX_CX = HEX_VB_W / 2;
const HEX_CY = HEX_VB_H / 2;
const HEX_BTN_W_PCT = ((HEX_RADIUS * 2) / HEX_VB_W) * 100;
const HEX_BTN_H_PCT = ((HEX_RADIUS * Math.sqrt(3)) / HEX_VB_H) * 100;

const OUTER_ANGLES_DEG = [-90, -30, 30, 90, 150, 210] as const;
const OUTER_POSITIONS = OUTER_ANGLES_DEG.map((deg) => {
  const rad = (deg * Math.PI) / 180;
  return {
    leftPct: ((HEX_CX + HEX_DIST * Math.cos(rad)) / HEX_VB_W) * 100,
    topPct: ((HEX_CY + HEX_DIST * Math.sin(rad)) / HEX_VB_H) * 100
  };
});

const FLAT_TOP_HEX_POINTS = '25,2 75,2 98,43.3 75,84.6 25,84.6 2,43.3';

interface FeedbackBanner {
  id: number;
  text: string;
  tone: 'ok' | 'pangram' | 'warn' | 'err';
}

export function SpellingBeeGame({
  mode,
  matchSeed,
  spellingBeeMode = 'daily',
  spellingBeeTimerMinutes = 5,
  totalRounds,
  duelStartedAt,
  clockOffsetMs = 0,
  duelFinished = false,
  duelWinner = null,
  duelWinReason = null,
  opponentName = 'خصمك',
  opponentProgress,
  rematchRequestedByMe = false,
  rematchRequestedByOpponent = false,
  onProgress,
  onSoloComplete,
  onRestartSolo,
  onRequestRematch,
  onExit
}: SoloGameComponentProps) {
  const isDuel = mode === 'duel';
  const effectiveSoloMode: 'daily' | 'open' | 'timed' = spellingBeeMode;
  const dateKey = useMemo(() => getLocalDateKey(), []);
  const validIds = useMemo(() => new Set(SPELLING_BEE_PUZZLES.map((p) => p.id)), []);

  // Determine initial puzzle & restore validated Solo autosave if applicable
  const initialSetup = useMemo(() => {
    let puzzle: SpellingBeePuzzle;
    let restoredFound: string[] = [];
    let restoredScore = 0;
    let restoredElapsed = 0;

    if (isDuel) {
      puzzle = pickSeededSpellingBeePuzzle(SPELLING_BEE_PUZZLES, matchSeed);
    } else if (effectiveSoloMode === 'daily') {
      puzzle = pickDailySpellingBeePuzzle(SPELLING_BEE_PUZZLES, dateKey);
      const saved = loadSpellingBeeAutosave(validIds, 'daily', dateKey);
      if (saved && saved.puzzleId === puzzle.id) {
        const wordSet = new Set(puzzle.words.map((w) => w.normalized));
        restoredFound = saved.foundNormalized.filter((w) => wordSet.has(w));
        restoredScore = restoredFound.reduce((sum, norm) => {
          const entry = puzzle.words.find((x) => x.normalized === norm);
          return sum + scoreSpellingBeeWord(norm, Boolean(entry?.isPangram));
        }, 0);
        restoredElapsed = saved.elapsedMs;
      }
    } else if (effectiveSoloMode === 'open') {
      const saved = loadSpellingBeeAutosave(validIds, 'open');
      if (saved) {
        puzzle =
          SPELLING_BEE_PUZZLES.find((p) => p.id === saved.puzzleId) ??
          pickNextSoloSpellingBeePuzzle(SPELLING_BEE_PUZZLES);
        const wordSet = new Set(puzzle.words.map((w) => w.normalized));
        restoredFound = saved.foundNormalized.filter((w) => wordSet.has(w));
        restoredScore = restoredFound.reduce((sum, norm) => {
          const entry = puzzle.words.find((x) => x.normalized === norm);
          return sum + scoreSpellingBeeWord(norm, Boolean(entry?.isPangram));
        }, 0);
        restoredElapsed = saved.elapsedMs;
      } else {
        puzzle = pickNextSoloSpellingBeePuzzle(SPELLING_BEE_PUZZLES);
      }
    } else {
      puzzle = pickNextSoloSpellingBeePuzzle(SPELLING_BEE_PUZZLES);
    }

    const outer = puzzle.letters.filter((l) => l !== puzzle.centerLetter);
    return { puzzle, outer, restoredFound, restoredScore, restoredElapsed };
  }, [dateKey, effectiveSoloMode, isDuel, matchSeed, validIds]);

  const puzzle = initialSetup.puzzle;
  const durationMinutes = isDuel
    ? totalRounds === 5
      ? 5
      : SPELLING_BEE_DEFAULT_DUEL_MINUTES
    : effectiveSoloMode === 'timed'
      ? spellingBeeTimerMinutes
      : null;
  const durationMs = durationMinutes ? durationMinutes * 60_000 : null;

  const [outerLetters, setOuterLetters] = useState<string[]>(() => initialSetup.outer);
  const [shuffleFade, setShuffleFade] = useState(false);
  const [typed, setTyped] = useState('');
  const [foundList, setFoundList] = useState<string[]>(() => initialSetup.restoredFound);
  const [score, setScore] = useState<number>(() => initialSetup.restoredScore);
  const [lastScoreAtMs, setLastScoreAtMs] = useState<number>(0);

  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [pangramStampKey, setPangramStampKey] = useState<number | null>(null);
  const [pangramStampText, setPangramStampText] = useState<string>('');
  const [shakeTyped, setShakeTyped] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSort, setDrawerSort] = useState<'length' | 'alpha'>('length');
  const [hintsOpen, setHintsOpen] = useState(false);
  const [giveUpArmed, setGiveUpArmed] = useState(false);
  const [endedLocal, setEndedLocal] = useState(false);
  const [surrenderedLocal, setSurrenderedLocal] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [duelTab, setDuelTab] = useState<'mine' | 'rival' | 'shared' | 'all'>('all');

  const mountTsRef = useRef<number>(Date.now());
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stampTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const giveUpTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const soloRecordedRef = useRef(false);
  const finishedProgressSentRef = useRef(false);

  const phaseEndsAt = useMemo(() => {
    if (!durationMs) return null;
    if (isDuel) {
      const anchor = duelStartedAt ?? mountTsRef.current;
      return anchor + durationMs;
    }
    return mountTsRef.current + Math.max(1000, durationMs - initialSetup.restoredElapsed);
  }, [duelStartedAt, durationMs, initialSetup.restoredElapsed, isDuel]);

  const [remainingMs, setRemainingMs] = useState<number | null>(() =>
    durationMs ? Math.max(0, (phaseEndsAt ?? Date.now() + durationMs) - Date.now()) : null
  );

  const foundSet = useMemo(() => new Set(foundList), [foundList]);
  const foundEntries = useMemo(() => {
    const entries = foundList
      .map((norm) => puzzle.words.find((w) => w.normalized === norm))
      .filter((x): x is SpellingBeeWord => Boolean(x));
    if (drawerSort === 'alpha') {
      return [...entries].sort((a, b) => a.word.localeCompare(b.word, 'ar'));
    }
    return [...entries].sort(
      (a, b) => b.normalized.length - a.normalized.length || a.word.localeCompare(b.word, 'ar')
    );
  }, [drawerSort, foundList, puzzle.words]);

  const pangramCount = useMemo(
    () => foundEntries.filter((w) => w.isPangram).length,
    [foundEntries]
  );
  const rankInfo = useMemo(
    () => getSpellingBeeRankProgress(score, puzzle.maxPoints),
    [puzzle.maxPoints, score]
  );
  const hintMatrix = useMemo(
    () => (!isDuel ? buildSpellingBeeHintMatrix(puzzle, foundSet) : null),
    [foundSet, isDuel, puzzle]
  );

  const stateRef = useRef({
    typed,
    foundList,
    foundSet,
    score,
    pangramCount,
    lastScoreAtMs,
    endedLocal,
    duelFinished
  });
  stateRef.current = {
    typed,
    foundList,
    foundSet,
    score,
    pangramCount,
    lastScoreAtMs,
    endedLocal,
    duelFinished
  };

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
      if (giveUpTimerRef.current) clearTimeout(giveUpTimerRef.current);
    };
  }, []);

  const showFeedback = useCallback((text: string, tone: FeedbackBanner['tone'], ms = 1800) => {
    setFeedback({ id: Date.now(), text, tone });
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setFeedback(null);
    }, ms);
  }, []);

  const triggerShake = useCallback(() => {
    setShakeTyped(true);
    setTimeout(() => setShakeTyped(false), 320);
  }, []);

  // Push read-only duel progress (ZERO word leaks while active!)
  const sendDuelUpdate = useCallback(
    (params: {
      nextScore: number;
      nextFound: string[];
      nextPangrams: number;
      nextLastScoreAtMs: number;
      finished: boolean;
      gaveUp?: boolean;
    }) => {
      if (!isDuel || !onProgress) return;
      const elapsedMs = Math.max(0, Date.now() - (duelStartedAt ?? mountTsRef.current));
      onProgress({
        stageLabel: params.finished
          ? `أنهى (${params.nextFound.length} كلمات)`
          : `وجد ${params.nextFound.length} كلمات`,
        score: params.nextScore,
        finished: params.finished,
        tieValue: params.nextFound.length,
        elapsedMs,
        pangramCount: params.nextPangrams,
        lastScoreAtMs: params.nextLastScoreAtMs,
        gaveUp: params.gaveUp,
        detailText: `${params.nextScore} نقطة • ${params.nextFound.length} كلمات • ${params.nextPangrams} شاملة`,
        // STRICT ANTI-LEAK: send foundWords ONLY once finished === true!
        ...(params.finished ? { foundWords: params.nextFound } : {})
      });
    },
    [duelStartedAt, isDuel, onProgress]
  );

  // Send initial zero-state update when duel mounts
  useEffect(() => {
    if (!isDuel) return;
    sendDuelUpdate({
      nextScore: 0,
      nextFound: [],
      nextPangrams: 0,
      nextLastScoreAtMs: 0,
      finished: false
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDuel, matchSeed]);

  // Persist Solo autosave (Daily & Open modes)
  useEffect(() => {
    if (isDuel || endedLocal || effectiveSoloMode === 'timed') return;
    if (foundList.length === 0 && score === 0) return;
    saveSpellingBeeAutosave({
      puzzleId: puzzle.id,
      modeKey: effectiveSoloMode,
      dateKey: effectiveSoloMode === 'daily' ? dateKey : undefined,
      foundNormalized: foundList,
      score,
      elapsedMs: Math.max(0, Date.now() - mountTsRef.current + initialSetup.restoredElapsed),
      updatedAt: Date.now()
    });
  }, [dateKey, effectiveSoloMode, endedLocal, foundList, initialSetup.restoredElapsed, isDuel, puzzle.id, score]);

  const finishLocalRun = useCallback(
    (gaveUp: boolean) => {
      if (endedLocal) return;
      setEndedLocal(true);
      if (gaveUp) setSurrenderedLocal(true);
      setGiveUpArmed(false);
      setTyped('');
      feedbackFreezeChime();

      if (isDuel) {
        if (!finishedProgressSentRef.current) {
          finishedProgressSentRef.current = true;
          sendDuelUpdate({
            nextScore: stateRef.current.score,
            nextFound: stateRef.current.foundList,
            nextPangrams: stateRef.current.pangramCount,
            nextLastScoreAtMs: stateRef.current.lastScoreAtMs,
            finished: true,
            gaveUp
          });
        }
        return;
      }

      clearSpellingBeeAutosave();
      if (!soloRecordedRef.current) {
        soloRecordedRef.current = true;
        const rp = getSpellingBeeRankProgress(stateRef.current.score, puzzle.maxPoints);
        recordSpellingBeeOutcome({
          score: stateRef.current.score,
          rankLabel: rp.currentRank.label,
          isQueen: rp.currentRank.id === 'queen',
          isDaily: effectiveSoloMode === 'daily',
          dateKey
        });
        onSoloComplete?.(stateRef.current.score, stateRef.current.pangramCount);
      }
    },
    [dateKey, effectiveSoloMode, endedLocal, isDuel, onSoloComplete, puzzle.maxPoints, sendDuelUpdate]
  );

  // Authoritative countdown timer (zero freeze, zero negative digits)
  useEffect(() => {
    if (!phaseEndsAt || endedLocal || duelFinished) return;
    const tick = () => {
      const now = Date.now() + (isDuel ? clockOffsetMs : 0);
      const left = Math.max(0, phaseEndsAt - now);
      setRemainingMs(left);
      if (left <= 0) {
        finishLocalRun(false);
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [clockOffsetMs, duelFinished, endedLocal, finishLocalRun, isDuel, phaseEndsAt]);

  // If duel ended externally (e.g. opponent disconnect forfeit), ensure local run locks cleanly
  useEffect(() => {
    if (isDuel && duelFinished && !endedLocal) {
      setEndedLocal(true);
      setTyped('');
    }
  }, [duelFinished, endedLocal, isDuel]);

  const handleLetterTap = useCallback(
    (letter: string) => {
      if (stateRef.current.endedLocal || stateRef.current.duelFinished) return;
      if (stateRef.current.typed.length >= SPELLING_BEE_MAX_TYPED) {
        showFeedback('الحد الأقصى ١٢ حرفاً', 'warn', 1100);
        return;
      }
      feedbackHoneycombTap(letter === puzzle.centerLetter);
      setTyped((prev) => (prev.length >= SPELLING_BEE_MAX_TYPED ? prev : prev + letter));
    },
    [puzzle.centerLetter, showFeedback]
  );

  const handleBackspace = useCallback(() => {
    if (stateRef.current.endedLocal || stateRef.current.duelFinished) return;
    if (!stateRef.current.typed) return;
    feedbackLockClick();
    setTyped((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    if (stateRef.current.endedLocal || stateRef.current.duelFinished) return;
    if (!stateRef.current.typed) return;
    feedbackLockClick();
    setTyped('');
  }, []);

  const handleShuffle = useCallback(() => {
    if (stateRef.current.endedLocal || stateRef.current.duelFinished) return;
    feedbackLockClick();
    setShuffleFade(true);
    setTimeout(() => {
      setOuterLetters((prev) => seededShuffle(prev, Math.random));
      setShuffleFade(false);
    }, 110);
  }, []);

  const handleSubmit = useCallback(() => {
    const st = stateRef.current;
    if (st.endedLocal || st.duelFinished) return;
    const raw = st.typed.trim();
    if (!raw) return;

    const evalRes = evaluateSpellingBeeGuess(puzzle, raw, st.foundSet);
    setTyped('');

    if (!evalRes.ok) {
      feedbackBuzzer();
      triggerShake();
      showFeedback(
        evalRes.message,
        evalRes.status === 'already_found' || evalRes.status === 'has_al_prefix' ? 'warn' : 'err',
        1900
      );
      return;
    }

    const nextFound = [...st.foundList, evalRes.normalized];
    const nextScore = st.score + evalRes.pointsEarned;
    const nextPangrams = st.pangramCount + (evalRes.status === 'pangram' ? 1 : 0);
    const nowElapsed = Math.max(1, Date.now() - (duelStartedAt ?? mountTsRef.current));

    setFoundList(nextFound);
    setScore(nextScore);
    setLastScoreAtMs(nowElapsed);

    if (evalRes.status === 'pangram') {
      feedbackSuccess();
      setPangramStampText(evalRes.message);
      setPangramStampKey(Date.now());
      if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
      stampTimerRef.current = setTimeout(() => setPangramStampKey(null), 1600);
      showFeedback(`🌟 كلمة شاملة! ${evalRes.wordEntry?.word ?? ''} (+${evalRes.pointsEarned})`, 'pangram', 2400);
    } else {
      feedbackSuccess();
      showFeedback(`${evalRes.wordEntry?.word ?? ''} • ${evalRes.message}`, 'ok', 1600);
    }

    // Celebrate hitting 100% Queen Bee in Solo!
    if (!isDuel && nextScore >= puzzle.maxPoints) {
      setTimeout(() => finishLocalRun(false), 650);
      return;
    }

    if (isDuel) {
      sendDuelUpdate({
        nextScore,
        nextFound,
        nextPangrams,
        nextLastScoreAtMs: nowElapsed,
        finished: false
      });
    }
  }, [duelStartedAt, finishLocalRun, isDuel, puzzle, sendDuelUpdate, showFeedback, triggerShake]);

  // Safe physical keyboard handler (desktop / iPad)
  useEffect(() => {
    if (endedLocal || duelFinished) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        handleShuffle();
        return;
      }
      if (e.key.length === 1 && /[\u0600-\u06FF]/.test(e.key)) {
        const norm = normalizeArabicWord(e.key);
        if (norm && norm.length === 1) {
          e.preventDefault();
          handleLetterTap(norm);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [duelFinished, endedLocal, handleBackspace, handleLetterTap, handleShuffle, handleSubmit]);

  const handleGiveUpTap = useCallback(() => {
    if (!giveUpArmed) {
      setGiveUpArmed(true);
      feedbackLockClick();
      if (giveUpTimerRef.current) clearTimeout(giveUpTimerRef.current);
      giveUpTimerRef.current = setTimeout(() => setGiveUpArmed(false), 3800);
      return;
    }
    finishLocalRun(true);
  }, [finishLocalRun, giveUpArmed]);

  const handleCopyShare = useCallback(async () => {
    const modeLabel = isDuel
      ? `تحدي ١ ضد ١ (${durationMinutes ?? 3} د)`
      : effectiveSoloMode === 'daily'
        ? 'تحدّي اليوم'
        : effectiveSoloMode === 'timed'
          ? `تحدي ${durationMinutes ?? 5} د`
          : 'جلسة مفتوحة';
    const text = buildSpellingBeeShareText({
      modeLabel,
      rankLabel: rankInfo.currentRank.label,
      score,
      maxPoints: puzzle.maxPoints,
      foundCount: foundList.length,
      totalWords: puzzle.words.length,
      pangramCount,
      dateKey: !isDuel && effectiveSoloMode === 'daily' ? dateKey : undefined
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      feedbackSuccess();
      setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      showFeedback('تعذر النسخ — جرّب يدوياً', 'warn', 1600);
    }
  }, [
    dateKey,
    durationMinutes,
    effectiveSoloMode,
    foundList.length,
    isDuel,
    pangramCount,
    puzzle.maxPoints,
    puzzle.words.length,
    rankInfo.currentRank.label,
    score,
    showFeedback
  ]);

  // Precompute 1v1 side-by-side comparison ONLY once duelFinished === true
  const duelDiff = useMemo(() => {
    if (!isDuel || !duelFinished) return null;
    const rivalWords = opponentProgress?.foundWords ?? [];
    return computeSpellingBeeWordDiff(puzzle, foundList, rivalWords);
  }, [duelFinished, foundList, isDuel, opponentProgress?.foundWords, puzzle]);

  const duelTieInfo = useMemo(() => {
    if (!isDuel || !duelFinished) return null;
    return resolveSpellingBeeTiebreaker(
      { score, pangramCount, uniqueWords: foundList.length, lastScoreAtMs },
      {
        score: opponentProgress?.score ?? 0,
        pangramCount: opponentProgress?.pangramCount ?? 0,
        uniqueWords: opponentProgress?.foundWords?.length ?? opponentProgress?.tieValue ?? 0,
        lastScoreAtMs: opponentProgress?.lastScoreAtMs ?? 0
      }
    );
  }, [duelFinished, foundList.length, isDuel, lastScoreAtMs, opponentProgress, pangramCount, score]);

  // ============================================================================
  // POST-RUN: 1v1 WAITING (ANTI-LEAK)
  // ============================================================================
  if (isDuel && endedLocal && !duelFinished) {
    return (
      <div className="my-auto flex flex-col items-center gap-4 rounded-3xl border border-[#D4A359]/30 bg-[#0E1117] p-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D4A359]/40 bg-[#D4A359]/15 text-2xl">
          ⏳
        </div>
        <h2 className="text-xl font-black text-white">
          {surrenderedLocal ? 'أنهيت جولتك مبكراً' : 'انتهى وقتك!'}
        </h2>
        <p className="max-w-xs text-sm font-bold leading-relaxed text-slate-300">
          انتهيت — ستنكشف الكلمات والنتائج فور انتهاء وقت خصمك.
        </p>
        <div className="grid w-full max-w-xs grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-[#07080B] p-3 tabular-nums">
          <div>
            <p className="text-[11px] font-bold text-slate-400">نقاطك</p>
            <p className="text-lg font-black text-[#E9C686]">{score}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400">كلماتك</p>
            <p className="text-lg font-black text-white">{foundList.length}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400">شاملة</p>
            <p className="text-lg font-black text-amber-300">{pangramCount}</p>
          </div>
        </div>
        {remainingMs !== null && (
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-400 tabular-nums">
            <Timer className="h-3.5 w-3.5 text-[#D4A359]" />
            <span>الوقت المتبقي للمنافسة: {formatMmSs(remainingMs)}</span>
          </p>
        )}
      </div>
    );
  }

  // ============================================================================
  // POST-RUN: 1v1 SIDE-BY-SIDE REVEAL & TIEBREAKER
  // ============================================================================
  if (isDuel && duelFinished && duelDiff) {
    const verdictText =
      duelWinReason === 'forfeit' && duelWinner === 'me'
        ? 'فوز بالانسحاب 🏆'
        : duelWinner === 'me'
          ? 'أنت الفائز! 🏆'
          : duelWinner === 'opponent'
            ? `فاز ${opponentName}!`
            : 'تعادل متكافئ 🤝';

    const tabWords =
      duelTab === 'mine'
        ? duelDiff.mineOnly
        : duelTab === 'rival'
          ? duelDiff.rivalOnly
          : duelTab === 'shared'
            ? duelDiff.shared
            : duelDiff.allWords;
    const mySet = foundSet;
    const rivalSet = new Set(opponentProgress?.foundWords ?? []);

    return (
      <div
        data-testid="bee-duel-reveal"
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-2"
      >
        <div
          className={`majlis-card rounded-3xl border p-4 text-center ${
            duelWinner === 'me'
              ? 'foil-shimmer border-[#D4A359]/60 bg-[#0E1117]'
              : duelWinner === 'opponent'
                ? 'border-rose-500/40 bg-[#0E1117]'
                : 'border-amber-400/40 bg-[#0E1117]'
          }`}
        >
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D4A359]/15 text-[#E9C686]">
            <Trophy className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-black text-white">{verdictText}</h2>
          <p className="mt-1 text-xs font-bold text-[#E9C686]">
            {duelWinReason === 'forfeit'
              ? 'غادر الخصم أو انقطع اتصاله عن التحدي.'
              : duelTieInfo?.reasonArabic}
          </p>
          <p className="mt-1 text-[10px] font-bold text-slate-400">
            معيار الحسم: أعلى نقاط ← أكثر شاملة ← أكثر كلمات ← أسرع آخر كلمة
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs tabular-nums">
            <div className="rounded-xl border border-[#D4A359]/30 bg-[#07080B] p-2.5">
              <p className="font-extrabold text-[#E9C686]">أنت</p>
              <p className="mt-0.5 text-lg font-black text-white">{score} نقطة</p>
              <p className="text-[11px] text-slate-400">
                {foundList.length} كلمات · {pangramCount} شاملة
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#07080B] p-2.5">
              <p className="truncate font-extrabold text-sky-300">{opponentName}</p>
              <p className="mt-0.5 text-lg font-black text-white">
                {opponentProgress?.score ?? 0} نقطة
              </p>
              <p className="text-[11px] text-slate-400">
                {opponentProgress?.foundWords?.length ?? opponentProgress?.tieValue ?? 0} كلمات ·{' '}
                {opponentProgress?.pangramCount ?? 0} شاملة
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={rematchRequestedByMe && !rematchRequestedByOpponent}
              onClick={onRequestRematch}
              data-testid="bee-rematch-btn"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#D4A359] px-4 text-sm font-black text-[#07080B] transition-colors hover:bg-[#E9C686] disabled:opacity-60"
            >
              <RotateCw className="h-4 w-4" />
              <span>
                {rematchRequestedByOpponent && !rematchRequestedByMe
                  ? 'قبول تحدي جديد 🔁'
                  : rematchRequestedByMe && !rematchRequestedByOpponent
                    ? 'بانتظار الخصم...'
                    : 'تحدي جديد 🔁'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#121620] px-3.5 text-xs font-extrabold text-slate-200 hover:border-[#D4A359]/50"
            >
              {copiedShare ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              <span>{copiedShare ? 'تم النسخ' : 'نسخ النتيجة'}</span>
            </button>
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-white/10 bg-[#07080B] px-3.5 text-xs font-bold text-slate-300"
              >
                خروج
              </button>
            )}
          </div>
        </div>

        {/* 4 Side-by-Side Comparison Tabs */}
        <div className="rounded-3xl border border-white/10 bg-[#0E1117] p-3">
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#07080B] p-1 text-[11px] font-extrabold">
            {(
              [
                { id: 'mine', label: `كلماتك (${duelDiff.mineOnly.length})` },
                { id: 'rival', label: `خصمك (${duelDiff.rivalOnly.length})` },
                { id: 'shared', label: `مشتركة (${duelDiff.shared.length})` },
                { id: 'all', label: `الكل (${duelDiff.allWords.length})` }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDuelTab(t.id)}
                className={`min-h-[34px] rounded-lg px-1 transition-colors tabular-nums ${
                  duelTab === t.id
                    ? 'bg-[#D4A359] text-[#07080B]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {tabWords.length === 0 ? (
              <p className="w-full py-4 text-center text-xs font-bold text-slate-400">
                لا توجد كلمات في هذا القسم
              </p>
            ) : (
              tabWords.map((w) => {
                const iFound = mySet.has(w.normalized);
                const rFound = rivalSet.has(w.normalized);
                return (
                  <span
                    key={w.normalized}
                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold ${
                      w.isPangram
                        ? 'border-[#D4A359] bg-[#D4A359]/20 text-[#F3D79B]'
                        : iFound
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                          : rFound
                            ? 'border-sky-500/40 bg-sky-500/10 text-sky-200'
                            : 'border-white/10 bg-[#07080B] text-slate-300'
                    }`}
                  >
                    <span>{w.word}</span>
                    {w.isPangram && <span className="text-[10px]">👑</span>}
                  </span>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // POST-RUN: SOLO FULL WORD REVEAL & SHARE
  // ============================================================================
  if (!isDuel && endedLocal) {
    const allSorted = [...puzzle.words].sort(
      (a, b) => b.normalized.length - a.normalized.length || a.word.localeCompare(b.word, 'ar')
    );
    const isQueen = rankInfo.currentRank.id === 'queen';

    return (
      <div
        data-testid="bee-solo-reveal"
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-3"
      >
        <div
          className={`majlis-card rounded-3xl border border-[#D4A359]/45 bg-[#0E1117] p-5 text-center ${
            isQueen ? 'foil-shimmer' : ''
          }`}
        >
          {isQueen && (
            <OfficialStamp label="ملك الخلية!" variant="gold" className="mx-auto mb-2" />
          )}
          <div className="text-3xl">{rankInfo.currentRank.icon}</div>
          <h2 className="mt-1 text-2xl font-black text-[#E9C686]">{rankInfo.currentRank.label}</h2>
          <p className="mt-1 text-xs font-bold text-slate-300 tabular-nums">
            {score} / {puzzle.maxPoints} نقطة · {foundList.length} / {puzzle.words.length} كلمة ·{' '}
            {pangramCount} شاملة
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleCopyShare}
              data-testid="bee-copy-share-btn"
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#D4A359] px-4 text-sm font-black text-[#07080B] transition-colors hover:bg-[#E9C686]"
            >
              {copiedShare ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedShare ? 'تم نسخ النتيجة!' : '📋 نسخ النتيجة'}</span>
            </button>
            <button
              type="button"
              onClick={() => onRestartSolo?.()}
              data-testid="bee-new-hive-btn"
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#121620] px-4 text-sm font-extrabold text-white hover:border-[#D4A359]/60"
            >
              <RotateCw className="h-4 w-4" />
              <span>خلية جديدة 🔄</span>
            </button>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0E1117] p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-sm font-black text-white">كل كلمات الخلية ({allSorted.length})</h3>
            <span className="text-[11px] font-bold text-slate-400">
              ✅ وجدتها ({foundList.length}) · فاتتك ({allSorted.length - foundList.length})
            </span>
          </div>
          <div className="space-y-1.5">
            {allSorted.map((w) => {
              const found = foundSet.has(w.normalized);
              const pts = scoreSpellingBeeWord(w.normalized, Boolean(w.isPangram));
              return (
                <div
                  key={w.normalized}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                    w.isPangram
                      ? 'border-[#D4A359]/70 bg-[#D4A359]/15'
                      : found
                        ? 'border-emerald-500/35 bg-emerald-500/10'
                        : 'border-white/5 bg-[#07080B]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0">{found ? '✅' : '▫️'}</span>
                    <span
                      className={`font-black ${
                        w.isPangram ? 'text-[#F3D79B]' : found ? 'text-emerald-200' : 'text-slate-200'
                      }`}
                    >
                      {w.word}
                    </span>
                    {w.isPangram && (
                      <span className="rounded-md bg-[#D4A359] px-1.5 py-0.5 text-[10px] font-black text-[#07080B]">
                        شاملة
                      </span>
                    )}
                    {w.hint && (
                      <span className="truncate text-[11px] text-slate-400">— {w.hint}</span>
                    )}
                  </div>
                  <span className="shrink-0 font-bold text-slate-300 tabular-nums">+{pts}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // ACTIVE GAMEPLAY (100dvh PURE CSS / INLINE-SVG GOLDEN HONEYCOMB)
  // ============================================================================
  return (
    <div
      data-testid="spelling-bee-stage"
      className="relative flex min-h-0 flex-1 flex-col justify-between gap-2 select-none"
    >
      {/* Top Rank Progress & Optional Timer / Rival HUD */}
      <div className="shrink-0 space-y-1.5">
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#D4A359]/25 bg-[#0E1117] px-3 py-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1 truncate font-black text-[#E9C686]">
                <span>{rankInfo.currentRank.icon}</span>
                <span>{rankInfo.currentRank.label}</span>
              </span>
              <span className="shrink-0 font-black text-white tabular-nums">
                {score} / {puzzle.maxPoints}
              </span>
            </div>
            {/* Rank Progress Bar with Milestone Dots */}
            <div className="relative mt-2 h-1.5 w-full rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#D4A359] transition-all duration-300"
                style={{ width: `${rankInfo.progressPct}%` }}
              />
              {SPELLING_BEE_RANKS.slice(1, -1).map((r) => (
                <span
                  key={r.id}
                  style={{ right: `${r.pct}%` }}
                  className={`absolute top-1/2 h-2 w-2 -translate-y-1/2 translate-x-1/2 rounded-full border border-[#0E1117] ${
                    rankInfo.progressPct >= r.pct ? 'bg-[#F3D79B]' : 'bg-slate-600'
                  }`}
                />
              ))}
            </div>
            <p className="mt-1.5 text-[10px] font-bold text-slate-400 tabular-nums">
              {rankInfo.nextRank
                ? `باقي ${rankInfo.pointsToNext} نقطة على «${rankInfo.nextRank.label}»`
                : 'وصلت إلى قمة الخلية 👑'}
            </p>
          </div>

          {remainingMs !== null && (
            <div
              data-testid="bee-timer"
              className={`flex shrink-0 flex-col items-center justify-center rounded-xl border px-2.5 py-1 tabular-nums ${
                remainingMs <= 30_000
                  ? 'border-rose-500/60 bg-rose-500/15 text-rose-200'
                  : 'border-[#D4A359]/35 bg-[#07080B] text-[#F3D79B]'
              }`}
            >
              <Timer className="h-3 w-3 opacity-80" />
              <span className="text-sm font-black leading-tight">{formatMmSs(remainingMs)}</span>
            </div>
          )}
        </div>

        {/* Read-only 1v1 Rival HUD Pill (STRICT ZERO WORD LEAK!) */}
        {isDuel && (
          <div
            data-testid="bee-rival-hud"
            className="flex items-center justify-center gap-2 rounded-xl border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-[11px] font-extrabold text-sky-200 tabular-nums"
          >
            <span>
              خصمك: {opponentProgress?.score ?? 0} نقطة • وجد{' '}
              {opponentProgress?.tieValue ?? 0} كلمات
            </span>
          </div>
        )}

        {/* Explicit Crisp 1-Line Rule Banner */}
        <p className="truncate text-center text-[10.5px] font-bold text-slate-400">
          ٣ أحرف فأكثر • الحرف الذهبي إجباري • يُسمح بتكرار الحرف • بدون (الـ)
        </p>

        {/* Found Words Summary Bar + Solo Hint Matrix Button */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            data-testid="bee-found-toggle"
            className="flex min-h-[38px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0E1117] px-3 text-xs font-extrabold text-slate-200 transition-colors hover:border-[#D4A359]/40"
          >
            <span className="truncate tabular-nums">
              وجدت {foundList.length} / {puzzle.words.length} كلمة
              {foundList.length > 0 && !drawerOpen && (
                <span className="mr-2 text-[11px] font-bold text-slate-400">
                  ({foundEntries.slice(-2).map((w) => w.word).join('، ')})
                </span>
              )}
            </span>
            {drawerOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#D4A359]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
            )}
          </button>

          {!isDuel && (
            <button
              type="button"
              onClick={() => setHintsOpen((o) => !o)}
              data-testid="bee-hints-btn"
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-extrabold transition-colors ${
                hintsOpen
                  ? 'border-[#D4A359] bg-[#D4A359]/20 text-[#F3D79B]'
                  : 'border-white/10 bg-[#0E1117] text-slate-300 hover:border-[#D4A359]/40'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              <span>جدول التلميحات</span>
            </button>
          )}
        </div>

        {/* Collapsible Found Words Drawer */}
        {drawerOpen && (
          <div className="max-h-36 overflow-y-auto rounded-2xl border border-white/10 bg-[#0E1117] p-2.5">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold">
              <span className="text-slate-400">الكلمات المكتشفة ({foundEntries.length})</span>
              <button
                type="button"
                onClick={() => setDrawerSort((s) => (s === 'length' ? 'alpha' : 'length'))}
                className="rounded-lg border border-white/10 bg-[#07080B] px-2 py-0.5 text-[#E9C686]"
              >
                {drawerSort === 'length' ? 'حسب الطول' : 'أبجدياً'}
              </button>
            </div>
            {foundEntries.length === 0 ? (
              <p className="py-2 text-center text-xs font-bold text-slate-500">
                ابدأ بتكوين أول كلمة من الخلية الذهبية!
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {foundEntries.map((w) => (
                  <span
                    key={w.normalized}
                    className={`rounded-lg border px-2 py-0.5 text-xs font-extrabold ${
                      w.isPangram
                        ? 'border-[#D4A359] bg-[#D4A359]/20 text-[#F3D79B]'
                        : 'border-white/10 bg-[#07080B] text-slate-200'
                    }`}
                  >
                    {w.word}
                    {w.isPangram ? ' 👑' : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Solo ONLY: Zero-Spoiler Hint Matrix */}
        {!isDuel && hintsOpen && hintMatrix && (
          <div
            data-testid="bee-hint-matrix"
            className="max-h-56 overflow-auto rounded-2xl border border-[#D4A359]/30 bg-[#0E1117] p-2.5 text-[11px] tabular-nums"
          >
            <div className="mb-1.5 flex items-center justify-between font-extrabold">
              <span className="text-[#E9C686]">
                المتبقي: {hintMatrix.totalRemaining} كلمة
              </span>
              <span className="text-amber-300">
                شاملة متبقية: {hintMatrix.pangramsRemaining}
              </span>
            </div>
            <table className="w-full border-collapse text-center">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-1 font-bold">الحرف</th>
                  {hintMatrix.lengths.map((len) => (
                    <th key={len} className="px-1 py-1 font-bold">
                      {toArabicDigits(len)}
                    </th>
                  ))}
                  <th className="py-1 font-bold">المجموع</th>
                </tr>
              </thead>
              <tbody>
                {hintMatrix.rows.map((row) => (
                  <tr key={row.letter} className="border-b border-white/5 last:border-b-0">
                    <td
                      className={`py-1 font-black ${
                        row.isCenter ? 'text-[#D4A359]' : 'text-slate-200'
                      }`}
                    >
                      {row.letter}
                    </td>
                    {hintMatrix.lengths.map((len) => (
                      <td key={len} className="py-1 text-slate-300">
                        {row.byLength[len] || '–'}
                      </td>
                    ))}
                    <td className="py-1 font-black text-white">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Center Stage: Toast + Typed Word Slot + Golden 7-Hex Honeycomb */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2">
        {/* Feedback Toast / Pangram Stamp */}
        <div className="flex h-9 items-center justify-center">
          {pangramStampKey ? (
            <OfficialStamp
              key={pangramStampKey}
              label={pangramStampText}
              variant="gold"
              className="scale-75"
            />
          ) : feedback ? (
            <div
              role="status"
              data-testid="bee-feedback"
              className={`rounded-xl border px-3 py-1 text-xs font-black transition-opacity ${
                feedback.tone === 'pangram'
                  ? 'border-[#D4A359] bg-[#D4A359] text-[#07080B]'
                  : feedback.tone === 'ok'
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : feedback.tone === 'warn'
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-rose-400/60 bg-rose-500/20 text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          ) : null}
        </div>

        {/* Typed Word Slot (Center letter highlights in Brushed Gold live!) */}
        <div
          data-testid="bee-typed-slot"
          className={`flex min-h-[52px] w-full max-w-xs items-center justify-center gap-0.5 rounded-2xl border border-white/10 bg-[#0E1117]/90 px-4 transition-transform ${
            shakeTyped ? 'translate-x-1.5 border-rose-500/60' : ''
          }`}
        >
          {typed.length === 0 ? (
            <span className="text-sm font-bold text-slate-500">اضغط الحروف لتكوين كلمة...</span>
          ) : (
            typed.split('').map((ch, i) => (
              <span
                key={`${ch}-${i}`}
                className={`text-2xl font-black leading-none sm:text-3xl ${
                  ch === puzzle.centerLetter ? 'text-[#D4A359]' : 'text-white'
                }`}
              >
                {ch}
              </span>
            ))
          )}
          <span
            aria-hidden="true"
            className="mr-0.5 inline-block h-6 w-0.5 rounded-full bg-[#D4A359] opacity-80"
          />
        </div>

        {/* Pure CSS / Inline-SVG 7-Hex Golden Honeycomb Flower */}
        <div
          data-testid="bee-honeycomb"
          className="relative w-full max-w-[292px] sm:max-w-[312px]"
          style={{ aspectRatio: `${HEX_VB_W} / ${HEX_VB_H}` }}
        >
          {/* Center Mandatory Brushed-Gold Hex */}
          <button
            type="button"
            onClick={() => handleLetterTap(puzzle.centerLetter)}
            data-testid="bee-hex-center"
            aria-label={`الحرف الذهبي الإجباري ${puzzle.centerLetter}`}
            style={{
              left: '50%',
              top: '50%',
              width: `${HEX_BTN_W_PCT}%`,
              height: `${HEX_BTN_H_PCT}%`
            }}
            className="group absolute -translate-x-1/2 -translate-y-1/2 touch-manipulation transition-transform duration-100 active:scale-90 focus:outline-none"
          >
            <svg
              viewBox="0 0 100 86.6"
              className="h-full w-full drop-shadow-[0_6px_14px_rgba(212,163,89,0.28)]"
              aria-hidden="true"
            >
              <polygon
                points={FLAT_TOP_HEX_POINTS}
                fill="#D4A359"
                stroke="#F3D79B"
                strokeWidth="3"
              />
            </svg>
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-3xl font-black text-[#07080B] sm:text-[34px]">
              {puzzle.centerLetter}
            </span>
          </button>

          {/* 6 Outer Obsidian Hexes */}
          {outerLetters.map((letter, idx) => {
            const pos = OUTER_POSITIONS[idx];
            return (
              <button
                key={`outer-${idx}`}
                type="button"
                onClick={() => handleLetterTap(letter)}
                data-testid={`bee-hex-outer-${idx}`}
                aria-label={`حرف ${letter}`}
                style={{
                  left: `${pos.leftPct}%`,
                  top: `${pos.topPct}%`,
                  width: `${HEX_BTN_W_PCT}%`,
                  height: `${HEX_BTN_H_PCT}%`
                }}
                className="group absolute -translate-x-1/2 -translate-y-1/2 touch-manipulation transition-transform duration-100 active:scale-90 focus:outline-none"
              >
                <svg viewBox="0 0 100 86.6" className="h-full w-full" aria-hidden="true">
                  <polygon
                    points={FLAT_TOP_HEX_POINTS}
                    fill="#121620"
                    stroke="rgba(212,163,89,0.42)"
                    strokeWidth="2.5"
                    className="transition-colors group-hover:fill-[#1A202E]"
                  />
                </svg>
                <span
                  className={`pointer-events-none absolute inset-0 flex items-center justify-center text-2xl font-black text-slate-100 transition-opacity duration-150 sm:text-3xl ${
                    shuffleFade ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  {letter}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lower-Third Thumb-Zone Action Row + 2-Tap End/Reveal */}
      <div className="shrink-0 space-y-2 pb-1">
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleBackspace}
            data-testid="bee-btn-delete"
            aria-label="مسح آخر حرف"
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-[#121620] px-3 text-sm font-extrabold text-slate-200 transition-transform active:scale-95 hover:border-white/30"
          >
            <Delete className="h-4 w-4" />
            <span>مسح</span>
          </button>

          {typed.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="مسح الكلمة كاملة"
              className="flex h-12 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-[#0E1117] text-slate-400 active:scale-95 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleShuffle}
            data-testid="bee-btn-shuffle"
            aria-label="خلط الحروف الخارجية"
            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[#D4A359]/35 bg-[#121620] px-3.5 text-sm font-extrabold text-[#E9C686] transition-transform active:scale-95 hover:border-[#D4A359]/70"
          >
            <Shuffle className="h-4 w-4" />
            <span>خلط</span>
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            data-testid="bee-btn-submit"
            className="inline-flex min-h-[48px] flex-[1.2] items-center justify-center gap-1.5 rounded-2xl bg-[#D4A359] px-4 text-sm font-black text-[#07080B] transition-transform active:scale-95 hover:bg-[#E9C686]"
          >
            <Check className="h-4 w-4 stroke-[3]" />
            <span>تحقّق</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleGiveUpTap}
          data-testid="bee-btn-giveup"
          className={`flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-extrabold transition-colors ${
            giveUpArmed
              ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
              : 'border-white/10 bg-transparent text-slate-400 hover:border-rose-500/30 hover:text-rose-200'
          }`}
        >
          <Flag className="h-3.5 w-3.5" />
          <span>
            {giveUpArmed ? 'اضغط مرة ثانية للتأكيد وإنهاء الجولة' : 'إنهاء وكشف الكلمات'}
          </span>
        </button>
      </div>
    </div>
  );
}

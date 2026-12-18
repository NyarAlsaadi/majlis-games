import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, Copy, Flag, Lock, RotateCcw } from 'lucide-react';
import {
  evaluateWordleGuess,
  getLocalDateKey,
  isValidWordleGuess,
  mergeWordleKeyboardStates,
  normalizeWordleInput,
  pickDailyWordleTarget,
  pickWordleTarget,
  WORDLE_MAX_GUESSES,
  WORDLE_WORD_LENGTH,
  type WordleLetterEvaluation
} from '../../../engine/soloGamesLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import {
  loadWordleDistribution,
  loadWordleProgress,
  recordWordleWinDistribution,
  saveWordleProgress,
  type WordleGuessDistribution
} from '../../../utils/storage';
import { copyToClipboard, formatWordleShareText } from '../../../utils/whatsappShare';
import { ArabicKeyboard } from '../../ui/ArabicKeyboard';
import type { SoloGameComponentProps } from '../soloGameProps';

const ALL_VALID_KEYS = new Set(
  Array.from('ابتثجحخدذرزسشصضطظعغفقكلمنهوي')
);

const CELL_COLORS: Record<WordleLetterEvaluation, string> = {
  correct: 'border-emerald-500 bg-emerald-600 text-white',
  present: 'border-amber-500 bg-amber-500 text-slate-950',
  absent: 'border-slate-700 bg-slate-800 text-slate-400'
};

export function ArabicWordleGame({
  mode,
  matchSeed,
  wordleDailyMode = false,
  duelStartedAt,
  duelRivalFinished = false,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const isDaily = mode === 'solo' && wordleDailyMode;
  const dateKey = useMemo(() => getLocalDateKey(), []);
  const targetWord = useMemo(
    () => (isDaily ? pickDailyWordleTarget(dateKey) : pickWordleTarget(mulberry32(matchSeed))),
    [dateKey, isDaily, matchSeed]
  );

  const initialDaily = useMemo(() => {
    if (!isDaily) return null;
    const saved = loadWordleProgress(dateKey);
    if (saved && saved.target === targetWord) return saved;
    return null;
  }, [dateKey, isDaily, targetWord]);

  const [guesses, setGuesses] = useState<string[]>(() => initialDaily?.guesses ?? []);
  const [currentGuess, setCurrentGuess] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>(() => initialDaily?.status ?? 'playing');
  const [gaveUp, setGaveUp] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [distribution, setDistribution] = useState<WordleGuessDistribution>(() =>
    loadWordleDistribution()
  );

  const duelStartedAtRef = useRef(duelStartedAt);
  duelStartedAtRef.current = duelStartedAt;
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onSoloCompleteRef = useRef(onSoloComplete);
  onSoloCompleteRef.current = onSoloComplete;

  const startTimeRef = useRef<number>(duelStartedAt || Date.now());
  const reportedEndRef = useRef(Boolean(initialDaily && initialDaily.status !== 'playing'));
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [revealedRowCount, setRevealedRowCount] = useState<number>(
    () => initialDaily?.guesses.length ?? 0
  );

  useEffect(() => {
    if (isDaily) {
      const saved = loadWordleProgress(dateKey);
      if (saved && saved.target === targetWord) {
        setGuesses(saved.guesses);
        setStatus(saved.status);
        setRevealedRowCount(saved.guesses.length);
        reportedEndRef.current = saved.status !== 'playing';
      } else {
        setGuesses([]);
        setStatus('playing');
        setRevealedRowCount(0);
        reportedEndRef.current = false;
      }
    } else {
      setGuesses([]);
      setStatus('playing');
      setRevealedRowCount(0);
      reportedEndRef.current = false;
    }
    setCurrentGuess('');
    setNotice(null);
    setGaveUp(false);
    setConfirmSurrender(false);
    setCopiedShare(false);
    setDistribution(loadWordleDistribution());
    startTimeRef.current = duelStartedAtRef.current || Date.now();
  }, [matchSeed, isDaily, dateKey, targetWord]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (guesses.length <= revealedRowCount) {
      if (guesses.length < revealedRowCount) {
        setRevealedRowCount(guesses.length);
      }
      return;
    }
    const raf = requestAnimationFrame(() => {
      setRevealedRowCount(guesses.length);
    });
    return () => cancelAnimationFrame(raf);
  }, [guesses.length, revealedRowCount]);

  useEffect(() => {
    if (!confirmSurrender) return;
    const t = setTimeout(() => setConfirmSurrender(false), 4500);
    return () => clearTimeout(t);
  }, [confirmSurrender]);

  const showTempNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const keyboardStates = useMemo(
    () => mergeWordleKeyboardStates(guesses, targetWord),
    [guesses, targetWord]
  );

  const canRevealAnswerInMode = mode === 'solo' || duelRivalFinished;

  const handleSurrender = useCallback(() => {
    if (status !== 'playing') return;
    if (!confirmSurrender) {
      setConfirmSurrender(true);
      return;
    }
    setConfirmSurrender(false);
    setGaveUp(true);
    setStatus('lost');
    soundFX.playBuzzer();
    if (isDaily) {
      saveWordleProgress({ dateKey, target: targetWord, guesses, status: 'lost' });
    }
    const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
    if (mode === 'solo' && !reportedEndRef.current) {
      reportedEndRef.current = true;
      setDistribution(recordWordleWinDistribution(false, guesses.length));
      onSoloCompleteRef.current?.(0, 0);
    } else if (mode === 'duel' && !reportedEndRef.current) {
      reportedEndRef.current = true;
      onProgressRef.current?.({
        stageLabel: 'استسلم 🏳️',
        score: 0,
        finished: true,
        won: false,
        solved: false,
        attempts: guesses.length,
        gaveUp: true,
        tieValue: -100,
        elapsedMs,
        detailText: 'استسلم في الجولة'
      });
    }
  }, [confirmSurrender, dateKey, guesses, isDaily, mode, status, targetWord]);

  const submitGuess = useCallback(() => {
    if (status !== 'playing') return;
    const normalized = normalizeWordleInput(currentGuess);
    const chars = Array.from(normalized);
    if (chars.length !== WORDLE_WORD_LENGTH) {
      showTempNotice('أدخل كلمة من ٥ أحرف أولاً');
      soundFX.playAlert();
      return;
    }
    if (!isValidWordleGuess(normalized)) {
      showTempNotice('الكلمة غير موجودة في قاموس اللعبة');
      soundFX.playAlert();
      return;
    }

    const nextGuesses = [...guesses, normalized];
    setGuesses(nextGuesses);
    setCurrentGuess('');
    setConfirmSurrender(false);

    const won = normalized === targetWord;
    const lost = !won && nextGuesses.length >= WORDLE_MAX_GUESSES;
    const nextStatus: 'playing' | 'won' | 'lost' = won ? 'won' : lost ? 'lost' : 'playing';
    if (isDaily) {
      saveWordleProgress({
        dateKey,
        target: targetWord,
        guesses: nextGuesses,
        status: nextStatus
      });
    }

    const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);

    if (won) {
      setStatus('won');
      soundFX.playSuccess();
      const score = (WORDLE_MAX_GUESSES - nextGuesses.length + 1) * 100;
      if (mode === 'solo' && !reportedEndRef.current) {
        reportedEndRef.current = true;
        setDistribution(recordWordleWinDistribution(true, nextGuesses.length));
        onSoloCompleteRef.current?.(score, 1);
      } else if (mode === 'duel' && !reportedEndRef.current) {
        reportedEndRef.current = true;
        onProgressRef.current?.({
          stageLabel: `فاز (${nextGuesses.length}/٦)`,
          score,
          finished: true,
          won: true,
          solved: true,
          attempts: nextGuesses.length,
          gaveUp: false,
          tieValue: -nextGuesses.length,
          elapsedMs,
          detailText: `خمن الكلمة في ${nextGuesses.length} محاولات`
        });
      }
    } else if (lost) {
      setStatus('lost');
      soundFX.playBuzzer();
      if (mode === 'solo' && !reportedEndRef.current) {
        reportedEndRef.current = true;
        setDistribution(recordWordleWinDistribution(false, nextGuesses.length));
        onSoloCompleteRef.current?.(0, 0);
      } else if (mode === 'duel' && !reportedEndRef.current) {
        reportedEndRef.current = true;
        onProgressRef.current?.({
          stageLabel: 'لم ينجح (٦/٦)',
          score: 0,
          finished: true,
          won: false,
          solved: false,
          attempts: nextGuesses.length,
          gaveUp: false,
          tieValue: -99,
          elapsedMs,
          detailText: 'استنفد جميع المحاولات'
        });
      }
    } else if (mode === 'duel') {
      onProgressRef.current?.({
        stageLabel: `محاولة ${nextGuesses.length}/٦`,
        score: 0,
        finished: false,
        attempts: nextGuesses.length
      });
    }
  }, [currentGuess, dateKey, guesses, isDaily, mode, showTempNotice, status, targetWord]);

  const mapIosKeyToWordleChar = useCallback((rawKey: string): string => {
    if (rawKey === 'ؤ') return 'و';
    return normalizeWordleInput(rawKey);
  }, []);

  const handleKeyPress = useCallback(
    (key: string) => {
      if (status !== 'playing') return;
      if (key === 'إدخال') {
        submitGuess();
        return;
      }
      if (key === 'مسح') {
        setCurrentGuess((prev) => {
          const arr = Array.from(prev);
          arr.pop();
          return arr.join('');
        });
        return;
      }
      const normChar = mapIosKeyToWordleChar(key);
      if (normChar.length === 1 && ALL_VALID_KEYS.has(normChar)) {
        setCurrentGuess((prev) => {
          const arr = Array.from(prev);
          if (arr.length >= WORDLE_WORD_LENGTH) return prev;
          return prev + normChar;
        });
      }
    },
    [mapIosKeyToWordleChar, status, submitGuess]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (status !== 'playing') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        submitGuess();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeyPress('مسح');
        return;
      }
      const norm = normalizeWordleInput(e.key);
      if (norm.length === 1 && ALL_VALID_KEYS.has(norm)) {
        e.preventDefault();
        handleKeyPress(norm);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyPress, status, submitGuess]);

  const handleCopyShare = async () => {
    const guessesEvaluations = guesses.map((g) => evaluateWordleGuess(g, targetWord));
    const text = formatWordleShareText({
      dateKey: isDaily ? dateKey : undefined,
      guessesEvaluations,
      won: status === 'won',
      maxGuesses: WORDLE_MAX_GUESSES
    });
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2200);
    }
  };

  const maxDistCount = Math.max(
    1,
    distribution['1'],
    distribution['2'],
    distribution['3'],
    distribution['4'],
    distribution['5'],
    distribution['6']
  );

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 min-h-0 flex-col items-center justify-between gap-2">
      <div className="flex w-full max-w-md items-center justify-between gap-2 text-xs font-bold text-slate-400">
        <span className="flex items-center gap-1.5 truncate">
          {isDaily && <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
          <span>
            {isDaily ? `تحدّي اليوم (${dateKey})` : 'خمن الكلمة الخماسية'} ·{' '}
            <strong className="tabular-nums text-slate-200">{guesses.length} / ٦</strong>
          </span>
        </span>
        {mode === 'duel' && status !== 'playing' && !canRevealAnswerInMode && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
            <Lock className="h-3 w-3" />
            <span>بانتظار خصمك</span>
          </span>
        )}
      </div>

      {notice && (
        <div
          role="status"
          className="animate-pop-in rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-1.5 text-xs font-extrabold text-amber-200"
        >
          {notice}
        </div>
      )}

      {/* 6x5 RTL Wordle Grid with Elevated Borders & 3D Flip Reveal */}
      <div dir="rtl" className="my-auto grid w-full max-w-[265px] gap-1 sm:max-w-[300px] sm:gap-1.5">
        {Array.from({ length: WORDLE_MAX_GUESSES }).map((_, rowIdx) => {
          const submittedWord = guesses[rowIdx];
          const isActiveRow = rowIdx === guesses.length && status === 'playing';
          const rowChars = submittedWord
            ? Array.from(submittedWord)
            : isActiveRow
              ? Array.from(currentGuess)
              : [];
          const evaluations = submittedWord ? evaluateWordleGuess(submittedWord, targetWord) : null;
          const isRowFlipped = Boolean(evaluations) && rowIdx < revealedRowCount;

          return (
            <div key={rowIdx} className="grid grid-cols-5 gap-1 sm:gap-1.5">
              {Array.from({ length: WORDLE_WORD_LENGTH }).map((__, colIdx) => {
                const char = rowChars[colIdx] || '';
                const evalState = evaluations ? evaluations[colIdx] : null;

                if (evalState) {
                  return (
                    <div
                      key={colIdx}
                      data-flipped={isRowFlipped ? 'true' : 'false'}
                      className={`flip-card aspect-square w-full ${isRowFlipped ? 'is-flipped' : ''}`}
                    >
                      <div className="flip-card-inner">
                        <div className="flip-card-front absolute inset-0 flex items-center justify-center rounded-xl border-2 border-[#D4A359]/75 bg-[#121620] text-xl font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] sm:text-2xl">
                          {char}
                        </div>
                        <div
                          className={`flip-card-back absolute inset-0 flex items-center justify-center rounded-xl border-2 bg-none text-xl font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] sm:text-2xl ${CELL_COLORS[evalState]}`}
                        >
                          {char}
                        </div>
                      </div>
                    </div>
                  );
                }

                const cellClass = char
                  ? 'border-[#D4A359]/80 bg-[#121620] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'border-white/12 bg-[#07080B] text-slate-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]';

                return (
                  <div
                    key={colIdx}
                    className={`flex aspect-square items-center justify-center rounded-xl border-2 text-xl font-extrabold transition-colors sm:text-2xl ${cellClass}`}
                  >
                    {char}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* End-of-Round Summary with Strict Anti-Leak in 1v1 */}
      {status !== 'playing' && (
        <div
          data-testid="wordle-end-card"
          className="w-full max-w-md space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 text-center"
        >
          <p className={`text-sm font-extrabold sm:text-base ${status === 'won' ? 'text-emerald-400' : 'text-rose-400'}`}>
            {status === 'won'
              ? `أحسنت! كشفت الكلمة في ${guesses.length} محاولات`
              : !canRevealAnswerInMode
                ? gaveUp
                  ? 'تم تسجيل استسلامك — الكلمة السرية محجوبة حتى ينتهي خصمك 🔒'
                  : 'انتهت محاولاتك — الكلمة السرية محجوبة حتى ينتهي خصمك 🔒'
                : gaveUp
                  ? `استسلمت — الكلمة الصحيحة هي: ${targetWord}`
                  : `انتهت المحاولات — الكلمة هي: ${targetWord}`}
          </p>

          {mode === 'solo' && (
            <div data-testid="wordle-distribution" className="space-y-1 rounded-xl bg-slate-950/75 p-2.5 text-right">
              <p className="text-[11px] font-extrabold text-slate-400">توزيع محاولات الفوز (١–٦):</p>
              {(['1', '2', '3', '4', '5', '6'] as const).map((k) => {
                const count = distribution[k];
                const widthPct = count === 0 ? 6 : Math.max(12, Math.round((count / maxDistCount) * 100));
                const isHighlight = status === 'won' && String(guesses.length) === k;
                return (
                  <div key={k} className="flex items-center gap-2 text-xs font-bold tabular-nums">
                    <span className="w-3 text-slate-400">{k}</span>
                    <div className="flex-1 overflow-hidden rounded bg-slate-900">
                      <div
                        className={`flex h-4 items-center justify-end rounded px-2 text-[10px] font-extrabold ${
                          isHighlight ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-200'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      >
                        {count}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            {canRevealAnswerInMode && (
              <button
                type="button"
                onClick={() => void handleCopyShare()}
                data-testid="wordle-copy-share-btn"
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-extrabold text-emerald-300 hover:border-emerald-400"
              >
                {copiedShare ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copiedShare ? 'تم نسخ النتيجة! ✅' : '📋 نسخ النتيجة للواتساب'}</span>
              </button>
            )}

            {mode === 'solo' && onRestartSolo && (
              <button
                type="button"
                onClick={onRestartSolo}
                data-testid="wordle-new-free-btn"
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-3 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{isDaily ? 'كلمة حرة جديدة ♾️' : 'كلمة جديدة'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Always-Reachable 2-Tap Surrender / Reveal Strip Above Keyboard */}
      {status === 'playing' && (
        <div className="flex w-full max-w-md items-center justify-center">
          <button
            type="button"
            onClick={handleSurrender}
            data-testid="wordle-surrender-btn"
            className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-xs font-extrabold transition-colors ${
              confirmSurrender
                ? 'border-rose-400 bg-rose-500 text-white'
                : 'border-slate-700 bg-slate-900/80 text-rose-300/90 hover:border-rose-500/60 hover:text-rose-200'
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            <span>
              {confirmSurrender
                ? mode === 'duel'
                  ? 'اضغط للتأكيد والاستسلام'
                  : 'اضغط للتأكيد وكشف الكلمة'
                : mode === 'duel'
                  ? 'استسلم في الجولة 🏳️'
                  : 'استسلم واكشف الكلمة 🏳️'}
            </span>
          </button>
        </div>
      )}

      {/* Authentic iOS Arabic 11-column Keyboard */}
      <ArabicKeyboard
        onChar={(ch) => handleKeyPress(ch)}
        onBackspace={() => handleKeyPress('مسح')}
        onSubmit={submitGuess}
        onClear={() => setCurrentGuess('')}
        disabled={status !== 'playing'}
        submitDisabled={Array.from(currentGuess).length !== WORDLE_WORD_LENGTH}
        submitLabel="تحقق"
        clearLabel="مسح الكلمة"
        letterStatuses={keyboardStates}
        disabledKeys={['ء']}
        resolveStatusKey={(key) => {
          if (key === 'ة') return 'ه';
          if (key === 'ى') return 'ي';
          if (key === 'ؤ') return 'و';
          return key;
        }}
      />
    </div>
  );
}

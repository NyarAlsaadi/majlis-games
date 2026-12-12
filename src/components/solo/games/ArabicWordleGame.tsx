import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  evaluateWordleGuess,
  isValidWordleGuess,
  mergeWordleKeyboardStates,
  normalizeWordleInput,
  pickWordleTarget,
  WORDLE_MAX_GUESSES,
  WORDLE_WORD_LENGTH,
  type WordleLetterEvaluation
} from '../../../engine/soloGamesLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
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
  duelStartedAt,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const targetWord = useMemo(() => pickWordleTarget(mulberry32(matchSeed)), [matchSeed]);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [gaveUp, setGaveUp] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const startTimeRef = useRef<number>(duelStartedAt || Date.now());
  const reportedEndRef = useRef(false);

  useEffect(() => {
    setGuesses([]);
    setCurrentGuess('');
    setNotice(null);
    setStatus('playing');
    setGaveUp(false);
    setConfirmSurrender(false);
    startTimeRef.current = duelStartedAt || Date.now();
    reportedEndRef.current = false;
  }, [matchSeed, duelStartedAt]);

  useEffect(() => {
    if (!confirmSurrender) return;
    const t = setTimeout(() => setConfirmSurrender(false), 5000);
    return () => clearTimeout(t);
  }, [confirmSurrender]);

  const showTempNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const keyboardStates = useMemo(
    () => mergeWordleKeyboardStates(guesses, targetWord),
    [guesses, targetWord]
  );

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
    const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
    if (mode === 'solo' && !reportedEndRef.current) {
      reportedEndRef.current = true;
      onSoloComplete?.(0, 0);
    } else if (mode === 'duel' && !reportedEndRef.current) {
      reportedEndRef.current = true;
      onProgress?.({
        stageLabel: 'استسلم 🏳️',
        score: 0,
        finished: true,
        won: false,
        tieValue: -100,
        elapsedMs,
        detailText: 'استسلم في الجولة'
      });
    }
  }, [confirmSurrender, mode, onProgress, onSoloComplete, status]);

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
    const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);

    if (won) {
      setStatus('won');
      soundFX.playSuccess();
      const score = (WORDLE_MAX_GUESSES - nextGuesses.length + 1) * 100;
      if (mode === 'solo' && !reportedEndRef.current) {
        reportedEndRef.current = true;
        onSoloComplete?.(score, 1);
      } else if (mode === 'duel' && !reportedEndRef.current) {
        reportedEndRef.current = true;
        onProgress?.({
          stageLabel: `فاز (${nextGuesses.length}/٦)`,
          score,
          finished: true,
          won: true,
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
        onSoloComplete?.(0, 0);
      } else if (mode === 'duel' && !reportedEndRef.current) {
        reportedEndRef.current = true;
        onProgress?.({
          stageLabel: 'لم ينجح (٦/٦)',
          score: 0,
          finished: true,
          won: false,
          tieValue: -99,
          elapsedMs,
          detailText: 'استنفد جميع المحاولات'
        });
      }
    } else if (mode === 'duel') {
      onProgress?.({
        stageLabel: `محاولة ${nextGuesses.length}/٦`,
        score: 0,
        finished: false
      });
    }
  }, [currentGuess, guesses, mode, onProgress, onSoloComplete, showTempNotice, status, targetWord]);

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

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3.5">
      <div className="flex w-full items-center justify-between gap-2 text-xs font-bold text-slate-400">
        <span className="truncate">خمن الكلمة الخماسية (٦ محاولات)</span>
        <div className="flex shrink-0 items-center gap-2">
          {status === 'playing' && (
            <button
              type="button"
              onClick={handleSurrender}
              data-testid="wordle-surrender-btn"
              className={`min-h-[30px] whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-extrabold transition-colors ${
                confirmSurrender
                  ? 'border-rose-400 bg-rose-500 text-white'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-rose-500/60 hover:text-rose-200'
              }`}
            >
              {confirmSurrender ? 'تأكيد الاستسلام؟' : 'استسلام 🏳️'}
            </button>
          )}
          <span className="whitespace-nowrap tabular-nums text-slate-200">{guesses.length} / ٦</span>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="animate-pop-in rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-extrabold text-amber-200"
        >
          {notice}
        </div>
      )}

      {/* 6x5 RTL Wordle Grid */}
      <div dir="rtl" className="grid w-full max-w-[310px] gap-2">
        {Array.from({ length: WORDLE_MAX_GUESSES }).map((_, rowIdx) => {
          const submittedWord = guesses[rowIdx];
          const isActiveRow = rowIdx === guesses.length && status === 'playing';
          const rowChars = submittedWord
            ? Array.from(submittedWord)
            : isActiveRow
              ? Array.from(currentGuess)
              : [];
          const evaluations = submittedWord ? evaluateWordleGuess(submittedWord, targetWord) : null;

          return (
            <div key={rowIdx} className="grid grid-cols-5 gap-2">
              {Array.from({ length: WORDLE_WORD_LENGTH }).map((__, colIdx) => {
                const char = rowChars[colIdx] || '';
                const evalState = evaluations ? evaluations[colIdx] : null;
                const cellClass = evalState
                  ? CELL_COLORS[evalState]
                  : char
                    ? 'border-amber-400/70 bg-slate-900 text-white'
                    : 'border-slate-800 bg-slate-950/90 text-slate-400';

                return (
                  <div
                    key={colIdx}
                    className={`flex aspect-square items-center justify-center rounded-xl border-2 text-2xl font-extrabold transition-colors ${cellClass}`}
                  >
                    {char}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* End-of-Round Summary */}
      {status !== 'playing' && (
        <div
          data-testid="wordle-end-card"
          className="w-full rounded-2xl border border-slate-800 bg-slate-900 p-4 text-center"
        >
          <p className={`text-base font-extrabold ${status === 'won' ? 'text-emerald-400' : 'text-rose-400'}`}>
            {status === 'won'
              ? `أحسنت! كشفت الكلمة في ${guesses.length} محاولات`
              : gaveUp
                ? `استسلمت — الكلمة الصحيحة هي: ${targetWord}`
                : `انتهت المحاولات — الكلمة هي: ${targetWord}`}
          </p>
          {mode === 'solo' && onRestartSolo && (
            <button
              type="button"
              onClick={onRestartSolo}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              <span>كلمة جديدة</span>
            </button>
          )}
          {mode === 'duel' && (
            <p className="mt-1 text-xs text-slate-400">
              {status === 'won' ? 'تم تسجيل نتيجتك في التحدي!' : `الكلمة السرية: ${targetWord}`}
            </p>
          )}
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

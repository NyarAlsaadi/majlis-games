import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Pencil, RotateCcw, Undo2 } from 'lucide-react';
import type { SudokuDifficulty } from '../../../shared/soloTypes';
import {
  autoClearPencilNotes,
  generateSudokuPuzzle,
  getRelatedSudokuIndices,
  isSudokuCompleteAndValid,
  SUDOKU_MAX_MISTAKES
} from '../../../engine/soloGamesLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import { NumericKeypad } from '../../ui/NumericKeypad';
import type { SoloGameComponentProps } from '../soloGameProps';

const DIFFICULTY_LABELS: Record<SudokuDifficulty, string> = {
  easy: 'سهل (٣٦ خانة)',
  medium: 'متوسط (٤٥ خانة)',
  hard: 'صعب (٥٣ خانة)'
};

interface SudokuHistoryEntry {
  board: number[];
  notes: number[][];
}

export function SudokuGame({
  mode,
  matchSeed,
  difficulty: propDifficulty = 'medium',
  duelStartedAt,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>(propDifficulty);
  const generated = useMemo(
    () => generateSudokuPuzzle(mode === 'duel' ? propDifficulty : difficulty, mulberry32(matchSeed)),
    [difficulty, matchSeed, mode, propDifficulty]
  );

  const [board, setBoard] = useState<number[]>(() => [...generated.puzzle]);
  const [notes, setNotes] = useState<number[][]>(() => Array.from({ length: 81 }, () => []));
  const [history, setHistory] = useState<SudokuHistoryEntry[]>([]);
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [pencilMode, setPencilMode] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [gaveUp, setGaveUp] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [playerSolvedBeforeSurrender, setPlayerSolvedBeforeSurrender] = useState<Set<number> | null>(null);
  const startTimeRef = useRef<number>(duelStartedAt || Date.now());
  const reportedRef = useRef(false);

  useEffect(() => {
    setBoard([...generated.puzzle]);
    setNotes(Array.from({ length: 81 }, () => []));
    setHistory([]);
    setSelectedCell(null);
    setMistakes(0);
    setStatus('playing');
    setGaveUp(false);
    setConfirmSurrender(false);
    setPlayerSolvedBeforeSurrender(null);
    startTimeRef.current = duelStartedAt || Date.now();
    reportedRef.current = false;
  }, [generated, duelStartedAt]);

  useEffect(() => {
    if (!confirmSurrender) return;
    const t = setTimeout(() => setConfirmSurrender(false), 5000);
    return () => clearTimeout(t);
  }, [confirmSurrender]);

  const totalMissing = useMemo(
    () => generated.puzzle.filter((v) => v === 0).length,
    [generated.puzzle]
  );

  const solvedCount = useMemo(() => {
    if (gaveUp && playerSolvedBeforeSurrender) {
      return playerSolvedBeforeSurrender.size;
    }
    return board.reduce((acc, v, idx) => {
      if (generated.puzzle[idx] === 0 && v === generated.solution[idx]) return acc + 1;
      return acc;
    }, 0);
  }, [board, gaveUp, generated, playerSolvedBeforeSurrender]);

  const handleSurrender = useCallback(() => {
    if (status !== 'playing') return;
    if (!confirmSurrender) {
      setConfirmSurrender(true);
      return;
    }
    const solvedIndices = new Set<number>();
    board.forEach((v, idx) => {
      if (generated.puzzle[idx] === 0 && v === generated.solution[idx]) {
        solvedIndices.add(idx);
      }
    });
    const currentSolved = solvedIndices.size;
    setPlayerSolvedBeforeSurrender(solvedIndices);
    setBoard([...generated.solution]);
    setNotes(Array.from({ length: 81 }, () => []));
    setSelectedCell(null);
    setConfirmSurrender(false);
    setGaveUp(true);
    setStatus('lost');
    soundFX.playBuzzer();

    const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
    if (mode === 'solo' && !reportedRef.current) {
      reportedRef.current = true;
      onSoloComplete?.(0, 0);
    } else if (mode === 'duel' && !reportedRef.current) {
      reportedRef.current = true;
      onProgress?.({
        stageLabel: 'استسلم 🏳️',
        score: currentSolved,
        finished: true,
        won: false,
        tieValue: -9999999,
        elapsedMs,
        detailText: 'استسلم وكشف الحل'
      });
    }
  }, [board, confirmSurrender, generated.puzzle, generated.solution, mode, onProgress, onSoloComplete, status]);

  const relatedCells = useMemo(
    () => (selectedCell !== null ? getRelatedSudokuIndices(selectedCell) : new Set<number>()),
    [selectedCell]
  );

  const selectedValue = selectedCell !== null ? board[selectedCell] : 0;

  const digitCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const v of board) {
      if (v > 0) counts[v] = (counts[v] || 0) + 1;
    }
    return counts;
  }, [board]);

  const pushHistory = useCallback((currBoard: number[], currNotes: number[][]) => {
    setHistory((prev) => [
      ...prev.slice(-40),
      { board: [...currBoard], notes: currNotes.map((n) => [...n]) }
    ]);
  }, []);

  const handleDigitInput = useCallback(
    (digit: number) => {
      if (status !== 'playing' || selectedCell === null) return;
      if (generated.puzzle[selectedCell] !== 0) return;

      if (pencilMode) {
        pushHistory(board, notes);
        const curr = notes[selectedCell];
        const nextCellNotes = curr.includes(digit)
          ? curr.filter((n) => n !== digit)
          : [...curr, digit].sort((a, b) => a - b);
        const nextNotes = notes.map((arr, idx) => (idx === selectedCell ? nextCellNotes : arr));
        setNotes(nextNotes);
        return;
      }

      if (board[selectedCell] === digit) return;
      pushHistory(board, notes);

      if (generated.solution[selectedCell] !== digit) {
        const nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
        soundFX.playBuzzer();
        if (nextMistakes >= SUDOKU_MAX_MISTAKES) {
          setStatus('lost');
          if (mode === 'solo' && !reportedRef.current) {
            reportedRef.current = true;
            onSoloComplete?.(solvedCount * 10, 0);
          } else if (mode === 'duel' && !reportedRef.current) {
            reportedRef.current = true;
            onProgress?.({
              stageLabel: '٣ أخطاء ❌',
              score: solvedCount,
              finished: true,
              won: false,
              tieValue: -9999999,
              elapsedMs: Date.now() - startTimeRef.current
            });
          }
        }
        return;
      }

      const nextBoard = [...board];
      nextBoard[selectedCell] = digit;
      const nextNotes = autoClearPencilNotes(notes, selectedCell, digit);
      setBoard(nextBoard);
      setNotes(nextNotes);
      soundFX.playTick();

      const nextSolved = nextBoard.reduce((acc, v, idx) => {
        if (generated.puzzle[idx] === 0 && v === generated.solution[idx]) return acc + 1;
        return acc;
      }, 0);

      if (isSudokuCompleteAndValid(nextBoard, generated.solution)) {
        setStatus('won');
        soundFX.playSuccess();
        const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
        const soloScore = Math.max(100, 1000 - mistakes * 120 - Math.floor(elapsedMs / 1000));
        if (mode === 'solo' && !reportedRef.current) {
          reportedRef.current = true;
          onSoloComplete?.(soloScore, 1);
        } else if (mode === 'duel' && !reportedRef.current) {
          reportedRef.current = true;
          onProgress?.({
            stageLabel: 'اكتملت ✓',
            score: totalMissing,
            finished: true,
            won: true,
            tieValue: -elapsedMs,
            elapsedMs,
            detailText: `حل الشبكة خلال ${Math.round(elapsedMs / 1000)} ث`
          });
        }
      } else if (mode === 'duel') {
        onProgress?.({
          stageLabel: `${nextSolved}/${totalMissing}`,
          score: nextSolved,
          finished: false
        });
      }
    },
    [
      board,
      generated,
      mistakes,
      mode,
      notes,
      onProgress,
      onSoloComplete,
      pencilMode,
      pushHistory,
      selectedCell,
      solvedCount,
      status,
      totalMissing
    ]
  );

  const handleErase = useCallback(() => {
    if (status !== 'playing' || selectedCell === null) return;
    if (generated.puzzle[selectedCell] !== 0) return;
    pushHistory(board, notes);
    const nextBoard = [...board];
    nextBoard[selectedCell] = 0;
    const nextNotes = notes.map((arr, idx) => (idx === selectedCell ? [] : arr));
    setBoard(nextBoard);
    setNotes(nextNotes);
  }, [board, generated.puzzle, notes, pushHistory, selectedCell, status]);

  const handleUndo = useCallback(() => {
    if (status !== 'playing' || history.length === 0) return;
    const prev = history[history.length - 1];
    setBoard(prev.board);
    setNotes(prev.notes);
    setHistory((h) => h.slice(0, -1));
  }, [history, status]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (status !== 'playing') return;
      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        handleDigitInput(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleErase();
      } else if (e.key.toLowerCase() === 'p') {
        setPencilMode((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigitInput, handleErase, status]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3.5">
      {/* Difficulty Selector (Solo only) */}
      {mode === 'solo' && (
        <div className="grid w-full grid-cols-3 gap-1.5 rounded-2xl bg-slate-950 p-1">
          {(['easy', 'medium', 'hard'] as const).map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => {
                setDifficulty(diff);
                onRestartSolo?.();
              }}
              className={`min-h-[40px] rounded-xl px-2 text-xs font-extrabold transition-colors ${
                difficulty === diff
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-900'
              }`}
            >
              {DIFFICULTY_LABELS[diff]}
            </button>
          ))}
        </div>
      )}

      {/* Status Bar */}
      <div className="flex w-full items-center justify-between gap-2 text-xs font-bold text-slate-400">
        <span className="whitespace-nowrap tabular-nums">
          الأخطاء:{' '}
          <strong className={mistakes >= 2 ? 'text-rose-400' : 'text-slate-100'}>
            {mistakes} / {SUDOKU_MAX_MISTAKES}
          </strong>
        </span>
        {status === 'playing' && (
          <button
            type="button"
            onClick={handleSurrender}
            data-testid="sudoku-surrender-btn"
            className={`min-h-[30px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-extrabold transition-colors ${
              confirmSurrender
                ? 'border-rose-400 bg-rose-500 text-white'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-rose-500/60 hover:text-rose-200'
            }`}
          >
            {confirmSurrender ? 'تأكيد الاستسلام؟' : 'استسلام 🏳️'}
          </button>
        )}
        <span className="whitespace-nowrap tabular-nums">
          التقدم:{' '}
          <strong className="text-sky-400">
            {solvedCount} / {totalMissing}
          </strong>
        </span>
      </div>

      {/* 9x9 Grid (LTR for canonical Sudoku numbers) */}
      <div
        dir="ltr"
        className="grid w-full max-w-[360px] grid-cols-9 overflow-hidden rounded-2xl border-2 border-slate-500 bg-slate-950 select-none"
      >
        {board.map((val, idx) => {
          const r = Math.floor(idx / 9);
          const c = idx % 9;
          const isGiven = generated.puzzle[idx] !== 0;
          const isSurrenderedReveal =
            gaveUp && !isGiven && !playerSolvedBeforeSurrender?.has(idx);
          const isSelected = selectedCell === idx;
          const isRelated = relatedCells.has(idx);
          const isSameNum = selectedValue > 0 && val === selectedValue;

          const borderClasses = [
            'border-b border-r',
            c % 3 === 2 && c < 8 ? 'border-r-2 border-r-slate-500' : 'border-r-slate-800',
            r % 3 === 2 && r < 8 ? 'border-b-2 border-b-slate-500' : 'border-b-slate-800',
            c === 8 ? 'border-r-0' : '',
            r === 8 ? 'border-b-0' : ''
          ].join(' ');

          const bgClass = isSelected
            ? 'bg-sky-500/35'
            : isSameNum
              ? 'bg-amber-500/20'
              : isRelated
                ? 'bg-slate-800/75'
                : 'bg-slate-950';

          const textClass = isGiven
            ? 'text-white font-extrabold'
            : isSurrenderedReveal
              ? 'text-amber-300 font-bold'
              : 'text-sky-300 font-bold';

          return (
            <button
              key={idx}
              type="button"
              onClick={() => status === 'playing' && setSelectedCell(idx)}
              className={`relative flex aspect-square items-center justify-center text-lg transition-colors focus:outline-none ${borderClasses} ${bgClass} ${textClass}`}
            >
              {val !== 0 ? (
                <span className="tabular-nums">{val}</span>
              ) : notes[idx].length > 0 ? (
                <div className="grid h-full w-full grid-cols-3 grid-rows-3 p-0.5 text-[9px] leading-none font-bold text-slate-400">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                    <span key={d} className="flex items-center justify-center tabular-nums">
                      {notes[idx].includes(d) ? d : ''}
                    </span>
                  ))}
                </div>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* End Card or Active Controls */}
      {status !== 'playing' ? (
        <div
          data-testid="sudoku-end-card"
          className="w-full rounded-2xl border border-slate-800 bg-slate-900 p-4 text-center"
        >
          <p className={`text-base font-extrabold ${status === 'won' ? 'text-emerald-400' : 'text-rose-400'}`}>
            {status === 'won'
              ? 'عبقري! اكتملت شبكة السودوكو بالكامل!'
              : gaveUp
                ? 'استسلمت — تم كشف الحل الكامل للشبكة أعلاه'
                : 'تجاوزت الحد الأقصى (٣ أخطاء) في هذه الشبكة'}
          </p>
          {mode === 'solo' && onRestartSolo && (
            <button
              type="button"
              onClick={onRestartSolo}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              <span>شبكة جديدة</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Tools Row */}
          <div className="grid w-full grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setPencilMode((p) => !p)}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-extrabold transition-colors ${
                pencilMode
                  ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Pencil className="h-4 w-4" />
              <span>ملاحظات {pencilMode ? '✓' : ''}</span>
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 text-xs font-extrabold text-slate-200 hover:bg-slate-800 disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" />
              <span>تراجع</span>
            </button>
            <button
              type="button"
              onClick={handleErase}
              disabled={selectedCell === null}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 text-xs font-extrabold text-slate-200 hover:bg-slate-800 disabled:opacity-40"
            >
              <Eraser className="h-4 w-4" />
              <span>مسح</span>
            </button>
          </div>

          {/* Compact 3x3 Numeric Keypad */}
          <NumericKeypad
            onDigit={handleDigitInput}
            onBackspace={handleErase}
            disabled={selectedCell === null}
            hideZero
            disabledDigits={
              pencilMode
                ? []
                : [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => (digitCounts[d] || 0) >= 9)
            }
            activeDigit={selectedValue > 0 ? selectedValue : null}
          />
        </>
      )}
    </div>
  );
}

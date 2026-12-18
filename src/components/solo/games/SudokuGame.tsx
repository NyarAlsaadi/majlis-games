import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Lock, Pencil, RotateCcw, Trash2, Undo2 } from 'lucide-react';
import {
  autoClearPencilNotes,
  generateSudokuPuzzle,
  getRelatedSudokuIndices,
  isSudokuCompleteAndValid,
  SUDOKU_MAX_MISTAKES,
  type SudokuPuzzle
} from '../../../engine/soloGamesLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import {
  clearSudokuAutosave,
  loadSudokuAutosave,
  saveSudokuAutosave
} from '../../../utils/storage';
import { NumericKeypad } from '../../ui/NumericKeypad';
import type { SoloGameComponentProps } from '../soloGameProps';

interface SudokuHistoryEntry {
  board: number[];
  notes: number[][];
}

function toGrid9(flat: number[]): number[][] {
  return Array.from({ length: 9 }, (_, r) => flat.slice(r * 9, r * 9 + 9));
}

function fromGrid9(grid: number[][]): number[] {
  return grid.flat().slice(0, 81);
}

function toNotesGrid9(flat: number[][]): number[][][] {
  return Array.from({ length: 9 }, (_, r) =>
    Array.from({ length: 9 }, (__, c) => [...(flat[r * 9 + c] ?? [])])
  );
}

function fromNotesGrid9(grid: number[][][]): number[][] {
  const flat: number[][] = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      flat.push([...(grid[r]?.[c] ?? [])]);
    }
  }
  return flat;
}

export function SudokuGame({
  mode,
  matchSeed,
  difficulty: propDifficulty = 'medium',
  duelStartedAt,
  duelRivalFinished = false,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const initialSetup = useMemo<{
    puzzleData: SudokuPuzzle;
    board: number[];
    notes: number[][];
    mistakes: number;
    elapsedMs: number;
  }>(() => {
    if (mode === 'solo') {
      const saved = loadSudokuAutosave(propDifficulty);
      if (saved) {
        const puzzle = fromGrid9(saved.puzzle);
        const solution = fromGrid9(saved.solution);
        const board = fromGrid9(saved.board);
        const notes = fromNotesGrid9(saved.notes);
        if (puzzle.length === 81 && solution.length === 81 && board.length === 81) {
          return {
            puzzleData: { difficulty: propDifficulty, puzzle, solution },
            board,
            notes,
            mistakes: saved.mistakes,
            elapsedMs: saved.elapsedMs
          };
        }
      }
    }
    const fresh = generateSudokuPuzzle(propDifficulty, mulberry32(matchSeed));
    return {
      puzzleData: fresh,
      board: [...fresh.puzzle],
      notes: Array.from({ length: 81 }, () => []),
      mistakes: 0,
      elapsedMs: 0
    };
  }, [matchSeed, mode, propDifficulty]);

  const generated = initialSetup.puzzleData;

  const [board, setBoard] = useState<number[]>(() => initialSetup.board);
  const [notes, setNotes] = useState<number[][]>(() => initialSetup.notes);
  const [history, setHistory] = useState<SudokuHistoryEntry[]>([]);
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [pencilMode, setPencilMode] = useState(false);
  const [mistakes, setMistakes] = useState(() => initialSetup.mistakes);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [gaveUp, setGaveUp] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [playerSolvedBeforeSurrender, setPlayerSolvedBeforeSurrender] = useState<Set<number> | null>(null);

  const duelStartedAtRef = useRef(duelStartedAt);
  duelStartedAtRef.current = duelStartedAt;
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onSoloCompleteRef = useRef(onSoloComplete);
  onSoloCompleteRef.current = onSoloComplete;

  const startTimeRef = useRef<number>(
    duelStartedAt || Date.now() - initialSetup.elapsedMs
  );
  const reportedRef = useRef(false);

  useEffect(() => {
    setBoard([...initialSetup.board]);
    setNotes(initialSetup.notes.map((n) => [...n]));
    setHistory([]);
    setSelectedCell(null);
    setMistakes(initialSetup.mistakes);
    setStatus('playing');
    setGaveUp(false);
    setConfirmSurrender(false);
    setPlayerSolvedBeforeSurrender(null);
    startTimeRef.current = duelStartedAtRef.current || Date.now() - initialSetup.elapsedMs;
    reportedRef.current = false;
  }, [initialSetup]);

  const canRevealSolution = mode === 'solo' || duelRivalFinished;

  // Reveal full solution automatically when rival finishes in 1v1 after surrender
  useEffect(() => {
    if (gaveUp && canRevealSolution) {
      setBoard([...generated.solution]);
      setNotes(Array.from({ length: 81 }, () => []));
    }
  }, [canRevealSolution, gaveUp, generated.solution]);

  // Persist Solo Sudoku state cleanly whenever board/notes/mistakes change or every 4s
  const persistAutosave = useCallback(
    (nextBoard: number[], nextNotes: number[][], nextMistakes: number) => {
      if (mode !== 'solo' || status !== 'playing') return;
      saveSudokuAutosave({
        difficulty: propDifficulty,
        puzzle: toGrid9(generated.puzzle),
        solution: toGrid9(generated.solution),
        board: toGrid9(nextBoard),
        notes: toNotesGrid9(nextNotes),
        mistakes: nextMistakes,
        elapsedMs: Math.max(0, Date.now() - startTimeRef.current),
        savedAt: Date.now()
      });
    },
    [generated.puzzle, generated.solution, mode, propDifficulty, status]
  );

  useEffect(() => {
    if (mode !== 'solo' || status !== 'playing') return;
    persistAutosave(board, notes, mistakes);
    const id = setInterval(() => persistAutosave(board, notes, mistakes), 4000);
    return () => clearInterval(id);
  }, [board, mistakes, mode, notes, persistAutosave, status]);

  useEffect(() => {
    if (!confirmSurrender) return;
    const t = setTimeout(() => setConfirmSurrender(false), 4500);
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

    // Anti-leak in 1v1: do NOT paint solution onto the board until rival also finishes
    if (canRevealSolution) {
      setBoard([...generated.solution]);
      setNotes(Array.from({ length: 81 }, () => []));
    }

    setSelectedCell(null);
    setConfirmSurrender(false);
    setGaveUp(true);
    setStatus('lost');
    soundFX.playBuzzer();
    if (mode === 'solo') clearSudokuAutosave();

    const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
    if (mode === 'solo' && !reportedRef.current) {
      reportedRef.current = true;
      onSoloCompleteRef.current?.(0, 0);
    } else if (mode === 'duel' && !reportedRef.current) {
      reportedRef.current = true;
      onProgressRef.current?.({
        stageLabel: 'استسلم 🏳️',
        score: currentSolved,
        finished: true,
        won: false,
        solved: false,
        mistakes,
        filledCells: currentSolved,
        gaveUp: true,
        tieValue: -9999999,
        elapsedMs,
        detailText: 'استسلم في الجولة'
      });
    }
  }, [
    board,
    canRevealSolution,
    confirmSurrender,
    generated.puzzle,
    generated.solution,
    mistakes,
    mode,
    status
  ]);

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
        persistAutosave(board, nextNotes, mistakes);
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
          if (mode === 'solo') clearSudokuAutosave();
          const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
          if (mode === 'solo' && !reportedRef.current) {
            reportedRef.current = true;
            onSoloCompleteRef.current?.(solvedCount * 10, 0);
          } else if (mode === 'duel' && !reportedRef.current) {
            reportedRef.current = true;
            onProgressRef.current?.({
              stageLabel: '٣ أخطاء ❌',
              score: solvedCount,
              finished: true,
              won: false,
              solved: false,
              mistakes: nextMistakes,
              filledCells: solvedCount,
              gaveUp: false,
              tieValue: -9999999,
              elapsedMs
            });
          }
        } else {
          persistAutosave(board, notes, nextMistakes);
          if (mode === 'duel') {
            onProgressRef.current?.({
              stageLabel: `${solvedCount}/${totalMissing}`,
              score: solvedCount,
              finished: false,
              mistakes: nextMistakes,
              filledCells: solvedCount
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
        if (mode === 'solo') clearSudokuAutosave();
        soundFX.playSuccess();
        const elapsedMs = Math.max(100, Date.now() - startTimeRef.current);
        const soloScore = Math.max(100, 1000 - mistakes * 120 - Math.floor(elapsedMs / 1000));
        if (mode === 'solo' && !reportedRef.current) {
          reportedRef.current = true;
          onSoloCompleteRef.current?.(soloScore, 1);
        } else if (mode === 'duel' && !reportedRef.current) {
          reportedRef.current = true;
          onProgressRef.current?.({
            stageLabel: 'اكتملت ✓',
            score: totalMissing,
            finished: true,
            won: true,
            solved: true,
            mistakes,
            filledCells: totalMissing,
            gaveUp: false,
            tieValue: -elapsedMs,
            elapsedMs,
            detailText: `حل الشبكة خلال ${Math.round(elapsedMs / 1000)} ث`
          });
        }
      } else {
        persistAutosave(nextBoard, nextNotes, mistakes);
        if (mode === 'duel') {
          onProgressRef.current?.({
            stageLabel: `${nextSolved}/${totalMissing}`,
            score: nextSolved,
            finished: false,
            mistakes,
            filledCells: nextSolved
          });
        }
      }
    },
    [
      board,
      generated,
      mistakes,
      mode,
      notes,
      pencilMode,
      persistAutosave,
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
    persistAutosave(nextBoard, nextNotes, mistakes);
  }, [board, generated.puzzle, mistakes, notes, persistAutosave, pushHistory, selectedCell, status]);

  const handleUndo = useCallback(() => {
    if (status !== 'playing' || history.length === 0) return;
    const prev = history[history.length - 1];
    setBoard(prev.board);
    setNotes(prev.notes);
    setHistory((h) => h.slice(0, -1));
    persistAutosave(prev.board, prev.notes, mistakes);
  }, [history, mistakes, persistAutosave, status]);

  const handleClearAndRestart = useCallback(() => {
    clearSudokuAutosave();
    if (onRestartSolo) {
      onRestartSolo();
    } else {
      setBoard([...generated.puzzle]);
      setNotes(Array.from({ length: 81 }, () => []));
      setHistory([]);
      setMistakes(0);
      startTimeRef.current = Date.now();
    }
  }, [generated.puzzle, onRestartSolo]);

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
    <div className="mx-auto flex w-full max-w-md flex-1 min-h-0 flex-col items-center justify-between gap-2">
      {/* Status Bar */}
      <div className="flex w-full items-center justify-between gap-2 text-xs font-bold text-slate-400">
        <span className="whitespace-nowrap tabular-nums">
          الأخطاء:{' '}
          <strong className={mistakes >= 2 ? 'text-rose-400' : 'text-slate-100'}>
            {mistakes} / {SUDOKU_MAX_MISTAKES}
          </strong>
          {' · '}
          التقدم:{' '}
          <strong className="text-sky-400">
            {solvedCount} / {totalMissing}
          </strong>
        </span>
        {mode === 'duel' && status !== 'playing' && !canRevealSolution && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
            <Lock className="h-3 w-3" />
            <span>الحل محجوب</span>
          </span>
        )}
      </div>

      {/* 9x9 Grid (LTR for canonical Sudoku numbers) */}
      <div
        dir="ltr"
        className="grid w-full max-w-[325px] sm:max-w-[355px] grid-cols-9 overflow-hidden rounded-2xl border-2 border-slate-500 bg-slate-950 select-none"
      >
        {board.map((val, idx) => {
          const r = Math.floor(idx / 9);
          const c = idx % 9;
          const isGiven = generated.puzzle[idx] !== 0;
          const isSurrenderedReveal =
            gaveUp && canRevealSolution && !isGiven && !playerSolvedBeforeSurrender?.has(idx);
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
              className={`relative flex aspect-square items-center justify-center text-base transition-colors focus:outline-none sm:text-lg ${borderClasses} ${bgClass} ${textClass}`}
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
          className="w-full rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 text-center"
        >
          <p className={`text-sm font-extrabold sm:text-base ${status === 'won' ? 'text-emerald-400' : 'text-rose-400'}`}>
            {status === 'won'
              ? 'عبقري! اكتملت شبكة السودوكو بالكامل!'
              : !canRevealSolution
                ? 'تم تسجيل استسلامك — سيُكشف الحل فور انتهاء خصمك 🔒'
                : gaveUp
                  ? 'استسلمت — تم كشف الحل الكامل للشبكة أعلاه'
                  : 'تجاوزت الحد الأقصى (٣ أخطاء) في هذه الشبكة'}
          </p>
          {mode === 'solo' && onRestartSolo && (
            <button
              type="button"
              onClick={handleClearAndRestart}
              className="mt-3 inline-flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              <span>شبكة جديدة</span>
            </button>
          )}
        </div>
      ) : (
        <div className="w-full space-y-1.5">
          {/* Clean Tools Row */}
          <div className={`mx-auto grid w-full max-w-sm gap-1.5 ${mode === 'solo' ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <button
              type="button"
              onClick={() => setPencilMode((p) => !p)}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border text-xs font-extrabold transition-colors ${
                pencilMode
                  ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                  : 'border-slate-800 bg-slate-900/90 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>ملاحظات {pencilMode ? '✓' : ''}</span>
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 text-xs font-extrabold text-slate-200 hover:bg-slate-800 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>تراجع</span>
            </button>
            {mode === 'solo' && (
              <button
                type="button"
                onClick={handleClearAndRestart}
                data-testid="sudoku-reset-new-btn"
                className="flex min-h-[40px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2 text-[11px] font-extrabold text-slate-300 hover:border-amber-400 hover:text-amber-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>جديدة</span>
              </button>
            )}
          </div>

          {/* Always-Reachable 2-Tap Surrender / Reveal Strip Above Keypad */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleSurrender}
              data-testid="sudoku-surrender-btn"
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
                    : 'اضغط للتأكيد وكشف الحل'
                  : mode === 'duel'
                    ? 'استسلم في الشبكة 🏳️'
                    : 'استسلم واكشف الحل 🏳️'}
              </span>
            </button>
          </div>

          {/* Authentic iOS 3x4 Numeric Keypad */}
          <NumericKeypad
            onDigit={handleDigitInput}
            onBackspace={handleErase}
            onClear={handleErase}
            disabled={selectedCell === null}
            hideZero
            disabledDigits={
              pencilMode
                ? []
                : [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => (digitCounts[d] || 0) >= 9)
            }
            activeDigit={selectedValue > 0 ? selectedValue : null}
          />
        </div>
      )}
    </div>
  );
}

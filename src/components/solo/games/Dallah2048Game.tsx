import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from 'lucide-react';
import {
  create2048Board,
  DALLAH_DUEL_DURATION_SEC,
  DALLAH_TIERS,
  has2048Moves,
  slide2048Board,
  spawn2048Tile,
  type SwipeDirection
} from '../../../engine/soloGamesLogic';
import { mulberry32 } from '../../../utils/seededRandom';
import { soundFX } from '../../../utils/sound';
import type { SoloGameComponentProps } from '../soloGameProps';

export function Dallah2048Game({
  mode,
  matchSeed,
  duelStartedAt,
  onProgress,
  onSoloComplete,
  onRestartSolo
}: SoloGameComponentProps) {
  const rngRef = useRef<() => number>(mulberry32(matchSeed));
  const [board, setBoard] = useState<number[]>(() => {
    const r = mulberry32(matchSeed);
    rngRef.current = r;
    return create2048Board(r);
  });
  const [score, setScore] = useState(0);
  const [maxTile, setMaxTile] = useState(2);
  const [secondsLeft, setSecondsLeft] = useState(DALLAH_DUEL_DURATION_SEC);
  const [finished, setFinished] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const reportedRef = useRef(false);

  useEffect(() => {
    const r = mulberry32(matchSeed);
    rngRef.current = r;
    const initial = create2048Board(r);
    setBoard(initial);
    setScore(0);
    setMaxTile(Math.max(...initial));
    setSecondsLeft(DALLAH_DUEL_DURATION_SEC);
    setFinished(false);
    reportedRef.current = false;
  }, [matchSeed]);

  const finishGame = useCallback(
    (finalScore: number, highest: number, reason: string) => {
      setFinished(true);
      if (mode === 'solo' && !reportedRef.current) {
        reportedRef.current = true;
        onSoloComplete?.(finalScore, highest >= 2048 ? 1 : 0);
      } else if (mode === 'duel' && !reportedRef.current) {
        reportedRef.current = true;
        onProgress?.({
          stageLabel: `أعلى: ${highest}`,
          score: finalScore,
          finished: true,
          won: highest >= 2048,
          tieValue: highest,
          detailText: reason
        });
      }
    },
    [mode, onProgress, onSoloComplete]
  );

  // Synchronized 90-second timer in 1v1 duel
  useEffect(() => {
    if (mode !== 'duel' || finished) return;
    const baseStart = duelStartedAt || Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - baseStart) / 1000);
      const left = Math.max(0, DALLAH_DUEL_DURATION_SEC - elapsed);
      setSecondsLeft(left);
      if (left <= 0) {
        clearInterval(timer);
        finishGame(score, maxTile, 'انتهى سباق الـ ٩٠ ثانية');
      }
    }, 250);
    return () => clearInterval(timer);
  }, [duelStartedAt, finishGame, finished, maxTile, mode, score]);

  const makeMove = useCallback(
    (dir: SwipeDirection) => {
      if (finished) return;
      const res = slide2048Board(board, dir);
      if (!res.moved) return;
      const nextBoard = spawn2048Tile(res.board, rngRef.current);
      const nextScore = score + res.scoreGained;
      const nextMax = Math.max(maxTile, res.maxTile);

      setBoard(nextBoard);
      setScore(nextScore);
      setMaxTile(nextMax);
      if (res.scoreGained >= 32) {
        soundFX.playSuccess();
      } else {
        soundFX.playTick();
      }

      if (mode === 'duel') {
        onProgress?.({
          stageLabel: DALLAH_TIERS[nextMax]?.label || String(nextMax),
          score: nextScore,
          finished: false,
          tieValue: nextMax
        });
      }

      if (!has2048Moves(nextBoard)) {
        soundFX.playAlert();
        finishGame(nextScore, nextMax, 'امتلأت اللوحة بدون حركات');
      }
    },
    [board, finishGame, finished, maxTile, mode, onProgress, score]
  );

  // Keyboard arrow / WASD bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished) return;
      const map: Record<string, SwipeDirection> = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down'
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        makeMove(dir);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, makeMove]);

  // Native non-passive touch listeners locked strictly to the 4x4 grid container for iOS Safari
  useEffect(() => {
    const el = boardContainerRef.current;
    if (!el) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      e.preventDefault();
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchStartRef.current || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
      const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
      touchStartRef.current = null;
      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        makeMove(dx > 0 ? 'right' : 'left');
      } else {
        makeMove(dy > 0 ? 'down' : 'up');
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
    };
  }, [makeMove]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4">
      <div className="flex w-full items-center justify-between text-xs font-bold text-slate-300">
        <span>
          النقاط: <strong className="text-lg text-amber-400 tabular-nums">{score}</strong>
        </span>
        {mode === 'duel' ? (
          <span className={`tabular-nums ${secondsLeft <= 15 ? 'text-rose-400 animate-pulse' : 'text-slate-200'}`}>
            ⏱️ متبقي {secondsLeft} ثانية
          </span>
        ) : (
          <span>
            أعلى عنصر:{' '}
            <strong className="text-amber-300">
              {DALLAH_TIERS[maxTile]?.emoji} {DALLAH_TIERS[maxTile]?.label || maxTile}
            </strong>
          </span>
        )}
      </div>

      {/* 4x4 Touch-Locked Board */}
      <div
        ref={boardContainerRef}
        dir="ltr"
        style={{ touchAction: 'none' }}
        className="grid w-full max-w-[340px] grid-cols-4 gap-2 rounded-3xl border-2 border-slate-800 bg-slate-950 p-3 select-none"
      >
        {board.map((val, idx) => {
          const tier = DALLAH_TIERS[val];
          return (
            <div
              key={idx}
              className={`flex aspect-square flex-col items-center justify-center rounded-2xl border p-1 transition-all ${
                val === 0
                  ? 'border-slate-900 bg-slate-900/60'
                  : tier
                    ? `${tier.bgClass} ${tier.textClass}`
                    : 'border-amber-300 bg-amber-500 text-slate-950'
              }`}
            >
              {val > 0 && (
                <>
                  <span className="text-lg leading-none">{tier?.emoji || '✨'}</span>
                  <span className="mt-0.5 text-[10px] font-extrabold leading-tight">
                    {tier?.label || val}
                  </span>
                  <span className="text-[10px] font-bold opacity-80 tabular-nums">{val}</span>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Directional Controls Fallback + Desktop Accessibility */}
      <div dir="ltr" className="grid grid-cols-3 gap-2">
        <div />
        <button
          type="button"
          disabled={finished}
          onClick={() => makeMove('up')}
          aria-label="أعلى"
          className="flex h-11 w-14 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-white active:scale-95 disabled:opacity-40"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button
          type="button"
          disabled={finished}
          onClick={() => makeMove('left')}
          aria-label="يسار"
          className="flex h-11 w-14 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-white active:scale-95 disabled:opacity-40"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          disabled={finished}
          onClick={() => makeMove('down')}
          aria-label="أسفل"
          className="flex h-11 w-14 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-white active:scale-95 disabled:opacity-40"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
        <button
          type="button"
          disabled={finished}
          onClick={() => makeMove('right')}
          aria-label="يمين"
          className="flex h-11 w-14 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-white active:scale-95 disabled:opacity-40"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>

      {finished && (
        <div className="w-full rounded-2xl border border-slate-800 bg-slate-900 p-4 text-center">
          <p className="text-base font-extrabold text-amber-400">
            انتهت الجولة! مجموعك: {score} نقطة
          </p>
          {mode === 'solo' && onRestartSolo && (
            <button
              type="button"
              onClick={onRestartSolo}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-extrabold text-slate-950"
            >
              <RotateCcw className="h-4 w-4" />
              <span>ابدأ من جديد</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

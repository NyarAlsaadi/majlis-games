import { useEffect, useRef, useState } from 'react';
import { Clock, Pause } from 'lucide-react';
import { soundFX } from '../utils/sound';
import { triggerHaptic } from '../utils/haptics';

interface TimerBarProps {
  endsAt: number | null;
  totalSeconds: number;
  label: string;
  timerPaused?: boolean;
  pausedRemainingSeconds?: number;
}

export function TimerBar({
  endsAt,
  totalSeconds,
  label,
  timerPaused = false,
  pausedRemainingSeconds
}: TimerBarProps) {
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const lastBeepSecRef = useRef<number>(-1);

  useEffect(() => {
    if (timerPaused) {
      setSecondsLeft(pausedRemainingSeconds ?? 0);
      lastBeepSecRef.current = -1;
      return;
    }
    if (!endsAt) {
      setSecondsLeft(0);
      lastBeepSecRef.current = -1;
      return;
    }

    const update = () => {
      const rem = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem > 0 && rem <= 5 && lastBeepSecRef.current !== rem) {
        lastBeepSecRef.current = rem;
        soundFX.playTick();
        triggerHaptic(35);
      }
    };

    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [endsAt, timerPaused, pausedRemainingSeconds]);

  if (timerPaused && pausedRemainingSeconds !== undefined && totalSeconds > 0) {
    const pct = Math.max(0, Math.min(100, (pausedRemainingSeconds / totalSeconds) * 100));
    return (
      <div className="rounded-2xl border border-amber-500/35 bg-slate-900/90 px-4 py-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs sm:text-sm">
          <span className="truncate font-bold text-slate-200">{label}</span>
          <div className="flex shrink-0 items-center gap-1.5 font-extrabold text-amber-300 tabular-nums">
            <Pause className="h-3.5 w-3.5" />
            <span>متوقف مؤقتاً ({pausedRemainingSeconds} ث)</span>
          </div>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full bg-amber-400/75 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  }

  if (!endsAt || totalSeconds <= 0) {
    if (!label) return null;
    return (
      <div className="flex items-center justify-between gap-2 px-1 text-xs font-bold text-slate-400">
        <span className="truncate text-slate-200">{label}</span>
        <span className="shrink-0 whitespace-nowrap">بدون مؤقت</span>
      </div>
    );
  }

  const pct = Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100));
  const isCritical = secondsLeft <= 5;
  const isWarning = !isCritical && secondsLeft <= 10;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs sm:text-sm">
        <span className="truncate font-bold text-slate-200">{label}</span>
        <div
          className={`flex shrink-0 items-center gap-1.5 font-extrabold tabular-nums transition-colors ${
            isCritical
              ? 'text-rose-400'
              : isWarning
                ? 'text-amber-300'
                : 'text-amber-400'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>{secondsLeft} ث</span>
        </div>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full transition-all duration-300 ${
            isCritical ? 'bg-rose-500' : isWarning ? 'bg-amber-300' : 'bg-amber-400'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

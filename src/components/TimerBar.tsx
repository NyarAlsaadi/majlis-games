import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { soundFX } from '../utils/sound';
import { triggerHaptic } from '../utils/haptics';

interface TimerBarProps {
  endsAt: number | null;
  totalSeconds: number;
  label: string;
}

export function TimerBar({ endsAt, totalSeconds, label }: TimerBarProps) {
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const lastBeepSecRef = useRef<number>(-1);

  useEffect(() => {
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
  }, [endsAt]);

  if (!endsAt || totalSeconds <= 0) {
    if (!label) return null;
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-sm">
        <span className="font-extrabold text-slate-200">{label}</span>
        <span className="text-xs font-bold text-slate-400">بدون مؤقت — خذوا وقتكم</span>
      </div>
    );
  }

  const pct = Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100));
  const isUrgent = secondsLeft <= 5;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3">
      <div className="mb-2 flex items-center justify-between gap-2 text-sm">
        <span className="font-bold text-slate-200">{label}</span>
        <div
          className={`flex items-center gap-1.5 font-extrabold tabular-nums ${
            isUrgent ? 'text-rose-400' : 'text-amber-400'
          }`}
        >
          <Clock className="h-4 w-4" />
          <span>{secondsLeft} ث</span>
        </div>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full transition-all duration-300 ${
            isUrgent ? 'bg-rose-500' : 'bg-amber-400'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

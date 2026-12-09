import { FastForward, HelpCircle } from 'lucide-react';
import { GAMES_META, type RoomClientSnapshot } from '../shared/types';
import { TimerBar } from './TimerBar';

interface HowToPlayViewProps {
  room: RoomClientSnapshot;
  onSkip: () => void;
}

export function HowToPlayView({ room, onSkip }: HowToPlayViewProps) {
  const meta = GAMES_META.find((g) => g.id === room.selectedGameId);
  const isHost = room.hostId === room.myPlayerId;
  if (!meta) return null;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-8">
      <div className="animate-pop-in space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
        <TimerBar
          endsAt={room.phaseEndsAt}
          totalSeconds={room.phaseTotalSeconds}
          label="تبدأ الجولة الأولى خلال ثوانٍ..."
        />

        <div className="flex items-center gap-3 pt-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
            <HelpCircle className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-amber-400">كيف نلعب؟</p>
            <h1 className="text-2xl font-extrabold text-white">{meta.title}</h1>
          </div>
        </div>

        <ul className="space-y-3 rounded-2xl bg-slate-950/70 p-5 text-base leading-relaxed text-slate-200">
          {meta.guideBullets.map((bullet, idx) => (
            <li key={idx} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-xs font-extrabold text-amber-400 tabular-nums">
                {idx + 1}
              </span>
              <span>{bullet}</span>
            </li>
          ))}
        </ul>

        {isHost && (
          <button
            type="button"
            onClick={onSkip}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            <FastForward className="h-5 w-5" />
            <span>فهمنا، ابدأ فوراً</span>
          </button>
        )}
      </div>
    </main>
  );
}

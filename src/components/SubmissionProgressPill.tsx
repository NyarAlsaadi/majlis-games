import { CheckCircle2, FastForward, Zap } from 'lucide-react';
import type { RoomClientSnapshot } from '../shared/types';

interface SubmissionProgressPillProps {
  room: RoomClientSnapshot;
  isHost?: boolean;
  onSkipWaiting?: () => void;
}

export function SubmissionProgressPill({
  room,
  isHost = false,
  onSkipWaiting
}: SubmissionProgressPillProps) {
  const progress = room.submissionProgress;
  const eligiblePlayers = room.players.filter((p) => p.isEligible);

  if (room.hideSubmissionProgress && !room.allDoneFlash) {
    return null;
  }

  if (!room.allDoneFlash && (!progress || progress.total === 0)) {
    return null;
  }

  return (
    <div className="space-y-2">
      {room.allDoneFlash ? (
        <div
          role="status"
          className="animate-pop-in flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/60 bg-emerald-500/20 px-4 py-2.5 text-sm font-extrabold text-emerald-200"
        >
          <Zap className="h-4 w-4 text-amber-300" />
          <span>الكل خلص! ⚡</span>
        </div>
      ) : (
        progress && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-200 tabular-nums">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                أنجزوا: {progress.submitted} / {progress.total}
              </span>
            </div>

            {eligiblePlayers.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
                {eligiblePlayers.map((p) => (
                  <span
                    key={p.id}
                    className={`inline-flex items-center gap-1 ${
                      !p.connected
                        ? 'text-rose-400'
                        : p.hasSubmitted
                          ? 'text-emerald-300'
                          : 'text-slate-400'
                    }`}
                  >
                    <span>{p.avatar}</span>
                    <span>{p.name}</span>
                    {!p.connected ? (
                      <span>⚠️</span>
                    ) : p.hasSubmitted ? (
                      <span className="text-emerald-400">✓</span>
                    ) : (
                      <span className="text-slate-500">⏳</span>
                    )}
                  </span>
                ))}
              </div>
            )}

            {isHost && onSkipWaiting && progress.submitted < progress.total && (
              <button
                type="button"
                onClick={onSkipWaiting}
                className="flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500/25"
              >
                <FastForward className="h-3.5 w-3.5" />
                <span>تخطي المنتظرين</span>
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}

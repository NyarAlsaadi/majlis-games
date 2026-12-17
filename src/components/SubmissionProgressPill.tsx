import { CheckCircle2, FastForward, Zap } from 'lucide-react';
import type { RoomClientSnapshot } from '../shared/types';

interface SubmissionProgressPillProps {
  room: RoomClientSnapshot;
  isHost?: boolean;
  onSkipWaiting?: () => void;
  onSkipAwayPlayer?: (playerId: string) => void;
}

export function SubmissionProgressPill({
  room,
  isHost = false,
  onSkipWaiting,
  onSkipAwayPlayer
}: SubmissionProgressPillProps) {
  const progress = room.submissionProgress;
  const eligiblePlayers = room.players.filter((p) => p.isEligible);
  const awayWaiting = room.awayEligibleWaiting ?? [];

  if (room.hideSubmissionProgress && !room.allDoneFlash) {
    return null;
  }

  if (!room.allDoneFlash && (!progress || progress.total === 0) && awayWaiting.length === 0) {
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
        progress &&
        progress.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-200 tabular-nums">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                أنجزوا: {progress.submitted} / {progress.total}
              </span>
            </div>

            {eligiblePlayers.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
                {eligiblePlayers.map((p) => {
                  const connState = p.connectionState ?? (p.connected ? 'ONLINE' : 'AWAY');
                  return (
                    <span
                      key={p.id}
                      className={`inline-flex items-center gap-1 ${
                        connState === 'AWAY'
                          ? 'text-slate-500'
                          : connState === 'WEAK'
                            ? 'text-amber-300'
                            : p.hasSubmitted
                              ? 'text-emerald-300'
                              : 'text-slate-400'
                      }`}
                    >
                      <span>{p.avatar}</span>
                      <span>{p.name}</span>
                      {connState === 'AWAY' ? (
                        <span title="منقطع مؤقتاً">⚪</span>
                      ) : connState === 'WEAK' ? (
                        <span title="اتصال ضعيف">🟡</span>
                      ) : p.hasSubmitted ? (
                        <span className="text-emerald-400">✓</span>
                      ) : (
                        <span className="text-slate-500">⏳</span>
                      )}
                    </span>
                  );
                })}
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

      {/* Non-blocking Host Away Recovery Banner */}
      {isHost && onSkipAwayPlayer && awayWaiting.length > 0 && !room.allDoneFlash && (
        <div
          role="status"
          className="space-y-2 rounded-2xl border border-slate-700 bg-slate-900/95 px-4 py-2.5"
        >
          {awayWaiting.map((ap) => (
            <div key={ap.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-300">
                ⚪ اللاعب{' '}
                <strong className="text-white">
                  {ap.avatar} {ap.name}
                </strong>{' '}
                منقطع مؤقتاً — يمكنك انتظاره أو
              </span>
              <button
                type="button"
                onClick={() => onSkipAwayPlayer(ap.id)}
                className="min-h-[34px] shrink-0 rounded-xl border border-amber-500/45 bg-amber-500/15 px-3 text-xs font-extrabold text-amber-300 hover:bg-amber-500 hover:text-slate-950"
              >
                تجاوز دوره الآن ⏭️
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

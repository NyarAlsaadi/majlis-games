import { FastForward, Home, UserX, X } from 'lucide-react';
import type { RoomClientSnapshot } from '../shared/types';

interface HostAdminModalProps {
  room: RoomClientSnapshot;
  open: boolean;
  onClose: () => void;
  onSkipPhase: () => void;
  onStartPhotosNow?: () => void;
  onKickPlayer: (targetId: string) => void;
  onEndGame: () => void;
  onSetRounds: (rounds: number) => void;
}

export function HostAdminModal({
  room,
  open,
  onClose,
  onSkipPhase,
  onStartPhotosNow,
  onKickPlayer,
  onEndGame,
  onSetRounds
}: HostAdminModalProps) {
  if (!open) return null;

  const otherPlayers = room.players.filter((p) => p.id !== room.myPlayerId);
  const canStartPhotosEarly =
    room.status === 'playing' &&
    room.gameState?.gameId === 'photographer' &&
    room.gameState.phase === 'upload' &&
    room.gameState.totalUploadedPhotos > 0 &&
    Boolean(onStartPhotosNow);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="قائمة إدارة المضيف"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
    >
      <div className="animate-pop-in w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-lg font-extrabold text-white">إدارة المضيف</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإدارة"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {canStartPhotosEarly && (
            <button
              type="button"
              onClick={() => {
                onStartPhotosNow?.();
                onClose();
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 text-sm font-extrabold text-slate-950 hover:bg-sky-400"
            >
              <FastForward className="h-4 w-4" />
              <span>بدء العرض بالصور الجاهزة الآن</span>
            </button>
          )}

          {room.status !== 'lobby' && room.status !== 'podium' && (
            <button
              type="button"
              onClick={() => {
                onSkipPhase();
                onClose();
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
            >
              <FastForward className="h-4 w-4" />
              <span>تخطي المؤقت / المرحلة الحالية فوراً</span>
            </button>
          )}

          {room.status !== 'lobby' && (
            <button
              type="button"
              onClick={() => {
                onEndGame();
                onClose();
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 text-sm font-bold text-rose-200 hover:bg-rose-500/25"
            >
              <Home className="h-4 w-4" />
              <span>إنهاء اللعبة والعودة للوبي</span>
            </button>
          )}

          {room.status === 'lobby' && (
            <div className="rounded-2xl bg-slate-950 p-4">
              <p className="mb-2 text-xs font-bold text-slate-300">تحديد عدد الجولات</p>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onSetRounds(n)}
                    className={`h-10 rounded-xl text-sm font-extrabold tabular-nums ${
                      room.totalRounds === n
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-slate-950 p-4">
            <h3 className="mb-2.5 text-xs font-bold text-slate-400">
              إدارة اللاعبين (طرد الغائبين أو المنقطعين)
            </h3>
            {otherPlayers.length === 0 ? (
              <p className="text-xs text-slate-500">لا يوجد لاعبون آخرون في الغرفة.</p>
            ) : (
              <ul className="max-h-52 space-y-2 overflow-y-auto">
                {otherPlayers.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-xl bg-slate-900 px-3 py-2"
                  >
                    <div className="flex items-center gap-2 text-sm">
                      <span>{p.avatar}</span>
                      <span className="font-bold text-slate-200">{p.name}</span>
                      {!p.connected && (
                        <span className="text-xs font-bold text-rose-400">· ⚠️ منقطع</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onKickPlayer(p.id)}
                      aria-label={`طرد ${p.name}`}
                      className="flex h-9 items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/30"
                    >
                      <UserX className="h-3.5 w-3.5" />
                      <span>طرد 🚫</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

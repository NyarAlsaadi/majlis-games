import { useEffect, useState } from 'react';
import {
  Clock,
  Crown,
  FastForward,
  Home,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Settings,
  Share2,
  Trophy,
  UserX,
  Vote,
  X
} from 'lucide-react';
import type { ConnectionState, RoomClientSnapshot } from '../shared/types';

interface HostAdminModalProps {
  room: RoomClientSnapshot;
  open: boolean;
  onClose: () => void;
  onSkipPhase: () => void;
  onAdjustTimer: (deltaSeconds: number) => void;
  onTogglePauseTimer?: () => void;
  onStartPhotosNow?: () => void;
  onKickPlayer: (targetId: string) => void;
  onTransferHost?: (targetId: string) => void;
  onConfirmSeatReclaim?: (tempPlayerId: string, accept: boolean) => void;
  onShareSafeClues?: (targetPlayerId: string) => void;
  onReassignActiveRole?: (targetPlayerId?: string) => void;
  onToggleSessionCup?: (enabled: boolean) => void;
  onResetSessionCup?: () => void;
  onFinishToPodium?: () => void;
  onResetRoleRotation?: () => void;
  onEndGame: () => void;
}

const TIMER_DELTAS: Array<{ delta: number; label: string }> = [
  { delta: -30, label: '-30 ث' },
  { delta: -15, label: '-15 ث' },
  { delta: 15, label: '+15 ث' },
  { delta: 30, label: '+30 ث' }
];

function getStatusBadge(state: ConnectionState | undefined, connected: boolean): {
  dot: string;
  label: string;
  cls: string;
} {
  const effective: ConnectionState = state ?? (connected ? 'ONLINE' : 'AWAY');
  if (effective === 'ONLINE') {
    return { dot: '🟢', label: 'متصل', cls: 'text-emerald-300' };
  }
  if (effective === 'WEAK') {
    return { dot: '🟡', label: 'اتصال ضعيف', cls: 'text-amber-300' };
  }
  return { dot: '⚪', label: 'منقطع', cls: 'text-slate-400' };
}

export function HostAdminModal({
  room,
  open,
  onClose,
  onSkipPhase,
  onAdjustTimer,
  onTogglePauseTimer,
  onStartPhotosNow,
  onKickPlayer,
  onTransferHost,
  onConfirmSeatReclaim,
  onShareSafeClues,
  onReassignActiveRole,
  onToggleSessionCup,
  onResetSessionCup,
  onFinishToPodium,
  onResetRoleRotation,
  onEndGame
}: HostAdminModalProps) {
  const [confirmEndGame, setConfirmEndGame] = useState(false);
  const [confirmFinishPodium, setConfirmFinishPodium] = useState(false);
  const [confirmResetRotation, setConfirmResetRotation] = useState(false);
  const [confirmKickId, setConfirmKickId] = useState<string | null>(null);
  const [confirmTransferId, setConfirmTransferId] = useState<string | null>(null);
  const [confirmResetCup, setConfirmResetCup] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmEndGame(false);
      setConfirmFinishPodium(false);
      setConfirmResetRotation(false);
      setConfirmKickId(null);
      setConfirmTransferId(null);
      setConfirmResetCup(false);
    }
  }, [open]);

  if (!open) return null;

  const otherPlayers = room.players.filter((p) => p.id !== room.myPlayerId);
  const gs = room.gameState;
  const canStartPhotosEarly =
    room.status === 'playing' &&
    gs?.gameId === 'photographer' &&
    gs.phase === 'upload' &&
    gs.totalUploadedPhotos > 0 &&
    Boolean(onStartPhotosNow);

  const isTimedPhase =
    room.status === 'playing' && (room.phaseEndsAt !== null || Boolean(room.timerPaused));

  const isDiscussionPhase =
    room.status === 'playing' &&
    Boolean(
      (gs?.gameId === 'nosey' && gs.phase === 'interrogate') ||
        (gs?.gameId === 'crime_scene' && gs.phase === 'interrogate_1') ||
        (gs?.gameId === 'photographer' && gs.phase === 'reveal_discuss') ||
        (gs?.gameId === 'al_hadhb_court' && gs.phase === 'pleading')
    );

  const pendingReclaims = room.pendingSeatReclaims ?? [];
  const bottleneckActions = room.bottleneckActions ?? [];
  const cupEnabled = room.sessionCupEnabled ?? true;
  const cupGames = room.sessionCupGamesPlayed ?? 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تحكم الهوست"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-4"
      onClick={onClose}
    >
      <div
        className="animate-pop-in max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-800 bg-slate-900 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-extrabold text-white">تحكم الهوست</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق تحكم الهوست"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3.5">
          {/* Pending Seat Reclaims */}
          {pendingReclaims.length > 0 && onConfirmSeatReclaim && (
            <div className="space-y-2 rounded-2xl border border-sky-500/45 bg-sky-500/10 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
                <RefreshCw className="h-4 w-4" />
                <span>طلبات استعادة المقاعد</span>
              </div>
              {pendingReclaims.map((req) => (
                <div
                  key={req.tempPlayerId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/90 px-3 py-2.5 text-xs"
                >
                  <span className="font-bold text-slate-100">
                    {req.targetAvatar} استعادة مقعد{' '}
                    <strong className="text-sky-300">{req.targetName}</strong>؟ 🔄
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onConfirmSeatReclaim(req.tempPlayerId, true)}
                      className="min-h-[32px] rounded-lg bg-emerald-500 px-3 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                    >
                      موافقة
                    </button>
                    <button
                      type="button"
                      onClick={() => onConfirmSeatReclaim(req.tempPlayerId, false)}
                      className="min-h-[32px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-slate-300 hover:bg-slate-800"
                    >
                      تجاهل
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Soft Bottleneck Recovery Actions */}
          {bottleneckActions.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5">
              <p className="text-xs font-extrabold text-amber-300">
                ⚠️ معالجة الأدوار المعلّقة بسبب الانقطاع
              </p>
              {bottleneckActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    if (act.type === 'share_safe_clues' && act.targetPlayerId) {
                      onShareSafeClues?.(act.targetPlayerId);
                    } else {
                      onReassignActiveRole?.(act.targetPlayerId);
                    }
                    onClose();
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{act.label}</span>
                </button>
              ))}
            </div>
          )}

          {isTimedPhase && (
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2 text-xs font-extrabold text-amber-400">
                <div className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4" />
                  <span>⏱️ التحكم بالوقت الحالي</span>
                </div>
                {room.timerPaused && room.pausedRemainingSeconds !== undefined && (
                  <span className="text-[11px] font-bold text-amber-200 tabular-nums">
                    متوقف ({room.pausedRemainingSeconds} ث)
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {TIMER_DELTAS.map(({ delta, label }) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => onAdjustTimer(delta)}
                    className={`min-h-[42px] rounded-xl border px-2 text-xs font-extrabold tabular-nums transition-colors ${
                      delta < 0
                        ? 'border-rose-500/30 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                        : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {onTogglePauseTimer && (
                <button
                  type="button"
                  onClick={onTogglePauseTimer}
                  data-testid="host-toggle-pause-timer-btn"
                  className={`mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                    room.timerPaused
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  }`}
                >
                  {room.timerPaused ? (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>استئناف المؤقت ▶️</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>إيقاف المؤقت مؤقتاً ⏸️</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {canStartPhotosEarly && (
            <button
              type="button"
              onClick={() => {
                onStartPhotosNow?.();
                onClose();
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 text-sm font-extrabold text-slate-950 hover:bg-sky-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>
                بدء العرض بالمتاح الآن ({gs?.gameId === 'photographer' ? gs.totalUploadedPhotos : 0})
              </span>
            </button>
          )}

          {isDiscussionPhase && (
            <button
              type="button"
              onClick={() => {
                onSkipPhase();
                onClose();
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 text-sm font-extrabold text-slate-950 hover:bg-emerald-400"
            >
              <Vote className="h-4 w-4" />
              <span>
                {gs?.gameId === 'al_hadhb_court' && gs.phase === 'pleading'
                  ? 'إقفال باب المرافعة والانتقال للمداولة ⚖️'
                  : 'إنهاء النقاش والانتقال للتصويت 🗳️'}
              </span>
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
              <span>تخطي المرحلة الحالية ⏭️</span>
            </button>
          )}

          {room.status === 'playing' && onFinishToPodium && (
            <button
              type="button"
              onClick={() => {
                if (!confirmFinishPodium) {
                  setConfirmFinishPodium(true);
                  return;
                }
                setConfirmFinishPodium(false);
                onFinishToPodium();
                onClose();
              }}
              data-testid="host-finish-podium-btn"
              className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-extrabold transition-colors ${
                confirmFinishPodium
                  ? 'border-emerald-400 bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
              }`}
            >
              <Trophy className="h-4 w-4" />
              <span>
                {confirmFinishPodium
                  ? 'تأكيد إنهاء اللعبة وإعلان النتائج؟'
                  : 'إنهاء اللعبة وإعلان النتائج 🏁'}
              </span>
            </button>
          )}

          {room.status !== 'lobby' && (
            <button
              type="button"
              onClick={() => {
                if (!confirmEndGame) {
                  setConfirmEndGame(true);
                  return;
                }
                onEndGame();
                onClose();
              }}
              className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-extrabold transition-colors ${
                confirmEndGame
                  ? 'border-rose-400 bg-rose-500 text-white hover:bg-rose-400'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
              }`}
            >
              <Home className="h-4 w-4" />
              <span>
                {confirmEndGame
                  ? 'هل أنت متأكد؟ اضغط للتأكيد'
                  : 'إنهاء اللعبة والعودة للوبي 🏠'}
              </span>
            </button>
          )}

          {onResetRoleRotation && (
            <div className="rounded-2xl bg-slate-950 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-200">
                  توزيع الأدوار العادل
                </span>
                <span className="text-[11px] font-semibold text-slate-400">
                  بدون تكرار بين الجولات
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!confirmResetRotation) {
                    setConfirmResetRotation(true);
                    return;
                  }
                  setConfirmResetRotation(false);
                  onResetRoleRotation();
                  onClose();
                }}
                data-testid="host-reset-rotation-btn"
                className={`flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                  confirmResetRotation
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-slate-700 bg-slate-900 text-amber-300 hover:border-amber-400/60'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>
                  {confirmResetRotation
                    ? 'تأكيد تصفير دور الأدوار الآن؟'
                    : 'تصفير دور الأدوار 🔄'}
                </span>
              </button>
            </div>
          )}

          {/* Session Cup Controls */}
          {(onToggleSessionCup || onResetSessionCup) && (
            <div className="space-y-2.5 rounded-2xl bg-slate-950 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                  <Trophy className="h-4 w-4" />
                  <span>كأس السهرة التراكمي</span>
                </div>
                {cupGames > 0 && (
                  <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                    {cupGames} ألعاب مسجلة
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {onToggleSessionCup && (
                  <button
                    type="button"
                    onClick={() => onToggleSessionCup(!cupEnabled)}
                    className={`min-h-[38px] flex-1 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                      cupEnabled
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {cupEnabled ? 'كأس السهرة: مفعّل ✓' : 'تفعيل كأس السهرة'}
                  </button>
                )}
                {onResetSessionCup && cupGames > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirmResetCup) {
                        setConfirmResetCup(true);
                        return;
                      }
                      setConfirmResetCup(false);
                      onResetSessionCup();
                    }}
                    className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                      confirmResetCup
                        ? 'border-rose-400 bg-rose-500 text-white'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{confirmResetCup ? 'تأكيد التصفير' : 'تصفير الكأس'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Player Management: Connection status, Host Transfer, Kick */}
          <div className="rounded-2xl bg-slate-950 p-4">
            <h3 className="mb-2.5 text-xs font-bold text-slate-400">
              إدارة اللاعبين (نقل القيادة أو الطرد)
            </h3>
            {otherPlayers.length === 0 ? (
              <p className="text-xs text-slate-500">لا يوجد لاعبون آخرون في الغرفة.</p>
            ) : (
              <ul className="max-h-60 space-y-2 overflow-y-auto">
                {otherPlayers.map((p) => {
                  const isConfirmKick = confirmKickId === p.id;
                  const isConfirmTransfer = confirmTransferId === p.id;
                  const badge = getStatusBadge(p.connectionState, p.connected);
                  const isOnline = (p.connectionState ?? (p.connected ? 'ONLINE' : 'AWAY')) === 'ONLINE';

                  return (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2 text-sm">
                        <span>{p.avatar}</span>
                        <div className="min-w-0">
                          <span className="block truncate font-bold text-slate-200">{p.name}</span>
                          <span className={`block text-[11px] font-bold ${badge.cls}`}>
                            {badge.dot} {badge.label}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {onTransferHost && isOnline && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!isConfirmTransfer) {
                                setConfirmTransferId(p.id);
                                setConfirmKickId(null);
                                return;
                              }
                              setConfirmTransferId(null);
                              onTransferHost(p.id);
                              onClose();
                            }}
                            aria-label={`تسليم الهوست لـ ${p.name}`}
                            className={`flex h-9 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-extrabold transition-colors ${
                              isConfirmTransfer
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                            }`}
                          >
                            <Crown className="h-3.5 w-3.5" />
                            <span>{isConfirmTransfer ? 'تأكيد النقل' : 'تسليم الهوست'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (!isConfirmKick) {
                              setConfirmKickId(p.id);
                              setConfirmTransferId(null);
                              return;
                            }
                            setConfirmKickId(null);
                            onKickPlayer(p.id);
                          }}
                          aria-label={`طرد ${p.name}`}
                          className={`flex h-9 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-extrabold transition-colors ${
                            isConfirmKick
                              ? 'bg-rose-500 text-white hover:bg-rose-400'
                              : 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                          }`}
                        >
                          <UserX className="h-3.5 w-3.5" />
                          <span>{isConfirmKick ? 'تأكيد الطرد' : 'طرد'}</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

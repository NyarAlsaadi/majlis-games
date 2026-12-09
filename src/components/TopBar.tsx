import { LogOut, Shield, Volume2, VolumeX } from 'lucide-react';
import type { RoomClientSnapshot } from '../shared/types';

interface TopBarProps {
  room: RoomClientSnapshot | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenAdmin: () => void;
  onLeaveRoom: () => void;
}

export function TopBar({
  room,
  muted,
  onToggleMute,
  onOpenAdmin,
  onLeaveRoom
}: TopBarProps) {
  const isHost = room ? room.hostId === room.myPlayerId : false;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0f172a]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        {/* Zone 1: Brand Emblem + Single-line Wordmark */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <svg
            viewBox="0 0 32 32"
            className="h-7 w-7 shrink-0 text-amber-400"
            aria-hidden="true"
            fill="none"
          >
            <path
              d="M16 3L21 8H11L16 3Z"
              fill="currentColor"
              opacity="0.85"
            />
            <rect
              x="8"
              y="9"
              width="16"
              height="14"
              rx="3"
              stroke="currentColor"
              strokeWidth="2.2"
              fill="#1e293b"
            />
            <circle cx="16" cy="16" r="3.5" fill="#f59e0b" />
            <path d="M11 26H21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
          <span className="text-lg font-extrabold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
            مجلس الألعاب
          </span>
        </div>

        {/* Zone 2: Quiet Room Metadata (when in a room) */}
        {room ? (
          <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-400 whitespace-nowrap shrink-0">
            <span>غرفة {room.roomCode}</span>
            {room.status === 'playing' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-amber-400">
                  الجولة {room.currentRound} من {room.totalRounds}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{room.players.length} لاعبين</span>
          </div>
        ) : (
          <div className="hidden sm:block text-xs text-slate-400 whitespace-nowrap shrink-0">
            ألعاب جماعية مباشرة للجلسات
          </div>
        )}

        {/* Zone 3: Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/80 text-slate-200 transition-colors hover:bg-slate-700"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
          </button>

          {room && isHost && (
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="إدارة المضيف"
              className="flex h-10 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-bold text-amber-300 transition-colors hover:bg-amber-500/25 whitespace-nowrap shrink-0"
            >
              <Shield className="h-4 w-4" />
              <span>الإدارة</span>
            </button>
          )}

          {room && (
            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label="مغادرة الغرفة"
              title="مغادرة الغرفة"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/80 text-slate-300 transition-colors hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

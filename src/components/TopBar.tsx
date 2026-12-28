import { useEffect, useRef, useState } from 'react';
import { Check, LogOut, Settings, Shield, UserCheck, X } from 'lucide-react';
import { AVATARS, type RoomClientSnapshot } from '../shared/types';
import type { SavedPlayerProfile } from '../utils/storage';

interface TopBarProps {
  room: RoomClientSnapshot | null;
  muted: boolean;
  savedProfile: SavedPlayerProfile;
  onSaveProfile: (profile: SavedPlayerProfile) => void;
  onToggleMute: () => void;
  onOpenAdmin: () => void;
  onLeaveRoom: () => void;
  onQuickBrowse?: () => void;
}

export function TopBar({
  room,
  muted,
  savedProfile,
  onSaveProfile,
  onToggleMute,
  onOpenAdmin,
  onLeaveRoom,
  onQuickBrowse
}: TopBarProps) {
  const isHost = room ? room.hostId === room.myPlayerId : false;
  const inActiveGame = Boolean(room && (room.status === 'playing' || room.status === 'how_to_play'));

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [draftName, setDraftName] = useState(savedProfile.name);
  const [draftAvatar, setDraftAvatar] = useState(savedProfile.avatar || '🦁');
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftName(savedProfile.name);
    setDraftAvatar(savedProfile.avatar || '🦁');
  }, [savedProfile.name, savedProfile.avatar]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [profileMenuOpen]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      name: draftName.trim().slice(0, 20),
      avatar: draftAvatar || '🦁'
    });
    setProfileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0f172a]/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6">
        {/* Zone 1: Brand Emblem + Single-line Wordmark */}
        <div className="flex min-w-0 shrink-0 items-center gap-1.5 whitespace-nowrap sm:gap-2.5">
          <svg
            viewBox="0 0 32 32"
            className="h-6 w-6 shrink-0 text-amber-400 sm:h-7 sm:w-7"
            aria-hidden="true"
            fill="none"
          >
            <path d="M16 3L21 8H11L16 3Z" fill="currentColor" opacity="0.85" />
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
          <div className="flex flex-col leading-none">
            <span className="shrink-0 whitespace-nowrap text-sm font-extrabold tracking-tight text-slate-100 sm:text-lg">
              مجلس الألعاب
            </span>
            {!room && (
              <span className="mt-0.5 hidden text-[11px] font-bold text-amber-400/90 sm:inline">
                ٣٠ لعبة عائلية وجماعية وفردية
              </span>
            )}
          </div>
        </div>

        {/* Zone 2: Quiet Room Metadata (when in a room) */}
        {room && (
          <div className="hidden shrink-0 items-center gap-2 whitespace-nowrap text-xs font-medium text-slate-400 md:flex">
            <span>غرفة {room.roomCode}</span>
            {room.status === 'playing' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-amber-400">
                  {room.totalRounds === null
                    ? `الجولة ${room.currentRound} • ♾️`
                    : `الجولة ${room.currentRound} من ${room.totalRounds}`}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {room.players.length === 1
                ? 'لاعب واحد'
                : room.players.length === 2
                  ? 'لاعبان'
                  : room.players.length <= 10
                    ? `${room.players.length} لاعبين`
                    : `${room.players.length} لاعباً`}
            </span>
          </div>
        )}

        {/* Zone 3: Controls */}
        <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Quick Catalog Scroll / Browse Trigger */}
          {onQuickBrowse && (!room || room.status === 'lobby') && (
            <button
              type="button"
              onClick={onQuickBrowse}
              data-testid="topbar-browse-btn"
              className="flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-800/85 px-2 text-[11px] font-extrabold text-slate-200 transition-colors hover:border-amber-400/60 hover:text-amber-300 sm:h-10 sm:px-3 sm:text-xs"
            >
              {room ? (
                <>
                  <span className="hidden sm:inline">📖 دليل الألعاب</span>
                  <span className="sm:hidden">📖 الدليل</span>
                </>
              ) : (
                <>
                  <span className="hidden sm:inline">تصفح الألعاب 🔍</span>
                  <span className="sm:hidden">الألعاب 🔍</span>
                </>
              )}
            </button>
          )}

          {/* Editable Saved Player Profile Pill (outside active room) */}
          {!room && (
            <div ref={popoverRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                data-testid="profile-pill-btn"
                aria-expanded={profileMenuOpen}
                aria-label="ملف اللاعب المحفوظ"
                className="flex h-9 max-w-[96px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-800/85 px-2 text-[11px] font-bold text-slate-100 transition-colors hover:border-amber-400/60 sm:h-10 sm:max-w-[180px] sm:gap-1.5 sm:px-3 sm:text-xs"
              >
                <span className="text-sm">{savedProfile.avatar || '🦁'}</span>
                <span className="truncate">
                  {savedProfile.name ? savedProfile.name : 'سجّل اسمك'}
                </span>
              </button>

              {profileMenuOpen && (
                <form
                  onSubmit={handleSave}
                  data-testid="profile-popover"
                  className="animate-pop-in absolute left-0 top-full z-40 mt-2 w-72 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                      <UserCheck className="h-4 w-4" />
                      <span>هويتك المحفوظة</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setProfileMenuOpen(false)}
                      aria-label="إغلاق"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    maxLength={20}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    data-testid="profile-name-input"
                    placeholder="اكتب اسمك أو لقبك..."
                    className="mb-3 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />

                  <div className="mb-3 grid grid-cols-6 gap-1.5">
                    {AVATARS.slice(0, 12).map((emo) => (
                      <button
                        key={emo}
                        type="button"
                        onClick={() => setDraftAvatar(emo)}
                        aria-label={`اختيار ${emo}`}
                        className={`flex h-9 items-center justify-center rounded-lg border text-lg transition-transform active:scale-95 ${
                          draftAvatar === emo
                            ? 'border-amber-400 bg-amber-500/20'
                            : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                        }`}
                      >
                        {emo}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    data-testid="profile-save-btn"
                    className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
                  >
                    <Check className="h-4 w-4" />
                    <span>حفظ الاسم والشخصية</span>
                  </button>
                </form>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            data-testid="mute-toggle-btn"
            aria-label={muted ? 'تشغيل الصوت 🔇' : 'كتم الصوت 🔊'}
            title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/80 text-base transition-colors hover:bg-slate-700 sm:h-10 sm:w-10"
          >
            <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
          </button>

          {room && isHost && (
            <button
              type="button"
              onClick={onOpenAdmin}
              data-testid="host-drawer-btn"
              aria-label={inActiveGame ? 'تحكم الهوست' : 'إدارة الغرفة'}
              className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500/25 sm:h-10 sm:px-3"
            >
              {inActiveGame ? <Settings className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
              <span>{inActiveGame ? 'تحكم الهوست' : 'الإدارة'}</span>
            </button>
          )}

          {room && (
            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label="مغادرة الغرفة"
              title="مغادرة الغرفة"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/80 text-slate-300 transition-colors hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-300 sm:h-10 sm:w-10"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

import { useEffect, useState } from 'react';
import { Crown, Play, Trophy, X } from 'lucide-react';
import { AVATARS, type GameId } from '../shared/types';
import type { SoloGameId, SoloStatsMap } from '../shared/soloTypes';
import type { FamilyGameId } from '../shared/familyTypes';
import {
  getCatalogCategoryLabel,
  getInteractionModeLabel,
  type CatalogGameEntry
} from '../data/gamesCatalog';
import { toArabicDigits } from '../engine/gameLogic';
import type { SavedPlayerProfile } from '../utils/storage';
import { MajlisLogo } from './MajlisLogo';

interface GamePreviewModalProps {
  game: CatalogGameEntry | null;
  open: boolean;
  context: 'landing' | 'lobby';
  soloStats?: SoloStatsMap;
  savedProfile?: SavedPlayerProfile;
  loading?: boolean;
  isHost?: boolean;
  roomPlayerCount?: number;
  onClose: () => void;
  onSaveProfile?: (profile: SavedPlayerProfile) => void;
  onPlaySolo?: (gameId: SoloGameId) => void;
  onPlayFamily?: (gameId: FamilyGameId) => void;
  onChallengeDuel?: (gameId: SoloGameId) => void;
  onCreateRoomForGame?: (gameId: GameId, name: string, avatar: string) => void;
  onFocusJoinWithGame?: (gameId: GameId) => void;
  onSelectGameInLobby?: (gameId: GameId) => void;
}

export function GamePreviewModal({
  game,
  open,
  context,
  soloStats,
  savedProfile,
  loading = false,
  isHost = false,
  roomPlayerCount = 0,
  onClose,
  onSaveProfile,
  onPlaySolo,
  onPlayFamily,
  onChallengeDuel,
  onCreateRoomForGame,
  onFocusJoinWithGame,
  onSelectGameInLobby
}: GamePreviewModalProps) {
  const [needNamePrompt, setNeedNamePrompt] = useState(false);
  const [draftName, setDraftName] = useState(savedProfile?.name || '');
  const [draftAvatar, setDraftAvatar] = useState(savedProfile?.avatar || '🦁');

  useEffect(() => {
    if (open) {
      setNeedNamePrompt(false);
      setDraftName(savedProfile?.name || '');
      setDraftAvatar(savedProfile?.avatar || '🦁');
    }
  }, [open, game?.id, savedProfile?.name, savedProfile?.avatar]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !game) return null;

  const stats = game.kind === 'solo' && soloStats ? soloStats[game.id as SoloGameId] : null;
  const hasStats = Boolean(
    stats && (stats.gamesPlayed > 0 || stats.bestScore > 0 || stats.duelWins > 0)
  );
  const enoughPlayers = roomPlayerCount >= game.minPlayers;

  const handleCreateRoomClick = () => {
    if (game.kind !== 'party' || !onCreateRoomForGame) return;
    const clean = (savedProfile?.name || draftName).trim();
    const avatar = savedProfile?.avatar || draftAvatar || '🦁';
    if (!clean) {
      setNeedNamePrompt(true);
      return;
    }
    onSaveProfile?.({ name: clean, avatar });
    onCreateRoomForGame(game.id as GameId, clean, avatar);
  };

  const handleConfirmPromptCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (game.kind !== 'party' || !onCreateRoomForGame) return;
    const clean = draftName.trim();
    if (!clean) return;
    onSaveProfile?.({ name: clean, avatar: draftAvatar });
    onCreateRoomForGame(game.id as GameId, clean, draftAvatar);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`تفاصيل لعبة ${game.title}`}
      data-testid="game-preview-modal"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/88 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-pop-in flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#D4A359]/30 bg-[#0E1117] shadow-[0_24px_60px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(212,163,89,0.22)] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Sheet Handle */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[#D4A359]/35" />
        </div>

        {/* Sticky Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 bg-gradient-to-l from-[#D4A359]/10 via-transparent to-transparent px-5 py-4 sm:px-6">
          <div className="flex items-start gap-3">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#D4A359]/35 bg-[#07080B] text-2xl shadow-[inset_0_1px_0_rgba(212,163,89,0.2)]">
              <span>{game.icon}</span>
              <span className="absolute -bottom-1.5 -left-1.5 rounded-md bg-[#0E1117] p-0.5 ring-1 ring-[#D4A359]/40">
                <MajlisLogo size={16} />
              </span>
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white sm:text-xl">{game.title}</h2>
              <p className="mt-1 text-xs font-bold text-slate-400 tabular-nums">
                {toArabicDigits(game.minPlayers)}–{toArabicDigits(game.maxPlayers)} لاعب ·{' '}
                <span className="text-[#E9C686]">{getCatalogCategoryLabel(game.category)}</span> ·{' '}
                {getInteractionModeLabel(game.interactionMode)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق تفاصيل اللعبة"
            data-testid="close-preview-modal-btn"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#07080B]/80 text-slate-300 transition-colors hover:border-[#D4A359]/40 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm leading-relaxed sm:px-6">
          {/* Personal Best Banner for Solo/1v1 */}
          {game.kind === 'solo' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-sky-200">
                <Trophy className="h-4 w-4 text-amber-400" />
                <span>أفضل رقم قياسي:</span>
              </div>
              <span className="font-extrabold text-white tabular-nums">
                {hasStats
                  ? `${stats!.bestScore.toLocaleString('en-US')} نقطة${
                      stats!.bestStreak > 0 ? ` · سلسلة ${stats!.bestStreak}` : ''
                    }${stats!.duelWins > 0 ? ` · ${stats!.duelWins} فوز ١ ضد ١` : ''}`
                  : 'لم تسجل نتيجة بعد — ابدأ أول تحدٍ!'}
              </span>
            </div>
          )}

          {/* 1. Idea / Overview */}
          <div className="rounded-2xl border border-white/10 bg-[#07080B]/85 p-4">
            <h3 className="mb-1.5 text-xs font-extrabold text-[#E9C686]">فكرة اللعبة</h3>
            <p className="text-slate-200">{game.overview}</p>
          </div>

          {/* 2. How to play in 3 steps */}
          <div className="rounded-2xl border border-white/10 bg-[#07080B]/85 p-4">
            <h3 className="mb-2.5 text-xs font-extrabold text-sky-400">
              طريقة اللعب في ٣ خطوات
            </h3>
            <ol className="space-y-2.5">
              {game.howToPlaySteps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-xs font-extrabold text-sky-300 tabular-nums">
                    {toArabicDigits(idx + 1)}
                  </span>
                  <span className="text-slate-200">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* 3. Majlis Vibe */}
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4">
            <h3 className="mb-1.5 text-xs font-extrabold text-amber-300">أجواء الجلسة</h3>
            <p className="font-medium text-amber-100">{game.majlisVibe}</p>
            <p className="mt-2 border-t border-amber-500/20 pt-2 text-xs font-bold text-amber-200/85">
              {game.scoringNote}
            </p>
          </div>

          {/* Inline Nickname Prompt when Creating Room from Catalog without Saved Name */}
          {needNamePrompt && game.kind === 'party' && context === 'landing' && (
            <form
              onSubmit={handleConfirmPromptCreate}
              className="animate-pop-in space-y-3 rounded-2xl border border-amber-400/50 bg-slate-950 p-4"
            >
              <p className="text-xs font-extrabold text-amber-300">
                اكتب اسمك أولاً لإنشاء مجلس لعبة «{game.title}»:
              </p>
              <input
                type="text"
                autoFocus
                maxLength={20}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="اسمك أو لقبك في المجلس..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                required
              />
              <div className="flex flex-wrap gap-1.5">
                {AVATARS.slice(0, 8).map((emo) => (
                  <button
                    key={emo}
                    type="button"
                    onClick={() => setDraftAvatar(emo)}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border text-lg ${
                      draftAvatar === emo
                        ? 'border-amber-400 bg-amber-500/20'
                        : 'border-slate-800 bg-slate-900'
                    }`}
                  >
                    {emo}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={loading || !draftName.trim()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                <Crown className="h-4 w-4" />
                <span>{loading ? 'جاري إنشاء المجلس...' : 'تأكيد وإنشاء المجلس الآن'}</span>
              </button>
            </form>
          )}
        </div>

        {/* Sticky Contextual Footer CTAs */}
        <div className="border-t border-white/10 bg-[#0E1117]/95 px-5 py-3.5 pb-safe sm:px-6">
          {game.kind === 'family' ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onPlayFamily?.(game.id as FamilyGameId);
              }}
              data-testid="modal-play-family-btn"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#E89456] px-4 text-sm font-extrabold text-[#07080B] transition-colors hover:bg-[#f0a56b]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>العب الآن بدون إنترنت</span>
            </button>
          ) : game.kind === 'solo' ? (
            context === 'landing' && onPlaySolo && onChallengeDuel ? (
              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPlaySolo(game.id as SoloGameId);
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
                >
                  <span>العب سولو الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onChallengeDuel(game.id as SoloGameId);
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-sky-500/50 bg-sky-500/15 px-4 text-xs font-extrabold text-sky-300 transition-colors hover:bg-sky-500 hover:text-slate-950"
                >
                  <span>تحدي ١ ضد ١</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-sky-300">
                  لتحدي عضو بالغرفة، استخدم «تحدي ١ ضد ١ داخل المجلس» في اللوبي
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="mr-auto flex min-h-[44px] items-center justify-center rounded-2xl bg-slate-800 px-6 text-xs font-extrabold text-slate-200 hover:bg-slate-700"
                >
                  إغلاق
                </button>
              </div>
            )
          ) : context === 'landing' ? (
            <div className="grid gap-2.5 sm:grid-cols-12">
              <button
                type="button"
                disabled={loading}
                onClick={handleCreateRoomClick}
                data-testid="modal-create-room-btn"
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50 sm:col-span-7"
              >
                <span>{loading ? 'جاري الإنشاء...' : 'أنشئ مجلساً لهذه اللعبة'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onFocusJoinWithGame?.(game.id as GameId);
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800 px-4 text-xs font-extrabold text-slate-200 transition-colors hover:bg-slate-700 sm:col-span-5"
              >
                <span>لدي كود غرفة</span>
              </button>
            </div>
          ) : isHost && enoughPlayers ? (
            <button
              type="button"
              onClick={() => {
                onSelectGameInLobby?.(game.id as GameId);
                onClose();
              }}
              data-testid="modal-select-lobby-game-btn"
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <span>اختر هذه اللعبة للمجلس</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {isHost && !enoughPlayers && (
                <span className="text-xs font-bold text-rose-400">
                  تتطلب {toArabicDigits(game.minPlayers)} لاعبين على الأقل (متصل الآن:{' '}
                  {toArabicDigits(roomPlayerCount)})
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                className="mr-auto flex min-h-[44px] items-center justify-center rounded-2xl bg-slate-800 px-6 text-xs font-extrabold text-slate-200 hover:bg-slate-700"
              >
                إغلاق
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

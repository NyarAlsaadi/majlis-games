import { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Check,
  Copy,
  Crown,
  DoorOpen,
  Hash,
  Home,
  RefreshCw,
  Swords,
  Trash2,
  UserPen
} from 'lucide-react';
import { AVATARS, type GameId } from '../shared/types';
import type { SoloGameId, SoloStatsMap } from '../shared/soloTypes';
import type { FamilyGameId } from '../shared/familyTypes';
import {
  GAMES_CATALOG,
  type CatalogFilterTab,
  type CatalogGameEntry,
  type PlayerCountFilter
} from '../data/gamesCatalog';
import { normalizeRoomCodeInput } from '../utils/arabicNormalize';
import type { SavedPlayerProfile, StoredSession } from '../utils/storage';
import { GameCatalogBrowser } from './GameCatalogBrowser';
import { MajlisLogo } from './MajlisLogo';
import { DeveloperCredit } from './DeveloperCredit';

interface LandingScreenProps {
  initialRoomCode?: string;
  loading: boolean;
  error: string | null;
  soloStats: SoloStatsMap;
  savedProfile: SavedPlayerProfile;
  recentSession: StoredSession | null;
  catalogCategory: CatalogFilterTab;
  catalogSearch: string;
  catalogPlayerFilter: PlayerCountFilter;
  highlightedGameId?: string | null;
  joinInputFocusTick?: number;
  bookmarkedGameId?: GameId | null;
  onSaveProfile: (profile: SavedPlayerProfile) => void;
  onCatalogCategoryChange: (next: CatalogFilterTab) => void;
  onCatalogSearchChange: (next: string) => void;
  onCatalogPlayerFilterChange: (next: PlayerCountFilter) => void;
  onCreateRoom: (name: string, avatar: string) => void;
  onJoinRoom: (roomCode: string, name: string, avatar: string) => void;
  onReconnectSession: () => void;
  onDismissSession: () => void;
  onSelectCatalogGame: (game: CatalogGameEntry) => void;
  onOpenSolo: (gameId: SoloGameId) => void;
  onPlayFamily: (gameId: FamilyGameId) => void;
  onOpenDuelCreate: (gameId: SoloGameId) => void;
  onOpenDuelJoin: () => void;
  onExploreSolo: () => void;
  onExploreFamily: () => void;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
  swUpdateReady?: boolean;
  onApplySwUpdate?: () => void;
}

export function LandingScreen({
  initialRoomCode = '',
  loading,
  error,
  soloStats,
  savedProfile,
  recentSession,
  catalogCategory,
  catalogSearch,
  catalogPlayerFilter,
  highlightedGameId = null,
  joinInputFocusTick = 0,
  bookmarkedGameId = null,
  onSaveProfile,
  onCatalogCategoryChange,
  onCatalogSearchChange,
  onCatalogPlayerFilterChange,
  onCreateRoom,
  onJoinRoom,
  onReconnectSession,
  onDismissSession,
  onSelectCatalogGame,
  onOpenSolo,
  onPlayFamily,
  onOpenDuelCreate,
  onOpenDuelJoin,
  onExploreSolo,
  onExploreFamily,
  canInstallApp = false,
  onInstallApp,
  swUpdateReady = false,
  onApplySwUpdate
}: LandingScreenProps) {
  const [name, setName] = useState(savedProfile.name);
  const [avatar, setAvatar] = useState(savedProfile.avatar || '🦁');
  const [editingProfileInCreate, setEditingProfileInCreate] = useState(!savedProfile.name.trim());
  const [roomCode, setRoomCode] = useState(() => normalizeRoomCodeInput(initialRoomCode));
  const [copiedSessionCode, setCopiedSessionCode] = useState(false);

  const joinInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(savedProfile.name);
    setAvatar(savedProfile.avatar || '🦁');
    if (!savedProfile.name.trim()) {
      setEditingProfileInCreate(true);
    }
  }, [savedProfile.name, savedProfile.avatar]);

  useEffect(() => {
    if (joinInputFocusTick > 0) {
      joinInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => joinInputRef.current?.focus(), 250);
    }
  }, [joinInputFocusTick]);

  const bookmarkedMeta = bookmarkedGameId
    ? GAMES_CATALOG.find((g) => g.id === bookmarkedGameId)
    : null;

  const commitProfileAndCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    onSaveProfile({ name: cleanName, avatar });
    setEditingProfileInCreate(false);
    onCreateRoom(cleanName, avatar);
  };

  const commitProfileAndJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = normalizeRoomCodeInput(roomCode);
    const cleanName = name.trim();
    if (cleanCode.length !== 4 || !cleanName) return;
    onSaveProfile({ name: cleanName, avatar });
    onJoinRoom(cleanCode, cleanName, avatar);
  };

  const copyRecentCode = async () => {
    if (!recentSession) return;
    try {
      await navigator.clipboard.writeText(recentSession.roomCode);
      setCopiedSessionCode(true);
      setTimeout(() => setCopiedSessionCode(false), 1800);
    } catch {
      setCopiedSessionCode(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 overflow-x-hidden px-4 py-6 sm:px-6 sm:py-8">
      {/* Controlled PWA Install / Update Bar (Home Only) */}
      {(swUpdateReady || canInstallApp) && (
        <section className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3 text-xs">
          {swUpdateReady && onApplySwUpdate ? (
            <button
              type="button"
              onClick={onApplySwUpdate}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 font-extrabold text-slate-950 hover:bg-amber-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>تحديث جديد متوفر — حدّث التطبيق الآن</span>
            </button>
          ) : (
            <span className="font-bold text-slate-300">
              ثبّت مجلس الألعاب على جهازك للعب السريع بدون متصفح
            </span>
          )}
          {canInstallApp && onInstallApp && (
            <button
              type="button"
              onClick={onInstallApp}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-500/45 bg-sky-500/15 px-3.5 font-extrabold text-sky-300 hover:bg-sky-500 hover:text-slate-950"
            >
              <span>تثبيت التطبيق</span>
            </button>
          )}
        </section>
      )}

      {/* Smart Active-Session Reconnect Banner */}
      {recentSession && (
        <section
          data-testid="reconnect-banner"
          aria-label="العودة للغرفة السابقة"
          className="animate-pop-in flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-emerald-500/40 bg-[#0E1117] px-5 py-4 shadow-[inset_0_1px_0_rgba(47,168,122,0.28)]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-2xl">
              {recentSession.avatar || '🦁'}
            </div>
            <div>
              <p className="text-sm font-extrabold text-white sm:text-base">
                العودة للغرفة السابقة (#
                <span dir="ltr" className="font-black text-emerald-300 tabular-nums">
                  {recentSession.roomCode}
                </span>
                )
              </p>
              <p className="mt-0.5 text-xs font-semibold text-emerald-200/85">
                {recentSession.playerName} · {recentSession.isHost ? 'مضيف الغرفة' : 'لاعب متصل'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={onReconnectSession}
              data-testid="reconnect-enter-btn"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>إعادة الدخول</span>
            </button>
            <button
              type="button"
              onClick={copyRecentCode}
              aria-label="نسخ كود الغرفة السابقة"
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/90 px-3 text-xs font-bold text-slate-200 hover:bg-slate-800"
            >
              {copiedSessionCode ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>نُسخ</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>نسخ</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onDismissSession}
              data-testid="reconnect-dismiss-btn"
              aria-label="مسح الغرفة السابقة"
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>مسح</span>
            </button>
          </div>
        </section>
      )}

      {/* Calm, Clear Hero Header */}
      <section className="flex flex-col items-center gap-3.5 text-center sm:flex-row sm:items-center sm:gap-5 sm:text-right">
        <MajlisLogo size={56} className="shrink-0 drop-shadow-[0_8px_20px_rgba(212,163,89,0.18)]" />
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold leading-tight text-white sm:text-4xl [text-wrap:balance]">
            مجلس الألعاب — <span className="text-[#E9C686]">٣٠ لعبة</span> لجلستك
          </h1>
          <p className="mt-1.5 max-w-4xl text-sm leading-relaxed text-slate-300 sm:text-base">
            ألعاب عائلية سعودية على جوال واحد، غرف جماعية بكود، وتحديات سولو و
            <span className="whitespace-nowrap"> ١ ضد ١</span> — كلها جاهزة بدون تحميل.
          </p>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-bold text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Balanced 2x2 Primary Entry Grid */}
      <section
        aria-label="طرق الدخول واللعب"
        className="grid items-stretch gap-4 md:grid-cols-2"
      >
        {/* Entry 1: Create New Majlis */}
        <form
          onSubmit={commitProfileAndCreate}
          data-testid="entry-card-create"
          className="majlis-card majlis-accent-solo foil-shimmer flex min-w-0 flex-col justify-between rounded-3xl border border-[#D4A359]/40 p-5 sm:p-6"
        >
          <div className="space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">إنشاء مجلس جديد</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  افتح غرفة لـ ١٢ لعبة جماعية وشارك الكود أو الباركود مع الحضور.
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-2xl">
                {avatar}
              </div>
            </div>

            {savedProfile.name.trim() && !editingProfileInCreate ? (
              <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#07080B] px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <span className="text-lg">{savedProfile.avatar}</span>
                  <span>{savedProfile.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingProfileInCreate(true)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-bold text-amber-300 hover:bg-slate-800"
                >
                  <UserPen className="h-3.5 w-3.5" />
                  <span>تغيير</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <input
                  id="create-nickname-input"
                  type="text"
                  maxLength={20}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  data-testid="create-name-input"
                  placeholder="اكتب اسمك في المجلس..."
                  className="w-full rounded-2xl border border-slate-700 bg-[#07080B] px-3.5 py-2.5 text-base font-bold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  required
                />
                <div className="grid grid-cols-6 gap-1.5">
                  {AVATARS.slice(0, 6).map((emo) => (
                    <button
                      key={emo}
                      type="button"
                      onClick={() => setAvatar(emo)}
                      aria-label={`شخصية ${emo}`}
                      aria-pressed={avatar === emo}
                      className={`flex h-10 items-center justify-center rounded-xl border text-lg transition-transform active:scale-95 ${
                        avatar === emo
                          ? 'border-amber-400 bg-amber-500/20'
                          : 'border-slate-800 bg-[#07080B] hover:border-slate-700'
                      }`}
                    >
                      {emo}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !name.trim()}
            data-testid="create-room-btn"
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Crown className="h-4 w-4" />
            <span>{loading ? 'جاري فتح المجلس...' : 'إنشاء المجلس الآن'}</span>
          </button>
        </form>

        {/* Entry 2: Join Room by 4-Digit Code */}
        <form
          onSubmit={commitProfileAndJoin}
          data-testid="entry-card-join"
          className="flex min-w-0 flex-col justify-between rounded-3xl border border-white/10 bg-[#0E1117]/95 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-6"
        >
          <div className="space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">انضمام لمجلس بكود</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  أدخل كود الغرفة المكوّن من ٤ أرقام (عربية أو إنجليزية) للدخول فوراً.
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                <DoorOpen className="h-5 w-5" />
              </div>
            </div>

            {bookmarkedMeta && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-200">
                {bookmarkedMeta.icon} جاهز للانضمام للعب: {bookmarkedMeta.title}
              </p>
            )}

            <input
              ref={joinInputRef}
              id="join-room-code-input"
              type="text"
              inputMode="numeric"
              enterKeyHint="go"
              maxLength={4}
              dir="ltr"
              value={roomCode}
              onChange={(e) => setRoomCode(normalizeRoomCodeInput(e.target.value))}
              data-testid="join-code-input"
              placeholder="1234"
              aria-label="كود الغرفة"
              className="w-full rounded-2xl border border-white/12 bg-[#07080B] px-4 py-3 text-center text-2xl font-black tracking-[0.35em] text-emerald-400 tabular-nums placeholder:tracking-normal placeholder:text-slate-600 focus:border-emerald-400 focus:outline-none"
              required
            />

            {!savedProfile.name.trim() && (
              <input
                type="text"
                maxLength={20}
                value={name}
                onChange={(e) => setName(e.target.value)}
                data-testid="join-name-input"
                placeholder="اكتب اسمك للانضمام..."
                className="w-full rounded-2xl border border-slate-700 bg-[#07080B] px-3.5 py-2.5 text-base font-bold text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                required
              />
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !name.trim() || normalizeRoomCodeInput(roomCode).length !== 4}
            data-testid="join-room-btn"
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/50 bg-emerald-500/15 px-4 text-sm font-extrabold text-emerald-300 transition-colors hover:bg-emerald-500 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <DoorOpen className="h-4 w-4" />
            <span>{loading ? 'جاري الدخول...' : 'دخول الغرفة'}</span>
          </button>
        </form>

        {/* Entry 3: NEW Family Games Spotlight */}
        <div
          data-testid="entry-card-family"
          className="majlis-card majlis-accent-family flex min-w-0 flex-col justify-between rounded-3xl p-5 sm:p-6"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  ألعاب عائلية <span className="text-xs font-black text-[#E9C686]">· جديد</span>
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  ٨ ألعاب جلسات سعودية جاهزة على جوال واحد وبدون إنترنت — مناسبة للكبار والصغار.
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E89456]/15 text-[#E89456]">
                <Home className="h-5 w-5" />
              </div>
            </div>

            <p className="text-xs font-semibold leading-relaxed text-slate-300">
              بدون كلام، ارسم وخمّن، سين جيم، المحيبس، فك الإيموجي، السلم والثعبان، لو خيروك؟، وقصتنا الجماعية.
            </p>
          </div>

          <button
            type="button"
            onClick={onExploreFamily}
            data-testid="explore-family-btn"
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#E89456] px-4 text-sm font-extrabold text-[#07080B] transition-colors hover:bg-[#f0a56b]"
          >
            <span>استكشف الـ ٨ ألعاب العائلية</span>
          </button>
        </div>

        {/* Entry 4: Solo & 1v1 Duels */}
        <div
          data-testid="entry-card-solo"
          className="flex min-w-0 flex-col justify-between rounded-3xl border border-white/10 bg-[#0E1117]/95 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-6"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  سولو وتحدي <span className="whitespace-nowrap">١ ضد ١</span>
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  ١٠ ألعاب ذكاء وتراث وثنائية بدون الحاجة لجمع مجلس كامل.
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
                <Brain className="h-5 w-5" />
              </div>
            </div>

            <p className="text-xs font-semibold leading-relaxed text-slate-300">
              خلية الحروف، ووردل عربي، سودوكو، المليون، خمن الدولة، حقيقة أم إشاعة، أربع في صف، تطابق البطاقات، نقاط ومربعات، ومعركة الخليج.
            </p>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={onExploreSolo}
              data-testid="explore-solo-btn"
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-sky-500 px-3 text-xs font-extrabold text-slate-950 transition-colors hover:bg-sky-400"
            >
              <Swords className="h-4 w-4" />
              <span>تصفح الـ ١٠ ألعاب</span>
            </button>
            <button
              type="button"
              onClick={onOpenDuelJoin}
              data-testid="quick-duel-join-btn"
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-sky-500/40 bg-sky-500/10 px-3 text-xs font-extrabold text-sky-300 transition-colors hover:bg-sky-500 hover:text-slate-950"
            >
              <Hash className="h-4 w-4" />
              <span>دخول تحدي بكود</span>
            </button>
          </div>
        </div>
      </section>

      {/* Interactive 30-Game Library Browser */}
      <GameCatalogBrowser
        id="games-catalog-section"
        context="landing"
        soloStats={soloStats}
        searchQuery={catalogSearch}
        onSearchQueryChange={onCatalogSearchChange}
        categoryFilter={catalogCategory}
        onCategoryFilterChange={onCatalogCategoryChange}
        playerFilter={catalogPlayerFilter}
        onPlayerFilterChange={onCatalogPlayerFilterChange}
        highlightGameId={highlightedGameId}
        onSelectGame={onSelectCatalogGame}
        onPlaySolo={onOpenSolo}
        onPlayFamily={onPlayFamily}
        onChallengeDuel={onOpenDuelCreate}
        onOpenDuelJoin={onOpenDuelJoin}
      />

      <DeveloperCredit variant="footer" />
    </main>
  );
}

import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Ban,
  Bomb,
  Brain,
  Camera,
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  HelpCircle,
  Hexagon,
  KeyRound,
  ListChecks,
  Lock,
  MessageSquareQuote,
  Play,
  Radio,
  Scale,
  Search,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X
} from 'lucide-react';
import {
  GAMES_META,
  type GameId,
  type LobbyCategoryGroup,
  type PhotographerMode,
  type RoomClientSnapshot
} from '../shared/types';
import {
  isDuelPacingSupported,
  SOLO_GAMES_META,
  type DuelPacingMode,
  type SoloGameId,
  type SudokuDifficulty
} from '../shared/soloTypes';
import { toArabicDigits } from '../engine/gameLogic';
import { GAMES_CATALOG, type CatalogGameEntry } from '../data/gamesCatalog';
import {
  FACT_OR_RUMOR_PACKS,
  GUESS_PLACE_CATEGORIES,
  MILLIONAIRE_PACKS
} from '../shared/categoryPacks';
import { CategorySelectorChips } from './ui/CategorySelectorChips';
import { RoundConfigControl } from './RoundConfigControl';
import {
  isRoundConfigSupportedForSolo,
  loadRoundPreference,
  resolveTotalRounds,
  saveRoundPreference,
  type StoredRoundPreference
} from '../utils/roundConfig';
import { DeveloperCredit } from './DeveloperCredit';
import { DuelModeSelector, getDuelModeMeta } from './solo/DuelModeSelector';

export type LobbyFilterTab = 'all' | LobbyCategoryGroup;

interface LobbyViewProps {
  room: RoomClientSnapshot;
  preselectedGameId?: GameId | null;
  activeFilter?: LobbyFilterTab;
  onActiveFilterChange?: (next: LobbyFilterTab) => void;
  highlightedGameId?: string | null;
  onClearPreselectedGame?: () => void;
  onPreviewGame?: (entry: CatalogGameEntry) => void;
  onOpenCatalogBrowser?: () => void;
  onSetPhotographerMode: (mode: PhotographerMode) => void;
  onStartGame: (gameId: GameId) => void;
  onCreateDuel: (
    gameId: SoloGameId,
    opponentId: string,
    difficulty: SudokuDifficulty,
    selectedCategories?: string[],
    totalRounds?: number | null,
    duelMode?: DuelPacingMode
  ) => void;
  onAcceptDuel: () => void;
  onDeclineDuel: () => void;
  onCloseDuel: () => void;
  onToggleSessionCup?: (enabled: boolean) => void;
  onResetSessionCup?: () => void;
  error: string | null;
}

const GAME_ICONS: Record<GameId, React.ReactNode> = {
  photographer: <Camera className="h-6 w-6 text-sky-400" />,
  convincing_lie: <MessageSquareQuote className="h-6 w-6 text-emerald-400" />,
  frequency: <Radio className="h-6 w-6 text-violet-400" />,
  time_bomb: <Bomb className="h-6 w-6 text-rose-400" />,
  herd_mentality: <Users className="h-6 w-6 text-lime-400" />,
  mind_reader: <Brain className="h-6 w-6 text-fuchsia-400" />,
  categories_stop: <ListChecks className="h-6 w-6 text-orange-400" />,
  nosey: <Search className="h-6 w-6 text-amber-400" />,
  crime_scene: <Eye className="h-6 w-6 text-rose-400" />,
  al_hadhb_court: <Scale className="h-6 w-6 text-teal-400" />,
  taboo: <Ban className="h-6 w-6 text-cyan-400" />,
  codenames: <KeyRound className="h-6 w-6 text-blue-400" />,
  chess_clock: <Clock className="h-6 w-6 text-amber-400" />,
  poison_honey: <Hexagon className="h-6 w-6 text-yellow-400" />,
  safe_crack: <Lock className="h-6 w-6 text-indigo-400" />
};

const PHOTOGRAPHER_MODES: Array<{ id: PhotographerMode; label: string }> = [
  { id: 'photos', label: '📸 الصور' },
  { id: 'stories', label: '✍️ السواليف' },
  { id: 'cocktail', label: '🎲 كوكتيل' }
];

type FilterTab = 'all' | LobbyCategoryGroup;

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'الكل (١٥)' },
  { id: 'individual', label: '👤 فردي — كل واحد لحاله (٧)' },
  { id: 'mystery', label: '🕵️ غموض ومحكمة (٣)' },
  { id: 'teams', label: '⚔️ فريق ضد فريق (٥)' }
];

const LOBBY_ACCENT_CLASS: Record<LobbyCategoryGroup, string> = {
  individual: 'majlis-accent-solo',
  mystery: 'majlis-accent-mystery',
  teams: 'majlis-accent-teams'
};

const CATEGORY_SECTIONS: Array<{
  id: LobbyCategoryGroup;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'individual',
    title: '👤 فردي — كل واحد لحاله',
    subtitle: 'منافسات فردية ذكية وسريعة بدون فرق'
  },
  {
    id: 'mystery',
    title: '🕵️ غموض، تحالفات سرية ومحكمة',
    subtitle: 'استجواب، أدلة خفية، ومرافعات قضائية'
  },
  {
    id: 'teams',
    title: '⚔️ فريق ضد فريق (٤–١٥ لاعب)',
    subtitle: 'تحديات حماسية وتعاون بين فريقين متكافئين'
  }
];

export function LobbyView({
  room,
  preselectedGameId = null,
  activeFilter: controlledFilter,
  onActiveFilterChange,
  highlightedGameId = null,
  onClearPreselectedGame,
  onPreviewGame,
  onOpenCatalogBrowser,
  onSetPhotographerMode,
  onStartGame,
  onCreateDuel,
  onAcceptDuel,
  onDeclineDuel,
  onCloseDuel,
  onToggleSessionCup,
  onResetSessionCup,
  error
}: LobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const [internalFilter, setInternalFilter] = useState<FilterTab>('all');
  const activeFilter = controlledFilter ?? internalFilter;
  const setActiveFilter = (next: FilterTab) => {
    if (onActiveFilterChange) {
      onActiveFilterChange(next);
    } else {
      setInternalFilter(next);
    }
  };
  const [duelDrawerOpen, setDuelDrawerOpen] = useState(false);
  const [duelGameId, setDuelGameId] = useState<SoloGameId>('wordle');
  const [duelMode, setDuelMode] = useState<DuelPacingMode>('INDEPENDENT');
  const [duelOpponentId, setDuelOpponentId] = useState('');
  const [duelDifficulty, setDuelDifficulty] = useState<SudokuDifficulty>('medium');
  const [duelCategories, setDuelCategories] = useState<string[]>([]);
  const [duelRoundPref, setDuelRoundPref] = useState<StoredRoundPreference>(() =>
    loadRoundPreference('wordle', 2, 'duel')
  );
  const [confirmResetCup, setConfirmResetCup] = useState(false);
  const isHost = room.hostId === room.myPlayerId;
  const connectedRivals = room.players.filter((p) => p.connected && p.id !== room.myPlayerId);
  const activeDuel = room.activeDuel ?? null;
  const duelMeta = activeDuel ? SOLO_GAMES_META.find((g) => g.id === activeDuel.gameId) : null;
  const preselectedMeta = preselectedGameId
    ? GAMES_META.find((g) => g.id === preselectedGameId)
    : null;
  const preselectedEntry = preselectedGameId
    ? GAMES_CATALOG.find((g) => g.id === preselectedGameId)
    : null;
  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${room.roomCode}`
      : `?room=${room.roomCode}`;

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const visibleSections =
    activeFilter === 'all'
      ? CATEGORY_SECTIONS
      : CATEGORY_SECTIONS.filter((sec) => sec.id === activeFilter);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Column 1: Room Info, QR Code & Players */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="rounded-3xl border border-white/10 bg-[#0E1117]/95 p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <p className="text-sm font-semibold text-slate-400">
              امسح الباركود أو أدخل كود الغرفة
            </p>
            <div className="mx-auto my-4 inline-flex rounded-2xl border border-[#D4A359]/35 bg-white p-3 shadow-lg">
              <QRCodeSVG value={joinUrl} size={148} level="M" />
            </div>

            <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-[#D4A359]/45 bg-[#07080B] px-4 py-2.5 shadow-[inset_0_1px_0_rgba(212,163,89,0.22)]">
              <span
                dir="ltr"
                data-testid="room-code-display"
                className="text-3xl font-black tracking-[0.25em] text-[#E9C686] tabular-nums sm:text-4xl"
              >
                {room.roomCode}
              </span>
              <button
                type="button"
                onClick={copyRoomCode}
                aria-label="نسخ رابط الغرفة"
                className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4A359]/35 bg-[#121620] px-3 text-xs font-extrabold text-[#F3D79B] transition-colors hover:border-[#D4A359] hover:bg-[#191E2C]"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[#D4A359]" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Player Roster */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-amber-400" />
                <h2 className="text-base font-bold text-white">
                  المتواجدون في المجلس ({room.players.length}/15)
                </h2>
              </div>
            </div>

            <ul className="space-y-2">
              {room.players.map((p) => {
                const connState = p.connectionState ?? (p.connected ? 'ONLINE' : 'AWAY');
                return (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#07080B]/90 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        title={
                          connState === 'ONLINE'
                            ? 'متصل'
                            : connState === 'WEAK'
                              ? 'اتصال ضعيف'
                              : 'منقطع مؤقتاً'
                        }
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                          connState === 'ONLINE'
                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(47,168,122,0.55)]'
                            : connState === 'WEAK'
                              ? 'bg-amber-400'
                              : 'bg-slate-500'
                        }`}
                      />
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#121620] text-lg shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                        {p.avatar}
                      </span>
                      <span className="font-bold text-slate-100">
                        {p.name}
                        {p.id === room.myPlayerId && (
                          <span className="mr-1.5 text-xs font-normal text-amber-400">(أنت)</span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      {p.isHost && (
                        <span className="flex items-center gap-1 rounded-lg border border-[#D4A359]/35 bg-[#D4A359]/12 px-2 py-0.5 font-bold text-[#E9C686]">
                          <Crown className="h-3.5 w-3.5" />
                          المضيف
                        </span>
                      )}
                      {connState === 'WEAK' && (
                        <span className="font-semibold text-amber-300">اتصال ضعيف</span>
                      )}
                      {connState === 'AWAY' && (
                        <span className="font-semibold text-slate-400">منقطع</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Session Cup Standings & Host Toggle */}
          <div className="overflow-hidden rounded-3xl border border-[#D4A359]/35 bg-[#0E1117]/95 shadow-[inset_0_1px_0_rgba(212,163,89,0.2)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4A359]/20 bg-gradient-to-l from-[#D4A359]/20 via-[#D4A359]/8 to-transparent p-5">
              <div className="flex items-center gap-2.5">
                <span className="foil-shimmer inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#D4A359]/50 bg-[#07080B] text-[#E9C686] shadow-[inset_0_1px_0_rgba(212,163,89,0.3)]">
                  <Trophy className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#F3D79B]">كأس السهرة 🏆</h2>
                  <p className="text-[11px] text-slate-400">
                    {(room.sessionCupGamesPlayed ?? 0) > 0
                      ? `مجموع نقاط ${toArabicDigits(room.sessionCupGamesPlayed ?? 0)} ألعاب في الجلسة`
                      : 'جمع نقاط كل ألعاب السهرة في لقب واحد'}
                  </p>
                </div>
              </div>

              {isHost && onToggleSessionCup && (
                <button
                  type="button"
                  onClick={() => onToggleSessionCup(!(room.sessionCupEnabled ?? true))}
                  className={`min-h-[34px] rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                    room.sessionCupEnabled ?? true
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-700 bg-slate-950 text-slate-400'
                  }`}
                >
                  {room.sessionCupEnabled ?? true ? 'مفعّل ✓' : 'متوقف'}
                </button>
              )}
            </div>

            {(room.sessionCupEnabled ?? true) && (room.sessionCupGamesPlayed ?? 0) > 0 && (() => {
              const totals = room.sessionCupTotals ?? {};
              const cupRanked = [...room.players]
                .sort((a, b) => (totals[b.id] ?? 0) - (totals[a.id] ?? 0))
                .slice(0, 5);
              return (
                <div className="space-y-2 p-5 pt-4">
                  <ul className="space-y-1.5">
                    {cupRanked.map((p, idx) => (
                      <li
                        key={p.id}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                          idx === 0
                            ? 'border border-[#D4A359]/35 bg-[#D4A359]/10'
                            : 'border border-white/5 bg-[#07080B]/80'
                        }`}
                      >
                        <span className="flex items-center gap-2 font-bold text-slate-200">
                          <span
                            className={`tabular-nums ${
                              idx === 0
                                ? 'foil-shimmer inline-flex items-center rounded-md border border-[#D4A359]/45 bg-[#07080B] px-1.5 py-0.5 text-[#E9C686]'
                                : 'text-amber-400'
                            }`}
                          >
                            {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`}
                          </span>
                          <span>{p.avatar}</span>
                          <span className="truncate">{p.name}</span>
                        </span>
                        <span className="font-extrabold text-[#E9C686] tabular-nums">
                          {toArabicDigits(totals[p.id] ?? 0)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {isHost && onResetSessionCup && (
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
                      className={`w-full rounded-xl border py-1.5 text-[11px] font-extrabold transition-colors ${
                        confirmResetCup
                          ? 'border-rose-400 bg-rose-500 text-white'
                          : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-rose-300'
                      }`}
                    >
                      {confirmResetCup ? 'تأكيد تصفير كأس السهرة؟' : 'تصفير الكأس لبدء سهرة جديدة'}
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </aside>

        {/* Main Column: 15-Game Selector Organized in 3 Categories + In-Lobby 1v1 Quick Challenge */}
        <section className="space-y-5 lg:col-span-8">
          {/* Pre-selected Game Spotlight Banner (when created from Catalog Preview Modal) */}
          {preselectedMeta && preselectedEntry && (
            <div
              data-testid="preselected-game-spotlight"
              className="animate-pop-in rounded-2xl border-2 border-amber-400/70 bg-amber-500/12 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-2xl">
                    {preselectedEntry.icon}
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-[11px] font-extrabold text-amber-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>اللعبة المختارة من الدليل</span>
                    </p>
                    <h2 className="text-base font-extrabold text-white sm:text-lg">
                      {preselectedMeta.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-300">{preselectedMeta.subtitle}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onPreviewGame && (
                    <button
                      type="button"
                      onClick={() => onPreviewGame(preselectedEntry)}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-extrabold text-slate-200 hover:border-amber-400 hover:text-amber-300"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
                      <span>؟ شرح</span>
                    </button>
                  )}

                  {isHost && room.players.length >= preselectedMeta.minPlayers ? (
                    <button
                      type="button"
                      onClick={() => onStartGame(preselectedMeta.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>ابدأ الآن</span>
                    </button>
                  ) : (
                    <span className="text-xs font-bold text-amber-200 tabular-nums">
                      تتطلب {toArabicDigits(preselectedMeta.minPlayers)} لاعبين (متصل:{' '}
                      {toArabicDigits(room.players.length)})
                    </span>
                  )}

                  {onClearPreselectedGame && (
                    <button
                      type="button"
                      onClick={onClearPreselectedGame}
                      aria-label="إزالة التحديد"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Pending or Live In-Lobby 1v1 Duel Spectator / Invite Banner */}
          {activeDuel && activeDuel.status === 'pending' && (
            <div className="animate-pop-in rounded-2xl border-2 border-sky-400/60 bg-sky-500/15 p-4 sm:p-5">
              {activeDuel.opponentId === room.myPlayerId ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold text-white">
                      ⚔️ يتحداك {activeDuel.challengerAvatar} {activeDuel.challengerName} في لعبة{' '}
                      <span className="text-sky-300">{duelMeta?.title}</span>!
                    </p>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {isDuelPacingSupported(activeDuel.gameId)
                        ? `نظام المواجهة: ${getDuelModeMeta(activeDuel.duelMode).title}`
                        : duelMeta?.duelSummary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onAcceptDuel}
                      className="min-h-[44px] whitespace-nowrap rounded-xl bg-sky-500 px-4 text-xs font-extrabold text-slate-950 hover:bg-sky-400"
                    >
                      قبول التحدي ⚔️
                    </button>
                    <button
                      type="button"
                      onClick={onDeclineDuel}
                      className="min-h-[44px] whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-300"
                    >
                      رفض
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-sky-200">
                    ⚔️ تحدي معلّق: {activeDuel.challengerName} ضد {activeDuel.opponentName} في ({duelMeta?.title}) — بانتظار القبول...
                  </p>
                  {(activeDuel.challengerId === room.myPlayerId || isHost) && (
                    <button
                      type="button"
                      onClick={onDeclineDuel}
                      className="min-h-[36px] whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-300"
                    >
                      إلغاء الدعوة
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {activeDuel && (activeDuel.status === 'active' || activeDuel.status === 'finished') && (
            <div className="rounded-2xl border border-sky-500/40 bg-slate-900 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-sky-300">
                  <Swords className="h-4 w-4" />
                  <span>
                    مباراة مباشرة في المجلس: {duelMeta?.title}
                    {activeDuel.status === 'finished' ? ' (انتهت)' : ' (جارية الآن)'}
                  </span>
                </div>
                {(isHost || activeDuel.status === 'finished') && (
                  <button
                    type="button"
                    onClick={onCloseDuel}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-[11px] font-bold text-slate-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>إغلاق</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex items-center justify-between rounded-xl bg-slate-950 px-3 py-2 text-xs">
                  <span className="font-bold text-white">
                    {activeDuel.challengerAvatar} {activeDuel.challengerName}
                    {activeDuel.winnerId === activeDuel.challengerId && (
                      <Trophy className="mr-1 inline h-3.5 w-3.5 text-amber-400" />
                    )}
                  </span>
                  <span className="font-extrabold text-amber-400 tabular-nums">
                    {activeDuel.challengerProgress.stageLabel} · {activeDuel.challengerProgress.score}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-slate-950 px-3 py-2 text-xs">
                  <span className="font-bold text-white">
                    {activeDuel.opponentAvatar} {activeDuel.opponentName}
                    {activeDuel.winnerId === activeDuel.opponentId && (
                      <Trophy className="mr-1 inline h-3.5 w-3.5 text-amber-400" />
                    )}
                  </span>
                  <span className="font-extrabold text-sky-400 tabular-nums">
                    {activeDuel.opponentProgress.stageLabel} · {activeDuel.opponentProgress.score}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Compact Collapsible In-Lobby 1v1 Quick Challenge Launcher */}
          {(!activeDuel || activeDuel.status === 'finished') && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Swords className="h-4 w-4 text-sky-400" />
                  <span className="text-sm font-extrabold text-white">
                    تحدي ١ ضد ١ داخل المجلس (٨ ألعاب)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!duelOpponentId && connectedRivals[0]) {
                      setDuelOpponentId(connectedRivals[0].id);
                    }
                    setDuelDrawerOpen((o) => !o);
                  }}
                  className="min-h-[38px] shrink-0 whitespace-nowrap rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 text-xs font-extrabold text-sky-300 hover:bg-sky-500 hover:text-slate-950"
                >
                  {duelDrawerOpen ? 'إخفاء' : 'تحدّ عضواً الآن ⚔️'}
                </button>
              </div>

              {duelDrawerOpen && (
                <div className="mt-4 space-y-3 border-t border-slate-800 pt-3">
                  {connectedRivals.length === 0 ? (
                    <p className="text-xs font-bold text-slate-400">
                      انتظر دخول لاعب آخر للغرفة لتحديه ١ ضد ١ بينما يتفرج البقية.
                    </p>
                  ) : (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-slate-400">
                            اختر اللعبة (٨ ألعاب)
                          </label>
                          <select
                            value={duelGameId}
                            onChange={(e) => {
                              const nextId = e.target.value as SoloGameId;
                              setDuelGameId(nextId);
                              setDuelRoundPref(loadRoundPreference(nextId, 2, 'duel'));
                              if (nextId === 'guess_place') setDuelCategories(['all']);
                              else if (nextId === 'millionaire') {
                                setDuelCategories(MILLIONAIRE_PACKS.map((p) => p.id));
                              } else if (nextId === 'fact_or_rumor') {
                                setDuelCategories(FACT_OR_RUMOR_PACKS.map((p) => p.id));
                              } else {
                                setDuelCategories([]);
                              }
                            }}
                            className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-bold text-white"
                          >
                            {SOLO_GAMES_META.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.title} — {g.modeNote}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-slate-400">
                            اختر الخصم المتصل
                          </label>
                          <select
                            value={duelOpponentId || connectedRivals[0]?.id || ''}
                            onChange={(e) => setDuelOpponentId(e.target.value)}
                            className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs font-bold text-white"
                          >
                            {connectedRivals.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.avatar} {p.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {duelGameId === 'sudoku' && (
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                          <span>الصعوبة:</span>
                          {(['easy', 'medium', 'hard'] as const).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setDuelDifficulty(lvl)}
                              className={`min-h-[34px] rounded-lg px-2.5 text-xs font-extrabold ${
                                duelDifficulty === lvl
                                  ? 'bg-sky-500 text-slate-950'
                                  : 'bg-slate-950 text-slate-300'
                              }`}
                            >
                              {lvl === 'easy' ? 'سهل' : lvl === 'medium' ? 'متوسط' : 'صعب'}
                            </button>
                          ))}
                        </div>
                      )}

                      {duelGameId === 'guess_place' && (
                        <CategorySelectorChips
                          title="اختر فئة التحدي:"
                          packs={GUESS_PLACE_CATEGORIES}
                          selectedIds={duelCategories.length > 0 ? duelCategories : ['all']}
                          onChange={setDuelCategories}
                          singleSelect
                          accent="teal"
                        />
                      )}

                      {duelGameId === 'millionaire' && (
                        <CategorySelectorChips
                          title="اختر فئات الأسئلة:"
                          packs={MILLIONAIRE_PACKS}
                          selectedIds={
                            duelCategories.length > 0
                              ? duelCategories
                              : MILLIONAIRE_PACKS.map((p) => p.id)
                          }
                          onChange={setDuelCategories}
                          accent="amber"
                        />
                      )}

                      {duelGameId === 'fact_or_rumor' && (
                        <CategorySelectorChips
                          title="اختر مجالات الحقائق والإشاعات:"
                          packs={FACT_OR_RUMOR_PACKS}
                          selectedIds={
                            duelCategories.length > 0
                              ? duelCategories
                              : FACT_OR_RUMOR_PACKS.map((p) => p.id)
                          }
                          onChange={setDuelCategories}
                          accent="fuchsia"
                        />
                      )}

                      {isRoundConfigSupportedForSolo(duelGameId) && (
                        <RoundConfigControl
                          gameId={duelGameId}
                          playerCount={2}
                          mode="duel"
                          preference={duelRoundPref}
                          resolvedRounds={resolveTotalRounds(duelGameId, duelRoundPref, 2, 'duel')}
                          allowUnlimited={false}
                          onChange={(nextPref) => {
                            setDuelRoundPref(nextPref);
                            saveRoundPreference(duelGameId, nextPref);
                          }}
                        />
                      )}

                      {isDuelPacingSupported(duelGameId) && (
                        <DuelModeSelector value={duelMode} onChange={setDuelMode} />
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          const targetId = duelOpponentId || connectedRivals[0]?.id;
                          if (!targetId) return;
                          const resolvedDuelRounds = isRoundConfigSupportedForSolo(duelGameId)
                            ? resolveTotalRounds(duelGameId, duelRoundPref, 2, 'duel')
                            : undefined;
                          onCreateDuel(
                            duelGameId,
                            targetId,
                            duelDifficulty,
                            duelCategories.length > 0 ? duelCategories : undefined,
                            resolvedDuelRounds,
                            isDuelPacingSupported(duelGameId) ? duelMode : 'INDEPENDENT'
                          );
                          setDuelDrawerOpen(false);
                        }}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 text-xs font-extrabold text-slate-950 hover:bg-sky-400"
                      >
                        <Swords className="h-4 w-4" />
                        <span>إرسال دعوة التحدي</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-extrabold text-white">مكتبة ألعاب المجلس (١٥ لعبة)</h1>
              <p className="text-sm text-slate-400">
                {isHost
                  ? 'اختر التصنيف أو اضغط على أي لعبة جاهزة — واضبط الجولات من شاشة التجهيز'
                  : 'بانتظار المضيف لاختيار اللعبة وبدء الجولة...'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenCatalogBrowser && (
                <button
                  type="button"
                  onClick={onOpenCatalogBrowser}
                  data-testid="lobby-open-catalog-btn"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/40 bg-amber-500/12 px-3.5 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500 hover:text-slate-950"
                >
                  <span>📖 دليل وتصفح الألعاب</span>
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div role="tablist" aria-label="تصنيفات الألعاب" className="flex flex-wrap gap-2">
            {FILTER_TABS.map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(tab.id)}
                  className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-xl border px-3.5 text-xs font-extrabold transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-bold text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="space-y-7">
            {visibleSections.map((section) => {
              const sectionGames = GAMES_META.filter((g) => g.categoryGroup === section.id);
              return (
                <div key={section.id} className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/90 pb-2">
                    <h2 className="text-base font-extrabold text-amber-300">
                      {section.title}{' '}
                      <span className="text-xs font-bold text-slate-400 tabular-nums">
                        ({toArabicDigits(sectionGames.length)})
                      </span>
                    </h2>
                    <p className="text-xs text-slate-400">{section.subtitle}</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {sectionGames.map((game) => {
                      const enoughPlayers = room.players.length >= game.minPlayers;
                      const disabled = !isHost || !enoughPlayers;
                      const isSpotlighted = preselectedGameId === game.id;
                      const isReturnHighlight = highlightedGameId === game.id;
                      const catalogEntry = GAMES_CATALOG.find((c) => c.id === game.id);

                      return (
                        <div
                          key={game.id}
                          data-testid={`lobby-game-card-${game.id}`}
                          className={`majlis-card ${LOBBY_ACCENT_CLASS[game.categoryGroup]} flex flex-col justify-between rounded-2xl p-5 text-right ${
                            isReturnHighlight
                              ? 'majlis-return-highlight'
                              : isSpotlighted
                                ? 'ring-2 ring-[#D4A359]/80'
                                : disabled
                                  ? 'opacity-75'
                                  : ''
                          }`}
                        >
                          {/* Corner filigree micro-dots */}
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-2 left-2 h-1 w-1 rounded-full bg-[#D4A359]/35"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-2 right-2 h-1 w-1 rounded-full bg-[#D4A359]/35"
                          />

                          <div>
                            <div className="mb-3 flex items-center justify-between gap-2">
                              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/12 bg-[#07080B] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                                {GAME_ICONS[game.id]}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="rounded-lg border border-white/10 bg-[#07080B]/85 px-2.5 py-0.5 text-[11px] font-bold text-slate-300 tabular-nums">
                                  {game.minPlayers}–{game.maxPlayers} لاعبين
                                </span>
                                {onPreviewGame && catalogEntry && (
                                  <button
                                    type="button"
                                    onClick={() => onPreviewGame(catalogEntry)}
                                    data-testid={`lobby-guide-${game.id}`}
                                    aria-label={`شرح لعبة ${game.title}`}
                                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs font-extrabold text-amber-300 transition-colors hover:border-amber-400 hover:bg-slate-800"
                                  >
                                    <span>؟ شرح</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            <h3 className="text-lg font-extrabold text-white">{game.title}</h3>
                            <p className="mt-1 text-sm leading-relaxed text-slate-300">
                              {game.subtitle}
                            </p>

                            {/* Crisp unboxed typographic interaction metadata */}
                            <p className="mt-2.5 text-[11px] font-bold text-amber-300/90">
                              {game.competitionBadge} · {game.interactionBadge}
                            </p>

                            {/* Game 1 Mode Selector inside Lobby */}
                            {game.id === 'photographer' && (
                              <div className="mt-3 rounded-2xl bg-slate-950/90 p-2.5">
                                <p className="mb-2 text-[11px] font-bold text-slate-400">
                                  {isHost ? 'اختر وضع الجولة:' : 'الوضع المحدد للجولة:'}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {PHOTOGRAPHER_MODES.map((m) => {
                                    const active = room.photographerMode === m.id;
                                    return (
                                      <button
                                        key={m.id}
                                        type="button"
                                        disabled={!isHost}
                                        onClick={() => onSetPhotographerMode(m.id)}
                                        className={`min-h-[42px] flex-1 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-extrabold leading-tight transition-colors ${
                                          active
                                            ? 'bg-sky-500 text-slate-950'
                                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800 disabled:opacity-60'
                                        }`}
                                      >
                                        {m.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="mt-4 border-t border-slate-800/80 pt-3">
                            {!enoughPlayers ? (
                              <span className="text-xs font-bold text-rose-400">
                                {game.minPlayers === 4
                                  ? 'تتطلب ٤ لاعبين على الأقل'
                                  : `تتطلب ${game.minPlayers} لاعبين على الأقل`}
                              </span>
                            ) : isHost ? (
                              <button
                                type="button"
                                onClick={() => onStartGame(game.id)}
                                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500/15 px-4 text-xs font-extrabold text-amber-400 transition-colors hover:bg-amber-500 hover:text-slate-950"
                              >
                                <Play className="h-3.5 w-3.5 fill-current" />
                                <span>ابدأ اللعبة الآن</span>
                              </button>
                            ) : (
                              <span className="text-xs font-bold text-slate-400">بانتظار المضيف</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      <DeveloperCredit variant="micro" />
    </main>
  );
}

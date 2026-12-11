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
  Hexagon,
  KeyRound,
  ListChecks,
  Lock,
  MessageSquareQuote,
  Play,
  Radio,
  Scale,
  Search,
  Users
} from 'lucide-react';
import {
  GAMES_META,
  type GameId,
  type LobbyCategoryGroup,
  type PhotographerMode,
  type RoomClientSnapshot
} from '../shared/types';
import { toArabicDigits } from '../engine/gameLogic';

interface LobbyViewProps {
  room: RoomClientSnapshot;
  onSetRounds: (rounds: number) => void;
  onSetPhotographerMode: (mode: PhotographerMode) => void;
  onStartGame: (gameId: GameId) => void;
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
  { id: 'photos', label: '📸 وضع الصور' },
  { id: 'stories', label: '✍️ وضع السواليف' },
  { id: 'cocktail', label: '🎲 وضع الكوكتيل' }
];

type FilterTab = 'all' | LobbyCategoryGroup;

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'الكل (١٥)' },
  { id: 'individual', label: '👤 فردي — كل واحد لحاله (٧)' },
  { id: 'mystery', label: '🕵️ غموض ومحكمة (٣)' },
  { id: 'teams', label: '⚔️ فريق ضد فريق (٥)' }
];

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
  onSetRounds,
  onSetPhotographerMode,
  onStartGame,
  error
}: LobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const isHost = room.hostId === room.myPlayerId;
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
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
            <p className="text-sm font-semibold text-slate-400">
              امسح الباركود أو أدخل كود الغرفة
            </p>
            <div className="mx-auto my-4 inline-flex rounded-2xl bg-white p-3">
              <QRCodeSVG value={joinUrl} size={148} level="M" />
            </div>

            <div className="mt-2 flex items-center justify-center gap-3">
              <span
                dir="ltr"
                data-testid="room-code-display"
                className="text-4xl font-extrabold tracking-[0.25em] text-amber-400 tabular-nums"
              >
                {room.roomCode}
              </span>
              <button
                type="button"
                onClick={copyRoomCode}
                aria-label="نسخ رابط الغرفة"
                className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-700"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Rounds Config (Host) + Player Roster */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-amber-400" />
                <h2 className="text-base font-bold text-white">
                  المتواجدون في المجلس ({room.players.length}/15)
                </h2>
              </div>
            </div>

            {isHost && (
              <div className="mb-4 rounded-2xl bg-slate-950 p-3.5">
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-300">
                  <span>عدد الجولات لكل لعبة</span>
                  <span className="text-amber-400 tabular-nums">
                    {room.totalRounds === 1
                      ? 'جولة واحدة'
                      : room.totalRounds === 2
                        ? 'جولتان'
                        : `${room.totalRounds} جولات`}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onSetRounds(n)}
                      aria-label={n === 1 ? 'جولة واحدة' : n === 2 ? 'جولتان' : `${n} جولات`}
                      className={`h-10 rounded-xl text-sm font-extrabold tabular-nums transition-colors ${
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

            <ul className="space-y-2">
              {room.players.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-2xl bg-slate-950/70 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{p.avatar}</span>
                    <span className="font-bold text-slate-100">
                      {p.name}
                      {p.id === room.myPlayerId && (
                        <span className="mr-1.5 text-xs font-normal text-amber-400">(أنت)</span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {p.isHost && (
                      <span className="flex items-center gap-1 font-bold text-amber-400">
                        <Crown className="h-3.5 w-3.5" />
                        المضيف
                      </span>
                    )}
                    {!p.connected && (
                      <span className="font-semibold text-rose-400">⚠️ منقطع</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Main Column: 15-Game Selector Organized in 3 Categories + Filter Tabs */}
        <section className="space-y-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-extrabold text-white">مكتبة ألعاب المجلس (١٥ لعبة)</h1>
              <p className="text-sm text-slate-400">
                {isHost
                  ? 'اختر التصنيف أو اضغط على أي لعبة جاهزة لبدء التحدي مع الجميع'
                  : 'بانتظار المضيف لاختيار اللعبة وبدء الجولة...'}
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-400 tabular-nums">
              {room.totalRounds === 1
                ? 'جولة واحدة محددة'
                : room.totalRounds === 2
                  ? 'جولتان محددتان'
                  : `${room.totalRounds} جولات محددة`}
            </span>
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
                  className={`min-h-[42px] rounded-xl border px-3.5 text-xs font-extrabold transition-colors ${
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

                      return (
                        <div
                          key={game.id}
                          className={`flex flex-col justify-between rounded-3xl border p-5 text-right transition-all ${
                            disabled
                              ? 'border-slate-800/80 bg-slate-900/50 opacity-75'
                              : 'border-slate-800 bg-slate-900 hover:border-amber-500/50'
                          }`}
                        >
                          <div>
                            <div className="mb-3 flex items-center justify-between gap-2">
                              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950">
                                {GAME_ICONS[game.id]}
                              </div>
                              <span className="text-xs font-bold text-slate-400 tabular-nums">
                                {game.minPlayers}–{game.maxPlayers} لاعبين
                              </span>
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
                                <div className="grid grid-cols-3 gap-1.5">
                                  {PHOTOGRAPHER_MODES.map((m) => {
                                    const active = room.photographerMode === m.id;
                                    return (
                                      <button
                                        key={m.id}
                                        type="button"
                                        disabled={!isHost}
                                        onClick={() => onSetPhotographerMode(m.id)}
                                        className={`min-h-[44px] rounded-xl px-2 py-2 text-[11px] font-extrabold leading-tight transition-colors ${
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
                                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl bg-amber-500/15 px-4 text-xs font-extrabold text-amber-400 transition-colors hover:bg-amber-500 hover:text-slate-950"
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
    </main>
  );
}

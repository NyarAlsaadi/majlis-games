import { useMemo, useState } from 'react';
import { Hash, Info, Play, RotateCcw, Search, Swords, Trophy, X } from 'lucide-react';
import type { GameId } from '../shared/types';
import type { SoloGameId, SoloStatsMap } from '../shared/soloTypes';
import type { FamilyGameId } from '../shared/familyTypes';
import {
  CATALOG_CATEGORIES,
  GAMES_CATALOG,
  PLAYER_COUNT_FILTERS,
  filterCatalogGames,
  getCatalogCategoryLabel,
  getInteractionModeLabel,
  type CatalogFilterTab,
  type CatalogGameEntry,
  type PlayerCountFilter
} from '../data/gamesCatalog';
import { toArabicDigits } from '../engine/gameLogic';

const CATEGORY_ACCENT_CLASS: Record<CatalogGameEntry['category'], string> = {
  family: 'majlis-accent-family',
  party_solo: 'majlis-accent-solo',
  party_mystery: 'majlis-accent-mystery',
  party_teams: 'majlis-accent-teams',
  solo_1v1: 'majlis-accent-duel'
};

interface GameCatalogBrowserProps {
  id?: string;
  games?: CatalogGameEntry[];
  context: 'landing' | 'lobby';
  soloStats?: SoloStatsMap;
  searchQuery?: string;
  onSearchQueryChange?: (next: string) => void;
  categoryFilter?: CatalogFilterTab;
  onCategoryFilterChange?: (next: CatalogFilterTab) => void;
  playerFilter?: PlayerCountFilter;
  onPlayerFilterChange?: (next: PlayerCountFilter) => void;
  highlightGameId?: string | null;
  onSelectGame: (game: CatalogGameEntry) => void;
  onPlaySolo?: (gameId: SoloGameId) => void;
  onPlayFamily?: (gameId: FamilyGameId) => void;
  onChallengeDuel?: (gameId: SoloGameId) => void;
  onOpenDuelJoin?: () => void;
  isHost?: boolean;
  roomPlayerCount?: number;
  onQuickStartInLobby?: (gameId: GameId) => void;
}

export function GameCatalogBrowser({
  id,
  games = GAMES_CATALOG,
  context,
  soloStats,
  searchQuery,
  onSearchQueryChange,
  categoryFilter,
  onCategoryFilterChange,
  playerFilter: controlledPlayerFilter,
  onPlayerFilterChange,
  highlightGameId = null,
  onSelectGame,
  onPlaySolo,
  onPlayFamily,
  onChallengeDuel,
  onOpenDuelJoin,
  isHost = false,
  roomPlayerCount = 0,
  onQuickStartInLobby
}: GameCatalogBrowserProps) {
  const [internalSearch, setInternalSearch] = useState('');
  const [internalCategory, setInternalCategory] = useState<CatalogFilterTab>('all');
  const [internalPlayerFilter, setInternalPlayerFilter] = useState<PlayerCountFilter>('any');

  const search = searchQuery ?? internalSearch;
  const setSearch = (next: string) => {
    if (onSearchQueryChange) {
      onSearchQueryChange(next);
    } else {
      setInternalSearch(next);
    }
  };

  const activeCategory = categoryFilter ?? internalCategory;
  const setCategory = (next: CatalogFilterTab) => {
    if (onCategoryFilterChange) {
      onCategoryFilterChange(next);
    } else {
      setInternalCategory(next);
    }
  };

  const playerFilter = controlledPlayerFilter ?? internalPlayerFilter;
  const setPlayerFilter = (next: PlayerCountFilter) => {
    if (onPlayerFilterChange) {
      onPlayerFilterChange(next);
    } else {
      setInternalPlayerFilter(next);
    }
  };

  const categoryCounts = useMemo(() => {
    const map: Record<CatalogFilterTab, number> = {
      all: 0,
      family: 0,
      party_solo: 0,
      party_mystery: 0,
      party_teams: 0,
      solo_1v1: 0
    };
    for (const tab of CATALOG_CATEGORIES) {
      map[tab.id] = filterCatalogGames(games, {
        search,
        category: tab.id,
        playerFilter
      }).length;
    }
    return map;
  }, [games, search, playerFilter]);

  const filteredGames = useMemo(
    () =>
      filterCatalogGames(games, {
        search,
        category: activeCategory,
        playerFilter
      }),
    [games, search, activeCategory, playerFilter]
  );

  const hasActiveFilters = Boolean(search.trim() || activeCategory !== 'all' || playerFilter !== 'any');

  const resetFilters = () => {
    setSearch('');
    setCategory('all');
    setPlayerFilter('any');
  };

  return (
    <section
      id={id}
      aria-labelledby={`${id || 'catalog'}-heading`}
      className="min-w-0 scroll-mt-20 rounded-3xl border border-white/10 bg-[#0E1117]/92 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-6"
    >
      {/* Header Row */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 id={`${id || 'catalog'}-heading`} className="text-xl font-extrabold text-white sm:text-2xl">
            {context === 'landing'
              ? `مكتبة الألعاب (${toArabicDigits(games.length)} لعبة)`
              : 'دليل ألعاب المجلس'}
          </h2>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            اختر التصنيف أو ابحث بالاسم، وابدأ فوراً بدون تعقيد
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {onOpenDuelJoin && (
            <button
              type="button"
              onClick={onOpenDuelJoin}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-sky-500/40 bg-sky-500/10 px-3.5 text-xs font-extrabold text-sky-300 transition-colors hover:bg-sky-500 hover:text-slate-950"
            >
              <Hash className="h-3.5 w-3.5" />
              <span>دخول تحدي بكود</span>
            </button>
          )}
          <span className="text-xs font-bold text-slate-400 tabular-nums">
            {toArabicDigits(filteredGames.length)} من {toArabicDigits(games.length)}
          </span>
        </div>
      </div>

      {/* Category Tabs (Primary Navigation) */}
      <div
        role="tablist"
        aria-label="تصنيفات الألعاب"
        className="mb-4 flex gap-2 overflow-x-auto pb-1"
      >
        {CATALOG_CATEGORIES.map((tab) => {
          const active = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`category-tab-${tab.id}`}
              onClick={() => setCategory(tab.id)}
              className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-xl border px-3.5 text-xs font-extrabold transition-colors ${
                active
                  ? tab.id === 'family'
                    ? 'border-[#E89456] bg-[#E89456] text-[#07080B]'
                    : 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              {tab.label}{' '}
              <span className="tabular-nums opacity-80">({toArabicDigits(categoryCounts[tab.id])})</span>
            </button>
          );
        })}
      </div>

      {/* Search + Compact Player Filter */}
      <div className="mb-5 grid gap-3 lg:grid-cols-12">
        <div className="relative lg:col-span-8">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="catalog-search-input"
            placeholder="ابحث باسم اللعبة أو فكرتها..."
            aria-label="ابحث باسم اللعبة أو فكرتها"
            className="min-h-[44px] w-full rounded-2xl border border-slate-800 bg-[#07080B] pl-10 pr-10 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5 lg:col-span-4 lg:justify-end"
          role="group"
          aria-label="تصفية حسب عدد اللاعبين"
        >
          {PLAYER_COUNT_FILTERS.map((chip) => {
            const active = playerFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setPlayerFilter(chip.id)}
                data-testid={`player-chip-${chip.id}`}
                aria-pressed={active}
                className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                  active
                    ? 'border-sky-400 bg-sky-500 text-slate-950'
                    : 'border-slate-800 bg-[#07080B] text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                {chip.label === 'أي عدد' ? chip.label : `${chip.label} لاعب`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cards Grid or Empty State */}
      {filteredGames.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/70 p-8 text-center">
          <p className="text-sm font-bold text-slate-300">
            لا توجد ألعاب تطابق بحثك أو الفلاتر الحالية.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>إعادة ضبط الفلاتر</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredGames.map((game) => {
            const soloRecord =
              game.kind === 'solo' && soloStats ? soloStats[game.id as SoloGameId] : null;
            const hasSoloBest = Boolean(
              soloRecord &&
                (soloRecord.gamesPlayed > 0 || soloRecord.bestScore > 0 || soloRecord.duelWins > 0)
            );
            const canQuickStartInLobby =
              context === 'lobby' &&
              game.kind === 'party' &&
              isHost &&
              roomPlayerCount >= game.minPlayers &&
              Boolean(onQuickStartInLobby);

            const isReturnHighlighted = highlightGameId === game.id;

            return (
              <article
                key={game.id}
                data-testid={`catalog-card-${game.id}`}
                className={`majlis-card ${CATEGORY_ACCENT_CLASS[game.category]} flex flex-col justify-between rounded-2xl p-4 sm:p-5 text-right ${
                  isReturnHighlighted ? 'majlis-return-highlight' : ''
                }`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectGame(game)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectGame(game);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-[#07080B] text-2xl">
                      {game.icon}
                    </div>
                    <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                      {toArabicDigits(game.minPlayers)}–{toArabicDigits(game.maxPlayers)} لاعب
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <h3 className="text-base font-extrabold text-white">{game.title}</h3>
                    {game.badge && (
                      <span className="text-[10px] font-black text-[#E9C686]">· {game.badge}</span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-300">
                    {game.tagline}
                  </p>

                  <p className="mt-2.5 text-[11px] font-semibold text-slate-400">
                    <span className="text-amber-300/90">{getCatalogCategoryLabel(game.category)}</span>
                    {' · '}
                    <span>{getInteractionModeLabel(game.interactionMode)}</span>
                  </p>

                  {hasSoloBest && (
                    <p className="mt-2 flex items-center gap-1 text-[11px] font-bold text-sky-300 tabular-nums">
                      <Trophy className="h-3.5 w-3.5 text-amber-400" />
                      <span>أفضل رقم: {soloRecord!.bestScore.toLocaleString('en-US')}</span>
                    </p>
                  )}
                </div>

                {/* Card Footer CTAs */}
                <div className="mt-4 border-t border-white/8 pt-3">
                  {game.kind === 'family' && onPlayFamily ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectGame(game)}
                        className="flex min-h-[42px] flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 text-xs font-extrabold text-slate-200 transition-colors hover:border-slate-700 hover:text-white"
                      >
                        <Info className="h-3.5 w-3.5 text-amber-400" />
                        <span>الطريقة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlayFamily(game.id as FamilyGameId)}
                        data-testid={`play-family-btn-${game.id}`}
                        className="flex min-h-[42px] flex-[1.2] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#E89456] px-3 text-xs font-extrabold text-[#07080B] transition-colors hover:bg-[#f0a56b]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>العب الآن</span>
                      </button>
                    </div>
                  ) : game.kind === 'solo' && context === 'landing' && onPlaySolo && onChallengeDuel ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectGame(game)}
                        className="flex min-h-[42px] flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 text-xs font-extrabold text-slate-200 transition-colors hover:border-slate-700 hover:text-white"
                      >
                        <Info className="h-3.5 w-3.5 text-amber-400" />
                        <span>الطريقة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlaySolo(game.id as SoloGameId)}
                        className="flex min-h-[42px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-amber-500/15 px-3 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500 hover:text-slate-950"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>العب</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChallengeDuel(game.id as SoloGameId)}
                        aria-label={`تحدي ١ ضد ١ في ${game.title}`}
                        title="تحدي ١ ضد ١"
                        className="flex min-h-[42px] w-11 shrink-0 items-center justify-center rounded-xl border border-sky-500/40 bg-sky-500/10 text-sky-300 transition-colors hover:bg-sky-500 hover:text-slate-950"
                      >
                        <Swords className="h-4 w-4" />
                      </button>
                    </div>
                  ) : canQuickStartInLobby ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectGame(game)}
                        className="flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 text-xs font-extrabold text-slate-200 transition-colors hover:border-slate-700 hover:text-white"
                      >
                        <Info className="h-3.5 w-3.5 text-amber-400" />
                        <span>الطريقة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickStartInLobby!(game.id as GameId)}
                        className="flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-amber-500/15 px-2.5 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500 hover:text-slate-950"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>اختر للمجلس</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectGame(game)}
                      className="flex min-h-[42px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900/90 px-3 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500 hover:text-slate-950"
                    >
                      <Info className="h-3.5 w-3.5" />
                      <span>التفاصيل والطريقة</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

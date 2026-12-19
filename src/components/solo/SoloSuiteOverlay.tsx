import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  DoorOpen,
  HelpCircle,
  PlusCircle,
  SlidersHorizontal,
  Swords,
  X
} from 'lucide-react';
import {
  isDuelPacingSupported,
  SOLO_GAMES_META,
  type DuelPacingMode,
  type SoloGameId,
  type SoloStatsMap,
  type SudokuDifficulty
} from '../../shared/soloTypes';
import { AVATARS } from '../../shared/types';
import {
  FACT_OR_RUMOR_PACKS,
  GUESS_PLACE_CATEGORIES,
  HIGHER_LOWER_CATEGORIES,
  MILLIONAIRE_PACKS
} from '../../shared/categoryPacks';
import { preloadSoloGameData } from '../../shared/datasets/lazyLoaders';
import { GAMES_CATALOG } from '../../data/gamesCatalog';
import { getSoloStageTheme } from '../../shared/gameThemes';
import { DuelPeerClient, type StandaloneDuelState } from '../../network/duelPeerClient';
import { generateMatchSeed } from '../../utils/seededRandom';
import { recordSoloOutcome } from '../../utils/soloStorage';
import { loadSudokuAutosave } from '../../utils/storage';
import { soundFX } from '../../utils/sound';
import { useWakeLock } from '../../utils/useWakeLock';
import { RulesModal } from '../RulesModal';
import { CategorySelectorChips } from '../ui/CategorySelectorChips';
import { RoundConfigControl } from '../RoundConfigControl';
import {
  isRoundConfigSupportedForSolo,
  loadRoundPreference,
  resolveTotalRounds,
  saveRoundPreference,
  type StoredRoundPreference
} from '../../utils/roundConfig';
import { DuelArenaShell } from './DuelArenaShell';
import { DuelModeSelector } from './DuelModeSelector';
import { LazySoloGameRenderer } from './LazySoloGameRenderer';

const SUDOKU_LEVELS: Array<{ id: SudokuDifficulty; label: string }> = [
  { id: 'easy', label: 'سهل (٣٦ خانة)' },
  { id: 'medium', label: 'متوسط (٤٥ خانة)' },
  { id: 'hard', label: 'صعب (٥٣ خانة)' }
];

function normalizeDuelDigits(input: string): string {
  const map: Record<string, string> = {
    '٠': '0',
    '١': '1',
    '٢': '2',
    '٣': '3',
    '٤': '4',
    '٥': '5',
    '٦': '6',
    '٧': '7',
    '٨': '8',
    '٩': '9'
  };
  return input
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
    .replace(/[^0-9]/g, '')
    .slice(0, 4);
}

function getDefaultCategoriesForGame(id: SoloGameId): string[] {
  if (id === 'guess_place' || id === 'higher_lower') return ['all'];
  if (id === 'millionaire') return MILLIONAIRE_PACKS.map((p) => p.id);
  if (id === 'fact_or_rumor') return FACT_OR_RUMOR_PACKS.map((p) => p.id);
  return [];
}

interface SoloSuiteOverlayProps {
  initialView: 'solo' | 'duel_create' | 'duel_join';
  initialGameId: SoloGameId;
  initialDuelCode?: string;
  initialName?: string;
  initialAvatar?: string;
  stats: SoloStatsMap;
  muted?: boolean;
  onToggleMute?: () => void;
  onStatsUpdated: (next: SoloStatsMap) => void;
  onExit: () => void;
}

export function SoloSuiteOverlay({
  initialView,
  initialGameId,
  initialDuelCode = '',
  initialName = '',
  initialAvatar = '🦁',
  stats,
  muted = false,
  onToggleMute,
  onStatsUpdated,
  onExit
}: SoloSuiteOverlayProps) {
  const [viewMode, setViewMode] = useState<'solo' | 'duel'>(
    initialView === 'solo' ? 'solo' : 'duel'
  );
  const [soloPhase, setSoloPhase] = useState<'setup' | 'playing'>('setup');
  const [gameId, setGameId] = useState<SoloGameId>(initialGameId);
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('medium');
  const [wordleDailyMode, setWordleDailyMode] = useState<boolean>(true);
  const [connectionsDailyMode, setConnectionsDailyMode] = useState<boolean>(true);
  const [higherLowerEndlessMode, setHigherLowerEndlessMode] = useState<boolean>(true);
  const [higherLowerTimerEnabled, setHigherLowerTimerEnabled] = useState<boolean>(false);
  const [spellingBeeMode, setSpellingBeeMode] = useState<'daily' | 'open' | 'timed'>('daily');
  const [spellingBeeTimerMinutes, setSpellingBeeTimerMinutes] = useState<3 | 5 | 10>(5);
  const [spellingBeeDuelMinutes, setSpellingBeeDuelMinutes] = useState<3 | 5>(3);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    getDefaultCategoriesForGame(initialGameId)
  );
  const [roundPref, setRoundPref] = useState<StoredRoundPreference>(() =>
    loadRoundPreference(initialGameId, 1, initialView === 'solo' ? 'solo' : 'duel')
  );
  const [soloSeed, setSoloSeed] = useState<number>(() => generateMatchSeed());
  const [rulesOpen, setRulesOpen] = useState(false);

  // Standalone Duel Setup State
  const [duelTab, setDuelTab] = useState<'create' | 'join'>(
    initialView === 'duel_join' || initialDuelCode ? 'join' : 'create'
  );
  const [duelMode, setDuelMode] = useState<DuelPacingMode>('INDEPENDENT');
  const [playerName, setPlayerName] = useState(initialName.trim() || 'لاعب المجلس');
  const [playerAvatar, setPlayerAvatar] = useState(initialAvatar || '🦁');
  const [joinCode, setJoinCode] = useState(normalizeDuelDigits(initialDuelCode));
  const [copiedLink, setCopiedLink] = useState(false);

  const duelClientRef = useRef<DuelPeerClient | null>(null);
  const [duelState, setDuelState] = useState<StandaloneDuelState | null>(null);
  const recordedSeedRef = useRef<string | null>(null);

  useWakeLock((viewMode === 'solo' && soloPhase === 'playing') || duelState?.phase === 'active');

  useEffect(() => {
    setSelectedCategories(getDefaultCategoriesForGame(gameId));
    setRoundPref(loadRoundPreference(gameId, viewMode === 'solo' ? 1 : 2, viewMode));
    setSoloPhase('setup');
  }, [gameId, viewMode]);

  useEffect(() => {
    return () => {
      duelClientRef.current?.destroy();
      duelClientRef.current = null;
    };
  }, []);

  // Record finished duel result into localStorage once per matchSeed
  useEffect(() => {
    if (!duelState || duelState.phase !== 'finished' || !duelState.winner) return;
    const key = `${duelState.duelCode}-${duelState.matchSeed}-${duelState.winner}`;
    if (recordedSeedRef.current === key) return;
    recordedSeedRef.current = key;
    const duelResult =
      duelState.winner === 'me'
        ? 'win'
        : duelState.winner === 'opponent'
          ? 'loss'
          : 'draw';
    const next = recordSoloOutcome(duelState.gameId, {
      score: duelState.myProgress.score,
      streak: duelState.myProgress.tieValue,
      duelResult
    });
    onStatsUpdated(next);
  }, [duelState, onStatsUpdated]);

  const activeGameId = duelState?.gameId ?? gameId;
  const activeMeta = SOLO_GAMES_META.find((g) => g.id === activeGameId);
  const activeCatalog = GAMES_CATALOG.find((g) => g.id === activeGameId);
  const currentStats = stats[gameId];
  const theme = getSoloStageTheme(activeGameId);

  const handleSoloComplete = (score: number, streak = 0) => {
    const next = recordSoloOutcome(gameId, { score, streak });
    onStatsUpdated(next);
  };

  const handleRestartSolo = () => {
    setSoloSeed(generateMatchSeed());
  };

  const handleStartSoloPlay = () => {
    setSoloSeed(generateMatchSeed());
    setSoloPhase('playing');
    soundFX.playReveal();
  };

  const resolvedSetupRounds = isRoundConfigSupportedForSolo(gameId)
    ? resolveTotalRounds(
        gameId,
        roundPref,
        viewMode === 'solo' ? 1 : 2,
        viewMode === 'solo' ? 'solo' : 'duel'
      )
    : undefined;

  const startHostDuel = () => {
    const cleanName = playerName.trim() || 'مضيف التحدي';
    const launch = () => {
      duelClientRef.current?.destroy();
      const client = new DuelPeerClient({
        gameId,
        duelMode: isDuelPacingSupported(gameId) ? duelMode : 'INDEPENDENT',
        difficulty,
        selectedCategories,
        totalRounds:
          gameId === 'spelling_bee'
            ? spellingBeeDuelMinutes
            : isRoundConfigSupportedForSolo(gameId)
              ? resolveTotalRounds(gameId, roundPref, 2, 'duel')
              : undefined,
        myName: cleanName,
        myAvatar: playerAvatar
      });
      duelClientRef.current = client;
      client.subscribe((snap) => setDuelState(snap));
      client.hostDuel();
      soundFX.playReveal();
    };
    if (gameId === 'higher_lower' || gameId === 'spelling_bee') {
      void preloadSoloGameData(gameId).then(launch);
      return;
    }
    launch();
  };

  const joinExistingDuel = () => {
    const cleanCode = normalizeDuelDigits(joinCode);
    if (cleanCode.length !== 4) return;
    const cleanName = playerName.trim() || 'المتحدي';
    duelClientRef.current?.destroy();
    const client = new DuelPeerClient({
      gameId,
      difficulty,
      selectedCategories,
      myName: cleanName,
      myAvatar: playerAvatar
    });
    duelClientRef.current = client;
    client.subscribe((snap) => setDuelState(snap));
    client.joinDuel(cleanCode);
    soundFX.playTick();
  };

  const copyDuelInviteLink = async (code: string) => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}?duel=${code}`
        : `?duel=${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleExitDuel = () => {
    duelClientRef.current?.destroy();
    duelClientRef.current = null;
    setDuelState(null);
    onExit();
  };

  // Active or Finished Standalone 1v1 Duel -> Full-Viewport Duel Stage
  if (
    viewMode === 'duel' &&
    duelState &&
    (duelState.phase === 'active' || duelState.phase === 'finished')
  ) {
    return (
      <DuelArenaShell
        gameId={duelState.gameId}
        duelMode={duelState.duelMode}
        matchSeed={duelState.matchSeed}
        difficulty={duelState.difficulty}
        selectedCategories={duelState.selectedCategories}
        totalRounds={duelState.totalRounds}
        startedAt={duelState.startedAt}
        status={duelState.phase}
        myPlayerId={duelState.myPlayerId}
        myName={duelState.myName}
        myAvatar={duelState.myAvatar}
        myProgress={duelState.myProgress}
        opponentName={duelState.opponentName || 'المنافس'}
        opponentAvatar={duelState.opponentAvatar || '🦅'}
        opponentConnected={duelState.opponentConnected}
        opponentProgress={duelState.opponentProgress}
        syncState={duelState.syncState}
        clockOffsetMs={duelState.clockOffsetMs}
        winner={duelState.winner}
        winReason={duelState.winReason}
        rematchRequestedByMe={duelState.rematchRequestedByMe}
        rematchRequestedByOpponent={duelState.rematchRequestedByOpponent}
        muted={muted}
        onToggleMute={onToggleMute}
        onProgress={(progress) => duelClientRef.current?.reportProgress(progress)}
        onDuelSubmit={(payload) => duelClientRef.current?.submitDuelAction(payload)}
        onDuelAdvanceRound={(roundSeq) => duelClientRef.current?.requestAdvanceRound(roundSeq)}
        onFinishGraceNow={() => duelClientRef.current?.forceFinishGraceNow()}
        onRequestRematch={() => duelClientRef.current?.requestRematch()}
        onExit={handleExitDuel}
      />
    );
  }

  // Strict 2-Step Solo Separation: State 1 (Setup) vs State 2 (Pure 100dvh Gameplay)
  if (viewMode === 'solo') {
    if (soloPhase === 'setup') {
      const hasConfig =
        gameId === 'wordle' ||
        gameId === 'connections' ||
        gameId === 'higher_lower' ||
        gameId === 'spelling_bee' ||
        gameId === 'sudoku' ||
        gameId === 'guess_place' ||
        gameId === 'millionaire' ||
        gameId === 'fact_or_rumor';
      const savedSudoku = gameId === 'sudoku' ? loadSudokuAutosave(difficulty) : null;

      return (
        <div
          data-testid="solo-setup-screen"
          className="flex min-h-[100dvh] flex-col bg-[#0f172a] pb-safe"
        >
          <header className="sticky top-0 z-30 h-12 shrink-0 border-b border-slate-800 bg-slate-950">
            <div className="mx-auto flex h-full max-w-4xl items-center justify-between gap-2 px-3 sm:px-5">
              <button
                type="button"
                onClick={handleExitDuel}
                data-testid="setup-back-btn"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-800/85 px-3 text-xs font-extrabold text-slate-200 hover:bg-slate-700"
              >
                <ArrowRight className="h-4 w-4" />
                <span>الرئيسية</span>
              </button>

              <span className="truncate text-xs font-bold text-slate-400">شاشة تجهيز اللعبة</span>

              <div className="flex shrink-0 items-center gap-1.5">
                {onToggleMute && (
                  <button
                    type="button"
                    onClick={onToggleMute}
                    data-testid="mute-toggle-btn"
                    aria-label={muted ? 'تشغيل الصوت 🔇' : 'كتم الصوت 🔊'}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/85 text-sm hover:bg-slate-700"
                  >
                    <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
                  </button>
                )}
              </div>
            </div>
          </header>

          <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-6">
            <div className="animate-pop-in space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-3xl">
                    {activeCatalog?.icon || '🎮'}
                  </div>
                  <div>
                    <h1 className="text-xl font-black text-white sm:text-2xl">
                      {activeMeta?.title}
                    </h1>
                    <p className="mt-1 text-sm leading-relaxed text-slate-300">
                      {activeMeta?.subtitle}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-800/80 py-3 text-xs font-bold text-slate-400">
                <span className="tabular-nums">
                  أفضل رقم:{' '}
                  <strong className="text-amber-400">
                    {currentStats.bestScore.toLocaleString('en-US')}
                  </strong>
                  {' · '}
                  مرات اللعب: <strong className="text-slate-200">{currentStats.gamesPlayed}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setRulesOpen(true)}
                  data-testid="rules-btn"
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/80 px-3 text-xs font-extrabold text-amber-300 hover:border-amber-400"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>؟ شرح سريع</span>
                </button>
              </div>

              {hasConfig && (
                <div className="space-y-3">
                  {gameId === 'wordle' && (
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold text-slate-300">
                        اختر نمط اللعب:
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setWordleDailyMode(true)}
                          data-testid="wordle-mode-daily"
                          className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                            wordleDailyMode
                              ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          تحدّي اليوم الموحّد 📅
                        </button>
                        <button
                          type="button"
                          onClick={() => setWordleDailyMode(false)}
                          data-testid="wordle-mode-free"
                          className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                            !wordleDailyMode
                              ? 'border-amber-400 bg-amber-500 text-slate-950'
                              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          لعب حر متواصل ♾️
                        </button>
                      </div>
                    </div>
                  )}

                  {gameId === 'connections' && (
                    <div className="space-y-3">
                      <span className="block text-xs font-extrabold text-slate-300">
                        اختر مصدر اللغز:
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setConnectionsDailyMode(true)}
                          data-testid="connections-mode-daily"
                          className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                            connectionsDailyMode
                              ? 'border-[#D4A359] bg-[#D4A359] text-[#07080B]'
                              : 'border-white/10 bg-[#07080B] text-slate-300 hover:border-[#D4A359]/40'
                          }`}
                        >
                          تحدّي اليوم الموحّد 📅
                        </button>
                        <button
                          type="button"
                          onClick={() => setConnectionsDailyMode(false)}
                          data-testid="connections-mode-diverse"
                          className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                            !connectionsDailyMode
                              ? 'border-[#D4A359] bg-[#D4A359] text-[#07080B]'
                              : 'border-white/10 bg-[#07080B] text-slate-300 hover:border-[#D4A359]/40'
                          }`}
                        >
                          ألغاز متنوعة ♾️
                        </button>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-[#07080B]/85 px-3.5 py-2.5 text-center text-xs font-bold text-slate-300">
                        <p>🟡 أسهل ← 🟢 متوسط ← 🔵 ذكي ← 🟣 أخدع</p>
                        <p className="mt-1 text-[11px] font-semibold text-[#E9C686]">
                          ٤ محاولات متاحة • تلميح واحد في السولو
                        </p>
                      </div>
                    </div>
                  )}

                  {gameId === 'sudoku' && (
                    <div className="space-y-2">
                      <span className="block text-xs font-extrabold text-slate-300">
                        اختر درجة الصعوبة:
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {SUDOKU_LEVELS.map((lvl) => (
                          <button
                            key={lvl.id}
                            type="button"
                            onClick={() => setDifficulty(lvl.id)}
                            data-testid={`sudoku-diff-${lvl.id}`}
                            className={`min-h-[44px] whitespace-nowrap rounded-xl border px-2 text-xs font-extrabold transition-colors ${
                              difficulty === lvl.id
                                ? 'border-sky-400 bg-sky-500 text-slate-950'
                                : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            {lvl.label}
                          </button>
                        ))}
                      </div>
                      {savedSudoku && (
                        <p className="rounded-xl border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs font-bold text-sky-200">
                          🔄 توجد شبكة محفوظة قيد اللعب ({savedSudoku.mistakes} أخطاء) — ستُستأنف تلقائياً
                        </p>
                      )}
                    </div>
                  )}

                  {gameId === 'guess_place' && (
                    <CategorySelectorChips
                      title="اختر فئة التحدي:"
                      packs={GUESS_PLACE_CATEGORIES}
                      selectedIds={selectedCategories}
                      onChange={setSelectedCategories}
                      singleSelect
                      accent="teal"
                    />
                  )}

                  {gameId === 'millionaire' && (
                    <CategorySelectorChips
                      title="اختر فئات الأسئلة:"
                      packs={MILLIONAIRE_PACKS}
                      selectedIds={selectedCategories}
                      onChange={setSelectedCategories}
                      accent="amber"
                    />
                  )}

                  {gameId === 'fact_or_rumor' && (
                    <CategorySelectorChips
                      title="اختر مجالات العبارات:"
                      packs={FACT_OR_RUMOR_PACKS}
                      selectedIds={selectedCategories}
                      onChange={setSelectedCategories}
                      accent="fuchsia"
                    />
                  )}

                  {gameId === 'higher_lower' && (
                    <div className="space-y-3">
                      <div>
                        <span className="mb-1.5 block text-xs font-extrabold text-slate-300">
                          اختر نمط اللعب:
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setHigherLowerEndlessMode(true)}
                            data-testid="hl-mode-endless"
                            className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                              higherLowerEndlessMode
                                ? 'border-[#D4A359] bg-[#D4A359] text-[#07080B]'
                                : 'border-white/10 bg-[#07080B] text-slate-300 hover:border-[#D4A359]/40'
                            }`}
                          >
                            سلسلة لا نهائية ♾️
                          </button>
                          <button
                            type="button"
                            onClick={() => setHigherLowerEndlessMode(false)}
                            data-testid="hl-mode-fixed"
                            className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                              !higherLowerEndlessMode
                                ? 'border-[#D4A359] bg-[#D4A359] text-[#07080B]'
                                : 'border-white/10 bg-[#07080B] text-slate-300 hover:border-[#D4A359]/40'
                            }`}
                          >
                            جولة محددة 🎯
                          </button>
                        </div>
                      </div>

                      <div>
                        <span className="mb-1.5 block text-xs font-extrabold text-slate-300">
                          المؤقت (اختياري):
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setHigherLowerTimerEnabled(false)}
                            data-testid="hl-timer-off"
                            className={`min-h-[40px] whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                              !higherLowerTimerEnabled
                                ? 'border-[#D4A359]/80 bg-[#D4A359]/20 text-[#F3D79B]'
                                : 'border-white/10 bg-[#07080B] text-slate-300'
                            }`}
                          >
                            بلا مؤقت
                          </button>
                          <button
                            type="button"
                            onClick={() => setHigherLowerTimerEnabled(true)}
                            data-testid="hl-timer-10s"
                            className={`min-h-[40px] whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                              higherLowerTimerEnabled
                                ? 'border-[#D4A359]/80 bg-[#D4A359]/20 text-[#F3D79B]'
                                : 'border-white/10 bg-[#07080B] text-slate-300'
                            }`}
                          >
                            ضغط ١٠ ثوانٍ ⏱️
                          </button>
                        </div>
                      </div>

                      <CategorySelectorChips
                        title="اختر نوع المقارنة:"
                        packs={HIGHER_LOWER_CATEGORIES}
                        selectedIds={selectedCategories}
                        onChange={setSelectedCategories}
                        singleSelect
                        accent="amber"
                      />
                    </div>
                  )}

                  {gameId === 'spelling_bee' && (
                    <div className="space-y-3">
                      <p className="rounded-xl border border-[#D4A359]/30 bg-[#D4A359]/10 px-3 py-2 text-center text-[11px] font-extrabold text-[#F3D79B]">
                        ٣ أحرف فأكثر • الحرف الذهبي إجباري • يُسمح بتكرار الحرف • بدون (الـ)
                      </p>
                      <div>
                        <span className="mb-1.5 block text-xs font-extrabold text-slate-300">
                          اختر نمط اللعب:
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSpellingBeeMode('daily')}
                            data-testid="bee-mode-daily"
                            className={`min-h-[44px] rounded-xl border px-2 text-xs font-extrabold transition-colors ${
                              spellingBeeMode === 'daily'
                                ? 'border-[#D4A359] bg-[#D4A359] text-[#07080B]'
                                : 'border-white/10 bg-[#07080B] text-slate-300 hover:border-[#D4A359]/40'
                            }`}
                          >
                            تحدّي اليوم 📅
                          </button>
                          <button
                            type="button"
                            onClick={() => setSpellingBeeMode('open')}
                            data-testid="bee-mode-open"
                            className={`min-h-[44px] rounded-xl border px-2 text-xs font-extrabold transition-colors ${
                              spellingBeeMode === 'open'
                                ? 'border-[#D4A359] bg-[#D4A359] text-[#07080B]'
                                : 'border-white/10 bg-[#07080B] text-slate-300 hover:border-[#D4A359]/40'
                            }`}
                          >
                            جلسة مفتوحة
                          </button>
                          <button
                            type="button"
                            onClick={() => setSpellingBeeMode('timed')}
                            data-testid="bee-mode-timed"
                            className={`min-h-[44px] rounded-xl border px-2 text-xs font-extrabold transition-colors ${
                              spellingBeeMode === 'timed'
                                ? 'border-[#D4A359] bg-[#D4A359] text-[#07080B]'
                                : 'border-white/10 bg-[#07080B] text-slate-300 hover:border-[#D4A359]/40'
                            }`}
                          >
                            تحدي زمني ⏱️
                          </button>
                        </div>
                      </div>
                      {spellingBeeMode === 'timed' && (
                        <div>
                          <span className="mb-1.5 block text-xs font-extrabold text-slate-300">
                            مدة التحدي:
                          </span>
                          <div className="grid grid-cols-3 gap-2">
                            {([3, 5, 10] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setSpellingBeeTimerMinutes(m)}
                                className={`min-h-[40px] rounded-xl border px-3 text-xs font-extrabold tabular-nums transition-colors ${
                                  spellingBeeTimerMinutes === m
                                    ? 'border-[#D4A359]/80 bg-[#D4A359]/20 text-[#F3D79B]'
                                    : 'border-white/10 bg-[#07080B] text-slate-300'
                                }`}
                              >
                                {m} د
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {isRoundConfigSupportedForSolo(gameId) &&
                    (gameId !== 'higher_lower' || !higherLowerEndlessMode) && (
                    <RoundConfigControl
                      gameId={gameId}
                      playerCount={1}
                      mode="solo"
                      preference={roundPref}
                      resolvedRounds={resolvedSetupRounds ?? null}
                      allowUnlimited={gameId === 'fact_or_rumor'}
                      onChange={(nextPref) => {
                        setRoundPref(nextPref);
                        saveRoundPreference(gameId, nextPref);
                      }}
                    />
                  )}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleStartSoloPlay}
                  data-testid="start-game-btn"
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99]"
                >
                  <span>ابدأ اللعب الآن 🚀</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode('duel')}
                  data-testid="switch-to-duel-btn"
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-950 px-4 text-xs font-extrabold text-sky-300 transition-colors hover:border-sky-400/60 hover:bg-slate-800"
                >
                  <Swords className="h-4 w-4" />
                  <span>تحدي صديق ١ ضد ١ ⚔️</span>
                </button>
              </div>
            </div>
          </main>

          <RulesModal gameId={gameId} open={rulesOpen} onClose={() => setRulesOpen(false)} />
        </div>
      );
    }

    const setupReturnLabel =
      gameId === 'sudoku'
        ? 'الصعوبة'
        : gameId === 'guess_place' || gameId === 'millionaire' || gameId === 'fact_or_rumor'
          ? 'تغيير الفئات'
          : 'التجهيز';

    return (
      <div
        data-testid="dedicated-game-stage"
        className={`flex h-[100dvh] flex-col overflow-hidden ${theme.stageBgClass} pb-safe`}
      >
        {/* Ultra-Slim Game Stage Header (h-12) */}
        <header className={`sticky top-0 z-30 h-12 shrink-0 border-b ${theme.headerClass}`}>
          <div className="mx-auto flex h-full max-w-4xl items-center justify-between gap-2 px-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className={`truncate text-sm font-extrabold sm:text-base ${theme.accentTextClass}`}>
                {activeMeta?.title}
              </h1>
              <span className="hidden whitespace-nowrap text-xs font-bold text-slate-400 tabular-nums sm:inline">
                · أفضل: {currentStats.bestScore.toLocaleString('en-US')}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSoloPhase('setup')}
                data-testid="solo-back-to-setup-btn"
                className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-800/85 px-2.5 text-xs font-extrabold text-slate-200 hover:border-amber-400"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden sm:inline">{setupReturnLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                data-testid="rules-btn"
                aria-label="ملخص قوانين اللعبة"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/85 text-amber-300 hover:border-amber-400"
              >
                <HelpCircle className="h-4 w-4" />
              </button>

              {onToggleMute && (
                <button
                  type="button"
                  onClick={onToggleMute}
                  data-testid="mute-toggle-btn"
                  aria-label={muted ? 'تشغيل الصوت 🔇' : 'كتم الصوت 🔊'}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/85 text-sm hover:bg-slate-700"
                >
                  <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExitDuel}
                data-testid="stage-exit-btn"
                aria-label="خروج"
                className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-800/85 px-2.5 text-xs font-extrabold text-slate-200 hover:border-rose-500/50 hover:text-rose-200"
              >
                <span>خروج</span>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-2xl flex-1 min-h-0 flex-col justify-between overflow-y-auto px-3 py-2.5 sm:px-5 sm:py-4">
          <LazySoloGameRenderer
            key={`${gameId}-${soloSeed}-${difficulty}-${resolvedSetupRounds ?? 'def'}-${wordleDailyMode ? 'daily' : 'free'}-${connectionsDailyMode ? 'cdaily' : 'cfree'}-${higherLowerEndlessMode ? 'endless' : 'fixed'}-${higherLowerTimerEnabled ? 't10' : 't0'}-${spellingBeeMode}-${spellingBeeTimerMinutes}-${selectedCategories.join(',')}`}
            gameId={gameId}
            mode="solo"
            matchSeed={soloSeed}
            difficulty={difficulty}
            wordleDailyMode={wordleDailyMode}
            connectionsDailyMode={connectionsDailyMode}
            higherLowerEndlessMode={higherLowerEndlessMode}
            higherLowerTimerEnabled={higherLowerTimerEnabled}
            spellingBeeMode={spellingBeeMode}
            spellingBeeTimerMinutes={spellingBeeTimerMinutes}
            selectedCategories={selectedCategories}
            totalRounds={resolvedSetupRounds}
            onSoloComplete={handleSoloComplete}
            onRestartSolo={() => {
              setWordleDailyMode(false);
              setConnectionsDailyMode(false);
              if (gameId === 'spelling_bee' && spellingBeeMode === 'daily') {
                setSpellingBeeMode('open');
              }
              handleRestartSolo();
            }}
          />
        </main>

        <RulesModal gameId={gameId} open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </div>
    );
  }

  // Standalone 1v1 Duel Lobby/Staging View
  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0f172a] pb-safe">
      <header className="sticky top-0 z-30 h-12 shrink-0 border-b border-slate-800 bg-slate-950">
        <div className="mx-auto flex h-full max-w-4xl items-center justify-between gap-2 px-3 sm:px-5">
          <button
            type="button"
            onClick={handleExitDuel}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-800/85 px-3 text-xs font-extrabold text-slate-200 hover:bg-slate-700"
          >
            <ArrowRight className="h-4 w-4" />
            <span>الرئيسية</span>
          </button>

          <div className="flex items-center gap-1 rounded-xl bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => {
                duelClientRef.current?.destroy();
                duelClientRef.current = null;
                setDuelState(null);
                setViewMode('solo');
                setSoloPhase('setup');
              }}
              className="min-h-[32px] whitespace-nowrap rounded-lg px-3 text-xs font-extrabold text-slate-300 hover:text-white"
            >
              لعب سولو
            </button>
            <button
              type="button"
              onClick={() => setViewMode('duel')}
              className="inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-lg bg-sky-500 px-3 text-xs font-extrabold text-slate-950"
            >
              <Swords className="h-3.5 w-3.5" />
              <span>تحدي ١ ضد ١</span>
            </button>
          </div>

          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              data-testid="mute-toggle-btn"
              aria-label={muted ? 'تشغيل الصوت 🔇' : 'كتم الصوت 🔊'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/85 text-sm hover:bg-slate-700"
            >
              <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5 sm:px-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
          {!duelState || duelState.phase === 'idle' || duelState.phase === 'error' ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-950 p-1.5">
                <button
                  type="button"
                  onClick={() => setDuelTab('create')}
                  className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-extrabold transition-colors ${
                    duelTab === 'create'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>إنشاء تحدي جديد</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDuelTab('join')}
                  className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-extrabold transition-colors ${
                    duelTab === 'join'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  <DoorOpen className="h-4 w-4" />
                  <span>انضمام بكود ٤ أرقام</span>
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-300">اسمك</label>
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="اكتب اسمك..."
                    className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm font-bold text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-bold text-slate-300">شخصيتك</span>
                  <div className="flex flex-wrap gap-1.5">
                    {AVATARS.slice(0, 6).map((emo) => (
                      <button
                        key={emo}
                        type="button"
                        onClick={() => setPlayerAvatar(emo)}
                        className={`flex h-11 w-11 items-center justify-center rounded-xl border text-xl ${
                          playerAvatar === emo
                            ? 'border-sky-400 bg-sky-500/20'
                            : 'border-slate-800 bg-slate-950'
                        }`}
                      >
                        {emo}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {duelTab === 'create' ? (
                <div className="space-y-4">
                  <div>
                    <span className="mb-2 block text-xs font-bold text-slate-300">
                      اختر لعبة التحدي (١ ضد ١)
                    </span>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {SOLO_GAMES_META.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setGameId(g.id)}
                          className={`rounded-2xl border p-3 text-right transition-colors ${
                            gameId === g.id
                              ? 'border-sky-400 bg-sky-500/15 text-white'
                              : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <p className="text-sm font-extrabold">{g.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">{g.duelSummary}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {gameId === 'sudoku' && (
                    <div className="flex items-center justify-between rounded-2xl bg-slate-950 px-4 py-3">
                      <span className="text-xs font-bold text-slate-300">صعوبة السودوكو:</span>
                      <div className="flex gap-1.5">
                        {SUDOKU_LEVELS.map((lvl) => (
                          <button
                            key={lvl.id}
                            type="button"
                            onClick={() => setDifficulty(lvl.id)}
                            className={`min-h-[36px] rounded-xl px-3 text-xs font-extrabold ${
                              difficulty === lvl.id
                                ? 'bg-sky-500 text-slate-950'
                                : 'bg-slate-900 text-slate-300'
                            }`}
                          >
                            {lvl.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {gameId === 'guess_place' && (
                    <CategorySelectorChips
                      title="اختر فئة التحدي:"
                      packs={GUESS_PLACE_CATEGORIES}
                      selectedIds={selectedCategories}
                      onChange={setSelectedCategories}
                      singleSelect
                      accent="teal"
                    />
                  )}

                  {gameId === 'millionaire' && (
                    <CategorySelectorChips
                      title="اختر فئات الأسئلة:"
                      packs={MILLIONAIRE_PACKS}
                      selectedIds={selectedCategories}
                      onChange={setSelectedCategories}
                      accent="amber"
                    />
                  )}

                  {gameId === 'fact_or_rumor' && (
                    <CategorySelectorChips
                      title="اختر مجالات الحقائق والإشاعات:"
                      packs={FACT_OR_RUMOR_PACKS}
                      selectedIds={selectedCategories}
                      onChange={setSelectedCategories}
                      accent="fuchsia"
                    />
                  )}

                  {gameId === 'higher_lower' && (
                    <CategorySelectorChips
                      title="اختر نوع المقارنة:"
                      packs={HIGHER_LOWER_CATEGORIES}
                      selectedIds={selectedCategories}
                      onChange={setSelectedCategories}
                      singleSelect
                      accent="amber"
                    />
                  )}

                  {gameId === 'spelling_bee' && (
                    <div className="space-y-2.5">
                      <p className="rounded-xl border border-[#D4A359]/30 bg-[#D4A359]/10 px-3 py-2 text-center text-[11px] font-extrabold text-[#F3D79B]">
                        ٣ أحرف فأكثر • الحرف الذهبي إجباري • يُسمح بتكرار الحرف • بدون (الـ)
                      </p>
                      <div>
                        <span className="mb-1.5 block text-xs font-extrabold text-slate-300">
                          مدة تحدي ١ ضد ١:
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setSpellingBeeDuelMinutes(3)}
                            className={`min-h-[42px] rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                              spellingBeeDuelMinutes === 3
                                ? 'border-[#D4A359] bg-[#D4A359] text-[#07080B]'
                                : 'border-white/10 bg-[#07080B] text-slate-300'
                            }`}
                          >
                            ٣ دقائق (الافتراضي)
                          </button>
                          <button
                            type="button"
                            onClick={() => setSpellingBeeDuelMinutes(5)}
                            className={`min-h-[42px] rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                              spellingBeeDuelMinutes === 5
                                ? 'border-[#D4A359] bg-[#D4A359] text-[#07080B]'
                                : 'border-white/10 bg-[#07080B] text-slate-300'
                            }`}
                          >
                            ٥ دقائق
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {isRoundConfigSupportedForSolo(gameId) && (
                    <RoundConfigControl
                      gameId={gameId}
                      playerCount={2}
                      mode="duel"
                      preference={roundPref}
                      resolvedRounds={resolveTotalRounds(gameId, roundPref, 2, 'duel')}
                      allowUnlimited={false}
                      onChange={(nextPref) => {
                        setRoundPref(nextPref);
                        saveRoundPreference(gameId, nextPref);
                      }}
                    />
                  )}

                  {isDuelPacingSupported(gameId) && (
                    <DuelModeSelector value={duelMode} onChange={setDuelMode} />
                  )}

                  {duelState?.phase === 'error' && duelState.errorMessage && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-bold text-rose-200">
                      {duelState.errorMessage}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={startHostDuel}
                    className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-6 text-base font-extrabold text-slate-950 hover:bg-sky-400"
                  >
                    <Swords className="h-5 w-5" />
                    <span>إنشاء غرفة التحدي وتوليد الكود</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="duel-code-input"
                      className="mb-1.5 block text-xs font-bold text-slate-300"
                    >
                      كود التحدي (٤ أرقام)
                    </label>
                    <input
                      id="duel-code-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      dir="ltr"
                      value={joinCode}
                      onChange={(e) => setJoinCode(normalizeDuelDigits(e.target.value))}
                      placeholder="1234"
                      className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-center text-3xl font-black tracking-[0.4em] text-sky-400 focus:border-sky-400 focus:outline-none"
                    />
                  </div>

                  {duelState?.phase === 'error' && duelState.errorMessage && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-bold text-rose-200">
                      {duelState.errorMessage}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={joinCode.length !== 4}
                    onClick={joinExistingDuel}
                    className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-6 text-base font-extrabold text-slate-950 hover:bg-sky-400 disabled:opacity-40"
                  >
                    <Swords className="h-5 w-5" />
                    <span>دخول التحدي الآن</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Waiting for Rival / Connecting */
            <div className="space-y-5 text-center">
              <p className="text-sm font-bold text-slate-300">
                {duelState.isHost
                  ? `شارك كود التحدي مع منافسك لبدء لعبة (${activeMeta?.title})`
                  : 'جاري الاتصال بمضيف التحدي والمزامنة...'}
              </p>

              {duelState.isHost && (
                <div className="mx-auto max-w-sm rounded-3xl border border-slate-800 bg-slate-950 p-6">
                  <span className="text-xs font-bold text-slate-400">كود التحدي المباشر</span>
                  <div
                    dir="ltr"
                    className="mt-2 text-5xl font-black tracking-[0.25em] text-sky-400 tabular-nums"
                  >
                    {duelState.duelCode}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyDuelInviteLink(duelState.duelCode)}
                    className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 text-xs font-bold text-slate-200 hover:bg-slate-700"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-400" />
                        <span>تم نسخ رابط التحدي</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>نسخ رابط الدعوة المباشر</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <p className="animate-pulse text-xs font-bold text-amber-300">
                في انتظار انضمام المنافس عبر شبكة PeerJS...
              </p>

              <button
                type="button"
                onClick={() => {
                  duelClientRef.current?.destroy();
                  duelClientRef.current = null;
                  setDuelState(null);
                }}
                className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-800 px-5 text-xs font-extrabold text-slate-300"
              >
                إلغاء الانتظار
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

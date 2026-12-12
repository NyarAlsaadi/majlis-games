import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  DoorOpen,
  HelpCircle,
  PlusCircle,
  Swords,
  Trophy,
  X
} from 'lucide-react';
import {
  SOLO_GAMES_META,
  type SoloGameId,
  type SoloStatsMap,
  type SudokuDifficulty
} from '../../shared/soloTypes';
import { AVATARS } from '../../shared/types';
import {
  FACT_OR_RUMOR_PACKS,
  GUESS_PLACE_CATEGORIES,
  MILLIONAIRE_PACKS
} from '../../shared/categoryPacks';
import { getSoloStageTheme } from '../../shared/gameThemes';
import { DuelPeerClient, type StandaloneDuelState } from '../../network/duelPeerClient';
import { generateMatchSeed } from '../../utils/seededRandom';
import { recordSoloOutcome } from '../../utils/soloStorage';
import { soundFX } from '../../utils/sound';
import { RulesModal } from '../RulesModal';
import { CategorySelectorChips } from '../ui/CategorySelectorChips';
import { DuelArenaShell } from './DuelArenaShell';
import { LazySoloGameRenderer } from './LazySoloGameRenderer';

const SUDOKU_LEVELS: Array<{ id: SudokuDifficulty; label: string }> = [
  { id: 'easy', label: 'سهل' },
  { id: 'medium', label: 'متوسط' },
  { id: 'hard', label: 'صعب' }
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
  if (id === 'guess_place') return ['all'];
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
  const [gameId, setGameId] = useState<SoloGameId>(initialGameId);
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('medium');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    getDefaultCategoriesForGame(initialGameId)
  );
  const [soloSeed, setSoloSeed] = useState<number>(() => generateMatchSeed());
  const [rulesOpen, setRulesOpen] = useState(false);

  // Standalone Duel Setup State
  const [duelTab, setDuelTab] = useState<'create' | 'join'>(
    initialView === 'duel_join' || initialDuelCode ? 'join' : 'create'
  );
  const [playerName, setPlayerName] = useState(initialName.trim() || 'لاعب المجلس');
  const [playerAvatar, setPlayerAvatar] = useState(initialAvatar || '🦁');
  const [joinCode, setJoinCode] = useState(normalizeDuelDigits(initialDuelCode));
  const [copiedLink, setCopiedLink] = useState(false);

  const duelClientRef = useRef<DuelPeerClient | null>(null);
  const [duelState, setDuelState] = useState<StandaloneDuelState | null>(null);
  const recordedSeedRef = useRef<string | null>(null);

  useEffect(() => {
    setSelectedCategories(getDefaultCategoriesForGame(gameId));
  }, [gameId]);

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
  const currentStats = stats[gameId];
  const theme = getSoloStageTheme(activeGameId);

  const handleSoloComplete = (score: number, streak = 0) => {
    const next = recordSoloOutcome(gameId, { score, streak });
    onStatsUpdated(next);
  };

  const handleRestartSolo = () => {
    setSoloSeed(generateMatchSeed());
  };

  const startHostDuel = () => {
    const cleanName = playerName.trim() || 'مضيف التحدي';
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
    client.hostDuel();
    soundFX.playReveal();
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
        matchSeed={duelState.matchSeed}
        difficulty={duelState.difficulty}
        selectedCategories={duelState.selectedCategories}
        startedAt={duelState.startedAt}
        status={duelState.phase}
        myName={duelState.myName}
        myAvatar={duelState.myAvatar}
        myProgress={duelState.myProgress}
        opponentName={duelState.opponentName || 'المنافس'}
        opponentAvatar={duelState.opponentAvatar || '🦅'}
        opponentConnected={duelState.opponentConnected}
        opponentProgress={duelState.opponentProgress}
        winner={duelState.winner}
        winReason={duelState.winReason}
        rematchRequestedByMe={duelState.rematchRequestedByMe}
        rematchRequestedByOpponent={duelState.rematchRequestedByOpponent}
        muted={muted}
        onToggleMute={onToggleMute}
        onProgress={(progress) => duelClientRef.current?.reportProgress(progress)}
        onRequestRematch={() => duelClientRef.current?.requestRematch()}
        onExit={handleExitDuel}
      />
    );
  }

  // Dedicated Full-Viewport Solo Stage
  if (viewMode === 'solo') {
    return (
      <div
        data-testid="dedicated-game-stage"
        className={`flex min-h-[100dvh] flex-col ${theme.stageBgClass} pb-safe`}
      >
        {/* Slim Game Stage Header (<= 15% mobile viewport) */}
        <header className={`sticky top-0 z-30 border-b backdrop-blur-md ${theme.headerClass}`}>
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className={`truncate text-sm font-extrabold sm:text-base ${theme.accentTextClass}`}>
                {activeMeta?.title}
              </h1>
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                data-testid="rules-btn"
                aria-label="ملخص قوانين اللعبة"
                title="ملخص القوانين"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/90 text-xs font-extrabold text-amber-300 hover:border-amber-400"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-[11px] font-extrabold text-slate-200 tabular-nums"
                title="أفضل نتيجة محفوظة"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                <span>{currentStats.bestScore.toLocaleString('en-US')}</span>
              </span>

              <button
                type="button"
                onClick={() => setViewMode('duel')}
                data-testid="switch-to-duel-btn"
                aria-label="تحدي ١ ضد ١"
                className="hidden min-h-[34px] items-center gap-1 rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 text-[11px] font-extrabold text-sky-300 hover:bg-sky-500 hover:text-slate-950 sm:inline-flex"
              >
                <Swords className="h-3.5 w-3.5" />
                <span>١ ضد ١</span>
              </button>

              {onToggleMute && (
                <button
                  type="button"
                  onClick={onToggleMute}
                  data-testid="mute-toggle-btn"
                  aria-label={muted ? 'تشغيل الصوت 🔇' : 'كتم الصوت 🔊'}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/85 text-sm hover:bg-slate-700"
                >
                  <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExitDuel}
                data-testid="stage-exit-btn"
                aria-label="خروج"
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/90 px-2.5 text-xs font-extrabold text-slate-200 hover:border-rose-500/50 hover:text-rose-200"
              >
                <span>خروج</span>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between gap-3 px-3 py-3 sm:px-6 sm:py-5">
          <div className={`flex flex-1 flex-col justify-between rounded-3xl border p-3.5 sm:p-6 ${theme.frameClass}`}>
            <LazySoloGameRenderer
              key={`${gameId}-${soloSeed}-${difficulty}-${selectedCategories.join(',')}`}
              gameId={gameId}
              mode="solo"
              matchSeed={soloSeed}
              difficulty={difficulty}
              selectedCategories={selectedCategories}
              onCategoriesChange={(next) => {
                setSelectedCategories(next);
                setSoloSeed(generateMatchSeed());
              }}
              onSoloComplete={handleSoloComplete}
              onRestartSolo={handleRestartSolo}
            />
          </div>
        </main>

        <RulesModal gameId={gameId} open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </div>
    );
  }

  // Standalone 1v1 Duel Lobby/Staging View
  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0f172a] pb-safe">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
          <button
            type="button"
            onClick={handleExitDuel}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-extrabold text-slate-200 hover:bg-slate-700"
          >
            <ArrowRight className="h-4 w-4" />
            <span>الرئيسية</span>
          </button>

          <div className="flex items-center gap-1.5 rounded-xl bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => {
                duelClientRef.current?.destroy();
                duelClientRef.current = null;
                setDuelState(null);
                setViewMode('solo');
              }}
              className="min-h-[34px] rounded-lg px-3 text-xs font-extrabold text-slate-300 hover:text-white"
            >
              لعب سولو
            </button>
            <button
              type="button"
              onClick={() => setViewMode('duel')}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-sky-500 px-3 text-xs font-extrabold text-slate-950"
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
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/85 text-sm hover:bg-slate-700"
            >
              <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-5 sm:px-6">
        <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-7">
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

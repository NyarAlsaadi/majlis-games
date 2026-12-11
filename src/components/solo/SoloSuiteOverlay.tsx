import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, DoorOpen, PlusCircle, Swords, Trophy } from 'lucide-react';
import {
  SOLO_GAMES_META,
  type SoloGameId,
  type SoloStatsMap,
  type SudokuDifficulty
} from '../../shared/soloTypes';
import { AVATARS } from '../../shared/types';
import { DuelPeerClient, type StandaloneDuelState } from '../../network/duelPeerClient';
import { generateMatchSeed } from '../../utils/seededRandom';
import { recordSoloOutcome } from '../../utils/soloStorage';
import { soundFX } from '../../utils/sound';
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

interface SoloSuiteOverlayProps {
  initialView: 'solo' | 'duel_create' | 'duel_join';
  initialGameId: SoloGameId;
  initialDuelCode?: string;
  initialName?: string;
  initialAvatar?: string;
  stats: SoloStatsMap;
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
  onStatsUpdated,
  onExit
}: SoloSuiteOverlayProps) {
  const [viewMode, setViewMode] = useState<'solo' | 'duel'>(
    initialView === 'solo' ? 'solo' : 'duel'
  );
  const [gameId, setGameId] = useState<SoloGameId>(initialGameId);
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('medium');
  const [soloSeed, setSoloSeed] = useState<number>(() => generateMatchSeed());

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

  const activeMeta = SOLO_GAMES_META.find((g) => g.id === (duelState?.gameId ?? gameId));
  const currentStats = stats[gameId];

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

  // Active or Finished Standalone 1v1 Duel
  if (viewMode === 'duel' && duelState && (duelState.phase === 'active' || duelState.phase === 'finished')) {
    return (
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
        <DuelArenaShell
          gameId={duelState.gameId}
          matchSeed={duelState.matchSeed}
          difficulty={duelState.difficulty}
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
          onProgress={(prog) => duelClientRef.current?.reportProgress(prog)}
          onRequestRematch={() => duelClientRef.current?.requestRematch()}
          onExit={handleExitDuel}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-6 sm:px-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3">
        <button
          type="button"
          onClick={handleExitDuel}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 text-xs font-extrabold text-slate-200 hover:bg-slate-700"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة للرئيسية</span>
        </button>

        <div className="flex items-center gap-2 rounded-xl bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => {
              duelClientRef.current?.destroy();
              duelClientRef.current = null;
              setDuelState(null);
              setViewMode('solo');
            }}
            className={`min-h-[38px] rounded-lg px-3.5 text-xs font-extrabold transition-colors ${
              viewMode === 'solo'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            لعب سولو
          </button>
          <button
            type="button"
            onClick={() => setViewMode('duel')}
            className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg px-3.5 text-xs font-extrabold transition-colors ${
              viewMode === 'duel'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>تحدي ١ ضد ١</span>
          </button>
        </div>
      </div>

      {/* SOLO GAMEPLAY VIEW */}
      {viewMode === 'solo' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-800 bg-slate-900 p-5">
            <div>
              <span className="text-[11px] font-bold text-amber-400">{activeMeta?.categoryLabel}</span>
              <h1 className="text-xl font-extrabold text-white">{activeMeta?.title}</h1>
              <p className="text-xs text-slate-400">{activeMeta?.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-300">
              <div className="flex items-center gap-1.5">
                <Trophy className="h-4 w-4 text-amber-400" />
                <span>أفضل نتيجة: </span>
                <strong className="text-white tabular-nums">
                  {currentStats.bestScore.toLocaleString('en-US')}
                </strong>
              </div>
              {currentStats.duelWins > 0 && (
                <span className="text-emerald-400 tabular-nums">
                  انتصارات ١ ضد ١: {currentStats.duelWins}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
            <LazySoloGameRenderer
              key={`${gameId}-${soloSeed}-${difficulty}`}
              gameId={gameId}
              mode="solo"
              matchSeed={soloSeed}
              difficulty={difficulty}
              onSoloComplete={handleSoloComplete}
              onRestartSolo={handleRestartSolo}
            />
          </div>
        </div>
      )}

      {/* STANDALONE 1v1 DUEL STAGING / WAITING VIEW */}
      {viewMode === 'duel' && (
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
      )}
    </main>
  );
}

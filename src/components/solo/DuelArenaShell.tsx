import { useEffect, useState } from 'react';
import { AlertTriangle, HelpCircle, RotateCw, Swords, Timer, Trophy, X } from 'lucide-react';
import {
  SOLO_GAMES_META,
  type DuelPacingMode,
  type DuelProgressUpdate,
  type DuelSubmissionPayload,
  type DuelSyncSnapshot,
  type SoloGameId,
  type SudokuDifficulty
} from '../../shared/soloTypes';
import { getSoloStageTheme } from '../../shared/gameThemes';
import { useWakeLock } from '../../utils/useWakeLock';
import { RulesModal } from '../RulesModal';
import { LazySoloGameRenderer } from './LazySoloGameRenderer';

const SUDOKU_DIFF_LABELS: Record<SudokuDifficulty, string> = {
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'صعب'
};

const DUEL_MODE_SHORT_BADGE: Record<DuelPacingMode, string> = {
  INDEPENDENT: 'سباق حر',
  BUZZ_RACE: 'الجرس ⚡',
  SYNC_ROUND: 'مؤقت موحّد ⏱️'
};

interface DuelArenaShellProps {
  gameId: SoloGameId;
  duelMode?: DuelPacingMode;
  matchSeed: number;
  difficulty?: SudokuDifficulty;
  selectedCategories?: string[];
  totalRounds?: number | null;
  startedAt: number | null;
  status: 'active' | 'finished';
  myPlayerId?: string;
  myName: string;
  myAvatar: string;
  myProgress: DuelProgressUpdate;
  opponentName: string;
  opponentAvatar: string;
  opponentConnected: boolean;
  opponentProgress: DuelProgressUpdate;
  syncState?: DuelSyncSnapshot | null;
  clockOffsetMs?: number;
  winner: 'me' | 'opponent' | 'draw' | null;
  winReason: 'normal' | 'forfeit' | 'draw' | null;
  rematchRequestedByMe?: boolean;
  rematchRequestedByOpponent?: boolean;
  muted?: boolean;
  onToggleMute?: () => void;
  onProgress: (update: DuelProgressUpdate) => void;
  onDuelSubmit?: (payload: Omit<DuelSubmissionPayload, 'playerId'>) => void;
  onDuelAdvanceRound?: (roundSeq: number) => void;
  onFinishGraceNow?: () => void;
  onRequestRematch: () => void;
  onExit: () => void;
}

export function DuelArenaShell({
  gameId,
  duelMode = 'INDEPENDENT',
  matchSeed,
  difficulty = 'medium',
  selectedCategories,
  totalRounds,
  startedAt,
  status,
  myPlayerId,
  myName,
  myAvatar,
  myProgress,
  opponentName,
  opponentAvatar,
  opponentConnected,
  opponentProgress,
  syncState = null,
  clockOffsetMs = 0,
  winner,
  winReason,
  rematchRequestedByMe = false,
  rematchRequestedByOpponent = false,
  muted = false,
  onToggleMute,
  onProgress,
  onDuelSubmit,
  onDuelAdvanceRound,
  onFinishGraceNow,
  onRequestRematch,
  onExit
}: DuelArenaShellProps) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const [graceSecondsLeft, setGraceSecondsLeft] = useState<number | null>(null);
  useWakeLock(status === 'active');
  const meta = SOLO_GAMES_META.find((g) => g.id === gameId);
  const theme = getSoloStageTheme(gameId);

  const graceEndsAt = syncState?.graceEndsAt ?? null;
  useEffect(() => {
    if (status !== 'active' || !graceEndsAt) {
      setGraceSecondsLeft(null);
      return;
    }
    const update = () => {
      const left = Math.max(0, Math.ceil((graceEndsAt - (Date.now() + clockOffsetMs)) / 1000));
      setGraceSecondsLeft(left);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [clockOffsetMs, graceEndsAt, status]);

  const verdictHeading =
    winReason === 'forfeit' && winner === 'me'
      ? 'فوز بالانسحاب 🏆'
      : winner === 'me'
        ? 'أنت الفائز! 🏆'
        : winner === 'opponent'
          ? `فاز ${opponentName}!`
          : 'تعادل متكافئ 🤝';

  const graceActive =
    status === 'active' &&
    (gameId === 'wordle' || gameId === 'sudoku' || gameId === 'connections') &&
    Boolean(graceEndsAt) &&
    graceSecondsLeft !== null;

  return (
    <div
      data-testid="dedicated-game-stage"
      className={`flex h-[100dvh] flex-col overflow-hidden ${theme.stageBgClass} pb-safe`}
    >
      {/* Ultra-Slim Game Stage Header (h-12) */}
      <header className={`sticky top-0 z-30 h-12 shrink-0 border-b ${theme.headerClass}`}>
        <div className="mx-auto flex h-full max-w-4xl items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <Swords className={`h-4 w-4 shrink-0 ${theme.accentTextClass}`} />
            <h1 className="truncate text-sm font-extrabold text-white sm:text-base">
              {meta?.title}
              {gameId === 'sudoku' ? ` · ${SUDOKU_DIFF_LABELS[difficulty]}` : ''}
              {duelMode !== 'INDEPENDENT' ? ` · ${DUEL_MODE_SHORT_BADGE[duelMode]}` : ''}
            </h1>
            <span className="hidden whitespace-nowrap text-xs font-bold text-slate-400 tabular-nums sm:inline">
              · {myProgress.score.toLocaleString('en-US')} × {opponentProgress.score.toLocaleString('en-US')}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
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
              onClick={onExit}
              data-testid="stage-exit-btn"
              className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-800/85 px-2.5 text-xs font-extrabold text-slate-200 hover:border-rose-500/50 hover:text-rose-200"
            >
              <span>خروج</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 min-h-0 flex-col gap-2.5 overflow-y-auto px-3 py-2.5 sm:px-5 sm:py-4">
        {/* Clean Live Comparison Strip */}
        <div className="grid shrink-0 grid-cols-2 gap-2.5">
          <div className="flex items-center justify-between rounded-2xl border border-amber-500/30 bg-slate-900/90 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-lg">{myAvatar}</span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-amber-300">{myName}</p>
                <p className="truncate text-xs font-medium text-slate-400">
                  {myProgress.stageLabel}
                </p>
              </div>
            </div>
            <span className="text-base font-black text-white tabular-nums">
              {myProgress.score.toLocaleString('en-US')}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/90 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-lg">{opponentAvatar}</span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-sky-300">{opponentName}</p>
                <p className="truncate text-xs font-medium text-slate-400">
                  {opponentProgress.stageLabel}
                </p>
              </div>
            </div>
            <span className="text-base font-black text-white tabular-nums">
              {opponentProgress.score.toLocaleString('en-US')}
            </span>
          </div>
        </div>

        {/* Wordle 30s / Sudoku 60s Finish Grace Window Banner */}
        {graceActive && (
          <div
            role="status"
            data-testid="duel-grace-banner"
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-extrabold text-amber-200"
          >
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4 shrink-0 text-amber-300" />
              <span className="tabular-nums">
                {myProgress.finished
                  ? `أتممت دورك! متبقٍ ${graceSecondsLeft} ث لإكمال ${opponentName}`
                  : gameId === 'wordle'
                    ? `الفرصة الأخيرة! حلّها ${opponentName} — معك ${graceSecondsLeft} ثانية لتكمل`
                    : gameId === 'connections'
                      ? `أكملها ${opponentName}! معك ${graceSecondsLeft} ثانية لتُكمل`
                      : `الفرصة الأخيرة! ختمها ${opponentName} — معك ${graceSecondsLeft} ثانية تُكمل`}
              </span>
            </div>
            {!myProgress.finished && onFinishGraceNow && (
              <button
                type="button"
                onClick={onFinishGraceNow}
                data-testid="duel-grace-finish-now-btn"
                className="min-h-[30px] shrink-0 whitespace-nowrap rounded-lg border border-amber-400/60 bg-slate-950/90 px-2.5 text-[11px] font-extrabold text-amber-200 hover:bg-amber-500 hover:text-slate-950"
              >
                عرض النتيجة الآن
              </button>
            )}
          </div>
        )}

        {/* Disconnect Grace Countdown Warning */}
        {!opponentConnected && status === 'active' && (
          <div
            role="status"
            className="flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-extrabold text-amber-200"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>انقطع اتصال خصمك — سيتم احتساب فوز بالانسحاب تلقائياً إذا لم يعد خلال ٤٥ ثانية</span>
          </div>
        )}

        {/* Finished Duel Verdict Banner (Connections & Spelling Bee render their own full reveal cards below) */}
        {status === 'finished' && gameId !== 'connections' && gameId !== 'spelling_bee' && (
          <div
            data-testid="duel-verdict-card"
            className={`animate-pop-in my-auto rounded-2xl border p-6 text-center ${
              winner === 'me'
                ? 'border-emerald-400/60 bg-emerald-500/15'
                : winner === 'opponent'
                  ? 'border-rose-400/60 bg-rose-500/15'
                  : 'border-amber-400/60 bg-amber-500/15'
            }`}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950/70 text-amber-400">
              <Trophy className="h-6 w-6" />
            </div>
            <h3 className="text-2xl font-black text-white">{verdictHeading}</h3>
            <p className="mt-1.5 text-sm font-medium text-slate-200">
              {winReason === 'forfeit'
                ? 'غادر الخصم أو انقطع اتصاله عن التحدي.'
                : `${myProgress.detailText || myProgress.stageLabel} · خصمك: ${
                    opponentProgress.detailText || opponentProgress.stageLabel
                  }`}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={rematchRequestedByMe && !rematchRequestedByOpponent}
                onClick={onRequestRematch}
                className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-5 py-3.5 text-base font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60"
              >
                <RotateCw className="h-4 w-4" />
                <span>
                  {rematchRequestedByOpponent && !rematchRequestedByMe
                    ? 'قبول إعادة التحدي 🔁'
                    : rematchRequestedByMe && !rematchRequestedByOpponent
                      ? 'بانتظار موافقة الخصم...'
                      : 'إعادة التحدي 🔁'}
                </span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900 px-5 py-3.5 text-base font-bold text-slate-200 hover:bg-slate-800"
              >
                <span>إنهاء والعودة</span>
              </button>
            </div>
          </div>
        )}

        {/* Waiting Notice when I finished first (hidden if graceActive banner already explains it) */}
        {status === 'active' && myProgress.finished && !graceActive && (
          <div className="shrink-0 rounded-2xl border border-sky-500/40 bg-sky-500/15 px-4 py-2.5 text-center text-xs font-extrabold text-sky-200">
            أتممت دورك! بانتظار إكمال خصمك لحسم النتيجة النهائية...
          </div>
        )}

        {/* Pure Gameplay Board (Connections & Spelling Bee stay mounted on finish for full reveal & tiebreaker) */}
        {(status === 'active' ||
          (status === 'finished' && (gameId === 'connections' || gameId === 'spelling_bee'))) && (
          <div className="flex flex-1 min-h-0 flex-col justify-between">
            <LazySoloGameRenderer
              key={`${gameId}-${duelMode}-${matchSeed}-${difficulty}-${totalRounds ?? 'def'}-${(selectedCategories ?? []).join(',')}`}
              gameId={gameId}
              mode="duel"
              matchSeed={matchSeed}
              difficulty={difficulty}
              selectedCategories={selectedCategories}
              totalRounds={totalRounds}
              duelStartedAt={startedAt}
              duelMode={duelMode}
              myPlayerId={myPlayerId}
              duelSyncState={syncState}
              clockOffsetMs={clockOffsetMs}
              duelRivalFinished={opponentProgress.finished}
              duelFinished={status === 'finished'}
              duelWinner={winner}
              duelWinReason={winReason}
              opponentName={opponentName}
              opponentAvatar={opponentAvatar}
              opponentProgress={opponentProgress}
              opponentConnected={opponentConnected}
              rematchRequestedByMe={rematchRequestedByMe}
              rematchRequestedByOpponent={rematchRequestedByOpponent}
              onDuelSubmit={onDuelSubmit}
              onDuelAdvanceRound={onDuelAdvanceRound}
              onProgress={onProgress}
              onRequestRematch={onRequestRematch}
              onExit={onExit}
            />
          </div>
        )}
      </main>

      <RulesModal gameId={gameId} open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}

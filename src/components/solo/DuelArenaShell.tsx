import { useState } from 'react';
import { AlertTriangle, HelpCircle, RotateCw, Swords, Trophy, X } from 'lucide-react';
import {
  SOLO_GAMES_META,
  type DuelProgressUpdate,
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

interface DuelArenaShellProps {
  gameId: SoloGameId;
  matchSeed: number;
  difficulty?: SudokuDifficulty;
  selectedCategories?: string[];
  totalRounds?: number | null;
  startedAt: number | null;
  status: 'active' | 'finished';
  myName: string;
  myAvatar: string;
  myProgress: DuelProgressUpdate;
  opponentName: string;
  opponentAvatar: string;
  opponentConnected: boolean;
  opponentProgress: DuelProgressUpdate;
  winner: 'me' | 'opponent' | 'draw' | null;
  winReason: 'normal' | 'forfeit' | 'draw' | null;
  rematchRequestedByMe?: boolean;
  rematchRequestedByOpponent?: boolean;
  muted?: boolean;
  onToggleMute?: () => void;
  onProgress: (update: DuelProgressUpdate) => void;
  onRequestRematch: () => void;
  onExit: () => void;
}

export function DuelArenaShell({
  gameId,
  matchSeed,
  difficulty = 'medium',
  selectedCategories,
  totalRounds,
  startedAt,
  status,
  myName,
  myAvatar,
  myProgress,
  opponentName,
  opponentAvatar,
  opponentConnected,
  opponentProgress,
  winner,
  winReason,
  rematchRequestedByMe = false,
  rematchRequestedByOpponent = false,
  muted = false,
  onToggleMute,
  onProgress,
  onRequestRematch,
  onExit
}: DuelArenaShellProps) {
  const [rulesOpen, setRulesOpen] = useState(false);
  useWakeLock(status === 'active');
  const meta = SOLO_GAMES_META.find((g) => g.id === gameId);
  const theme = getSoloStageTheme(gameId);

  const verdictHeading =
    winReason === 'forfeit' && winner === 'me'
      ? 'فوز بالانسحاب 🏆'
      : winner === 'me'
        ? 'أنت الفائز! 🏆'
        : winner === 'opponent'
          ? `فاز ${opponentName}!`
          : 'تعادل متكافئ 🤝';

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

      <main className="mx-auto flex w-full max-w-2xl flex-1 min-h-0 flex-col gap-3 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4">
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

        {/* Finished Duel Verdict Banner */}
        {status === 'finished' && (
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

        {/* Waiting Notice when I finished first */}
        {status === 'active' && myProgress.finished && (
          <div className="shrink-0 rounded-2xl border border-sky-500/40 bg-sky-500/15 px-4 py-2.5 text-center text-xs font-extrabold text-sky-200">
            أتممت دورك! بانتظار إكمال خصمك لحسم النتيجة النهائية...
          </div>
        )}

        {/* Pure Gameplay Board */}
        {status === 'active' && (
          <div className="flex flex-1 min-h-0 flex-col justify-between">
            <LazySoloGameRenderer
              key={`${gameId}-${matchSeed}-${difficulty}-${totalRounds ?? 'def'}-${(selectedCategories ?? []).join(',')}`}
              gameId={gameId}
              mode="duel"
              matchSeed={matchSeed}
              difficulty={difficulty}
              selectedCategories={selectedCategories}
              totalRounds={totalRounds}
              duelStartedAt={startedAt}
              onProgress={onProgress}
            />
          </div>
        )}
      </main>

      <RulesModal gameId={gameId} open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}

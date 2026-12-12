import { useState } from 'react';
import { AlertTriangle, HelpCircle, RotateCw, Swords, Trophy, X } from 'lucide-react';
import {
  SOLO_GAMES_META,
  type DuelProgressUpdate,
  type SoloGameId,
  type SudokuDifficulty
} from '../../shared/soloTypes';
import { getSoloStageTheme } from '../../shared/gameThemes';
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
    <div className={`flex min-h-[100dvh] flex-col ${theme.stageBgClass} pb-safe`}>
      {/* Slim Game Stage Header */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-md ${theme.headerClass}`}>
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Swords className={`h-4 w-4 shrink-0 ${theme.accentTextClass}`} />
            <h1 className="truncate text-sm font-extrabold text-white sm:text-base">
              {meta?.title}
              {gameId === 'sudoku' ? ` (${SUDOKU_DIFF_LABELS[difficulty]})` : ''}
            </h1>
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              data-testid="rules-btn"
              aria-label="ملخص قوانين اللعبة"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/90 text-xs font-extrabold text-amber-300 hover:border-amber-400"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="hidden text-xs font-extrabold text-slate-300 tabular-nums sm:inline">
              {myProgress.score.toLocaleString('en-US')} × {opponentProgress.score.toLocaleString('en-US')}
            </span>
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
              onClick={onExit}
              data-testid="stage-exit-btn"
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/90 px-2.5 text-xs font-extrabold text-slate-200 hover:border-rose-500/50 hover:text-rose-200"
            >
              <span>خروج</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between gap-3 px-3 py-3 sm:px-6 sm:py-5">
        {/* Spoiler-Free Live Comparison Strip */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-800/90 bg-slate-950/90 p-2.5">
          <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-slate-900 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-lg">{myAvatar}</span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-amber-300">أنت ({myName})</p>
                <p className="truncate text-[11px] font-semibold text-slate-300">
                  {myProgress.stageLabel}
                </p>
              </div>
            </div>
            <span className="text-base font-black text-white tabular-nums">
              {myProgress.score.toLocaleString('en-US')}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-lg">{opponentAvatar}</span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-sky-300">
                  خصمك ({opponentName})
                </p>
                <p className="truncate text-[11px] font-semibold text-slate-300">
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
            className="flex items-center justify-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-extrabold text-amber-200"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>انقطع اتصال خصمك — سيتم احتساب فوز بالانسحاب تلقائياً إذا لم يعد خلال ١٠ ثوانٍ</span>
          </div>
        )}

        {/* Finished Duel Verdict Banner */}
        {status === 'finished' && (
          <div
            data-testid="duel-verdict-card"
            className={`animate-pop-in my-auto rounded-3xl border-2 p-5 text-center ${
              winner === 'me'
                ? 'border-emerald-400/70 bg-emerald-500/15'
                : winner === 'opponent'
                  ? 'border-rose-400/60 bg-rose-500/15'
                  : 'border-amber-400/60 bg-amber-500/15'
            }`}
          >
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950/70 text-amber-400">
              <Trophy className="h-6 w-6" />
            </div>
            <h3 className="text-2xl font-black text-white">{verdictHeading}</h3>
            <p className="mt-1 text-xs font-bold text-slate-200">
              {winReason === 'forfeit'
                ? 'غادر الخصم أو انقطع اتصاله عن التحدي.'
                : `${myProgress.detailText || myProgress.stageLabel} · خصمك: ${
                    opponentProgress.detailText || opponentProgress.stageLabel
                  }`}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={rematchRequestedByMe && !rematchRequestedByOpponent}
                onClick={onRequestRematch}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-amber-500 px-5 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60"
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
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900 px-5 text-sm font-extrabold text-slate-200 hover:bg-slate-800"
              >
                <span>إنهاء والعودة</span>
              </button>
            </div>
          </div>
        )}

        {/* Waiting Notice when I finished first */}
        {status === 'active' && myProgress.finished && (
          <div className="rounded-2xl border border-sky-500/40 bg-sky-500/15 px-4 py-2.5 text-center text-xs font-extrabold text-sky-200">
            أتممت دورك! بانتظار إكمال خصمك لحسم النتيجة النهائية...
          </div>
        )}

        {/* Game Board */}
        {status === 'active' && (
          <div className={`flex-1 rounded-3xl border p-3.5 sm:p-6 ${theme.frameClass}`}>
            <LazySoloGameRenderer
              key={`${gameId}-${matchSeed}-${difficulty}-${(selectedCategories ?? []).join(',')}`}
              gameId={gameId}
              mode="duel"
              matchSeed={matchSeed}
              difficulty={difficulty}
              selectedCategories={selectedCategories}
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

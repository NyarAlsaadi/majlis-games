import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bomb,
  Check,
  Clock,
  Crown,
  Grid2x2,
  History,
  Lock,
  Play,
  RotateCcw,
  Send,
  Shuffle,
  SkipForward,
  Sparkles,
  Unlock,
  Users
} from 'lucide-react';
import type {
  CodenamesBoardSize,
  CodenamesCardColor,
  CodenamesClientState,
  CodenamesDifficultySetting,
  CodenamesEffectiveDifficulty,
  RoomClientSnapshot
} from '../../shared/types';
import { validateCodenamesClue } from '../../engine/gameLogic';
import { OfficialStamp } from '../OfficialStamp';
import { parseNormalizedNumber } from '../../utils/digits';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: CodenamesClientState;
  onSetConfig: (config: {
    boardSize?: CodenamesBoardSize;
    difficultySetting?: CodenamesDifficultySetting;
    timerEnabled?: boolean;
  }) => void;
  onResetDifficultyCounter: () => void;
  onShuffleTeams: () => void;
  onSwapSpymasters: () => void;
  onStartRound: () => void;
  onSubmitClue: (word: string, number: number) => Promise<{ ok: boolean; error?: string }>;
  onToggleSelect: (index: number) => void;
  onConfirmReveal: (index: number) => void;
  onEndTurn: () => Promise<{ ok: boolean; error?: string }>;
  onNextPhase: () => void;
}

const DIFFICULTY_LABELS: Record<CodenamesEffectiveDifficulty, string> = {
  EASY: 'سهل',
  MEDIUM: 'متوسط',
  HARD: 'صعب'
};

const SETTING_OPTIONS: Array<{
  id: CodenamesDifficultySetting;
  label: string;
  hint: string;
}> = [
  { id: 'AUTO', label: 'تلقائي متصاعد', hint: '١ سهل · ٢-٣ متوسط · ٤+ صعب' },
  { id: 'EASY', label: 'سهل', hint: 'ترابط واضح + ٩٠/٦٠ ث' },
  { id: 'MEDIUM', label: 'متوسط', hint: 'توازن ذكي + ٧٥/٥٠ ث' },
  { id: 'HARD', label: 'صعب', hint: 'فخاخ وقاتل مترابط + ٦٠/٤٠ ث' }
];

function getDifficultyTimersLabel(diff: CodenamesEffectiveDifficulty): string {
  if (diff === 'EASY') return '٩٠ ث للقائد / ٦٠ ث للتخمين';
  if (diff === 'MEDIUM') return '٧٥ ث للقائد / ٥٠ ث للتخمين';
  return '٦٠ ث للقائد / ٤٠ ث للتخمين';
}

function getUnrevealedFaceStyle(
  color: CodenamesCardColor | undefined,
  showSpymasterColors: boolean,
  isSelectedByMe: boolean
): string {
  if (showSpymasterColors && color) {
    // Low-glare OLED dark frames so neighboring phones cannot read screen glare
    if (color === 'red') {
      return 'border-rose-500/55 bg-[#150C10] text-rose-50';
    }
    if (color === 'blue') {
      return 'border-sky-500/55 bg-[#0B131E] text-sky-50';
    }
    if (color === 'bomb') {
      return 'border-amber-400/75 bg-[#160D11] text-rose-200';
    }
    // White/neutral on spymaster key: muted warm stone, zero bright glow
    return 'border-[#D5CCB9]/45 bg-[#1B1A16] text-[#ECE4D4]';
  }

  if (isSelectedByMe) {
    return 'border-amber-400 bg-[#181D29] text-white ring-1 ring-amber-400/50';
  }

  // Strictly uniform dark obsidian for Operatives (Same-Room Majlis Stealth)
  return 'border-slate-800/95 bg-[#0B0E14] text-slate-100 hover:border-slate-600';
}

function getRevealedFaceStyle(color: CodenamesCardColor | undefined): string {
  if (color === 'red') {
    return 'bg-none border-rose-400/85 bg-gradient-to-br from-rose-600 to-rose-700 text-white';
  }
  if (color === 'blue') {
    return 'bg-none border-sky-400/85 bg-gradient-to-br from-sky-500 to-sky-700 text-white';
  }
  if (color === 'bomb') {
    return 'bg-none border-rose-500 bg-[#07080C] text-rose-300';
  }
  // White neutral card revealed on public board: faded warm ivory/stone
  return 'bg-none border-[#C6BEB0] bg-[#DDD5C7] text-[#1D1B17]';
}

export function CodenamesGame({
  room,
  state,
  onSetConfig,
  onResetDifficultyCounter,
  onShuffleTeams,
  onSwapSpymasters,
  onStartRound,
  onSubmitClue,
  onToggleSelect,
  onConfirmReveal,
  onEndTurn,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState('2');
  const [clueError, setClueError] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mapShielded, setMapShielded] = useState(false);
  const [clueHistoryOpen, setClueHistoryOpen] = useState(false);
  const prevTimeoutStampRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    setMapShielded(false);
    setClueHistoryOpen(false);
  }, [room.currentRound]);

  useEffect(() => {
    setClueError(null);
    setSubmitting(false);
    setFocusedIndex(null);
    if (state.phase === 'clue') {
      setClueWord('');
      setClueCount('2');
    }
  }, [state.phase, state.activeTeam, room.currentRound, state.guessesMadeThisTurn]);

  useEffect(() => {
    const stamp = state.timeoutStampLabel;
    if (stamp && stamp !== prevTimeoutStampRef.current) {
      soundFX.playAlert();
      triggerHaptic(60);
    }
    prevTimeoutStampRef.current = stamp;
  }, [state.timeoutStampLabel]);

  const redTeam = room.players.filter((p) => state.teams[p.id] === 'red');
  const blueTeam = room.players.filter((p) => state.teams[p.id] === 'blue');
  const avatarById = useMemo(
    () => new Map(room.players.map((p) => [p.id, p.avatar])),
    [room.players]
  );

  const isMyTeamsTurn = state.myTeam === state.activeTeam;
  const isActiveSpymaster =
    (state.activeTeam === 'red' && room.myPlayerId === state.redSpymasterId) ||
    (state.activeTeam === 'blue' && room.myPlayerId === state.blueSpymasterId);
  const canOperateNow = state.phase === 'guess' && isMyTeamsTurn && !state.isSpymaster;

  if (state.phase === 'setup') {
    const totalCards = state.boardSize === '5x6' ? 30 : 25;
    const neutralCards = state.boardSize === '5x6' ? 12 : 7;

    return (
      <div className="majlis-card majlis-accent-teams mx-auto max-w-2xl space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-white">إعداد وتشكيل فك الشفرة</h2>
            <p className="mt-1 text-xs font-bold text-slate-400 sm:text-sm">
              قائدان يريان الخريطة السرية، والعملاء يخمنون قبل نفاد الوقت.
            </p>
          </div>
          {isHost && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFX.playTick();
                  onShuffleTeams();
                }}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-xs font-extrabold text-slate-200 hover:border-amber-400"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>تبديل الفرق 🔄</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playTick();
                  onSwapSpymasters();
                }}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-xs font-extrabold text-amber-300 hover:border-amber-400"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>تبديل القادة 👑</span>
              </button>
            </div>
          )}
        </div>

        {/* Board Size + Difficulty + Timer Controls */}
        <div className="space-y-3 rounded-2xl border border-slate-800/90 bg-slate-950/70 p-3.5 sm:p-4">
          {/* Board Size */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-extrabold text-slate-300">
              <span className="flex items-center gap-1.5">
                <Grid2x2 className="h-3.5 w-3.5 text-sky-400" />
                حجم اللوحة
              </span>
              <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                {totalCards} بطاقة · {neutralCards} محايدة
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    id: '5x5',
                    title: 'كلاسيكي 5×5',
                    sub: '25 بطاقة · 7 محايدة بيضاء'
                  },
                  {
                    id: '5x6',
                    title: 'موسّع 5×6',
                    sub: '30 بطاقة · 12 محايدة بيضاء'
                  }
                ] as const
              ).map((preset) => {
                const active = state.boardSize === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!isHost}
                    data-testid={`codenames-size-${preset.id}`}
                    onClick={() => {
                      soundFX.playTick();
                      onSetConfig({ boardSize: preset.id });
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-right transition-colors ${
                      active
                        ? 'border-amber-400/80 bg-amber-500/15 text-white'
                        : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                    } ${!isHost ? 'cursor-default opacity-85' : ''}`}
                  >
                    <p className="text-xs font-extrabold sm:text-sm">{preset.title}</p>
                    <p className="mt-0.5 text-[11px] font-bold text-slate-400">{preset.sub}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty Preset */}
          <div className="space-y-1.5 border-t border-slate-800/80 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-300">
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                مستوى الترابط والصعوبة
              </span>
              <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                الحالي: {DIFFICULTY_LABELS[state.effectiveDifficulty]}
                {state.difficultySetting === 'AUTO'
                  ? ` (المباراة ${state.codenamesMatchesPlayed + 1})`
                  : ''}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SETTING_OPTIONS.map((opt) => {
                const active = state.difficultySetting === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!isHost}
                    data-testid={`codenames-diff-${opt.id.toLowerCase()}`}
                    onClick={() => {
                      soundFX.playTick();
                      onSetConfig({ difficultySetting: opt.id });
                    }}
                    className={`rounded-xl border px-2.5 py-2 text-right transition-colors ${
                      active
                        ? 'border-amber-400/80 bg-amber-500/15 text-white'
                        : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                    } ${!isHost ? 'cursor-default opacity-85' : ''}`}
                  >
                    <p className="text-xs font-extrabold">{opt.label}</p>
                    <p className="mt-0.5 text-[10px] font-bold leading-tight text-slate-400">
                      {opt.hint}
                    </p>
                  </button>
                );
              })}
            </div>
            {isHost && state.codenamesMatchesPlayed > 0 && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  data-testid="codenames-reset-diff-btn"
                  onClick={() => {
                    soundFX.playTick();
                    onResetDifficultyCounter();
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 text-[11px] font-extrabold text-slate-300 hover:border-amber-400 hover:text-amber-200"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>تصفير عدّاد الصعوبة ({state.codenamesMatchesPlayed})</span>
                </button>
              </div>
            )}
          </div>

          {/* Timer Toggle */}
          <div className="space-y-1.5 border-t border-slate-800/80 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-300">
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-emerald-400" />
                نظام المؤقت
              </span>
              <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                {state.timerEnabled
                  ? getDifficultyTimersLabel(state.effectiveDifficulty)
                  : 'مؤقت معطّل'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!isHost}
                data-testid="codenames-timer-auto"
                onClick={() => {
                  soundFX.playTick();
                  onSetConfig({ timerEnabled: true });
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
                  state.timerEnabled
                    ? 'border-emerald-400/75 bg-emerald-500/15 text-emerald-100'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400'
                } ${!isHost ? 'cursor-default opacity-85' : ''}`}
              >
                مؤقت تلقائي حسب المستوى
              </button>
              <button
                type="button"
                disabled={!isHost}
                data-testid="codenames-timer-off"
                onClick={() => {
                  soundFX.playTick();
                  onSetConfig({ timerEnabled: false });
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
                  !state.timerEnabled
                    ? 'border-amber-400/75 bg-amber-500/15 text-amber-100'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400'
                } ${!isHost ? 'cursor-default opacity-85' : ''}`}
              >
                بدون مؤقت
              </button>
            </div>
          </div>
        </div>

        {/* Red & Blue Team Rosters */}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="rounded-xl border border-rose-500/20 bg-slate-950/65 p-3.5">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-extrabold text-rose-400 sm:text-base">
              <Users className="h-4 w-4" />
              <span>الفريق الأحمر 🔴 ({redTeam.length})</span>
            </h3>
            <ul className="space-y-1.5">
              {redTeam.map((p) => {
                const isSpy = p.id === state.redSpymasterId;
                return (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-xl bg-slate-900/90 px-3 py-2 text-sm font-bold text-white"
                  >
                    <span className="truncate">
                      {p.avatar} {p.name}
                    </span>
                    {isSpy && (
                      <span className="shrink-0 whitespace-nowrap text-xs font-extrabold text-rose-300">
                        القائد 👑
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-xl border border-sky-500/20 bg-slate-950/65 p-3.5">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-extrabold text-sky-400 sm:text-base">
              <Users className="h-4 w-4" />
              <span>الفريق الأزرق 🔵 ({blueTeam.length})</span>
            </h3>
            <ul className="space-y-1.5">
              {blueTeam.map((p) => {
                const isSpy = p.id === state.blueSpymasterId;
                return (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-xl bg-slate-900/90 px-3 py-2 text-sm font-bold text-white"
                  >
                    <span className="truncate">
                      {p.avatar} {p.name}
                    </span>
                    {isSpy && (
                      <span className="shrink-0 whitespace-nowrap text-xs font-extrabold text-sky-300">
                        القائد 👑
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {isHost ? (
          <button
            type="button"
            data-testid="codenames-start-round-btn"
            onClick={() => {
              soundFX.playReveal();
              triggerHaptic(35);
              onStartRound();
            }}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>ابدأ اللعب الآن 🚀</span>
          </button>
        ) : (
          <p className="text-center text-sm font-bold text-slate-400">
            يرتب الهوست الفريقين وإعدادات اللوحة الآن...
          </p>
        )}
      </div>
    );
  }

  const handleClueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !isActiveSpymaster || state.phase !== 'clue') return;
    const parsedNum = parseNormalizedNumber(clueCount);
    const numValue = parsedNum === null ? -1 : parsedNum;

    // Instant local validation using normalized Arabic check before sending
    const localCheck = validateCodenamesClue(clueWord, numValue, state.board);
    if (!localCheck.ok) {
      setClueError(localCheck.error || 'تلميح غير صالح');
      soundFX.playAlert();
      triggerHaptic(45);
      return;
    }

    setClueError(null);
    setSubmitting(true);
    const res = await onSubmitClue(clueWord.trim(), numValue);
    setSubmitting(false);
    if (!res.ok) {
      setClueError(res.error || 'تلميح غير صالح');
      soundFX.playAlert();
    } else {
      soundFX.playSuccess();
      triggerHaptic(35);
    }
  };

  const activeTeamName = state.activeTeam === 'red' ? 'الفريق الأحمر 🔴' : 'الفريق الأزرق 🔵';
  const focusedTile =
    focusedIndex !== null && state.board[focusedIndex] && !state.board[focusedIndex].revealed
      ? state.board[focusedIndex]
      : null;
  const remainingGuesses =
    state.activeClue?.number === 0
      ? null
      : Math.max(0, state.guessesAllowedThisTurn - state.guessesMadeThisTurn);
  const diffModeSummary =
    state.difficultySetting === 'AUTO'
      ? `تلقائي (${DIFFICULTY_LABELS[state.effectiveDifficulty]})`
      : DIFFICULTY_LABELS[state.effectiveDifficulty];

  return (
    <div className="space-y-3 overflow-x-hidden">
      {/* Compact Scoreboard + Role Header */}
      <div className="majlis-card majlis-accent-teams p-3.5 sm:p-4">
        <div className="grid grid-cols-3 items-center gap-2 text-center tabular-nums">
          <div className="rounded-xl bg-slate-950/75 px-2 py-2.5">
            <p className="text-[11px] font-bold text-rose-400">الأحمر 🔴</p>
            <p className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
              {state.redRemaining}
            </p>
          </div>
          <div className="rounded-xl bg-slate-950/75 px-2 py-2.5">
            <p className="text-[11px] font-bold text-slate-400">الدور الآن</p>
            <p className="mt-0.5 truncate text-xs font-extrabold text-amber-300 sm:text-sm">
              {activeTeamName}
            </p>
          </div>
          <div className="rounded-xl bg-slate-950/75 px-2 py-2.5">
            <p className="text-[11px] font-bold text-sky-400">الأزرق 🔵</p>
            <p className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
              {state.blueRemaining}
            </p>
          </div>
        </div>

        {/* Unboxed typographic status row (Zero-Pill) */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-400 sm:text-xs">
          <p className="min-w-0 truncate">
            فريقك: {state.myTeam === 'red' ? 'الأحمر 🔴' : 'الأزرق 🔵'} ·{' '}
            <span className="text-slate-200">
              {state.isSpymaster ? 'القائد (خريطة سريّة 👑)' : 'عميل ميدان 🕵️'}
            </span>
          </p>
          <p className="shrink-0 tabular-nums text-slate-400">
            {state.boardSize === '5x6' ? '5×6' : '5×5'} · {diffModeSummary} · محايدة:{' '}
            <span className="text-[#E6DEC8]">{state.neutralRemaining}</span>
          </p>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
          {state.clueHistory && state.clueHistory.length > 0 && (
            <button
              type="button"
              onClick={() => setClueHistoryOpen((prev) => !prev)}
              data-testid="codenames-clue-log-btn"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 text-xs font-extrabold text-slate-200 hover:border-amber-400"
            >
              <History className="h-3.5 w-3.5 text-amber-400" />
              <span>سجل التلميحات ({state.clueHistory.length})</span>
            </button>
          )}
          {state.isSpymaster && state.phase !== 'round_result' && (
            <button
              type="button"
              onClick={() => setMapShielded((prev) => !prev)}
              data-testid="codenames-shield-btn"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 text-xs font-extrabold text-amber-300 hover:border-amber-400"
            >
              {mapShielded ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>{mapShielded ? 'إظهار الخريطة السرية' : '🔒 إخفاء الخريطة'}</span>
            </button>
          )}
        </div>

        {clueHistoryOpen && state.clueHistory && state.clueHistory.length > 0 && (
          <div className="mt-3 space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <p className="text-xs font-extrabold text-amber-300">سجل التلميحات السابقة:</p>
            <div className="flex flex-wrap gap-2">
              {state.clueHistory.map((item, idx) => (
                <span
                  key={`${item.word}_${idx}`}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums ${
                    item.team === 'red'
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                      : 'border-sky-500/40 bg-sky-500/10 text-sky-200'
                  }`}
                >
                  {item.team === 'red' ? '🔴' : '🔵'} {item.word} ·{' '}
                  {item.number === 0 ? '∞' : item.number} ({item.authorName})
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Timeout OfficialStamp + Turn Notice */}
      {(state.timeoutStampLabel || state.turnNotice) && (
        <div
          role="status"
          className="animate-pop-in flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-center"
        >
          {state.timeoutStampLabel && (
            <OfficialStamp label={state.timeoutStampLabel} variant="crimson" />
          )}
          {state.turnNotice && (
            <p className="text-xs font-extrabold text-amber-300 sm:text-sm">{state.turnNotice}</p>
          )}
        </div>
      )}

      {/* Clue Input for Active Spymaster OR Thinking Status */}
      {state.phase === 'clue' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
          {isActiveSpymaster ? (
            <form onSubmit={handleClueSubmit} className="space-y-3">
              <p className="text-xs font-extrabold text-white sm:text-sm">
                أعطِ فريقك تلميحاً من كلمة واحدة + عدد البطاقات المرتبطة (٠ = ∞ مفتوح):
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={clueWord}
                  maxLength={28}
                  data-testid="codenames-clue-input"
                  onChange={(e) => {
                    setClueWord(e.target.value);
                    if (clueError) setClueError(null);
                  }}
                  placeholder="كلمة التلميح (بدون مسافات)..."
                  className="min-h-[46px] flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-base font-bold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  required
                />
                <div className="flex items-center gap-2">
                  <select
                    aria-label="عدد الكلمات المرتبطة"
                    data-testid="codenames-clue-count"
                    value={clueCount}
                    onChange={(e) => setClueCount(e.target.value)}
                    className="min-h-[46px] w-28 rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-center text-sm font-extrabold text-amber-300 tabular-nums"
                  >
                    <option value="0">٠ (∞ مفتوح)</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <option key={n} value={String(n)}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    data-testid="codenames-clue-submit"
                    disabled={submitting || !clueWord.trim()}
                    className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-5 text-sm font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50 sm:flex-none"
                  >
                    <Send className="h-4 w-4" />
                    <span>إرسال</span>
                  </button>
                </div>
              </div>
              {clueError && (
                <div
                  role="alert"
                  data-testid="codenames-clue-error"
                  className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 sm:text-sm"
                >
                  {clueError}
                </div>
              )}
            </form>
          ) : (
            <p className="text-center text-sm font-bold text-slate-300">
              يفكر قائد <strong className="text-white">{activeTeamName}</strong> الآن في تلميح ذكي...
            </p>
          )}
        </div>
      )}

      {/* Active Clue + N+1 Remaining Guesses + End Turn */}
      {state.phase === 'guess' && state.activeClue && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-400 tabular-nums">
              تلميح {state.activeClue.authorName} ·{' '}
              <span className="text-amber-300">
                {remainingGuesses === null
                  ? `متبقي: مفتوح ∞ (استُخدم ${state.guessesMadeThisTurn})`
                  : `متبقي: ${remainingGuesses} تخمينات`}
              </span>
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-white sm:text-2xl tabular-nums">
              &quot;{state.activeClue.word}&quot; ·{' '}
              {state.activeClue.number === 0 ? '∞' : state.activeClue.number}
              {state.activeClue.number > 0 && (
                <span className="mr-2 text-xs font-bold text-slate-400">
                  (+١ بونص)
                </span>
              )}
            </p>
          </div>
          {canOperateNow && state.guessesMadeThisTurn >= 1 && (
            <button
              type="button"
              data-testid="codenames-end-turn-btn"
              onClick={async () => {
                soundFX.playTick();
                await onEndTurn();
              }}
              className="flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-400/45 bg-slate-950/85 px-3.5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/15"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>اكتفينا • أنهِ الدور ✋</span>
            </button>
          )}
        </div>
      )}

      {state.phase === 'round_result' && state.roundResult && (
        <div className="animate-pop-in space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 text-center sm:p-5">
          <div>
            <h2 className="text-xl font-extrabold text-white sm:text-2xl">
              {state.roundResult.winnerTeam === 'red'
                ? 'فاز الفريق الأحمر 🔴!'
                : 'فاز الفريق الأزرق 🔵!'}
            </h2>
            <p className="mt-1 text-xs font-bold text-slate-300 sm:text-sm">
              {state.roundResult.reason === 'bomb'
                ? 'لمس الفريق المنافس البطاقة القاتلة 💣 — فوز فوري!'
                : 'اكتمل كشف جميع كلمات الفريق الفائز بنجاح!'}
            </p>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={onNextPhase}
              className="flex min-h-[48px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
            >
              {room.totalRounds !== null && room.currentRound >= room.totalRounds
                ? 'عرض النتائج النهائية 🏆'
                : 'الجولة التالية ➡️'}
            </button>
          )}
        </div>
      )}

      {/* 2-Step Confirm Bar for Operatives */}
      {canOperateNow && focusedTile && (
        <div className="animate-pop-in flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/60 bg-slate-900/95 px-4 py-2.5">
          <span className="text-sm font-extrabold text-white">
            البطاقة المحددة: <span className="text-amber-300">{focusedTile.word}</span>
          </span>
          <button
            type="button"
            data-testid="codenames-confirm-reveal-btn"
            onClick={() => {
              soundFX.playTick();
              triggerHaptic(35);
              onConfirmReveal(focusedTile.index);
              setFocusedIndex(null);
            }}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            <Check className="h-4 w-4" />
            <span>تأكيد الكشف ✅</span>
          </button>
        </div>
      )}

      {/* 5-Column iPhone-First Responsive Word Grid (5x5 or 5x6) */}
      <div
        data-testid="codenames-board-grid"
        className="grid w-full grid-cols-5 gap-1.5 sm:gap-2"
      >
        {state.board.map((tile) => {
          const selectedByMe = tile.selectedByIds.includes(room.myPlayerId);
          const isMatchOver = state.phase === 'round_result';
          const isFlipped = tile.revealed || isMatchOver;
          const showSpymasterColors = state.isSpymaster && !mapShielded && !isMatchOver;
          const unrevealedStyle = getUnrevealedFaceStyle(
            tile.color,
            showSpymasterColors,
            selectedByMe || focusedIndex === tile.index
          );
          const revealedStyle = getRevealedFaceStyle(tile.color);
          const clickable = canOperateNow && !tile.revealed;
          const heightClass =
            state.boardSize === '5x6'
              ? 'min-h-[52px] sm:min-h-[64px]'
              : 'min-h-[60px] sm:min-h-[72px]';

          return (
            <button
              key={tile.index}
              type="button"
              disabled={!clickable}
              data-testid={`codenames-tile-${tile.index}`}
              onClick={() => {
                if (!clickable) return;
                soundFX.playTick();
                triggerHaptic(20);
                setFocusedIndex((prev) => (prev === tile.index ? null : tile.index));
                onToggleSelect(tile.index);
              }}
              className={`flip-card block min-w-0 w-full ${heightClass} ${
                isFlipped ? 'is-flipped' : ''
              } text-center focus:outline-none`}
            >
              <div className={`flip-card-inner ${heightClass} w-full`}>
                {/* Front Face (Unrevealed Obsidian / Low-Glare Spymaster Key) */}
                <div
                  className={`flip-card-front flex ${heightClass} w-full flex-col items-center justify-center rounded-xl border p-1 transition-colors sm:rounded-2xl sm:p-1.5 ${unrevealedStyle}`}
                >
                  {showSpymasterColors && tile.color && (
                    <span
                      className={`mb-0.5 h-1.5 w-5 rounded-full ${
                        tile.color === 'red'
                          ? 'bg-rose-400'
                          : tile.color === 'blue'
                            ? 'bg-sky-400'
                            : tile.color === 'bomb'
                              ? 'bg-amber-400'
                              : 'bg-[#D8D0C1]/85'
                      }`}
                    />
                  )}
                  <span className="max-w-full break-words px-0.5 text-[11px] font-extrabold leading-tight sm:text-sm">
                    {tile.word}
                  </span>
                  {!tile.revealed && tile.selectedByIds.length > 0 && (
                    <div className="mt-0.5 flex flex-wrap justify-center gap-0.5 text-[10px]">
                      {tile.selectedByIds.map((pid) => (
                        <span key={pid}>{avatarById.get(pid) ?? '👤'}</span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Back Face (3D Flipped Public Reveal + White Neutral Stone Card) */}
                <div
                  className={`flip-card-back absolute inset-0 flex h-full w-full flex-col items-center justify-center rounded-xl border p-1 sm:rounded-2xl sm:p-1.5 ${revealedStyle} ${
                    !tile.revealed && isMatchOver ? 'opacity-70' : ''
                  }`}
                >
                  {tile.color === 'bomb' && (
                    <Bomb className="mb-0.5 h-3.5 w-3.5 text-rose-400 sm:h-4 sm:w-4" />
                  )}
                  <span
                    className={`max-w-full break-words px-0.5 text-[11px] font-extrabold leading-tight sm:text-sm ${
                      tile.color === 'neutral' && tile.revealed ? 'opacity-80' : ''
                    }`}
                  >
                    {tile.word}
                  </span>
                  {tile.color === 'neutral' && (
                    <span className="mt-0.5 -rotate-3 rounded border border-[#8E8473]/70 bg-[#EDE6D8]/85 px-1 py-0 text-[8px] font-black leading-tight text-[#453E32] sm:text-[9px]">
                      محايدة
                    </span>
                  )}
                  {tile.color === 'bomb' && (
                    <span className="mt-0.5 rounded border border-rose-500/60 bg-rose-500/15 px-1 py-0 text-[8px] font-black leading-tight text-rose-200 sm:text-[9px]">
                      قاتلة
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

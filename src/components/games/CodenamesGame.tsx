import { useEffect, useState } from 'react';
import { Bomb, Check, Crown, History, Lock, Play, Send, Shuffle, SkipForward, Unlock, Users } from 'lucide-react';
import type { CodenamesCardColor, CodenamesClientState, RoomClientSnapshot } from '../../shared/types';
import { parseNormalizedNumber } from '../../utils/digits';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: CodenamesClientState;
  onShuffleTeams: () => void;
  onSwapSpymasters: () => void;
  onStartRound: () => void;
  onSubmitClue: (word: string, number: number) => Promise<{ ok: boolean; error?: string }>;
  onToggleSelect: (index: number) => void;
  onConfirmReveal: (index: number) => void;
  onEndTurn: () => Promise<{ ok: boolean; error?: string }>;
  onNextPhase: () => void;
}

function getCardStyle(
  color: CodenamesCardColor | undefined,
  revealed: boolean,
  showSpymasterColors: boolean,
  isSelectedByMe: boolean
): string {
  if (revealed) {
    if (color === 'red') return 'border-rose-400 bg-rose-500 text-white';
    if (color === 'blue') return 'border-sky-400 bg-sky-500 text-slate-950';
    if (color === 'bomb') return 'border-rose-500 bg-slate-950 text-rose-400';
    return 'border-slate-600 bg-slate-700 text-slate-200';
  }
  if (showSpymasterColors && color) {
    // Keep outer framing dark/stealthy with crisp inner badge accents for spymaster map
    if (color === 'red') return 'border-rose-500/50 bg-slate-950 text-white';
    if (color === 'blue') return 'border-sky-500/50 bg-slate-950 text-white';
    if (color === 'bomb') return 'border-amber-400/70 bg-slate-950 text-rose-300';
    return 'border-slate-700 bg-slate-950 text-slate-300';
  }
  if (isSelectedByMe) {
    return 'border-amber-400 bg-amber-500/20 text-white';
  }
  return 'border-slate-800 bg-slate-950 text-slate-100 hover:border-slate-600';
}

export function CodenamesGame({
  room,
  state,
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

  const redTeam = room.players.filter((p) => state.teams[p.id] === 'red');
  const blueTeam = room.players.filter((p) => state.teams[p.id] === 'blue');
  const avatarById = new Map(room.players.map((p) => [p.id, p.avatar]));

  const isMyTeamsTurn = state.myTeam === state.activeTeam;
  const isActiveSpymaster =
    (state.activeTeam === 'red' && room.myPlayerId === state.redSpymasterId) ||
    (state.activeTeam === 'blue' && room.myPlayerId === state.blueSpymasterId);
  const canOperateNow = state.phase === 'guess' && isMyTeamsTurn && !state.isSpymaster;

  if (state.phase === 'setup') {
    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-white">تشكيل فرق فك الشفرة</h2>
            <p className="mt-1 text-sm text-slate-400">
              لكل فريق قائد يرى خريطة الألوان السرية ويعطي تلميحاً من كلمة واحدة + رقم.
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
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950/70 px-3 text-xs font-extrabold text-slate-200 hover:border-amber-400"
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
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950/70 px-3 text-xs font-extrabold text-amber-300 hover:border-amber-400"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>تبديل القادة 👑</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-950/60 p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-base font-extrabold text-rose-400">
              <Users className="h-4 w-4" />
              <span>الفريق الأحمر 🔴 ({redTeam.length})</span>
            </h3>
            <ul className="space-y-2">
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

          <div className="rounded-xl bg-slate-950/60 p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-base font-extrabold text-sky-400">
              <Users className="h-4 w-4" />
              <span>الفريق الأزرق 🔵 ({blueTeam.length})</span>
            </h3>
            <ul className="space-y-2">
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
            onClick={() => {
              soundFX.playReveal();
              triggerHaptic(35);
              onStartRound();
            }}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-500 px-6 py-3.5 text-base font-extrabold text-white hover:bg-blue-400"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>ابدأ اللعب الآن 🚀</span>
          </button>
        ) : (
          <p className="text-center text-sm font-bold text-slate-400">
            يرتب الهوست الفريقين والقادة الآن...
          </p>
        )}
      </div>
    );
  }

  const handleClueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !isActiveSpymaster || state.phase !== 'clue') return;
    const parsedNum = parseNormalizedNumber(clueCount) ?? 0;
    setClueError(null);
    setSubmitting(true);
    const res = await onSubmitClue(clueWord.trim(), parsedNum);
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

  return (
    <div className="space-y-4">
      {/* Remaining Cards + Role Header (uniform dark surface) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5">
        <div className="grid grid-cols-3 items-center gap-2 text-center tabular-nums">
          <div className="rounded-xl bg-slate-950/70 p-3">
            <p className="text-xs font-bold text-rose-400">الأحمر 🔴</p>
            <p className="mt-0.5 text-2xl font-extrabold text-white">{state.redRemaining}</p>
          </div>
          <div className="rounded-xl bg-slate-950/70 p-3">
            <p className="text-xs font-bold text-slate-400">الدور الآن</p>
            <p className="mt-0.5 text-xs font-extrabold text-amber-300 sm:text-sm">
              {activeTeamName}
            </p>
          </div>
          <div className="rounded-xl bg-slate-950/70 p-3">
            <p className="text-xs font-bold text-sky-400">الأزرق 🔵</p>
            <p className="mt-0.5 text-2xl font-extrabold text-white">{state.blueRemaining}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-400 sm:text-sm">
            فريقك: {state.myTeam === 'red' ? 'الأحمر 🔴' : 'الأزرق 🔵'} ·{' '}
            {state.isSpymaster ? 'أنت القائد (خريطة سريّة 👑)' : 'أنت عميل الميدان 🕵️'}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {state.clueHistory && state.clueHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setClueHistoryOpen((prev) => !prev)}
                data-testid="codenames-clue-log-btn"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-xs font-extrabold text-slate-200 hover:border-amber-400"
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
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-xs font-extrabold text-amber-300 hover:border-amber-400"
              >
                {mapShielded ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                <span>{mapShielded ? 'إظهار الخريطة السرية' : '🔒 إخفاء الخريطة'}</span>
              </button>
            )}
          </div>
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
                  {item.team === 'red' ? '🔴' : '🔵'} {item.word} · {item.number} ({item.authorName})
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {state.turnNotice && (
        <div
          role="status"
          className="animate-pop-in rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-center text-sm font-extrabold text-amber-300"
        >
          {state.turnNotice}
        </div>
      )}

      {/* Clue Input for Active Spymaster OR Active Clue Display */}
      {state.phase === 'clue' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
          {isActiveSpymaster ? (
            <form onSubmit={handleClueSubmit} className="space-y-3">
              <p className="text-sm font-extrabold text-white sm:text-base">
                أعطِ فريقك تلميحاً من كلمة واحدة + عدد البطاقات المرتبطة:
              </p>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  value={clueWord}
                  maxLength={28}
                  onChange={(e) => {
                    setClueWord(e.target.value);
                    if (clueError) setClueError(null);
                  }}
                  placeholder="كلمة التلميح (بدون مسافات)..."
                  className="min-h-[48px] flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 text-base font-bold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  required
                />
                <div className="flex items-center gap-2">
                  <select
                    aria-label="عدد الكلمات المرتبطة"
                    value={clueCount}
                    onChange={(e) => setClueCount(e.target.value)}
                    className="min-h-[48px] w-24 rounded-xl border border-slate-700 bg-slate-950 px-3 text-center text-base font-extrabold text-amber-300 tabular-nums"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={String(n)}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={submitting || !clueWord.trim()}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-5 text-sm font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50 sm:flex-none"
                  >
                    <Send className="h-4 w-4" />
                    <span>إرسال</span>
                  </button>
                </div>
              </div>
              {clueError && (
                <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-sm font-bold text-rose-200">
                  {clueError}
                </div>
              )}
            </form>
          ) : (
            <p className="text-center text-sm font-bold text-slate-300 sm:text-base">
              يفكر قائد <strong className="text-white">{activeTeamName}</strong> الآن في تلميح ذكي...
            </p>
          )}
        </div>
      )}

      {state.phase === 'guess' && state.activeClue && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 px-5 py-4">
          <div>
            <p className="text-xs font-bold text-slate-400">
              تلميح {state.activeClue.authorName} · المحاولات:{' '}
              <span className="text-amber-300 tabular-nums">
                {state.guessesMadeThisTurn}/{state.guessesAllowedThisTurn}
              </span>
            </p>
            <p className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl tabular-nums">
              &quot;{state.activeClue.word}&quot; · {state.activeClue.number}
            </p>
          </div>
          {canOperateNow && state.guessesMadeThisTurn >= 1 && (
            <button
              type="button"
              onClick={async () => {
                soundFX.playTick();
                await onEndTurn();
              }}
              className="flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-xs font-extrabold text-slate-200 hover:border-amber-400"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>إنهاء الدور ⏭️</span>
            </button>
          )}
        </div>
      )}

      {state.phase === 'round_result' && state.roundResult && (
        <div className="animate-pop-in space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center">
          <div>
            <h2 className="text-2xl font-extrabold text-white">
              {state.roundResult.winnerTeam === 'red'
                ? 'فاز الفريق الأحمر 🔴!'
                : 'فاز الفريق الأزرق 🔵!'}
            </h2>
            <p className="mt-1 text-sm font-bold text-slate-300">
              {state.roundResult.reason === 'bomb'
                ? 'لمس الفريق المنافس القنبلة السوداء 💣 — فوز فوري!'
                : 'اكتمل كشف جميع كلمات الفريق الفائز بنجاح!'}
            </p>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={onNextPhase}
              className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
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
        <div className="animate-pop-in flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/60 bg-slate-900/95 px-4 py-3">
          <span className="text-sm font-extrabold text-white">
            البطاقة المحددة: <span className="text-amber-300">{focusedTile.word}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              soundFX.playTick();
              triggerHaptic(35);
              onConfirmReveal(focusedTile.index);
              setFocusedIndex(null);
            }}
            className="flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            <Check className="h-4 w-4" />
            <span>تأكيد الكشف ✅</span>
          </button>
        </div>
      )}

      {/* 5x5 Responsive Word Grid */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
        {state.board.map((tile) => {
          const selectedByMe = tile.selectedByIds.includes(room.myPlayerId);
          const showSpymasterColors =
            (state.isSpymaster && !mapShielded) || state.phase === 'round_result';
          const colorStyle = getCardStyle(
            tile.color,
            tile.revealed,
            showSpymasterColors,
            selectedByMe || focusedIndex === tile.index
          );
          const clickable = canOperateNow && !tile.revealed;

          return (
            <button
              key={tile.index}
              type="button"
              disabled={!clickable}
              onClick={() => {
                if (!clickable) return;
                soundFX.playTick();
                triggerHaptic(20);
                setFocusedIndex((prev) => (prev === tile.index ? null : tile.index));
                onToggleSelect(tile.index);
              }}
              className={`relative flex min-h-[60px] flex-col items-center justify-center rounded-xl border p-1.5 text-center transition-colors sm:min-h-[72px] sm:rounded-2xl sm:p-2 ${colorStyle}`}
            >
              {tile.revealed && tile.color === 'bomb' && (
                <Bomb className="mb-0.5 h-4 w-4 text-rose-400" />
              )}
              {!tile.revealed && showSpymasterColors && tile.color && (
                <span
                  className={`mb-0.5 h-1.5 w-6 rounded-full ${
                    tile.color === 'red'
                      ? 'bg-rose-400'
                      : tile.color === 'blue'
                        ? 'bg-sky-400'
                        : tile.color === 'bomb'
                          ? 'bg-amber-400'
                          : 'bg-slate-600'
                  }`}
                />
              )}
              <span className="break-words text-xs font-extrabold leading-snug sm:text-sm">
                {tile.word}
              </span>
              {!tile.revealed && tile.selectedByIds.length > 0 && (
                <div className="mt-1 flex flex-wrap justify-center gap-0.5 text-[10px]">
                  {tile.selectedByIds.map((pid) => (
                    <span key={pid}>{avatarById.get(pid) ?? '👤'}</span>
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

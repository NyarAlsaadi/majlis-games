import { useEffect, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import {
  C4_COLS,
  C4_ROWS,
  checkC4Winner,
  createC4Board,
  dropC4Disc,
  getC4DropRow,
  isC4Draw,
  pickC4AIMove,
  type C4Board,
  type C4Difficulty
} from '../../engine/familyGamesLogic';
import { feedbackBuzzer, feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';
import { BOT_DIFFICULTY_META } from '../../engine/botSystem';
import { BotDifficultySelector } from './BotDifficultySelector';
import { FamilyCardSurface } from './FamilyGameShell';

export function ConnectFourGame() {
  const [mode, setMode] = useState<'ai' | 'pvp'>('ai');
  const [difficulty, setDifficulty] = useState<C4Difficulty>('medium');
  const [board, setBoard] = useState<C4Board>(() => createC4Board());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [history, setHistory] = useState<C4Board[]>([]);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [aiThinking, setAiThinking] = useState(false);

  const winResult = checkC4Winner(board);
  const draw = isC4Draw(board);
  const gameOver = Boolean(winResult) || draw;
  const winKeys = new Set(winResult?.cells.map(([r, c]) => `${r}_${c}`) ?? []);
  const botPersona = BOT_DIFFICULTY_META[difficulty];

  const applyMove = (col: number, player: 1 | 2) => {
    const res = dropC4Disc(board, col, player);
    if (!res) return;
    setHistory((h) => [...h, board]);
    setBoard(res.board);
    const w = checkC4Winner(res.board);
    if (w) {
      if (mode === 'ai' && w.winner === 2) feedbackBuzzer();
      else feedbackSuccess();
      setScores((s) => (w.winner === 1 ? [s[0] + 1, s[1]] : [s[0], s[1] + 1]));
      return;
    }
    feedbackLockClick();
    setTurn(player === 1 ? 2 : 1);
  };

  useEffect(() => {
    if (mode !== 'ai' || turn !== 2 || gameOver) return;
    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const col = pickC4AIMove(board, 2, difficulty);
      setAiThinking(false);
      if (col >= 0) applyMove(col, 2);
    }, 320);
    return () => {
      clearTimeout(timer);
      setAiThinking(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, turn, gameOver, difficulty, board]);

  const handleColumnClick = (col: number) => {
    if (gameOver || aiThinking) return;
    if (mode === 'ai' && turn === 2) return;
    if (getC4DropRow(board, col) === -1) return;
    applyMove(col, turn);
  };

  const resetBoard = () => {
    setBoard(createC4Board());
    setHistory([]);
    setTurn(1);
    setAiThinking(false);
  };

  const handleUndo = () => {
    if (history.length === 0 || aiThinking) return;
    const stepsBack = mode === 'ai' && history.length >= 2 && turn === 1 && !gameOver ? 2 : 1;
    const targetIdx = Math.max(0, history.length - stepsBack);
    setBoard(history[targetIdx]);
    setHistory((h) => h.slice(0, targetIdx));
    setTurn(mode === 'ai' ? 1 : targetIdx % 2 === 0 ? 1 : 2);
  };

  return (
    <div className="space-y-4">
      {/* Mode & Difficulty */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-white/[0.09] bg-[#0F131B] p-1">
            {[
              { id: 'ai', label: 'ضد البوت' },
              { id: 'pvp', label: 'لاعبين معاً' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id as 'ai' | 'pvp');
                  resetBoard();
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  mode === m.id ? 'bg-[#D4A359] text-[#0B0D12]' : 'text-[#9AA4B2]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === 'ai' && (
            <BotDifficultySelector
              value={difficulty}
              onChange={(next) => {
                setDifficulty(next);
                resetBoard();
              }}
            />
          )}
        </div>
        {mode === 'ai' && (
          <p className="text-[11px] font-bold text-[#9AA4B2]">
            المنافس: <span className="text-white">{botPersona.emoji} {botPersona.name}</span> · {botPersona.tagline}
          </p>
        )}
      </div>

      {/* Scores & Status */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className={`rounded-xl border p-3 flex items-center justify-between ${
            !gameOver && turn === 1 ? 'border-[#E9C686] bg-[#D4A359]/12' : 'border-white/[0.08] bg-[#0F131B]'
          }`}
        >
          <span className="flex items-center gap-2 text-sm font-bold text-[#F5EFE6]">
            <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#F3D999] to-[#C8923E]" />
            <span>{mode === 'ai' ? 'أنت' : 'اللاعب ١'}</span>
          </span>
          <span className="text-2xl font-black text-[#E9C686] tabular-nums">{scores[0]}</span>
        </div>
        <div
          className={`rounded-xl border p-3 flex items-center justify-between ${
            !gameOver && turn === 2 ? 'border-red-400 bg-red-500/12' : 'border-white/[0.08] bg-[#0F131B]'
          }`}
        >
          <span className="flex items-center gap-2 text-sm font-bold text-[#F5EFE6] truncate">
            <span className="w-4 h-4 rounded-full bg-gradient-to-br from-rose-400 to-red-600 shrink-0" />
            <span className="truncate">{mode === 'ai' ? `${botPersona.emoji} ${botPersona.shortName}` : 'اللاعب ٢'}</span>
          </span>
          <span className="text-2xl font-black text-rose-400 tabular-nums">{scores[1]}</span>
        </div>
      </div>

      {/* Status Banner */}
      <div className="text-center text-sm font-black text-[#E9C686] min-h-[24px]">
        {winResult
          ? winResult.winner === 1
            ? mode === 'ai'
              ? `فزت على ${botPersona.shortName}! صفّيت ٤ أقراص ذهبية 🎉`
              : 'فاز اللاعب ١! 🎉'
            : mode === 'ai'
              ? `فاز ${botPersona.name} ${botPersona.emoji} — جولة انتقامية؟`
              : 'فاز اللاعب ٢! 🎉'
          : draw
            ? 'تعادل! اللوحة امتلأت بالكامل'
            : aiThinking
              ? `${botPersona.emoji} ${botPersona.shortName} يفكّر…`
              : turn === 1
                ? 'دورك — اختر عموداً لإسقاط القرص'
                : 'دور اللاعب الثاني'}
      </div>

      {/* Board */}
      <FamilyCardSurface className="p-2.5 sm:p-3.5 bg-[#0C1220] border-[#D4A359]/25">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2" dir="ltr">
          {Array.from({ length: C4_COLS }, (_, col) => (
            <button
              key={`drop_${col}`}
              type="button"
              disabled={gameOver || aiThinking || getC4DropRow(board, col) === -1}
              onClick={() => handleColumnClick(col)}
              className="flex flex-col gap-1.5 sm:gap-2 group cursor-pointer disabled:cursor-default"
              aria-label={`العمود ${col + 1}`}
            >
              {Array.from({ length: C4_ROWS }, (_, row) => {
                const cell = board[row][col];
                const isWin = winKeys.has(`${row}_${col}`);
                return (
                  <div
                    key={`${row}_${col}`}
                    className={`aspect-square w-full rounded-full border flex items-center justify-center transition-all ${
                      cell === 0
                        ? 'bg-[#070A12] border-white/[0.08] group-hover:border-[#D4A359]/45'
                        : cell === 1
                          ? `bg-gradient-to-br from-[#F4D993] to-[#C88E36] border-[#FDE68A]/70 ${
                              isWin ? 'ring-2 ring-white scale-105 shadow-lg shadow-amber-400/50' : ''
                            }`
                          : `bg-gradient-to-br from-rose-400 to-red-600 border-rose-300/70 ${
                              isWin ? 'ring-2 ring-white scale-105 shadow-lg shadow-rose-500/50' : ''
                            }`
                    }`}
                  />
                );
              })}
            </button>
          ))}
        </div>
      </FamilyCardSurface>

      {/* Actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleUndo}
          disabled={history.length === 0 || aiThinking}
          className="min-h-[48px] rounded-xl border border-white/[0.1] bg-[#0F131B] text-xs font-bold text-[#CBD5E1] disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
          <span>تراجع</span>
        </button>
        <button
          type="button"
          onClick={resetBoard}
          className="min-h-[48px] rounded-xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#0B0D12] font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{gameOver ? 'جولة جديدة' : 'إعادة اللوحة'}</span>
        </button>
      </div>
    </div>
  );
}

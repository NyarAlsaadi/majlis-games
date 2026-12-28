import { useEffect, useState } from 'react';
import { Dices, RotateCcw } from 'lucide-react';
import {
  SNAKES_AND_LADDERS_LADDERS,
  SNAKES_AND_LADDERS_SNAKES,
  SNAKES_PLAYER_TOKENS
} from '../../data/family/snakesLaddersData';
import { cellToGridCoords, resolveSnakesMove } from '../../engine/familyGamesLogic';
import {
  BOT_DIFFICULTY_META,
  EXTRA_BOT_ROSTER,
  type BotDifficulty
} from '../../engine/botSystem';
import { BotDifficultySelector } from './BotDifficultySelector';
import { feedbackBuzzer, feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';

const DICE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export function SnakesLaddersGame() {
  const [setupMode, setSetupMode] = useState<'bots' | 'pvp'>('bots');
  const [botCount, setBotCount] = useState<1 | 2 | 3>(1);
  const [humanCount, setHumanCount] = useState<2 | 3 | 4>(2);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [phase, setPhase] = useState<'setup' | 'playing'>('setup');
  const [positions, setPositions] = useState<number[]>([1, 1]);
  const [turn, setTurn] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [dice, setDice] = useState<number>(1);
  const [notice, setNotice] = useState<string>('اضغط «ارمِ النرد» للبدء!');
  const [winner, setWinner] = useState<number | null>(null);

  const botPersona = BOT_DIFFICULTY_META[difficulty];
  const activeCount = setupMode === 'bots' ? 1 + botCount : humanCount;
  const isBotSeat = (idx: number) => setupMode === 'bots' && idx > 0;

  const getTokenLabel = (idx: number) => {
    if (setupMode === 'bots') {
      if (idx === 0) return 'أنت';
      if (idx === 1) return botPersona.shortName;
      return EXTRA_BOT_ROSTER[(idx - 1) % EXTRA_BOT_ROSTER.length].name.split(' ')[0];
    }
    return SNAKES_PLAYER_TOKENS[idx].name;
  };

  const getTokenEmoji = (idx: number) => {
    if (setupMode === 'bots') {
      if (idx === 0) return SNAKES_PLAYER_TOKENS[0].emoji;
      if (idx === 1) return botPersona.emoji;
      return EXTRA_BOT_ROSTER[(idx - 1) % EXTRA_BOT_ROSTER.length].emoji;
    }
    return SNAKES_PLAYER_TOKENS[idx].emoji;
  };

  const startGame = () => {
    setPositions(Array(activeCount).fill(1));
    setTurn(0);
    setDice(1);
    setWinner(null);
    setNotice(setupMode === 'bots' ? 'دورك — ارمِ النرد!' : 'دور اللاعب ١ — ارمِ النرد!');
    setPhase('playing');
    feedbackLockClick();
  };

  // Honest fair random dice roll (1..6) for all humans and bots
  const performRoll = () => {
    if (rolling || winner !== null) return;
    setRolling(true);
    feedbackLockClick();

    let ticks = 0;
    const rollTimer = window.setInterval(() => {
      setDice(1 + Math.floor(Math.random() * 6));
      ticks++;
      if (ticks >= 7) {
        window.clearInterval(rollTimer);
        const finalRoll = 1 + Math.floor(Math.random() * 6);
        setDice(finalRoll);
        const currentPos = positions[turn] ?? 1;
        const move = resolveSnakesMove(currentPos, finalRoll);

        setPositions((prev) => {
          const next = [...prev];
          next[turn] = move.finalCell;
          return next;
        });

        const label = getTokenLabel(turn);
        if (move.overshot) {
          setNotice(`${label} رمى ${finalRoll} — يحتاج رقم دقيق للوصول لـ ١٠٠!`);
        } else if (move.jumpType === 'ladder') {
          feedbackSuccess();
          setNotice(`${label} طلع سلّم ذهبي من ${move.landedCell} إلى ${move.finalCell}!`);
        } else if (move.jumpType === 'snake') {
          feedbackBuzzer();
          setNotice(`${label} لدغه ثعبان من ${move.landedCell} إلى ${move.finalCell}!`);
        } else {
          setNotice(`${label} رمى ${finalRoll} وتقدّم إلى الخانة ${move.finalCell}`);
        }

        if (move.won) {
          feedbackSuccess();
          setWinner(turn);
        } else {
          setTurn((t) => (t + 1) % activeCount);
        }
        setRolling(false);
      }
    }, 65);
  };

  // Auto-roll for every bot opponent seat
  useEffect(() => {
    if (phase === 'playing' && isBotSeat(turn) && !rolling && winner === null) {
      const t = window.setTimeout(performRoll, 680);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, setupMode, botCount, turn, rolling, winner, positions]);

  // Build ordered board cells row 0..9 (top=100 down to bottom=1)
  const gridCells: number[] = [];
  for (let r = 0; r < 10; r++) {
    const rowFromBottom = 9 - r;
    for (let c = 0; c < 10; c++) {
      const cell = rowFromBottom % 2 === 0 ? rowFromBottom * 10 + c + 1 : rowFromBottom * 10 + (10 - c);
      gridCells.push(cell);
    }
  }

  return (
    <div className="space-y-4">
      {phase === 'setup' && (
        <div className="rounded-3xl border border-white/[0.08] bg-[#10141C] p-5 space-y-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.08] bg-[#0B0D12] p-1">
            <button
              type="button"
              onClick={() => {
                feedbackLockClick();
                setSetupMode('bots');
              }}
              className={`min-h-[42px] rounded-lg text-xs font-black cursor-pointer transition-colors ${
                setupMode === 'bots' ? 'bg-[#D4A359] text-[#07080B]' : 'text-[#9AA4B2]'
              }`}
            >
              ضد بوتات (١ إلى ٣)
            </button>
            <button
              type="button"
              onClick={() => {
                feedbackLockClick();
                setSetupMode('pvp');
              }}
              className={`min-h-[42px] rounded-lg text-xs font-black cursor-pointer transition-colors ${
                setupMode === 'pvp' ? 'bg-[#D4A359] text-[#07080B]' : 'text-[#9AA4B2]'
              }`}
            >
              لاعبين معاً (٢ إلى ٤)
            </button>
          </div>

          {setupMode === 'bots' ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-extrabold text-[#E9C686] mb-2">عدد البوتات ضدك</p>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        feedbackLockClick();
                        setBotCount(n);
                      }}
                      className={`min-h-[46px] rounded-xl border text-xs font-black cursor-pointer ${
                        botCount === n
                          ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                          : 'border-white/[0.08] bg-white/[0.03] text-[#CBD5E1]'
                      }`}
                    >
                      {n === 1 ? 'بوت واحد' : n === 2 ? 'بوتين' : '٣ بوتات'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-extrabold text-[#E9C686]">شخصية البوت الرئيسي</p>
                <BotDifficultySelector value={difficulty} onChange={setDifficulty} showPersona />
                <p className="text-[11px] text-[#64748B]">
                  نرد عادل ١٠٠٪ للجميع — بدون أي غش أو تحيّز.
                </p>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs font-extrabold text-[#E9C686] mb-2.5">عدد اللاعبين</p>
              <div className="grid grid-cols-3 gap-2.5">
                {([2, 3, 4] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      feedbackLockClick();
                      setHumanCount(n);
                    }}
                    className={`min-h-[48px] rounded-xl border text-sm font-black cursor-pointer ${
                      humanCount === n
                        ? 'border-[#E9C686] bg-[#D4A359]/15 text-[#E9C686]'
                        : 'border-white/[0.08] bg-white/[0.03] text-[#CBD5E1]'
                    }`}
                  >
                    {n} لاعبين
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={startGame}
            className="w-full min-h-[50px] rounded-2xl bg-gradient-to-l from-[#22C55E] to-[#10B981] text-[#07080B] text-base font-black cursor-pointer"
          >
            {setupMode === 'bots' ? `ابدأ اللعب (${1 + botCount} لاعبين)` : 'ابدأ اللعب'}
          </button>
        </div>
      )}

      {phase === 'playing' && (
        <div className="space-y-3">
          {/* Player Status Row */}
          <div className={`grid gap-2 ${activeCount === 2 ? 'grid-cols-2' : activeCount === 3 ? 'grid-cols-3' : 'grid-cols-4'}`}>
            {Array.from({ length: activeCount }).map((_, idx) => {
              const token = SNAKES_PLAYER_TOKENS[idx];
              const isTurn = turn === idx && winner === null;
              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-2 text-center transition-colors ${
                    isTurn ? 'border-white/50 bg-white/[0.08]' : 'border-white/[0.06] bg-[#10141C]'
                  }`}
                >
                  <p className="text-[11px] font-extrabold text-white truncate">
                    {getTokenEmoji(idx)} {getTokenLabel(idx)}
                  </p>
                  <p className="text-sm font-black tabular-nums" style={{ color: token.color }}>
                    {positions[idx] ?? 1}
                  </p>
                </div>
              );
            })}
          </div>

          {/* 10x10 Board with SVG Ladders & Snakes Overlay */}
          <div dir="ltr" className="relative mx-auto w-full max-w-[440px] aspect-square overflow-hidden rounded-2xl border border-[#D4A359]/30 bg-[#0B0E14]">
            <div className="grid grid-cols-10 grid-rows-10 w-full h-full">
              {gridCells.map((cell) => {
                const dark = (Math.floor((cell - 1) / 10) + ((cell - 1) % 10)) % 2 === 0;
                const occupants = positions
                  .map((p, idx) => (p === cell ? idx : -1))
                  .filter((idx) => idx !== -1);
                return (
                  <div
                    key={cell}
                    className={`relative border border-white/[0.04] flex items-center justify-center ${
                      cell === 100
                        ? 'bg-[#D4A359]/25'
                        : dark
                          ? 'bg-[#10151E]'
                          : 'bg-[#151C28]'
                    }`}
                  >
                    <span className="absolute top-0.5 left-0.5 text-[9px] font-bold text-[#64748B] tabular-nums leading-none">
                      {cell}
                    </span>
                    {occupants.length > 0 && (
                      <div className="z-10 flex flex-wrap items-center justify-center gap-0.5">
                        {occupants.map((pIdx) => (
                          <span
                            key={pIdx}
                            className="w-4 h-4 rounded-full border border-[#07080B] shadow-md flex items-center justify-center text-[9px]"
                            style={{ backgroundColor: SNAKES_PLAYER_TOKENS[pIdx].color }}
                          >
                            {getTokenEmoji(pIdx)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* SVG Ladders & Snakes */}
            <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 w-full h-full">
              {SNAKES_AND_LADDERS_LADDERS.map((l) => {
                const a = cellToGridCoords(l.from);
                const b = cellToGridCoords(l.to);
                const x1 = a.col * 10 + 5;
                const y1 = a.row * 10 + 5;
                const x2 = b.col * 10 + 5;
                const y2 = b.row * 10 + 5;
                const dx = x2 - x1;
                const dy = y2 - y1;
                const len = Math.hypot(dx, dy) || 1;
                const ox = (-dy / len) * 1.4;
                const oy = (dx / len) * 1.4;
                const steps = Math.max(3, Math.floor(len / 5));
                return (
                  <g key={`lad_${l.from}`} opacity="0.8">
                    <line x1={x1 + ox} y1={y1 + oy} x2={x2 + ox} y2={y2 + oy} stroke="#E9C686" strokeWidth="1.1" strokeLinecap="round" />
                    <line x1={x1 - ox} y1={y1 - oy} x2={x2 - ox} y2={y2 - oy} stroke="#E9C686" strokeWidth="1.1" strokeLinecap="round" />
                    {Array.from({ length: steps - 1 }).map((_, i) => {
                      const t = (i + 1) / steps;
                      const rx = x1 + dx * t;
                      const ry = y1 + dy * t;
                      return (
                        <line
                          key={i}
                          x1={rx + ox}
                          y1={ry + oy}
                          x2={rx - ox}
                          y2={ry - oy}
                          stroke="#D4A359"
                          strokeWidth="0.9"
                        />
                      );
                    })}
                  </g>
                );
              })}

              {SNAKES_AND_LADDERS_SNAKES.map((s) => {
                const a = cellToGridCoords(s.from);
                const b = cellToGridCoords(s.to);
                const x1 = a.col * 10 + 5;
                const y1 = a.row * 10 + 5;
                const x2 = b.col * 10 + 5;
                const y2 = b.row * 10 + 5;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                const curve = (s.from % 2 === 0 ? 1 : -1) * 7;
                return (
                  <g key={`snk_${s.from}`} opacity="0.82">
                    <path
                      d={`M ${x1} ${y1} Q ${mx + curve} ${my} ${x2} ${y2}`}
                      fill="none"
                      stroke="#F43F5E"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                    <circle cx={x1} cy={y1} r="1.9" fill="#FB7185" />
                  </g>
                );
              })}
            </svg>
          </div>

          <p className="rounded-xl border border-white/[0.08] bg-[#10141C] px-3 py-2 text-center text-xs font-bold text-[#F5EFE6]">
            {notice}
          </p>

          {winner !== null ? (
            <div className="rounded-2xl border border-[#D4A359]/45 bg-[#10141C] p-4 text-center space-y-3">
              <p className="text-lg font-black text-[#E9C686]">
                فاز {getTokenLabel(winner)}!
              </p>
              <button
                type="button"
                onClick={startGame}
                className="w-full min-h-[46px] rounded-xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-sm font-black cursor-pointer"
              >
                جولة جديدة
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={rolling || isBotSeat(turn)}
                onClick={performRoll}
                className="flex-1 min-h-[52px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-base font-black flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <span className="text-2xl leading-none">{DICE_FACES[dice - 1]}</span>
                <Dices className="w-5 h-5" />
                <span>
                  {rolling
                    ? 'يرمي النرد…'
                    : isBotSeat(turn)
                      ? `دور ${getTokenLabel(turn)}…`
                      : `ارمِ النرد (${getTokenLabel(turn)})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                aria-label="إعدادات جديدة"
                className="w-[52px] h-[52px] rounded-2xl border border-white/[0.1] bg-[#10141C] text-[#CBD5E1] flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

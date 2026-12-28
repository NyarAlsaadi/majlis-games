import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  createDotsBoxesState,
  isDotsBoxesFinished,
  playDotsBoxesEdge,
  type DotsBoxesState,
  type DotsEdge
} from '../../engine/familyGamesLogic';
import {
  BOT_DIFFICULTY_META,
  pickDotsBoxesAIMoveByDifficulty,
  type BotDifficulty
} from '../../engine/botSystem';
import { BotDifficultySelector } from './BotDifficultySelector';
import { feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';

export function DotsBoxesGame() {
  const [mode, setMode] = useState<'ai' | 'pvp'>('ai');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [size, setSize] = useState<3 | 4>(3);
  const [state, setState] = useState<DotsBoxesState>(() => createDotsBoxesState(3));
  const [notice, setNotice] = useState('اضغط على أي خط بين نقطتين لترسمه');
  const botPersona = BOT_DIFFICULTY_META[difficulty];

  const reset = (
    nextSize: 3 | 4 = size,
    nextMode: 'ai' | 'pvp' = mode,
    nextDifficulty: BotDifficulty = difficulty
  ) => {
    setSize(nextSize);
    setMode(nextMode);
    setDifficulty(nextDifficulty);
    setState(createDotsBoxesState(nextSize));
    setNotice(nextMode === 'ai' ? 'دورك — ارسم خطاً' : 'دور اللاعب ١ — ارسم خطاً');
    feedbackLockClick();
  };

  const applyEdge = (edge: DotsEdge, currentState: DotsBoxesState = state) => {
    const res = playDotsBoxesEdge(currentState, edge);
    if (!res) return;
    setState(res.nextState);
    const botLabel = `${botPersona.emoji} ${botPersona.shortName}`;
    if (isDotsBoxesFinished(res.nextState)) {
      feedbackSuccess();
      const s = res.nextState.scores;
      setNotice(
        s[1] === s[2]
          ? 'انتهت اللعبة بالتعادل!'
          : s[1] > s[2]
            ? mode === 'ai'
              ? `فزت على ${botPersona.shortName}! 🎉`
              : 'فاز اللاعب ١!'
            : mode === 'ai'
              ? `فاز ${botPersona.name} ${botPersona.emoji}!`
              : 'فاز اللاعب ٢!'
      );
    } else if (res.captured > 0) {
      feedbackSuccess();
      setNotice(
        `أُغلق مربع! دور إضافي لـ ${
          currentState.turn === 1 ? (mode === 'ai' ? 'لك' : 'اللاعب ١') : mode === 'ai' ? botLabel : 'اللاعب ٢'
        }`
      );
    } else {
      feedbackLockClick();
      setNotice(
        `دور ${
          res.nextState.turn === 1 ? (mode === 'ai' ? 'أنت' : 'اللاعب ١') : mode === 'ai' ? botLabel : 'اللاعب ٢'
        }`
      );
    }
  };

  // AI turn
  useEffect(() => {
    if (mode === 'ai' && state.turn === 2 && !isDotsBoxesFinished(state)) {
      const t = window.setTimeout(() => {
        const aiEdge = pickDotsBoxesAIMoveByDifficulty(state, difficulty);
        if (aiEdge) applyEdge(aiEdge, state);
      }, 420);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, state, difficulty]);

  const finished = isDotsBoxesFinished(state);
  const step = 68;
  const pad = 26;
  const boardDim = size * step + pad * 2;

  return (
    <div className="space-y-4">
      {/* Mode & Size Controls */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-xl border border-white/[0.08] bg-[#10141C] p-1">
            <button
              type="button"
              onClick={() => reset(size, 'ai')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-extrabold cursor-pointer ${
                mode === 'ai' ? 'bg-[#E9C686] text-[#07080B]' : 'text-[#9AA4B2]'
              }`}
            >
              ضد البوت
            </button>
            <button
              type="button"
              onClick={() => reset(size, 'pvp')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-extrabold cursor-pointer ${
                mode === 'pvp' ? 'bg-[#E9C686] text-[#07080B]' : 'text-[#9AA4B2]'
              }`}
            >
              لاعبين معاً
            </button>
          </div>

          <div className="flex rounded-xl border border-white/[0.08] bg-[#10141C] p-1">
            {([3, 4] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => reset(sz, mode)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-black tabular-nums cursor-pointer ${
                  size === sz ? 'bg-[#38BDF8] text-[#07080B]' : 'text-[#9AA4B2]'
                }`}
              >
                {sz}×{sz}
              </button>
            ))}
          </div>
        </div>

        {mode === 'ai' && (
          <BotDifficultySelector
            value={difficulty}
            onChange={(next) => reset(size, mode, next)}
            showPersona
          />
        )}
      </div>

      {/* Scores */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className={`rounded-2xl border p-3 text-center ${
            state.turn === 1 && !finished
              ? 'border-[#E9C686]/65 bg-[#E9C686]/10'
              : 'border-white/[0.08] bg-[#10141C]'
          }`}
        >
          <p className="text-xs font-bold text-[#9AA4B2]">{mode === 'ai' ? 'أنت' : 'اللاعب ١'}</p>
          <p className="text-2xl font-black text-[#E9C686] tabular-nums">{state.scores[1]}</p>
        </div>
        <div
          className={`rounded-2xl border p-3 text-center ${
            state.turn === 2 && !finished
              ? 'border-[#38BDF8]/65 bg-[#38BDF8]/10'
              : 'border-white/[0.08] bg-[#10141C]'
          }`}
        >
          <p className="text-xs font-bold text-[#9AA4B2] truncate">
            {mode === 'ai' ? `${botPersona.emoji} ${botPersona.shortName}` : 'اللاعب ٢'}
          </p>
          <p className="text-2xl font-black text-[#38BDF8] tabular-nums">{state.scores[2]}</p>
        </div>
      </div>

      <p className="text-center text-xs font-extrabold text-[#E9C686]">{notice}</p>

      {/* Interactive SVG Dots & Boxes Board */}
      <div dir="ltr" className="mx-auto w-full max-w-[360px] rounded-3xl border border-white/[0.08] bg-[#0D1017] p-3">
        <svg viewBox={`0 0 ${boardDim} ${boardDim}`} className="w-full h-auto touch-manipulation select-none">
          {/* Completed Boxes */}
          {state.boxes.map((row, r) =>
            row.map((owner, c) => {
              if (owner === 0) return null;
              return (
                <g key={`box_${r}_${c}`}>
                  <rect
                    x={pad + c * step + 5}
                    y={pad + r * step + 5}
                    width={step - 10}
                    height={step - 10}
                    rx={10}
                    fill={owner === 1 ? 'rgba(233,198,134,0.22)' : 'rgba(56,189,248,0.22)'}
                  />
                  <text
                    x={pad + c * step + step / 2}
                    y={pad + r * step + step / 2 + 6}
                    textAnchor="middle"
                    fill={owner === 1 ? '#E9C686' : '#38BDF8'}
                    fontSize="20"
                    fontWeight="900"
                  >
                    {owner === 1 ? '١' : '٢'}
                  </text>
                </g>
              );
            })
          )}

          {/* Horizontal Edges */}
          {state.hEdges.map((row, r) =>
            row.map((taken, c) => {
              const x1 = pad + c * step;
              const x2 = x1 + step;
              const y = pad + r * step;
              const disabled = taken || finished || (mode === 'ai' && state.turn === 2);
              return (
                <g
                  key={`h_${r}_${c}`}
                  onClick={() => !disabled && applyEdge({ orientation: 'h', row: r, col: c })}
                  className={disabled ? '' : 'cursor-pointer group'}
                >
                  {/* Generous tap hit area */}
                  <line x1={x1} y1={y} x2={x2} y2={y} stroke="transparent" strokeWidth={28} />
                  <line
                    x1={x1 + 6}
                    y1={y}
                    x2={x2 - 6}
                    y2={y}
                    stroke={taken ? '#E9C686' : 'rgba(255,255,255,0.12)'}
                    strokeWidth={taken ? 6 : 4}
                    strokeLinecap="round"
                  />
                </g>
              );
            })
          )}

          {/* Vertical Edges */}
          {state.vEdges.map((row, r) =>
            row.map((taken, c) => {
              const x = pad + c * step;
              const y1 = pad + r * step;
              const y2 = y1 + step;
              const disabled = taken || finished || (mode === 'ai' && state.turn === 2);
              return (
                <g
                  key={`v_${r}_${c}`}
                  onClick={() => !disabled && applyEdge({ orientation: 'v', row: r, col: c })}
                  className={disabled ? '' : 'cursor-pointer group'}
                >
                  <line x1={x} y1={y1} x2={x} y2={y2} stroke="transparent" strokeWidth={28} />
                  <line
                    x1={x}
                    y1={y1 + 6}
                    x2={x}
                    y2={y2 - 6}
                    stroke={taken ? '#38BDF8' : 'rgba(255,255,255,0.12)'}
                    strokeWidth={taken ? 6 : 4}
                    strokeLinecap="round"
                  />
                </g>
              );
            })
          )}

          {/* Dots */}
          {Array.from({ length: size + 1 }).map((_, r) =>
            Array.from({ length: size + 1 }).map((__, c) => (
              <circle
                key={`dot_${r}_${c}`}
                cx={pad + c * step}
                cy={pad + r * step}
                r={6.5}
                fill="#F5EFE6"
              />
            ))
          )}
        </svg>
      </div>

      <button
        type="button"
        onClick={() => reset(size, mode)}
        className="w-full min-h-[48px] rounded-2xl border border-white/[0.1] bg-[#10141C] text-sm font-black text-[#F5EFE6] flex items-center justify-center gap-2 cursor-pointer"
      >
        <RotateCcw className="w-4 h-4 text-[#E9C686]" />
        <span>إعادة اللوحة</span>
      </button>
    </div>
  );
}

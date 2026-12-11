import { HelpCircle, Lightbulb, Target, Trophy, X } from 'lucide-react';
import { GAMES_META, type GameId } from '../shared/types';

interface RulesModalProps {
  gameId: GameId | null;
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ gameId, open, onClose }: RulesModalProps) {
  if (!open || !gameId) return null;
  const meta = GAMES_META.find((g) => g.id === gameId);
  if (!meta) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`قوانين ${meta.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-pop-in max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-800 bg-slate-900 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-amber-400">
                {meta.competitionBadge} · {meta.interactionBadge}
              </p>
              <h2 className="text-base font-extrabold text-white">{meta.title}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق القوانين"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 text-sm leading-relaxed">
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
              <Lightbulb className="h-4 w-4" />
              <span>💡 كيف تمشي الجلسة؟</span>
            </p>
            <p className="font-semibold text-amber-100">{meta.sessionGuide}</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-amber-400">
              <Target className="h-4 w-4" />
              <span>🎯 الهدف</span>
            </p>
            <p className="text-slate-200">{meta.goal}</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
            <p className="mb-1 text-xs font-extrabold text-sky-400">🕹️ طريقة اللعب</p>
            <p className="text-slate-200">{meta.howToPlay}</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
              <Trophy className="h-4 w-4" />
              <span>🏆 النقاط</span>
            </p>
            <p className="text-slate-200">{meta.scoring}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-amber-500 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
        >
          فهمت، نكمّل اللعب!
        </button>
      </div>
    </div>
  );
}

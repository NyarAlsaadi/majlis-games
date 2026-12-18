import { Timer, UserCheck, Zap } from 'lucide-react';
import type { DuelPacingMode } from '../../shared/soloTypes';

export interface DuelModeOption {
  id: DuelPacingMode;
  title: string;
  subtitle: string;
  badge?: string;
}

export const DUEL_MODE_OPTIONS: readonly DuelModeOption[] = [
  {
    id: 'INDEPENDENT',
    title: 'سباق حر مستقل',
    subtitle: 'نفس الأسئلة: كل لاعب يجاوب ويتقدم بسرعته، والأعلى نقاطاً أو الأسرع يفوز',
    badge: 'موصى به'
  },
  {
    id: 'BUZZ_RACE',
    title: 'أول من يجاوب صح (الجرس ⚡)',
    subtitle: 'سباق لحظي على نفس السؤال؛ أول إجابة صحيحة تخطف النقاط وينتقل الطرفان معاً'
  },
  {
    id: 'SYNC_ROUND',
    title: 'مواجهة متزامنة بمؤقت مشترك ⏱️',
    subtitle: 'نفس السؤال بوقت موحد للطرفين، وتُكشف الإجابة وينتقل الجيم عند انتهائكما أو الوقت'
  }
];

export function getDuelModeMeta(mode?: DuelPacingMode): DuelModeOption {
  return DUEL_MODE_OPTIONS.find((m) => m.id === mode) ?? DUEL_MODE_OPTIONS[0];
}

interface DuelModeSelectorProps {
  value: DuelPacingMode;
  onChange: (mode: DuelPacingMode) => void;
}

export function DuelModeSelector({ value, onChange }: DuelModeSelectorProps) {
  return (
    <div className="space-y-2 rounded-2xl border border-white/10 bg-[#07080B]/85 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-amber-300">نظام المواجهة (١ ضد ١):</span>
        <span className="text-[11px] font-bold text-slate-400">يحدده المنشئ</span>
      </div>
      <div className="grid gap-2">
        {DUEL_MODE_OPTIONS.map((opt) => {
          const active = value === opt.id;
          const Icon =
            opt.id === 'BUZZ_RACE' ? Zap : opt.id === 'SYNC_ROUND' ? Timer : UserCheck;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              data-testid={`duel-mode-${opt.id}`}
              className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-right transition-colors ${
                active
                  ? 'border-[#D4A359] bg-[#D4A359]/14 text-white shadow-[inset_0_1px_0_rgba(212,163,89,0.28)]'
                  : 'border-slate-800 bg-slate-950/90 text-slate-300 hover:border-slate-700'
              }`}
            >
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                  active
                    ? 'border-[#D4A359]/60 bg-[#D4A359]/20 text-[#F3D79B]'
                    : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-extrabold">{opt.title}</span>
                  {opt.badge && (
                    <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                      {opt.badge}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-400">
                  {opt.subtitle}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

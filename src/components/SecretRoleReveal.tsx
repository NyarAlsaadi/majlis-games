import { useState, type ReactNode } from 'react';
import { Eye, EyeOff, Lock, Unlock } from 'lucide-react';

interface SecretRoleRevealProps {
  title?: string;
  hideLabel?: string;
  showLabel?: string;
  defaultHidden?: boolean;
  className?: string;
  children: ReactNode;
}

export function SecretRoleReveal({
  title = 'معلوماتك السرية',
  hideLabel = 'إخفاء الدور 👁️',
  showLabel = 'إظهار الدور 👁️',
  defaultHidden = false,
  className = '',
  children
}: SecretRoleRevealProps) {
  const [hidden, setHidden] = useState(defaultHidden);
  const [peeking, setPeeking] = useState(false);

  const isVisible = !hidden || peeking;

  return (
    <div className={`rounded-2xl border border-slate-800 bg-slate-950 p-4 ${className}`}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-amber-400">{title}</span>
        <div className="flex items-center gap-1.5">
          {hidden && (
            <button
              type="button"
              onPointerDown={() => setPeeking(true)}
              onPointerUp={() => setPeeking(false)}
              onPointerLeave={() => setPeeking(false)}
              onPointerCancel={() => setPeeking(false)}
              data-testid="hold-to-peek-btn"
              className="flex min-h-[38px] select-none items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-extrabold text-amber-300 transition-colors active:bg-amber-500/30"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>استمرار للنظرة السريعة</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPeeking(false);
              setHidden((prev) => !prev);
            }}
            aria-pressed={!hidden}
            aria-label={hidden ? 'فتح الدرع وإظهار المعلومات السرية' : 'تفعيل درع الخصوصية وإخفاء الشاشة'}
            data-testid="privacy-shield-toggle"
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 transition-colors hover:border-amber-400/60 hover:bg-slate-800"
          >
            {hidden ? <Unlock className="h-3.5 w-3.5 text-amber-400" /> : <Lock className="h-3.5 w-3.5 text-slate-400" />}
            {hidden ? <Eye className="h-3.5 w-3.5 text-amber-400" /> : <EyeOff className="h-3.5 w-3.5 text-slate-400" />}
            <span>{hidden ? showLabel : hideLabel}</span>
          </button>
        </div>
      </div>

      {!isVisible ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/60 py-5 text-center text-xs font-bold text-slate-400">
          🔒 تم حجب المعلومات عن الجالسين بجانبك — اضغط مطولاً «استمرار للنظرة السريعة» أو «{showLabel}»
        </div>
      ) : (
        children
      )}
    </div>
  );
}

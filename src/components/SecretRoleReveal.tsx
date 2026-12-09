import { useState, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';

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

  return (
    <div className={`rounded-2xl border border-slate-800 bg-slate-950 p-4 ${className}`}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-amber-400">{title}</span>
        <button
          type="button"
          onClick={() => setHidden((prev) => !prev)}
          aria-pressed={!hidden}
          className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 transition-colors hover:border-amber-400/60 hover:bg-slate-800"
        >
          {hidden ? <Eye className="h-3.5 w-3.5 text-amber-400" /> : <EyeOff className="h-3.5 w-3.5 text-slate-400" />}
          <span>{hidden ? showLabel : hideLabel}</span>
        </button>
      </div>

      {hidden ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/60 py-5 text-center text-xs font-bold text-slate-400">
          تم إخفاء الشاشة عن المتطفلين — اضغط «{showLabel}» عند التأكد من خلو محيطك
        </div>
      ) : (
        children
      )}
    </div>
  );
}

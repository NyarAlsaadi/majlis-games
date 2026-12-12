import { Check, Delete, RotateCcw } from 'lucide-react';
import type { WordleLetterEvaluation } from '../../engine/soloGamesLogic';

export const IOS_ARABIC_ROW_1 = ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج'] as const;
export const IOS_ARABIC_ROW_2 = ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'] as const;
export const IOS_ARABIC_ROW_3 = ['ذ', 'ء', 'ؤ', 'ر', 'ى', 'ة', 'و', 'ز', 'ظ'] as const;

const EVAL_CLASSES: Record<WordleLetterEvaluation, string> = {
  correct: 'border-emerald-500 bg-emerald-600 text-white shadow-sm shadow-emerald-950/50',
  present: 'border-amber-400 bg-amber-500 text-slate-950 shadow-sm shadow-amber-950/50',
  absent: 'border-slate-800 bg-slate-900/90 text-slate-500'
};

interface ArabicKeyboardProps {
  onChar: (char: string) => void;
  onBackspace: () => void;
  onSubmit?: () => void;
  onClear?: () => void;
  disabled?: boolean;
  submitDisabled?: boolean;
  submitLabel?: string;
  clearLabel?: string;
  showActionBar?: boolean;
  letterStatuses?: Record<string, WordleLetterEvaluation>;
  disabledKeys?: string[];
  resolveStatusKey?: (key: string) => string;
}

export function ArabicKeyboard({
  onChar,
  onBackspace,
  onSubmit,
  onClear,
  disabled = false,
  submitDisabled = false,
  submitLabel = 'إدخال / تحقق ✅',
  clearLabel = 'مسح الكلمة',
  showActionBar = true,
  letterStatuses,
  disabledKeys = [],
  resolveStatusKey
}: ArabicKeyboardProps) {
  const disabledSet = new Set(disabledKeys);

  const renderCharKey = (key: string) => {
    const statusKey = resolveStatusKey ? resolveStatusKey(key) : key;
    const keyEval = letterStatuses?.[statusKey] ?? letterStatuses?.[key];
    const isKeyDisabled = disabled || disabledSet.has(key);
    const colorClass = disabledSet.has(key)
      ? 'border-slate-900 bg-slate-950/60 text-slate-600'
      : keyEval
        ? EVAL_CLASSES[keyEval]
        : 'border-slate-700/90 bg-slate-800/95 text-slate-100 hover:border-slate-500 hover:bg-slate-700';

    return (
      <button
        key={key}
        type="button"
        disabled={isKeyDisabled}
        onClick={() => onChar(key)}
        aria-label={key}
        data-testid={`arabic-key-${key}`}
        className={`flex min-h-[44px] w-full select-none items-center justify-center rounded-lg border text-base font-bold transition-transform active:scale-95 touch-manipulation sm:text-lg disabled:cursor-not-allowed disabled:opacity-45 ${colorClass}`}
      >
        {key}
      </button>
    );
  };

  return (
    <div
      dir="rtl"
      data-testid="ios-arabic-keyboard"
      className="w-full select-none space-y-1.5 rounded-2xl border border-slate-800/90 bg-slate-950/90 p-1.5 sm:p-2"
    >
      {/* Row 1: 11 keys */}
      <div className="grid grid-cols-11 gap-1">
        {IOS_ARABIC_ROW_1.map(renderCharKey)}
      </div>

      {/* Row 2: 11 keys */}
      <div className="grid grid-cols-11 gap-1">
        {IOS_ARABIC_ROW_2.map(renderCharKey)}
      </div>

      {/* Row 3: 9 keys + Backspace (2 cols) = 11 cols */}
      <div className="grid grid-cols-11 gap-1">
        {IOS_ARABIC_ROW_3.map(renderCharKey)}
        <button
          type="button"
          disabled={disabled}
          onClick={onBackspace}
          aria-label="مسح حرف"
          data-testid="arabic-key-backspace"
          className="col-span-2 flex min-h-[44px] w-full select-none items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-rose-300 transition-transform hover:bg-slate-700 active:scale-95 touch-manipulation disabled:opacity-45"
        >
          <Delete className="h-4 w-4 sm:h-5 sm:w-5" />
        </button>
      </div>

      {/* Row 4: Action Bar */}
      {showActionBar && (onSubmit || onClear) && (
        <div className="grid grid-cols-3 gap-1.5 pt-0.5">
          {onSubmit && (
            <button
              type="button"
              disabled={disabled || submitDisabled}
              onClick={onSubmit}
              data-testid="arabic-key-submit"
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 text-sm font-extrabold text-slate-950 transition-transform hover:bg-amber-400 active:scale-95 touch-manipulation disabled:cursor-not-allowed disabled:opacity-45 ${
                onClear ? 'col-span-2' : 'col-span-3'
              }`}
            >
              <Check className="h-4 w-4" />
              <span>{submitLabel}</span>
            </button>
          )}
          {onClear && (
            <button
              type="button"
              disabled={disabled}
              onClick={onClear}
              data-testid="arabic-key-clear"
              className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2.5 text-xs font-extrabold text-slate-200 transition-transform hover:bg-slate-700 active:scale-95 touch-manipulation disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{clearLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

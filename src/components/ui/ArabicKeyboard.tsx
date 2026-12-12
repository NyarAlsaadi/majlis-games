import { useState } from 'react';
import { Check, Delete, RotateCcw } from 'lucide-react';
import type { WordleLetterEvaluation } from '../../engine/soloGamesLogic';

export const IOS_ARABIC_ROW_1 = ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج'] as const;
export const IOS_ARABIC_ROW_2 = ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'] as const;
export const IOS_ARABIC_ROW_3 = ['ذ', 'ء', 'ؤ', 'ر', 'ى', 'ة', 'و', 'ز', 'ظ'] as const;

const EVAL_CLASSES: Record<WordleLetterEvaluation, string> = {
  correct: 'bg-emerald-600 active:bg-emerald-500 text-white shadow-[0_1px_0_rgba(0,0,0,0.65)]',
  present: 'bg-amber-500 active:bg-amber-400 text-slate-950 shadow-[0_1px_0_rgba(0,0,0,0.65)]',
  absent: 'bg-[#242426] active:bg-[#3a3a3c] text-white/40 shadow-[0_1px_0_rgba(0,0,0,0.5)]'
};

interface ArabicKeyboardProps {
  onChar: (char: string) => void;
  onBackspace: () => void;
  onSubmit?: () => void;
  onClear?: () => void;
  onSpace?: () => void;
  disabled?: boolean;
  submitDisabled?: boolean;
  submitLabel?: string;
  clearLabel?: string;
  showSpaceBar?: boolean;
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
  onSpace,
  disabled = false,
  submitDisabled = false,
  submitLabel = 'إدخال / تحقق ✅',
  clearLabel = 'مسح',
  showSpaceBar = false,
  showActionBar = true,
  letterStatuses,
  disabledKeys = [],
  resolveStatusKey
}: ArabicKeyboardProps) {
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const disabledSet = new Set(disabledKeys);

  const renderCharKey = (key: string) => {
    const statusKey = resolveStatusKey ? resolveStatusKey(key) : key;
    const keyEval = letterStatuses?.[statusKey] ?? letterStatuses?.[key];
    const isKeyDisabled = disabled || disabledSet.has(key);
    const colorClass = disabledSet.has(key)
      ? 'bg-[#242426]/65 text-white/25'
      : keyEval
        ? EVAL_CLASSES[keyEval]
        : 'bg-[#3a3a3c] active:bg-[#636366] text-white shadow-[0_1px_0_rgba(0,0,0,0.65)]';

    const showPreview = pressedKey === key && !isKeyDisabled;

    return (
      <button
        key={key}
        type="button"
        disabled={isKeyDisabled}
        onPointerDown={() => {
          if (!isKeyDisabled) setPressedKey(key);
        }}
        onPointerUp={() => setPressedKey(null)}
        onPointerCancel={() => setPressedKey(null)}
        onPointerLeave={() => setPressedKey((prev) => (prev === key ? null : prev))}
        onClick={() => onChar(key)}
        aria-label={key}
        data-testid={`arabic-key-${key}`}
        className={`relative flex h-[44px] w-full select-none items-center justify-center rounded-[6px] text-[20px] font-medium transition-transform duration-75 active:scale-95 touch-manipulation sm:h-[48px] sm:text-[22px] disabled:cursor-not-allowed disabled:opacity-45 ${colorClass}`}
      >
        {showPreview && (
          <span
            aria-hidden="true"
            data-testid="ios-key-preview"
            className="pointer-events-none absolute -top-11 left-1/2 z-20 -translate-x-1/2 rounded-lg bg-[#48484a] px-3 py-1 text-2xl font-bold text-white shadow-xl"
          >
            {key}
          </span>
        )}
        <span>{key}</span>
      </button>
    );
  };

  const hasSpace = showSpaceBar && Boolean(onSpace);

  return (
    <div
      dir="rtl"
      data-testid="ios-arabic-keyboard"
      className="mx-auto w-full max-w-xl select-none space-y-1.5 rounded-t-2xl border-t border-white/10 bg-[#1c1c1e]/95 px-1.5 pt-2 pb-safe sm:rounded-2xl sm:border sm:border-white/10 sm:p-2 backdrop-blur-md"
    >
      {/* Row 1: 11 equal keys */}
      <div className="grid grid-cols-11 gap-1 sm:gap-1.5">
        {IOS_ARABIC_ROW_1.map(renderCharKey)}
      </div>

      {/* Row 2: 11 equal keys */}
      <div className="grid grid-cols-11 gap-1 sm:gap-1.5">
        {IOS_ARABIC_ROW_2.map(renderCharKey)}
      </div>

      {/* Row 3: 9 letter keys + Backspace (col-span-2 on far left in RTL) */}
      <div className="grid grid-cols-11 gap-1 sm:gap-1.5">
        {IOS_ARABIC_ROW_3.map(renderCharKey)}
        <button
          type="button"
          disabled={disabled}
          onClick={onBackspace}
          aria-label="مسح حرف"
          data-testid="arabic-key-backspace"
          className="col-span-2 flex h-[44px] w-full select-none items-center justify-center rounded-[6px] bg-[#2c2c2e] text-white shadow-[0_1px_0_rgba(0,0,0,0.65)] transition-transform duration-75 active:scale-95 active:bg-[#48484a] touch-manipulation sm:h-[48px] disabled:opacity-40"
        >
          <Delete className="h-5 w-5" />
        </button>
      </div>

      {/* Row 4: iOS Bottom Action Row */}
      {showActionBar && (onSubmit || onClear || hasSpace) && (
        <div className="flex items-center gap-1.5 pt-0.5">
          {onClear && (
            <button
              type="button"
              disabled={disabled}
              onClick={onClear}
              data-testid="arabic-key-clear"
              className="flex h-[44px] shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] bg-[#2c2c2e] px-3.5 text-sm font-semibold text-white shadow-[0_1px_0_rgba(0,0,0,0.65)] transition-transform duration-75 active:scale-95 active:bg-[#48484a] touch-manipulation sm:h-[46px] disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{clearLabel}</span>
            </button>
          )}

          {hasSpace && onSpace && (
            <button
              type="button"
              disabled={disabled}
              onClick={onSpace}
              data-testid="arabic-key-space"
              className="flex h-[44px] flex-1 select-none items-center justify-center whitespace-nowrap rounded-[6px] bg-[#3a3a3c] px-4 text-sm font-medium text-white shadow-[0_1px_0_rgba(0,0,0,0.65)] transition-transform duration-75 active:scale-95 active:bg-[#636366] touch-manipulation sm:h-[46px] disabled:opacity-40"
            >
              مسافة
            </button>
          )}

          {onSubmit && (
            <button
              type="button"
              disabled={disabled || submitDisabled}
              onClick={onSubmit}
              data-testid="arabic-key-submit"
              className={`flex h-[44px] select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] px-4 text-sm font-bold shadow-[0_1px_0_rgba(0,0,0,0.65)] transition-all duration-75 active:scale-95 touch-manipulation sm:h-[46px] ${
                hasSpace ? 'shrink-0 min-w-[116px]' : 'flex-1'
              } ${
                disabled || submitDisabled
                  ? 'cursor-not-allowed bg-[#2c2c2e] text-white/35'
                  : 'bg-[#0a84ff] text-white active:bg-[#409cff]'
              }`}
            >
              <Check className="h-4 w-4 shrink-0" />
              <span>{submitLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

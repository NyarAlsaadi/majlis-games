import { Check, Delete } from 'lucide-react';

interface NumericKeypadProps {
  onDigit: (digit: number) => void;
  onBackspace: () => void;
  onSubmit?: () => void;
  disabled?: boolean;
  submitDisabled?: boolean;
  submitLabel?: string;
  hideZero?: boolean;
  disabledDigits?: number[];
  activeDigit?: number | null;
}

export function NumericKeypad({
  onDigit,
  onBackspace,
  onSubmit,
  disabled = false,
  submitDisabled = false,
  submitLabel = 'تأكيد ✅',
  hideZero = false,
  disabledDigits = [],
  activeDigit = null
}: NumericKeypadProps) {
  const disabledSet = new Set(disabledDigits);

  const renderDigitButton = (digit: number) => {
    const isDigitDisabled = disabled || disabledSet.has(digit);
    const isActive = activeDigit === digit;
    return (
      <button
        key={digit}
        type="button"
        disabled={isDigitDisabled}
        onClick={() => onDigit(digit)}
        aria-label={`رقم ${digit}`}
        data-testid={`numpad-digit-${digit}`}
        className={`flex min-h-[50px] select-none items-center justify-center rounded-xl border text-xl font-bold tabular-nums transition-transform active:scale-95 touch-manipulation disabled:cursor-not-allowed disabled:opacity-30 ${
          isActive
            ? 'border-sky-400 bg-sky-500/25 text-sky-200'
            : 'border-slate-700 bg-slate-800/95 text-white hover:border-sky-400/70 hover:bg-slate-700'
        }`}
      >
        {digit}
      </button>
    );
  };

  return (
    <div
      dir="ltr"
      data-testid="numeric-keypad"
      className="grid w-full select-none grid-cols-3 gap-2 rounded-2xl border border-slate-800/90 bg-slate-950/90 p-2.5"
    >
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(renderDigitButton)}

      {!(hideZero && !onSubmit) && (
        <>
          {/* Bottom Row: مسح ⌫ | 0 | تأكيد ✅ */}
          <button
            type="button"
            disabled={disabled}
            onClick={onBackspace}
            aria-label="مسح"
            data-testid="numpad-backspace"
            className="flex min-h-[50px] select-none items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 text-sm font-extrabold text-rose-300 transition-transform hover:bg-slate-800 active:scale-95 touch-manipulation disabled:opacity-35"
          >
            <Delete className="h-4 w-4" />
            <span>مسح</span>
          </button>

          {hideZero ? (
            <div aria-hidden="true" className="min-h-[50px]" />
          ) : (
            renderDigitButton(0)
          )}

          {onSubmit ? (
            <button
              type="button"
              disabled={disabled || submitDisabled}
              onClick={onSubmit}
              data-testid="numpad-submit"
              className="flex min-h-[50px] select-none items-center justify-center gap-1 rounded-xl bg-amber-500 px-2 text-sm font-extrabold text-slate-950 transition-transform hover:bg-amber-400 active:scale-95 touch-manipulation disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Check className="h-4 w-4" />
              <span>{submitLabel}</span>
            </button>
          ) : (
            <div aria-hidden="true" className="min-h-[50px]" />
          )}
        </>
      )}
    </div>
  );
}

import { Check, Delete } from 'lucide-react';

interface NumericKeypadProps {
  onDigit: (digit: number) => void;
  onBackspace: () => void;
  onClear?: () => void;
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
  onClear,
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
        className={`flex h-[48px] select-none items-center justify-center rounded-lg text-xl font-semibold tabular-nums shadow-[0_1px_0_rgba(0,0,0,0.65)] transition-transform duration-75 active:scale-95 touch-manipulation disabled:cursor-not-allowed disabled:opacity-30 ${
          isActive
            ? 'bg-[#0a84ff] text-white'
            : 'bg-[#3a3a3c] text-white active:bg-[#636366]'
        }`}
      >
        {digit}
      </button>
    );
  };

  const handleClear = onClear ?? onBackspace;

  return (
    <div
      dir="ltr"
      data-testid="numeric-keypad"
      className="mx-auto w-full max-w-sm select-none rounded-2xl border border-white/10 bg-[#1c1c1e]/95 p-2 backdrop-blur-md"
    >
      {/* Authentic iOS 3x4 Numeric Keypad */}
      <div className="grid grid-cols-3 gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(renderDigitButton)}

        <button
          type="button"
          disabled={disabled}
          onClick={handleClear}
          aria-label="مسح الكل"
          data-testid="numpad-clear"
          className="flex h-[48px] select-none items-center justify-center whitespace-nowrap rounded-lg bg-[#2c2c2e] text-sm font-semibold text-white/90 shadow-[0_1px_0_rgba(0,0,0,0.65)] transition-transform duration-75 active:scale-95 active:bg-[#48484a] touch-manipulation disabled:opacity-35"
        >
          مسح
        </button>

        {hideZero ? (
          <div aria-hidden="true" className="h-[48px]" />
        ) : (
          renderDigitButton(0)
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={onBackspace}
          aria-label="حذف رقم"
          data-testid="numpad-backspace"
          className="flex h-[48px] select-none items-center justify-center rounded-lg bg-[#2c2c2e] text-white shadow-[0_1px_0_rgba(0,0,0,0.65)] transition-transform duration-75 active:scale-95 active:bg-[#48484a] touch-manipulation disabled:opacity-35"
        >
          <Delete className="h-5 w-5" />
        </button>
      </div>

      {onSubmit && (
        <button
          type="button"
          disabled={disabled || submitDisabled}
          onClick={onSubmit}
          data-testid="numpad-submit"
          className={`mt-1.5 flex h-[48px] w-full select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-base font-bold shadow-[0_1px_0_rgba(0,0,0,0.65)] transition-all duration-75 active:scale-[0.99] touch-manipulation ${
            disabled || submitDisabled
              ? 'cursor-not-allowed bg-[#2c2c2e] text-white/35'
              : 'bg-[#0a84ff] text-white active:bg-[#409cff]'
          }`}
        >
          <Check className="h-4 w-4" />
          <span>{submitLabel}</span>
        </button>
      )}
    </div>
  );
}

import { Infinity as InfinityIcon, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  clampCustomRounds,
  formatRoundsArabicLabel,
  getAutoRoundCoverageHint,
  getSmartAutoRounds,
  MAX_ROUNDS,
  MIN_ROUNDS,
  ROUND_PRESETS,
  type RoundConfigMode,
  type RoundConfigurableGameId,
  type StoredRoundPreference
} from '../utils/roundConfig';
import { toArabicDigits } from '../engine/gameLogic';

interface RoundConfigControlProps {
  gameId: RoundConfigurableGameId | string;
  playerCount?: number;
  mode?: 'party' | 'solo' | 'duel';
  preference: StoredRoundPreference;
  resolvedRounds: number | null;
  disabled?: boolean;
  allowUnlimited?: boolean;
  onChange: (nextPref: StoredRoundPreference, resolvedRounds: number | null) => void;
}

export function RoundConfigControl({
  gameId,
  playerCount = 4,
  mode = 'party',
  preference,
  resolvedRounds,
  disabled = false,
  allowUnlimited = true,
  onChange
}: RoundConfigControlProps) {
  const smartAuto = getSmartAutoRounds(gameId, playerCount, mode);
  const autoHint = getAutoRoundCoverageHint(gameId, playerCount, mode);

  const selectMode = (nextMode: RoundConfigMode) => {
    if (disabled) return;
    if (nextMode === 'AUTO') {
      const nextPref: StoredRoundPreference = {
        mode: 'AUTO',
        customRounds: preference.customRounds
      };
      onChange(nextPref, smartAuto);
      return;
    }
    if (nextMode === 'UNLIMITED') {
      const nextPref: StoredRoundPreference = {
        mode: 'UNLIMITED',
        customRounds: preference.customRounds
      };
      onChange(nextPref, null);
      return;
    }
    const clamped = clampCustomRounds(
      preference.customRounds,
      typeof smartAuto === 'number' ? smartAuto : 5
    );
    const nextPref: StoredRoundPreference = {
      mode: 'CUSTOM',
      customRounds: clamped
    };
    onChange(nextPref, clamped);
  };

  const setCustomValue = (nextVal: number) => {
    if (disabled) return;
    const clamped = clampCustomRounds(nextVal, preference.customRounds);
    onChange({ mode: 'CUSTOM', customRounds: clamped }, clamped);
  };

  return (
    <div
      data-testid="round-config-control"
      className="space-y-2.5 rounded-2xl border border-white/10 bg-[#07080B]/85 p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-slate-200">عدد الجولات:</span>
          <span
            data-testid="round-config-resolved-label"
            className="rounded-lg border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-xs font-extrabold text-amber-300 tabular-nums"
          >
            {formatRoundsArabicLabel(resolvedRounds)}
          </span>
        </div>

        {!disabled && preference.mode !== 'AUTO' && (
          <button
            type="button"
            onClick={() => selectMode('AUTO')}
            data-testid="round-reset-auto-btn"
            className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 text-[11px] font-bold text-slate-300 hover:border-amber-400 hover:text-amber-300"
          >
            <RotateCcw className="h-3 w-3" />
            <span>تلقائي</span>
          </button>
        )}
      </div>

      {/* 3 Mode Pills */}
      <div className={`grid gap-1.5 ${allowUnlimited ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <button
          type="button"
          disabled={disabled}
          onClick={() => selectMode('AUTO')}
          data-testid="round-mode-auto"
          className={`min-h-[40px] whitespace-nowrap rounded-xl border px-2 text-xs font-extrabold transition-colors disabled:opacity-60 ${
            preference.mode === 'AUTO'
              ? 'border-amber-400 bg-amber-500 text-slate-950'
              : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
          }`}
        >
          تلقائي {smartAuto === null ? '(♾️)' : `(${toArabicDigits(smartAuto)})`}
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => selectMode('CUSTOM')}
          data-testid="round-mode-custom"
          className={`min-h-[40px] whitespace-nowrap rounded-xl border px-2 text-xs font-extrabold transition-colors disabled:opacity-60 ${
            preference.mode === 'CUSTOM'
              ? 'border-amber-400 bg-amber-500 text-slate-950'
              : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
          }`}
        >
          مخصص (١–٣٠)
        </button>

        {allowUnlimited && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => selectMode('UNLIMITED')}
            data-testid="round-mode-unlimited"
            className={`inline-flex min-h-[40px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-2 text-xs font-extrabold transition-colors disabled:opacity-60 ${
              preference.mode === 'UNLIMITED'
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
            }`}
          >
            <InfinityIcon className="h-3.5 w-3.5" />
            <span>مفتوح</span>
          </button>
        )}
      </div>

      {/* Custom Stepper & Quick Presets */}
      {preference.mode === 'CUSTOM' && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-1.5">
            <button
              type="button"
              disabled={disabled || preference.customRounds <= MIN_ROUNDS}
              onClick={() => setCustomValue(preference.customRounds - 1)}
              aria-label="تقليل الجولات"
              data-testid="round-step-minus"
              className="flex h-9 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400 disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>

            <span
              data-testid="round-custom-value"
              className="text-base font-black text-amber-300 tabular-nums"
            >
              {toArabicDigits(preference.customRounds)} {preference.customRounds === 1 ? 'جولة' : preference.customRounds === 2 ? 'جولتان' : preference.customRounds <= 10 ? 'جولات' : 'جولة'}
            </span>

            <button
              type="button"
              disabled={disabled || preference.customRounds >= MAX_ROUNDS}
              onClick={() => setCustomValue(preference.customRounds + 1)}
              aria-label="زيادة الجولات"
              data-testid="round-step-plus"
              className="flex h-9 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            {ROUND_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={disabled}
                onClick={() => setCustomValue(preset)}
                data-testid={`round-preset-${preset}`}
                className={`min-h-[34px] rounded-lg border text-xs font-extrabold tabular-nums transition-colors disabled:opacity-60 ${
                  preference.customRounds === preset
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                }`}
              >
                {toArabicDigits(preset)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Dynamic Arabic Coverage Hint */}
      <p className="text-[11px] font-semibold leading-relaxed text-slate-400">
        {preference.mode === 'UNLIMITED'
          ? 'تستمر الجولات بلا حدود حتى يضغط المضيف على "إنهاء اللعبة وإعلان النتائج 🏁".'
          : preference.mode === 'CUSTOM'
            ? `سيُلعب ${formatRoundsArabicLabel(resolvedRounds)} بتناوب عادل للأدوار بين الحضور.`
            : autoHint}
      </p>
      {disabled && (
        <p className="text-[11px] font-semibold text-amber-400/80">
          يتحكم المضيف في تحديد عدد الجولات.
        </p>
      )}
    </div>
  );
}

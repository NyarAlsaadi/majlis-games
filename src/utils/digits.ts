const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٫': '.',
  '،': '.',
  '−': '-'
};

/**
 * Normalizes Arabic-Indic / Persian digits to standard ASCII digits (0-9).
 */
export function normalizeNumericInput(raw: string): string {
  return raw.replace(/[٠-٩۰-۹٫،−]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

export const normalizeDigits = normalizeNumericInput;

/**
 * Strips non-numeric characters (keeping optional leading minus & one decimal point)
 * after normalizing Arabic digits, suitable for numeric text inputs.
 */
export function sanitizeNumericField(raw: string, allowDecimal = false, allowNegative = false): string {
  const normalized = normalizeNumericInput(raw).trim();
  let out = '';
  let hasDot = false;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch >= '0' && ch <= '9') {
      out += ch;
    } else if (allowNegative && ch === '-' && out.length === 0) {
      out += ch;
    } else if (allowDecimal && ch === '.' && !hasDot) {
      hasDot = true;
      out += ch;
    }
  }
  return out;
}

/**
 * Parses a localized Arabic/English numeric string into a finite number or null.
 */
export function parseNormalizedNumber(raw: string | number): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const normalized = normalizeNumericInput(raw).trim();
  if (!normalized || normalized === '-' || normalized === '.') return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

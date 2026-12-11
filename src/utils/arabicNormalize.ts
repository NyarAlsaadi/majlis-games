export interface ArabicNormalizeOptions {
  stripAl?: boolean;
}

/**
 * Normalizes Arabic text for comparison, deduplication, and fuzzy grouping:
 * - trims and collapses whitespace
 * - removes Arabic diacritics (تشكيل) and tatweel (ـ)
 * - unifies Alef forms (أ إ آ ٱ -> ا), ة -> ه, ى -> ي
 * - strips punctuation and lowercases ASCII characters
 * - optionally removes leading "ال" from words longer than 3 chars
 */
export function normalizeArabicWord(
  input: string,
  options: ArabicNormalizeOptions = {}
): string {
  const { stripAl = false } = options;
  const base = input
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  if (!stripAl || !base) return base;
  return base
    .split(' ')
    .map((word) => stripLeadingAl(word))
    .join(' ')
    .trim();
}

export function stripLeadingAl(word: string): string {
  const w = word.trim();
  if (w.length > 3 && w.startsWith('ال')) {
    return w.slice(2);
  }
  return w;
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prevDiag = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        prevDiag + cost
      );
      prevDiag = temp;
    }
  }
  return dp[n];
}

export function isFuzzyArabicMatch(a: string, b: string): boolean {
  const normA = normalizeArabicWord(a, { stripAl: false });
  const normB = normalizeArabicWord(b, { stripAl: false });
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const stemA = normalizeArabicWord(a, { stripAl: true });
  const stemB = normalizeArabicWord(b, { stripAl: true });
  if (stemA && stemA === stemB) return true;

  if (Math.min(normA.length, normB.length) >= 4 && levenshteinDistance(normA, normB) <= 1) {
    return true;
  }
  if (Math.min(stemA.length, stemB.length) >= 4 && levenshteinDistance(stemA, stemB) <= 1) {
    return true;
  }
  return false;
}

export function startsWithNormalizedArabicLetter(word: string, targetLetter: string): boolean {
  const normWord = normalizeArabicWord(word, { stripAl: false });
  const normTarget = normalizeArabicWord(targetLetter, { stripAl: false });
  if (!normWord || !normTarget) return false;
  const firstLetter = normTarget[0];
  if (normWord.startsWith(firstLetter)) return true;

  // Allow optional "ال" prefix if the remaining word starts with targetLetter
  const stemmed = stripLeadingAl(normWord);
  if (stemmed !== normWord && stemmed.startsWith(firstLetter)) return true;

  return false;
}

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9'
};

export function normalizeRoomCodeInput(raw: string): string {
  return raw
    .split('')
    .map((ch) => ARABIC_DIGIT_MAP[ch] ?? ch)
    .join('')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}


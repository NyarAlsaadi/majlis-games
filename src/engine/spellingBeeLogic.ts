import type { SpellingBeePuzzle, SpellingBeeWord } from '../data/spellingBeeData';
import { normalizeArabicWord } from '../utils/arabicNormalize';
import { mulberry32, seededShuffle } from '../utils/seededRandom';
import { readPersistedBag, writePersistedBag } from './smartRandom';

export const SPELLING_BEE_BAG_KEY = 'spelling_bee_puzzles';
export const SPELLING_BEE_MAX_TYPED = 12;
export const SPELLING_BEE_DEFAULT_DUEL_MINUTES = 3;

export interface SpellingBeeRankDef {
  id: string;
  label: string;
  pct: number;
  icon: string;
}

export const SPELLING_BEE_RANKS: readonly SpellingBeeRankDef[] = [
  { id: 'beginner', label: 'مبتدئ', pct: 0, icon: '🌱' },
  { id: 'rising', label: 'ناشئ', pct: 10, icon: '✨' },
  { id: 'skilled', label: 'متقن', pct: 22, icon: '🔷' },
  { id: 'pro', label: 'بارع', pct: 40, icon: '⭐' },
  { id: 'genius', label: 'عبقري', pct: 60, icon: '🔥' },
  { id: 'legend', label: 'أسطورة', pct: 85, icon: '💎' },
  { id: 'queen', label: 'ملك الخلية 👑', pct: 100, icon: '👑' }
];

export interface SpellingBeeRankProgress {
  currentRank: SpellingBeeRankDef;
  currentIndex: number;
  nextRank: SpellingBeeRankDef | null;
  pointsToNext: number;
  progressPct: number; // 0..100
  thresholds: number[];
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function hashStringSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

export function scoreSpellingBeeWord(normalized: string, isPangram: boolean): number {
  const base = normalized.length <= 3 ? 1 : normalized.length;
  return base + (isPangram ? 7 : 0);
}

export function getRankThresholds(maxPoints: number): number[] {
  const safeMax = Math.max(1, Math.round(maxPoints));
  return SPELLING_BEE_RANKS.map((r) =>
    r.pct === 0 ? 0 : r.pct === 100 ? safeMax : Math.ceil((safeMax * r.pct) / 100)
  );
}

export function getSpellingBeeRankProgress(
  score: number,
  maxPoints: number
): SpellingBeeRankProgress {
  const safeScore = Math.max(0, Math.round(score));
  const safeMax = Math.max(1, Math.round(maxPoints));
  const thresholds = getRankThresholds(safeMax);

  let currentIndex = 0;
  for (let i = 0; i < thresholds.length; i++) {
    if (safeScore >= thresholds[i]) {
      currentIndex = i;
    }
  }

  const currentRank = SPELLING_BEE_RANKS[currentIndex];
  const nextRank = currentIndex < SPELLING_BEE_RANKS.length - 1 ? SPELLING_BEE_RANKS[currentIndex + 1] : null;
  const nextThreshold = nextRank ? thresholds[currentIndex + 1] : safeMax;
  const pointsToNext = nextRank ? Math.max(0, nextThreshold - safeScore) : 0;
  const progressPct = Math.min(100, Math.max(0, (safeScore / safeMax) * 100));

  return {
    currentRank,
    currentIndex,
    nextRank,
    pointsToNext,
    progressPct,
    thresholds
  };
}

export type SpellingBeeSubmitStatus =
  | 'accepted'
  | 'pangram'
  | 'too_short'
  | 'missing_center'
  | 'outside_letter'
  | 'already_found'
  | 'has_al_prefix'
  | 'not_in_list';

export interface SpellingBeeEvaluation {
  ok: boolean;
  status: SpellingBeeSubmitStatus;
  normalized: string;
  message: string;
  pointsEarned: number;
  wordEntry?: SpellingBeeWord;
}

export function evaluateSpellingBeeGuess(
  puzzle: SpellingBeePuzzle,
  rawGuess: string,
  foundNormalized: ReadonlySet<string>
): SpellingBeeEvaluation {
  const normalized = normalizeArabicWord(rawGuess).replace(/\s+/g, '');

  if (normalized.length < 3) {
    return {
      ok: false,
      status: 'too_short',
      normalized,
      message: 'أقل من ٣ أحرف',
      pointsEarned: 0
    };
  }

  const hiveSet = new Set(puzzle.letters);
  for (const ch of normalized) {
    if (!hiveSet.has(ch)) {
      return {
        ok: false,
        status: 'outside_letter',
        normalized,
        message: 'تستخدم حرفاً خارج الخلية',
        pointsEarned: 0
      };
    }
  }

  if (!normalized.includes(puzzle.centerLetter)) {
    return {
      ok: false,
      status: 'missing_center',
      normalized,
      message: `لا تحتوي الحرف الذهبي (${puzzle.centerLetter})`,
      pointsEarned: 0
    };
  }

  if (foundNormalized.has(normalized)) {
    return {
      ok: false,
      status: 'already_found',
      normalized,
      message: 'سبق ووجدتها! ✅',
      pointsEarned: 0
    };
  }

  const entry = puzzle.words.find((w) => w.normalized === normalized);
  if (!entry) {
    if (normalized.length > 3 && normalized.startsWith('ال')) {
      return {
        ok: false,
        status: 'has_al_prefix',
        normalized,
        message: 'جرّب الكلمة بدون (الـ) التعريف',
        pointsEarned: 0
      };
    }
    return {
      ok: false,
      status: 'not_in_list',
      normalized,
      message: 'غير مدرجة في قائمة هذه الخلية',
      pointsEarned: 0
    };
  }

  const isPangram = Boolean(entry.isPangram);
  const pointsEarned = scoreSpellingBeeWord(entry.normalized, isPangram);

  return {
    ok: true,
    status: isPangram ? 'pangram' : 'accepted',
    normalized: entry.normalized,
    message: isPangram ? `شاملة! +${pointsEarned}` : `رائع! +${pointsEarned} نقطة`,
    pointsEarned,
    wordEntry: entry
  };
}

export function pickDailySpellingBeePuzzle(
  puzzles: readonly SpellingBeePuzzle[],
  dateKey = getLocalDateKey()
): SpellingBeePuzzle {
  const seed = hashStringSeed(`majlis_spelling_bee_daily_${dateKey}`);
  const idx = seed % puzzles.length;
  return puzzles[idx];
}

export function pickSeededSpellingBeePuzzle(
  puzzles: readonly SpellingBeePuzzle[],
  matchSeed: number
): SpellingBeePuzzle {
  const rng = mulberry32(matchSeed);
  const idx = Math.floor(rng() * puzzles.length);
  return puzzles[idx] ?? puzzles[0];
}

export function pickNextSoloSpellingBeePuzzle(
  puzzles: readonly SpellingBeePuzzle[],
  excludeId?: string
): SpellingBeePuzzle {
  if (puzzles.length === 0) {
    throw new Error('No Spelling Bee puzzles available');
  }
  const used = new Set(readPersistedBag(SPELLING_BEE_BAG_KEY));
  let candidates = puzzles.filter((p) => !used.has(p.id) && p.id !== excludeId);

  if (candidates.length === 0) {
    used.clear();
    candidates = puzzles.filter((p) => p.id !== excludeId);
    if (candidates.length === 0) candidates = [...puzzles];
  }

  const chosen = seededShuffle(candidates, Math.random)[0];
  used.add(chosen.id);
  writePersistedBag(SPELLING_BEE_BAG_KEY, [...used].slice(-puzzles.length));
  return chosen;
}

export interface SpellingBeeHintMatrix {
  lengths: number[];
  rows: Array<{
    letter: string;
    isCenter: boolean;
    byLength: Record<number, number>;
    total: number;
  }>;
  totalRemaining: number;
  pangramsRemaining: number;
}

export function buildSpellingBeeHintMatrix(
  puzzle: SpellingBeePuzzle,
  foundNormalized: ReadonlySet<string>
): SpellingBeeHintMatrix {
  const unfound = puzzle.words.filter((w) => !foundNormalized.has(w.normalized));
  const lengthSet = new Set<number>();
  for (const w of unfound) {
    lengthSet.add(w.normalized.length);
  }
  const lengths = [...lengthSet].sort((a, b) => a - b);

  const orderedLetters = [
    puzzle.centerLetter,
    ...puzzle.letters.filter((l) => l !== puzzle.centerLetter)
  ];

  const rows = orderedLetters.map((letter) => {
    const byLength: Record<number, number> = {};
    let total = 0;
    for (const w of unfound) {
      if (w.normalized[0] === letter) {
        const len = w.normalized.length;
        byLength[len] = (byLength[len] ?? 0) + 1;
        total += 1;
      }
    }
    return {
      letter,
      isCenter: letter === puzzle.centerLetter,
      byLength,
      total
    };
  }).filter((r) => r.total > 0);

  return {
    lengths,
    rows,
    totalRemaining: unfound.length,
    pangramsRemaining: unfound.filter((w) => w.isPangram).length
  };
}

export interface SpellingBeeTiebreakerParticipant {
  score: number;
  pangramCount: number;
  uniqueWords: number;
  lastScoreAtMs: number;
}

/**
 * Exact tiebreaker order:
 * 1. Highest Score
 * 2. Most Pangrams
 * 3. Most Unique Words
 * 4. Fastest Last Scoring Word (lower lastScoreAtMs)
 * 5. Exact Draw
 */
export function resolveSpellingBeeTiebreaker(
  p1: SpellingBeeTiebreakerParticipant,
  p2: SpellingBeeTiebreakerParticipant
): { winner: 'p1' | 'p2' | 'draw'; reasonArabic: string } {
  if (p1.score !== p2.score) {
    return {
      winner: p1.score > p2.score ? 'p1' : 'p2',
      reasonArabic: `بأعلى مجموع نقاط (${Math.max(p1.score, p2.score)} مقابل ${Math.min(p1.score, p2.score)})`
    };
  }
  if (p1.pangramCount !== p2.pangramCount) {
    return {
      winner: p1.pangramCount > p2.pangramCount ? 'p1' : 'p2',
      reasonArabic: `بعدد الكلمات الشاملة (${Math.max(p1.pangramCount, p2.pangramCount)} مقابل ${Math.min(p1.pangramCount, p2.pangramCount)})`
    };
  }
  if (p1.uniqueWords !== p2.uniqueWords) {
    return {
      winner: p1.uniqueWords > p2.uniqueWords ? 'p1' : 'p2',
      reasonArabic: `بعدد الكلمات (${Math.max(p1.uniqueWords, p2.uniqueWords)} مقابل ${Math.min(p1.uniqueWords, p2.uniqueWords)})`
    };
  }
  if (p1.lastScoreAtMs > 0 && p2.lastScoreAtMs > 0 && p1.lastScoreAtMs !== p2.lastScoreAtMs) {
    return {
      winner: p1.lastScoreAtMs < p2.lastScoreAtMs ? 'p1' : 'p2',
      reasonArabic: 'بسرعة آخر كلمة مسجّلة'
    };
  }
  return {
    winner: 'draw',
    reasonArabic: 'تعادل كامل في النقاط والشاملة والكلمات والسرعة!'
  };
}

export function computeSpellingBeeWordDiff(
  puzzle: SpellingBeePuzzle,
  myFoundNormalized: readonly string[],
  rivalFoundNormalized: readonly string[]
): {
  mineOnly: SpellingBeeWord[];
  rivalOnly: SpellingBeeWord[];
  shared: SpellingBeeWord[];
  allWords: SpellingBeeWord[];
} {
  const mySet = new Set(myFoundNormalized.map((w) => normalizeArabicWord(w)));
  const rivalSet = new Set(rivalFoundNormalized.map((w) => normalizeArabicWord(w)));
  const sortedAll = [...puzzle.words].sort(
    (a, b) => b.normalized.length - a.normalized.length || a.word.localeCompare(b.word, 'ar')
  );

  return {
    mineOnly: sortedAll.filter((w) => mySet.has(w.normalized) && !rivalSet.has(w.normalized)),
    rivalOnly: sortedAll.filter((w) => rivalSet.has(w.normalized) && !mySet.has(w.normalized)),
    shared: sortedAll.filter((w) => mySet.has(w.normalized) && rivalSet.has(w.normalized)),
    allWords: sortedAll
  };
}

export function buildSpellingBeeShareText(params: {
  modeLabel: string;
  rankLabel: string;
  score: number;
  maxPoints: number;
  foundCount: number;
  totalWords: number;
  pangramCount: number;
  dateKey?: string;
}): string {
  const { modeLabel, rankLabel, score, maxPoints, foundCount, totalWords, pangramCount, dateKey } = params;
  const header = dateKey
    ? `خلية الحروف (${dateKey}) — ${modeLabel}`
    : `خلية الحروف — ${modeLabel}`;
  const lines = [
    header,
    `الرتبة: ${rankLabel}`,
    `النقاط: ${score}/${maxPoints} • الكلمات: ${foundCount}/${totalWords} • شاملة: ${pangramCount}`,
    'مجلس الألعاب'
  ];
  return lines.join('\n');
}

export function formatMmSs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

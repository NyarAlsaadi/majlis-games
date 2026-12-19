import type {
  HigherLowerItem,
  HigherLowerMetricGroup
} from '../data/higherLowerData';
import { seededShuffle } from '../utils/seededRandom';
import { readPersistedBag, writePersistedBag } from './smartRandom';

export const HIGHER_LOWER_BAG_KEY = 'higher_lower_pairs';
export const HIGHER_LOWER_BASE_PTS = 10;
export const HIGHER_LOWER_DUEL_DEFAULT_COUNT = 10;
export const HIGHER_LOWER_TIMER_SEC = 10;

export interface HigherLowerMetricMeta {
  id: HigherLowerMetricGroup;
  label: string;
  shortLabel: string;
  icon: string;
  prompt: string;
  higherLabel: string;
  lowerLabel: string;
  higherShort: string;
  lowerShort: string;
  unitDisplay: 'كم²' | 'متر' | 'كم' | 'م';
}

export const HIGHER_LOWER_METRIC_GROUPS: readonly HigherLowerMetricMeta[] = [
  {
    id: 'area_km2',
    label: 'مساحة الدول',
    shortLabel: 'مساحات',
    icon: '🗺️',
    prompt: 'أيهما أكبر مساحة؟',
    higherLabel: 'أعلى ▲',
    lowerLabel: 'أقل ▼',
    higherShort: 'أعلى ▲',
    lowerShort: 'أقل ▼',
    unitDisplay: 'كم²'
  },
  {
    id: 'height_m',
    label: 'ارتفاع المعالم والجبال',
    shortLabel: 'ارتفاعات',
    icon: '🏔️',
    prompt: 'أيهما أعلى ارتفاعاً؟',
    higherLabel: 'أعلى ▲',
    lowerLabel: 'أقل ▼',
    higherShort: 'أعلى ▲',
    lowerShort: 'أقل ▼',
    unitDisplay: 'متر'
  },
  {
    id: 'river_km',
    label: 'طول الأنهار',
    shortLabel: 'أنهار',
    icon: '🌊',
    prompt: 'أيهما أطول مجرى؟',
    higherLabel: 'أعلى ▲',
    lowerLabel: 'أقل ▼',
    higherShort: 'أعلى ▲',
    lowerShort: 'أقل ▼',
    unitDisplay: 'كم'
  },
  {
    id: 'year_ce',
    label: 'تاريخ الاختراعات والمعالم',
    shortLabel: 'تواريخ',
    icon: '📅',
    prompt: 'مقارنة بالحدث الأول، الثاني:',
    higherLabel: 'أحدث (بعده) ▲',
    lowerLabel: 'أقدم (قبله) ▼',
    higherShort: 'أحدث (بعده)',
    lowerShort: 'أقدم (قبله)',
    unitDisplay: 'م'
  },
  {
    id: 'space_diameter_km',
    label: 'أقطار الكواكب والأقمار',
    shortLabel: 'فضاء',
    icon: '🪐',
    prompt: 'أيهما أكبر قطراً؟',
    higherLabel: 'أعلى ▲',
    lowerLabel: 'أقل ▼',
    higherShort: 'أعلى ▲',
    lowerShort: 'أقل ▼',
    unitDisplay: 'كم'
  }
];

const METRIC_META_MAP = new Map<HigherLowerMetricGroup, HigherLowerMetricMeta>(
  HIGHER_LOWER_METRIC_GROUPS.map((m) => [m.id, m])
);

export function getMetricGroupMeta(group: HigherLowerMetricGroup): HigherLowerMetricMeta {
  return METRIC_META_MAP.get(group) ?? HIGHER_LOWER_METRIC_GROUPS[0];
}

export interface HigherLowerPair {
  roundSeq: number;
  metricGroup: HigherLowerMetricGroup;
  itemA: HigherLowerItem;
  itemB: HigherLowerItem;
  correctDirection: 'higher' | 'lower';
}

export type HigherLowerChoice = 'higher' | 'lower' | 'timeout' | 'give_up';

export function makeNormalizedPairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}_${idB}` : `${idB}_${idA}`;
}

export function formatMetricValue(value: number, unitDisplay: HigherLowerItem['unitDisplay']): string {
  if (unitDisplay === 'م') {
    return `${Math.round(value)} م`;
  }
  return `${Math.round(value).toLocaleString('en-US')} ${unitDisplay}`;
}

export function isDifficultySpreadFairForOpening(
  a: HigherLowerItem,
  b: HigherLowerItem
): boolean {
  if (a.numericValue === b.numericValue) return false;
  if (a.metricGroup === 'year_ce') {
    return Math.abs(a.numericValue - b.numericValue) >= 15;
  }
  const maxVal = Math.max(Math.abs(a.numericValue), Math.abs(b.numericValue));
  if (maxVal <= 0) return false;
  return Math.abs(a.numericValue - b.numericValue) / maxVal >= 0.05;
}

function resolveAllowedGroups(selectedCategories?: readonly string[]): HigherLowerMetricGroup[] {
  const allGroups = HIGHER_LOWER_METRIC_GROUPS.map((g) => g.id);
  if (!selectedCategories || selectedCategories.length === 0 || selectedCategories.includes('all')) {
    return allGroups;
  }
  const valid = selectedCategories.filter((id): id is HigherLowerMetricGroup =>
    METRIC_META_MAP.has(id as HigherLowerMetricGroup)
  );
  return valid.length > 0 ? valid : allGroups;
}

function buildPairObject(
  roundSeq: number,
  itemA: HigherLowerItem,
  itemB: HigherLowerItem
): HigherLowerPair {
  return {
    roundSeq,
    metricGroup: itemA.metricGroup,
    itemA,
    itemB,
    correctDirection: itemB.numericValue > itemA.numericValue ? 'higher' : 'lower'
  };
}

/**
 * Generates a deterministic or anti-repeat shuffled deck of strictly valid same-unit,
 * non-equal-value Higher/Lower pairs.
 *
 * - NEVER pairs items from different metricGroups.
 * - NEVER pairs items with equal numericValue.
 * - First 3 pairs require >= 5% spread (>= 15 years for year_ce) for a fun opening ramp.
 * - Persists used normalized pair keys in smartRandom.ts when `usePersistentBag` is true
 *   AND `rng === Math.random` (seeded 1v1 calls strictly bypass localStorage!).
 */
export function buildHigherLowerDeck(params: {
  items: readonly HigherLowerItem[];
  count: number;
  rng?: () => number;
  selectedCategories?: readonly string[];
  usePersistentBag?: boolean;
}): HigherLowerPair[] {
  const {
    items,
    count,
    rng = Math.random,
    selectedCategories,
    usePersistentBag = true
  } = params;

  const targetCount = Math.max(0, Math.floor(count));
  if (targetCount === 0 || items.length < 2) return [];

  const allowedGroups = resolveAllowedGroups(selectedCategories);
  const byGroup = new Map<HigherLowerMetricGroup, HigherLowerItem[]>();
  for (const g of allowedGroups) {
    const list = items.filter((item) => item.metricGroup === g);
    if (list.length >= 2) {
      byGroup.set(g, list);
    }
  }
  const playableGroups = [...byGroup.keys()];
  if (playableGroups.length === 0) return [];

  const shouldPersist = usePersistentBag && rng === Math.random;
  const persistedUsed = shouldPersist ? readPersistedBag(HIGHER_LOWER_BAG_KEY) : [];
  const usedPairKeys = new Set<string>(persistedUsed);
  const sessionNewKeys: string[] = [];
  const deck: HigherLowerPair[] = [];

  for (let roundIdx = 0; roundIdx < targetCount; roundIdx++) {
    const needsOpeningRamp = roundIdx < 3;
    // Rotate groups nicely when playing 'all' so every round feels fresh
    const shuffledGroups = seededShuffle(playableGroups, rng);
    const orderedGroups =
      deck.length > 0 && shuffledGroups.length > 1
        ? [
            ...shuffledGroups.filter((g) => g !== deck[deck.length - 1].metricGroup),
            deck[deck.length - 1].metricGroup
          ]
        : shuffledGroups;

    let picked: { a: HigherLowerItem; b: HigherLowerItem } | null = null;

    const findPairInGroup = (
      group: HigherLowerMetricGroup,
      ignorePersisted: boolean,
      requireOpeningSpread: boolean
    ): { a: HigherLowerItem; b: HigherLowerItem } | null => {
      const pool = seededShuffle(byGroup.get(group) ?? [], rng);
      for (let i = 0; i < pool.length; i++) {
        const a = pool[i];
        for (let j = i + 1; j < pool.length; j++) {
          const b = pool[j];
          if (a.numericValue === b.numericValue) continue;
          if (requireOpeningSpread && !isDifficultySpreadFairForOpening(a, b)) continue;
          const key = makeNormalizedPairKey(a.id, b.id);
          if (ignorePersisted) {
            if (deck.some((p) => makeNormalizedPairKey(p.itemA.id, p.itemB.id) === key)) continue;
          } else if (usedPairKeys.has(key)) {
            continue;
          }
          // Randomize A/B display order so higher/lower is balanced
          return rng() < 0.5 ? { a, b } : { a: b, b: a };
        }
      }
      return null;
    };

    for (const g of orderedGroups) {
      picked = findPairInGroup(g, false, needsOpeningRamp);
      if (picked) break;
    }

    if (!picked && needsOpeningRamp) {
      for (const g of orderedGroups) {
        picked = findPairInGroup(g, false, false);
        if (picked) break;
      }
    }

    // Cycle exhausted -> reset bag while keeping current session distinct
    if (!picked) {
      usedPairKeys.clear();
      sessionNewKeys.length = 0;
      for (const g of orderedGroups) {
        picked = findPairInGroup(g, true, false);
        if (picked) break;
      }
    }

    if (!picked) break;

    const pairKey = makeNormalizedPairKey(picked.a.id, picked.b.id);
    usedPairKeys.add(pairKey);
    sessionNewKeys.push(pairKey);
    deck.push(buildPairObject(roundIdx, picked.a, picked.b));
  }

  if (shouldPersist && sessionNewKeys.length > 0) {
    const merged = [...persistedUsed, ...sessionNewKeys].slice(-300);
    writePersistedBag(HIGHER_LOWER_BAG_KEY, merged);
  }

  return deck;
}

/**
 * Endless Mode Chain Shift helper:
 * - Attempts to promote `previousItemB` into the next `itemA` strictly within
 *   its SAME `metricGroup` (so units NEVER mix!).
 * - When switching groups (or when no unused pair remains in the previous group),
 *   returns a clean fresh pair from an eligible group.
 */
export function pickNextEndlessPair(params: {
  items: readonly HigherLowerItem[];
  previousItemB: HigherLowerItem | null;
  usedPairKeys: ReadonlySet<string>;
  selectedCategories?: readonly string[];
  rng?: () => number;
  streakIndex: number;
  allowGroupSwitch?: boolean;
}): { pair: HigherLowerPair; chainShifted: boolean; pairKey: string } | null {
  const {
    items,
    previousItemB,
    usedPairKeys,
    selectedCategories,
    rng = Math.random,
    streakIndex,
    allowGroupSwitch = true
  } = params;

  const allowedGroups = resolveAllowedGroups(selectedCategories);
  const needsOpeningRamp = streakIndex < 3;

  // Try chaining B -> A strictly within the exact same metricGroup
  if (previousItemB && allowedGroups.includes(previousItemB.metricGroup)) {
    const shouldStayInGroup = !allowGroupSwitch || allowedGroups.length === 1 || rng() < 0.6;
    if (shouldStayInGroup) {
      const sameGroupCandidates = seededShuffle(
        items.filter(
          (item) =>
            item.metricGroup === previousItemB.metricGroup &&
            item.id !== previousItemB.id &&
            item.numericValue !== previousItemB.numericValue
        ),
        rng
      );

      const candidate =
        sameGroupCandidates.find((c) => {
          const key = makeNormalizedPairKey(previousItemB.id, c.id);
          return !usedPairKeys.has(key) && (!needsOpeningRamp || isDifficultySpreadFairForOpening(previousItemB, c));
        }) ??
        sameGroupCandidates.find((c) => !usedPairKeys.has(makeNormalizedPairKey(previousItemB.id, c.id)));

      if (candidate) {
        return {
          pair: buildPairObject(streakIndex, previousItemB, candidate),
          chainShifted: true,
          pairKey: makeNormalizedPairKey(previousItemB.id, candidate.id)
        };
      }
    }
  }

  // Fallback: fresh pair in an allowed group (avoid repeating exact previous group if multiple allowed)
  const freshDeck = buildHigherLowerDeck({
    items,
    count: 1,
    rng,
    selectedCategories:
      allowedGroups.length > 1 && previousItemB
        ? allowedGroups.filter((g) => g !== previousItemB.metricGroup)
        : allowedGroups,
    usePersistentBag: false
  });
  const chosen = freshDeck[0];
  if (!chosen) return null;

  return {
    pair: { ...chosen, roundSeq: streakIndex },
    chainShifted: false,
    pairKey: makeNormalizedPairKey(chosen.itemA.id, chosen.itemB.id)
  };
}

export function evaluateHigherLowerAnswer(
  pair: HigherLowerPair,
  choice: HigherLowerChoice
): {
  isPass: boolean;
  isCorrect: boolean;
  pointsEarned: number;
} {
  if (choice === 'timeout' || choice === 'give_up') {
    return { isPass: true, isCorrect: false, pointsEarned: 0 };
  }
  const isCorrect = choice === pair.correctDirection;
  return {
    isPass: false,
    isCorrect,
    pointsEarned: isCorrect ? HIGHER_LOWER_BASE_PTS : 0
  };
}

export function buildHigherLowerShareText(params: {
  modeLabel: string;
  streak: number;
  bestStreak: number;
  correctCount?: number;
  totalRounds?: number;
  categoryLabel?: string;
}): string {
  const { modeLabel, streak, bestStreak, correctCount, totalRounds, categoryLabel } = params;
  const header = categoryLabel
    ? `أعلى ولا أقل؟ (${categoryLabel}) — ${modeLabel}`
    : `أعلى ولا أقل؟ — ${modeLabel}`;

  const lines = [header];
  if (typeof correctCount === 'number' && typeof totalRounds === 'number' && totalRounds > 0) {
    lines.push(`النتيجة: ${correctCount}/${totalRounds} • أفضل سلسلة: ${bestStreak}`);
  } else {
    lines.push(`السلسلة: ${streak} • أفضل رقم قياسي: ${bestStreak}`);
  }
  lines.push('مجلس الألعاب');
  return lines.join('\n');
}

export function formatHigherLowerDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function resolveHigherLowerTiebreaker(
  p1: { score: number; elapsedMs: number },
  p2: { score: number; elapsedMs: number }
): {
  winner: 'p1' | 'p2' | 'draw';
  reasonArabic: string;
} {
  if (p1.score !== p2.score) {
    return {
      winner: p1.score > p2.score ? 'p1' : 'p2',
      reasonArabic: `بأعلى مجموع نقاط (${Math.max(p1.score, p2.score)} مقابل ${Math.min(p1.score, p2.score)})`
    };
  }
  if (p1.elapsedMs > 0 && p2.elapsedMs > 0 && p1.elapsedMs !== p2.elapsedMs) {
    const fast = formatHigherLowerDuration(Math.min(p1.elapsedMs, p2.elapsedMs));
    const slow = formatHigherLowerDuration(Math.max(p1.elapsedMs, p2.elapsedMs));
    return {
      winner: p1.elapsedMs < p2.elapsedMs ? 'p1' : 'p2',
      reasonArabic: `بأسرع وقت إجمالي (${fast} مقابل ${slow})`
    };
  }
  return {
    winner: 'draw',
    reasonArabic: 'تعادل كامل في النقاط والوقت!'
  };
}

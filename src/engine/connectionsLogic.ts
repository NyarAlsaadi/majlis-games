import type { ConnectionGroup, ConnectionsPuzzle } from '../data/connectionsData';
import { normalizeArabicWord } from '../utils/arabicNormalize';
import { seededShuffle } from '../utils/seededRandom';

export const CONNECTIONS_MAX_MISTAKES = 4;
export const CONNECTIONS_GRACE_SECONDS = 45;

export type ConnectionTier = 1 | 2 | 3 | 4;

export interface ConnectionTierMeta {
  tier: ConnectionTier;
  label: string;
  shortLabel: string;
  emoji: string;
  bannerBg: string;
  bannerBorder: string;
  bannerText: string;
  wordChipBg: string;
  explanationText: string;
}

/**
 * Dark OLED-friendly tier styling honoring the Midnight Najdi Luxury palette.
 */
export const CONNECTIONS_TIER_META: Record<ConnectionTier, ConnectionTierMeta> = {
  1: {
    tier: 1,
    label: 'سهل',
    shortLabel: 'أسهل',
    emoji: '🟨',
    bannerBg: 'bg-[#2A220F]/95',
    bannerBorder: 'border-[#E6C25A]/70',
    bannerText: 'text-[#F6E2A1]',
    wordChipBg: 'bg-[#E6C25A]/15 text-[#F8EBBD]',
    explanationText: 'text-[#E8D59B]/85'
  },
  2: {
    tier: 2,
    label: 'متوسط',
    shortLabel: 'متوسط',
    emoji: '🟩',
    bannerBg: 'bg-[#0F261D]/95',
    bannerBorder: 'border-[#34D399]/65',
    bannerText: 'text-[#A7F3D0]',
    wordChipBg: 'bg-[#34D399]/15 text-[#D1FAE5]',
    explanationText: 'text-[#A7F3D0]/80'
  },
  3: {
    tier: 3,
    label: 'ذكي',
    shortLabel: 'ذكي',
    emoji: '🔵',
    bannerBg: 'bg-[#0E2033]/95',
    bannerBorder: 'border-[#60A5FA]/65',
    bannerText: 'text-[#BFDBFE]',
    wordChipBg: 'bg-[#60A5FA]/15 text-[#DBEAFE]',
    explanationText: 'text-[#BFDBFE]/80'
  },
  4: {
    tier: 4,
    label: 'خداع / تلاعب لفظي',
    shortLabel: 'أخدع',
    emoji: '🟪',
    bannerBg: 'bg-[#241232]/95',
    bannerBorder: 'border-[#C084FC]/65',
    bannerText: 'text-[#E9D5FF]',
    wordChipBg: 'bg-[#C084FC]/15 text-[#F3E8FF]',
    explanationText: 'text-[#E9D5FF]/80'
  }
};

export const CONNECTIONS_TIER_EMOJI: Record<ConnectionTier, string> = {
  1: '🟨',
  2: '🟩',
  3: '🔵',
  4: '🟪'
};

export interface ConnectionsTile {
  id: string;
  word: string;
  normWord: string;
  groupId: string;
  tier: ConnectionTier;
}

export interface ConnectionsGuessEvaluation {
  status: 'invalid' | 'duplicate' | 'correct' | 'one_away' | 'wrong';
  comboKey: string;
  matchedGroup?: ConnectionGroup;
  tileTiers: ConnectionTier[];
}

export interface ConnectionsPlayerResult {
  groupsSolved: number;
  mistakes: number;
  elapsedMs: number;
  gaveUp?: boolean;
  won?: boolean;
}

export function buildPuzzleTiles(
  puzzle: ConnectionsPuzzle,
  rng: () => number = Math.random
): ConnectionsTile[] {
  const tiles: ConnectionsTile[] = [];
  for (const group of puzzle.groups) {
    group.words.forEach((word, idx) => {
      tiles.push({
        id: `${group.id}_${idx}`,
        word,
        normWord: normalizeArabicWord(word, { stripAl: false }),
        groupId: group.id,
        tier: group.tier
      });
    });
  }
  return seededShuffle(tiles, rng);
}

/**
 * Normalizes and sorts selected words so guessing the same 4 words in any order
 * maps to the exact same duplicate-guard key.
 */
export function makeConnectionsComboKey(words: readonly string[]): string {
  return words
    .map((w) => normalizeArabicWord(w, { stripAl: false }))
    .sort((a, b) => a.localeCompare(b, 'ar'))
    .join('|');
}

/**
 * Fisher-Yates shuffle restricted to remaining unsolved tiles while preserving
 * each tile object (and therefore selectedIds).
 */
export function shuffleUnsolvedTiles(
  tiles: readonly ConnectionsTile[],
  rng: () => number = Math.random
): ConnectionsTile[] {
  if (tiles.length <= 1) return [...tiles];
  const shuffled = seededShuffle(tiles, rng);
  // Guarantee a visible order change whenever at least 2 tiles exist
  const sameOrder = shuffled.every((t, i) => t.id === tiles[i].id);
  if (sameOrder && shuffled.length >= 2) {
    const first = shuffled[0];
    shuffled[0] = shuffled[1];
    shuffled[1] = first;
  }
  return shuffled;
}

export function evaluateConnectionsGuess(
  puzzle: ConnectionsPuzzle,
  selectedWords: readonly string[],
  solvedGroupIds: ReadonlySet<string>,
  triedCombos: ReadonlySet<string>
): ConnectionsGuessEvaluation {
  if (selectedWords.length !== 4) {
    return { status: 'invalid', comboKey: '', tileTiers: [] };
  }

  const normSelected = selectedWords.map((w) => normalizeArabicWord(w, { stripAl: false }));
  const comboKey = [...normSelected].sort((a, b) => a.localeCompare(b, 'ar')).join('|');

  if (triedCombos.has(comboKey)) {
    return { status: 'duplicate', comboKey, tileTiers: [] };
  }

  const wordToGroup = new Map<string, ConnectionGroup>();
  for (const group of puzzle.groups) {
    for (const w of group.words) {
      wordToGroup.set(normalizeArabicWord(w, { stripAl: false }), group);
    }
  }

  const tileTiers: ConnectionTier[] = normSelected.map((nw) => wordToGroup.get(nw)?.tier ?? 1);
  const groupCounts = new Map<string, number>();

  for (const nw of normSelected) {
    const grp = wordToGroup.get(nw);
    if (!grp || solvedGroupIds.has(grp.id)) continue;
    groupCounts.set(grp.id, (groupCounts.get(grp.id) ?? 0) + 1);
  }

  for (const group of puzzle.groups) {
    if (solvedGroupIds.has(group.id)) continue;
    if (groupCounts.get(group.id) === 4) {
      return {
        status: 'correct',
        comboKey,
        matchedGroup: group,
        tileTiers: [group.tier, group.tier, group.tier, group.tier]
      };
    }
  }

  let hasThreeOfSameGroup = false;
  for (const count of groupCounts.values()) {
    if (count === 3) {
      hasThreeOfSameGroup = true;
      break;
    }
  }

  return {
    status: hasThreeOfSameGroup ? 'one_away' : 'wrong',
    comboKey,
    tileTiers
  };
}

/**
 * Picks 2 tile IDs belonging to one unsolved group (prioritizing the easiest unsolved tier
 * so Solo hints feel fair and helpful).
 */
export function pickHintTileIds(
  puzzle: ConnectionsPuzzle,
  unsolvedTiles: readonly ConnectionsTile[],
  solvedGroupIds: ReadonlySet<string>,
  rng: () => number = Math.random
): string[] {
  const unsolvedGroups = puzzle.groups
    .filter((g) => !solvedGroupIds.has(g.id))
    .sort((a, b) => a.tier - b.tier);

  if (unsolvedGroups.length === 0) return [];
  const targetGroup = unsolvedGroups[0];
  const matchingTiles = unsolvedTiles.filter((t) => t.groupId === targetGroup.id);
  if (matchingTiles.length < 2) return matchingTiles.map((t) => t.id);

  return seededShuffle(matchingTiles, rng)
    .slice(0, 2)
    .map((t) => t.id);
}

export function formatConnectionsDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Spoiler-free WhatsApp share card.
 * NEVER includes puzzle words or group titles — only stats & colored square rows.
 */
export function buildConnectionsShareText(params: {
  puzzleNumber: number;
  isDaily?: boolean;
  dateKey?: string;
  won: boolean;
  gaveUp?: boolean;
  groupsSolved: number;
  mistakes: number;
  elapsedMs: number;
  hintUsed?: boolean;
  guessHistory: readonly (readonly ConnectionTier[])[];
}): string {
  const {
    puzzleNumber,
    isDaily,
    dateKey,
    won,
    gaveUp,
    groupsSolved,
    mistakes,
    elapsedMs,
    hintUsed,
    guessHistory
  } = params;

  const titleLabel = isDaily && dateKey
    ? `روابط • تحدي اليوم (${dateKey})`
    : `روابط #${puzzleNumber}`;
  const outcomeLabel = won ? 'فوز' : gaveUp ? 'استسلام' : 'انتهت المحاولات';
  const hintSuffix = hintUsed ? ' • مع تلميح' : '';
  const timeText = formatConnectionsDuration(elapsedMs);

  const gridLines = guessHistory.map((row) =>
    row.map((tier) => CONNECTIONS_TIER_EMOJI[tier]).join('')
  );

  return [
    `${titleLabel} — ${outcomeLabel} (${groupsSolved}/4)${hintSuffix}`,
    `⏱ ${timeText} • أخطاء: ${mistakes}/${CONNECTIONS_MAX_MISTAKES}`,
    ...gridLines,
    'مجلس الألعاب'
  ].join('\n');
}

/**
 * Authoritative 1v1 tiebreaker for Connections:
 * 1. Most groups solved (4..0)
 * 2. Non-surrendered beats surrendered at equal solved count
 * 3. Fewest mistakes (0..4)
 * 4. Fastest elapsed time (ms)
 * 5. Exact draw
 */
export function resolveConnectionsTiebreaker(
  p1: ConnectionsPlayerResult,
  p2: ConnectionsPlayerResult
): {
  winner: 'p1' | 'p2' | 'draw';
  reasonKey: 'groups' | 'surrender' | 'mistakes' | 'time' | 'draw';
  reasonArabic: string;
} {
  if (p1.groupsSolved !== p2.groupsSolved) {
    return {
      winner: p1.groupsSolved > p2.groupsSolved ? 'p1' : 'p2',
      reasonKey: 'groups',
      reasonArabic: `بأكبر عدد مجموعات محلولة (${Math.max(p1.groupsSolved, p2.groupsSolved)}/4 مقابل ${Math.min(p1.groupsSolved, p2.groupsSolved)}/4)`
    };
  }

  const p1GaveUp = Boolean(p1.gaveUp);
  const p2GaveUp = Boolean(p2.gaveUp);
  if (p1GaveUp !== p2GaveUp) {
    return {
      winner: !p1GaveUp ? 'p1' : 'p2',
      reasonKey: 'surrender',
      reasonArabic: 'بعدم الاستسلام عند تساوي عدد المجموعات المحلولة'
    };
  }

  if (p1.mistakes !== p2.mistakes) {
    return {
      winner: p1.mistakes < p2.mistakes ? 'p1' : 'p2',
      reasonKey: 'mistakes',
      reasonArabic: `بأقل عدد أخطاء (${Math.min(p1.mistakes, p2.mistakes)} مقابل ${Math.max(p1.mistakes, p2.mistakes)})`
    };
  }

  if (p1.elapsedMs > 0 && p2.elapsedMs > 0 && p1.elapsedMs !== p2.elapsedMs) {
    const fast = formatConnectionsDuration(Math.min(p1.elapsedMs, p2.elapsedMs));
    const slow = formatConnectionsDuration(Math.max(p1.elapsedMs, p2.elapsedMs));
    return {
      winner: p1.elapsedMs < p2.elapsedMs ? 'p1' : 'p2',
      reasonKey: 'time',
      reasonArabic: `بأسرع وقت حل (${fast} مقابل ${slow})`
    };
  }

  return {
    winner: 'draw',
    reasonKey: 'draw',
    reasonArabic: 'تعادل كامل في المجموعات والأخطاء والوقت!'
  };
}

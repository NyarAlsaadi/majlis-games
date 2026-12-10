import {
  CRIME_EVIDENCE_ENTRIES,
  CRIME_LOCATION_ENTRIES,
  CRIME_MOTIVE_ENTRIES,
  CRIME_TOOL_ENTRIES,
  FORENSIC_CLUE_TILES,
  type ForensicTaggedEntry
} from '../shared/datasets/crimeScene.ts';
import { MARKET_ITEMS_POOL } from '../shared/datasets/tradingMarket.ts';
import { COURT_CASES_POOL, type CourtCaseDef } from '../shared/datasets/alHadhbCourt.ts';
import {
  advanceRoleRound,
  buildNoStreakTurnQueue,
  drawFromPersistentDeck,
  drawMultipleFromDeck,
  fisherYatesShuffle,
  pickBalancedRolePlayer,
  saveRoleAssignment
} from './smartRandom.ts';
import type {
  CodenamesCardColor,
  CodenamesTeam,
  CourtExhibitItem,
  CourtSide,
  MarketItemDef,
  SuspectProfile,
  TabooTeam
} from '../shared/types.ts';

export {
  advanceRoleRound,
  buildNoStreakTurnQueue,
  drawFromPersistentDeck,
  drawMultipleFromDeck,
  fisherYatesShuffle,
  pickBalancedRolePlayer,
  saveRoleAssignment
};

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(n: number): string {
  return String(n)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? ARABIC_DIGITS[Number(ch)] : ch))
    .join('');
}

export function normalizeArabicText(input: string): string {
  return input
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Strips trailing periods/punctuation, leading/trailing quotes, and extra whitespace
 * from both realAnswer and player lies so truth cannot be spotted by formatting.
 */
export function cleanBluffFormatting(input: string): string {
  return input
    .trim()
    .replace(/^["'«»“”]+|["'«»“”]+$/g, '')
    .replace(/[.،,!؟?;:…]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isTruthMatch(guess: string, realAnswer: string): boolean {
  const normGuess = normalizeArabicText(guess);
  const normTruth = normalizeArabicText(realAnswer);
  if (!normGuess || !normTruth) return false;
  if (normGuess === normTruth) return true;
  const stripAl = (s: string) => s.replace(/(^|\s)ال/g, '$1').trim();
  return normTruth.length > 2 && stripAl(normGuess) === stripAl(normTruth);
}

export function isDuplicateLie(
  lieText: string,
  existingLies: Record<string, string>,
  excludePlayerId?: string
): boolean {
  const normNew = normalizeArabicText(lieText);
  if (!normNew) return false;
  for (const [pid, existing] of Object.entries(existingLies)) {
    if (excludePlayerId && pid === excludePlayerId) continue;
    if (normalizeArabicText(existing) === normNew || isTruthMatch(lieText, existing)) {
      return true;
    }
  }
  return false;
}

export function shuffleArray<T>(items: T[], randomFn: () => number = Math.random): T[] {
  return fisherYatesShuffle(items, randomFn);
}

export function shufflePhotoQueueNoStreak<T extends { ownerId: string }>(
  items: T[],
  randomFn: () => number = Math.random
): T[] {
  return buildNoStreakTurnQueue(items, randomFn);
}

export function selectUnseenItem<T extends { id: string }>(
  pool: T[],
  seenIds: string[] = [],
  randomFn: () => number = Math.random
): { item: T; resetPool: boolean } {
  const { item, resetPool } = drawFromPersistentDeck(pool, seenIds, randomFn);
  return { item, resetPool };
}

export function startRoleRound(roleHistory: Record<string, string[]>): void {
  advanceRoleRound(roleHistory);
}

export function pickFairRolePlayer(
  playerIds: string[],
  roleKey: string,
  roleHistory: Record<string, string[]>,
  excludeIds: string[] = [],
  randomFn: () => number = Math.random
): string {
  return pickBalancedRolePlayer(playerIds, roleKey, roleHistory, excludeIds, randomFn);
}

export function recordRoleAssignment(
  roleHistory: Record<string, string[]>,
  roleKey: string,
  playerId: string
): void {
  saveRoleAssignment(roleHistory, roleKey, playerId);
}

export function computeNoseyStats(values: number[]): {
  average: number;
  median: number;
  min: number;
  max: number;
} {
  if (values.length === 0) {
    return { average: 0, median: 0, min: 0, max: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const avg = Math.round((sum / sorted.length) * 10) / 10;
  const mid = Math.floor(sorted.length / 2);
  const medRaw =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const median = Math.round(medRaw * 10) / 10;
  return {
    average: avg,
    median,
    min: sorted[0],
    max: sorted[sorted.length - 1]
  };
}

export function scorePhotographerRound(params: {
  photographerId: string;
  playerIds: string[];
  votes: Array<{ voterId: string; targetId: string }>;
}): { pointsEarned: Record<string, number>; stealthBonus: boolean } {
  const pointsEarned: Record<string, number> = {};
  for (const id of params.playerIds) pointsEarned[id] = 0;

  let correctGuesses = 0;
  let fooledCount = 0;

  for (const v of params.votes) {
    if (v.voterId === params.photographerId) continue;
    if (v.targetId === params.photographerId) {
      pointsEarned[v.voterId] = (pointsEarned[v.voterId] ?? 0) + 100;
      correctGuesses++;
    } else {
      fooledCount++;
    }
  }

  const stealthBonus =
    correctGuesses === 0 && params.votes.some((v) => v.voterId !== params.photographerId);
  const photoPoints = fooledCount * 50 + (stealthBonus ? 150 : 0);
  pointsEarned[params.photographerId] = (pointsEarned[params.photographerId] ?? 0) + photoPoints;

  return { pointsEarned, stealthBonus };
}

export function getNoseyOutsiderCount(playerCount: number): number {
  if (playerCount <= 5) return 1;
  if (playerCount <= 9) return 2;
  return 3;
}

export function scoreNoseyRound(params: {
  outsiderIds: string[];
  playerIds: string[];
  votes: Array<{ voterId: string; targetIds: string[] }>;
}): {
  pointsEarned: Record<string, number>;
  caughtOutsiderIds: string[];
  escapedOutsiderIds: string[];
  escapedByTie: boolean;
} {
  const pointsEarned: Record<string, number> = {};
  for (const id of params.playerIds) pointsEarned[id] = 0;

  const outsiderSet = new Set(params.outsiderIds);
  const k = Math.max(1, params.outsiderIds.length);

  const tally = new Map<string, number>();
  for (const v of params.votes) {
    if (outsiderSet.has(v.voterId)) continue;
    const distinctTargets = Array.from(new Set(v.targetIds)).slice(0, k);
    for (const targetId of distinctTargets) {
      if (targetId === v.voterId) continue;
      tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
      if (outsiderSet.has(targetId)) {
        pointsEarned[v.voterId] = (pointsEarned[v.voterId] ?? 0) + 40;
      } else {
        pointsEarned[v.voterId] = (pointsEarned[v.voterId] ?? 0) - 10;
      }
    }
  }

  const sortedCandidates = Array.from(tally.entries())
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  const topAccusedSet = new Set<string>();
  let escapedByTie = false;

  if (sortedCandidates.length > 0) {
    const cutoffIndex = Math.min(k - 1, sortedCandidates.length - 1);
    const cutoffCount = sortedCandidates[cutoffIndex][1];
    const strictlyAbove = sortedCandidates.filter(([, count]) => count > cutoffCount);
    const atCutoff = sortedCandidates.filter(([, count]) => count === cutoffCount);

    for (const [id] of strictlyAbove) {
      topAccusedSet.add(id);
    }
    if (strictlyAbove.length + atCutoff.length <= k) {
      for (const [id] of atCutoff) {
        topAccusedSet.add(id);
      }
    } else if (atCutoff.some(([id]) => outsiderSet.has(id))) {
      escapedByTie = true;
    }
  }

  const caughtOutsiderIds: string[] = [];
  const escapedOutsiderIds: string[] = [];

  for (const oid of params.outsiderIds) {
    if (topAccusedSet.has(oid)) {
      caughtOutsiderIds.push(oid);
    } else {
      escapedOutsiderIds.push(oid);
      pointsEarned[oid] = (pointsEarned[oid] ?? 0) + 75;
    }
  }

  return {
    pointsEarned,
    caughtOutsiderIds,
    escapedOutsiderIds,
    escapedByTie
  };
}

export function scoreConvincingLieRound(params: {
  playerIds: string[];
  entries: Array<{ id: string; isTruth: boolean; authorId?: string }>;
  votes: Array<{ voterId: string; choiceId: string }>;
}): Record<string, number> {
  const pointsEarned: Record<string, number> = {};
  for (const id of params.playerIds) pointsEarned[id] = 0;

  const entryMap = new Map(params.entries.map((e) => [e.id, e]));
  for (const v of params.votes) {
    const chosen = entryMap.get(v.choiceId);
    if (!chosen) continue;
    if (chosen.isTruth) {
      pointsEarned[v.voterId] = (pointsEarned[v.voterId] ?? 0) + 60;
    } else if (chosen.authorId && chosen.authorId !== v.voterId) {
      pointsEarned[chosen.authorId] = (pointsEarned[chosen.authorId] ?? 0) + 50;
    }
  }
  return pointsEarned;
}

export function scoreConvincingLieFunniest(params: {
  entries: Array<{ id: string; isTruth: boolean; authorId?: string }>;
  funnyVotes: Record<string, string>;
}): {
  funnyCounts: Record<string, number>;
  funniestEntryIds: string[];
  bonusByPlayer: Record<string, number>;
} {
  const entryMap = new Map(params.entries.map((e) => [e.id, e]));
  const funnyCounts: Record<string, number> = {};
  for (const e of params.entries) funnyCounts[e.id] = 0;

  for (const [voterId, choiceId] of Object.entries(params.funnyVotes)) {
    const entry = entryMap.get(choiceId);
    if (!entry || entry.isTruth || entry.authorId === voterId) continue;
    funnyCounts[choiceId] = (funnyCounts[choiceId] ?? 0) + 1;
  }

  let maxVotes = 0;
  for (const c of Object.values(funnyCounts)) {
    if (c > maxVotes) maxVotes = c;
  }

  const funniestEntryIds =
    maxVotes > 0
      ? Object.entries(funnyCounts)
          .filter(([, count]) => count === maxVotes)
          .map(([id]) => id)
      : [];

  const bonusByPlayer: Record<string, number> = {};
  for (const entryId of funniestEntryIds) {
    const entry = entryMap.get(entryId);
    if (entry?.authorId) {
      bonusByPlayer[entry.authorId] = (bonusByPlayer[entry.authorId] ?? 0) + 15;
    }
  }

  return { funnyCounts, funniestEntryIds, bonusByPlayer };
}

export function scoreFrequencyGuess(guess: number, target: number): number {
  const diff = Math.abs(guess - target);
  if (diff <= 6) return 100;
  if (diff <= 14) return 60;
  if (diff <= 22) return 30;
  return 0;
}

export function scoreFrequencyRound(params: {
  transmitterId: string;
  secretTarget: number;
  guesses: Array<{ playerId: string; value: number }>;
}): {
  guessResults: Array<{
    playerId: string;
    value: number;
    points: number;
  }>;
  transmitterPoints: number;
} {
  const guessResults = params.guesses.map((g) => ({
    playerId: g.playerId,
    value: g.value,
    points: scoreFrequencyGuess(g.value, params.secretTarget)
  }));

  const totalGuesserPts = guessResults.reduce((sum, g) => sum + g.points, 0);
  const transmitterPoints =
    guessResults.length > 0 ? Math.round(totalGuesserPts / guessResults.length) : 0;

  return { guessResults, transmitterPoints };
}

function pickCohesiveEntry(
  pool: ForensicTaggedEntry[],
  preferredTags: Set<string>,
  randomFn: () => number
): ForensicTaggedEntry {
  let bestScore = -1;
  let topEntries: ForensicTaggedEntry[] = [];
  for (const entry of pool) {
    const overlap = entry.tags.reduce((cnt, t) => cnt + (preferredTags.has(t) ? 1 : 0), 0);
    if (overlap > bestScore) {
      bestScore = overlap;
      topEntries = [entry];
    } else if (overlap === bestScore) {
      topEntries.push(entry);
    }
  }
  const chosenPool = topEntries.length > 0 ? topEntries : pool;
  return chosenPool[Math.floor(randomFn() * chosenPool.length)];
}

export function generateCrimeSceneSetup(
  players: Array<{ id: string; name: string; avatar: string }>,
  roleHistory: Record<string, string[]>,
  usedCrimeToolIdsOrRand: string[] | (() => number) = [],
  maybeRandomFn: () => number = Math.random
): {
  murdererId: string;
  accompliceId?: string;
  eyewitnessId: string;
  hasAccomplice: boolean;
  trueCrimeTool: string;
  usedToolId: string;
  resetToolPool: boolean;
  profiles: SuspectProfile[];
  forensicTiles: string[];
  cohesiveTags: string[];
} {
  const usedToolIds = Array.isArray(usedCrimeToolIdsOrRand) ? usedCrimeToolIdsOrRand : [];
  const randomFn =
    typeof usedCrimeToolIdsOrRand === 'function' ? usedCrimeToolIdsOrRand : maybeRandomFn;

  advanceRoleRound(roleHistory);
  const playerIds = players.map((p) => p.id);
  const murdererId = pickBalancedRolePlayer(playerIds, 'murderer', roleHistory, [], randomFn);
  saveRoleAssignment(roleHistory, 'murderer', murdererId);

  const eyewitnessId = pickBalancedRolePlayer(
    playerIds,
    'eyewitness',
    roleHistory,
    [murdererId],
    randomFn
  );
  saveRoleAssignment(roleHistory, 'eyewitness', eyewitnessId);

  const hasAccomplice = players.length >= 8;
  let accompliceId: string | undefined;
  if (hasAccomplice) {
    accompliceId = pickBalancedRolePlayer(
      playerIds,
      'accomplice',
      roleHistory,
      [murdererId, eyewitnessId],
      randomFn
    );
    saveRoleAssignment(roleHistory, 'accomplice', accompliceId);
  }

  // Draw an unseen Murderer crime tool
  const toolDeck = CRIME_TOOL_ENTRIES.map((e) => ({ ...e, id: e.text }));
  const drawnTool = drawFromPersistentDeck(toolDeck, usedToolIds, randomFn);
  const murdererToolEntry = drawnTool.item;

  // Build cohesive evidence, location, and motive around the Murderer's tool tags
  const murdererTags = new Set<string>(murdererToolEntry.tags);
  const murdererEvidence = pickCohesiveEntry(CRIME_EVIDENCE_ENTRIES, murdererTags, randomFn);
  murdererEvidence.tags.forEach((t) => murdererTags.add(t));
  const murdererLocation = pickCohesiveEntry(CRIME_LOCATION_ENTRIES, murdererTags, randomFn);
  murdererLocation.tags.forEach((t) => murdererTags.add(t));
  const murdererMotive = pickCohesiveEntry(CRIME_MOTIVE_ENTRIES, murdererTags, randomFn);
  murdererMotive.tags.forEach((t) => murdererTags.add(t));

  const otherTools = fisherYatesShuffle(
    CRIME_TOOL_ENTRIES.filter((e) => e.text !== murdererToolEntry.text),
    randomFn
  );
  const otherEvidence = fisherYatesShuffle(
    CRIME_EVIDENCE_ENTRIES.filter((e) => e.text !== murdererEvidence.text),
    randomFn
  );
  const otherLocations = fisherYatesShuffle(
    CRIME_LOCATION_ENTRIES.filter((e) => e.text !== murdererLocation.text),
    randomFn
  );
  const otherMotives = fisherYatesShuffle(
    CRIME_MOTIVE_ENTRIES.filter((e) => e.text !== murdererMotive.text),
    randomFn
  );

  let otherIdx = 0;
  const profiles: SuspectProfile[] = players.map((p) => {
    if (p.id === murdererId) {
      return {
        playerId: p.id,
        playerName: p.name,
        avatar: p.avatar,
        tool: murdererToolEntry.text,
        evidence: murdererEvidence.text,
        location: murdererLocation.text,
        motive: murdererMotive.text
      };
    }
    const idx = otherIdx++;
    return {
      playerId: p.id,
      playerName: p.name,
      avatar: p.avatar,
      tool: otherTools[idx % otherTools.length].text,
      evidence: otherEvidence[idx % otherEvidence.length].text,
      location: otherLocations[idx % otherLocations.length].text,
      motive: otherMotives[idx % otherMotives.length].text
    };
  });

  const validForensicSet = new Set(FORENSIC_CLUE_TILES);
  const cohesiveTags = Array.from(murdererTags).filter((t) => validForensicSet.has(t));

  return {
    murdererId,
    accompliceId,
    eyewitnessId,
    hasAccomplice,
    trueCrimeTool: murdererToolEntry.text,
    usedToolId: murdererToolEntry.text,
    resetToolPool: drawnTool.resetPool,
    profiles,
    forensicTiles: [...FORENSIC_CLUE_TILES],
    cohesiveTags
  };
}

export function scoreCrimeSceneRound(params: {
  playerIds: string[];
  murdererId: string;
  accompliceId?: string;
  eyewitnessId: string;
  trueCrimeTool: string;
  votes: Array<{ voterId: string; suspectId: string; tool: string }>;
}): {
  pointsEarned: Record<string, number>;
  detectivesCaughtMurdererAndTool: boolean;
  escapedByTie: boolean;
} {
  const pointsEarned: Record<string, number> = {};
  for (const id of params.playerIds) pointsEarned[id] = 0;

  let exactHitCount = 0;
  const pairTally = new Map<string, number>();
  const detectiveVoters = params.playerIds.filter(
    (id) => id !== params.murdererId && id !== params.eyewitnessId && id !== params.accompliceId
  );

  for (const v of params.votes) {
    if (v.voterId === params.murdererId || v.voterId === params.eyewitnessId || v.voterId === params.accompliceId) {
      continue;
    }
    const key = `${v.suspectId}::${v.tool}`;
    pairTally.set(key, (pairTally.get(key) ?? 0) + 1);
    const suspectCorrect = v.suspectId === params.murdererId;
    const toolCorrect = v.tool === params.trueCrimeTool;
    if (suspectCorrect) {
      pointsEarned[v.voterId] += 100;
    }
    if (suspectCorrect && toolCorrect) {
      pointsEarned[v.voterId] += 50;
      exactHitCount++;
    }
  }

  let maxPairVotes = 0;
  for (const c of pairTally.values()) {
    if (c > maxPairVotes) maxPairVotes = c;
  }
  const topPairs = Array.from(pairTally.entries())
    .filter(([, c]) => c === maxPairVotes)
    .map(([k]) => k);
  const trueKey = `${params.murdererId}::${params.trueCrimeTool}`;

  const escapedByTie =
    detectiveVoters.length > 0 && maxPairVotes > 0 && topPairs.length > 1 && topPairs.includes(trueKey);

  const detectivesCaughtMurdererAndTool =
    detectiveVoters.length > 0 &&
    exactHitCount >= Math.ceil(detectiveVoters.length / 2) &&
    topPairs.length === 1 &&
    topPairs[0] === trueKey;

  if (!detectivesCaughtMurdererAndTool) {
    pointsEarned[params.murdererId] = 250;
    if (params.accompliceId) {
      pointsEarned[params.accompliceId] = 250;
    }
  } else {
    pointsEarned[params.eyewitnessId] = 150;
  }

  return {
    pointsEarned,
    detectivesCaughtMurdererAndTool,
    escapedByTie
  };
}

export function generateMarketRoundSetup(
  playerIds: string[],
  usedItemIdsOrRand: string[] | (() => number) = [],
  maybeRandomFn: () => number = Math.random
): {
  roundItems: MarketItemDef[];
  nextUsedItemIds: string[];
  resetItemPool: boolean;
  finalPrices: Record<string, number>;
  inventories: Record<string, Record<string, number>>;
  cash: Record<string, number>;
  leaks: Record<string, { itemId: string; itemName: string; text: string }>;
} {
  const usedItemIds = Array.isArray(usedItemIdsOrRand) ? usedItemIdsOrRand : [];
  const randomFn =
    typeof usedItemIdsOrRand === 'function' ? usedItemIdsOrRand : maybeRandomFn;

  const drawn = drawMultipleFromDeck(MARKET_ITEMS_POOL, 6, usedItemIds, randomFn);
  const roundItems = drawn.items;
  const pricePool = fisherYatesShuffle([0, 50, 150, 250, 350, 450, 550, 650, 750, 800], randomFn);
  const finalPrices: Record<string, number> = {};
  roundItems.forEach((item, idx) => {
    if (idx === 0) finalPrices[item.id] = randomFn() < 0.5 ? 0 : 50;
    else if (idx === 1) finalPrices[item.id] = randomFn() < 0.5 ? 700 : 800;
    else finalPrices[item.id] = pricePool[idx];
  });

  const inventories: Record<string, Record<string, number>> = {};
  const cash: Record<string, number> = {};
  const leaks: Record<string, { itemId: string; itemName: string; text: string }> = {};

  playerIds.forEach((pid, pIdx) => {
    cash[pid] = 1000;
    const inv: Record<string, number> = {};
    for (const item of roundItems) inv[item.id] = 0;
    for (let c = 0; c < 4; c++) {
      const picked = roundItems[Math.floor(randomFn() * roundItems.length)];
      inv[picked.id] += 1;
    }
    inventories[pid] = inv;

    const leakItem = roundItems[pIdx % roundItems.length];
    const price = finalPrices[leakItem.id];
    let text = '';
    if (price === 0) {
      text = `تسريب سري: "${leakItem.name}" طاح سعره للصفر تماماً! تخلص منه فوراً!`;
    } else if (price <= 150) {
      text = `تسريب سري: "${leakItem.name}" سوقه ميت وهبط سعره إلى ${price} ريال فقط.`;
    } else if (price >= 600) {
      text = `تسريب سري: "${leakItem.name}" ارتفع طلبه بقوة وصار سعره ${price} ريال!`;
    } else {
      text = `تسريب سري: "${leakItem.name}" سعره المتوقع عند الإغلاق هو ${price} ريال.`;
    }
    leaks[pid] = { itemId: leakItem.id, itemName: leakItem.name, text };
  });

  return {
    roundItems,
    nextUsedItemIds: drawn.nextUsedIds,
    resetItemPool: drawn.resetPool,
    finalPrices,
    inventories,
    cash,
    leaks
  };
}

export interface TraderPortfolio {
  cash: number;
  inventory: Record<string, number>;
}

export function validateAndExecuteTrade(
  from: TraderPortfolio,
  to: TraderPortfolio,
  offer: {
    offerCash: number;
    offerItems: Record<string, number>;
    requestCash: number;
    requestItems: Record<string, number>;
  }
): { ok: boolean; error?: string; nextFrom?: TraderPortfolio; nextTo?: TraderPortfolio } {
  const offerCash = Math.floor(offer.offerCash);
  const requestCash = Math.floor(offer.requestCash);

  if (!Number.isFinite(offerCash) || !Number.isFinite(requestCash) || offerCash < 0 || requestCash < 0) {
    return { ok: false, error: 'مبالغ الكاش غير صالحة' };
  }
  if (from.cash < offerCash) {
    return { ok: false, error: 'المرسل لا يملك كاش كافياً' };
  }
  if (to.cash < requestCash) {
    return { ok: false, error: 'المستلم لا يملك كاش كافياً' };
  }

  let hasAnyValue = offerCash > 0 || requestCash > 0;
  const nextFromInv = { ...from.inventory };
  const nextToInv = { ...to.inventory };

  for (const [itemId, qtyRaw] of Object.entries(offer.offerItems)) {
    const qty = Math.floor(qtyRaw);
    if (qty < 0) return { ok: false, error: 'كمية غير صالحة' };
    if (qty === 0) continue;
    hasAnyValue = true;
    if ((nextFromInv[itemId] ?? 0) < qty) {
      return { ok: false, error: 'المرسل لا يملك العدد المطلوب من السلع' };
    }
    nextFromInv[itemId] -= qty;
    nextToInv[itemId] = (nextToInv[itemId] ?? 0) + qty;
  }

  for (const [itemId, qtyRaw] of Object.entries(offer.requestItems)) {
    const qty = Math.floor(qtyRaw);
    if (qty < 0) return { ok: false, error: 'كمية غير صالحة' };
    if (qty === 0) continue;
    hasAnyValue = true;
    if ((nextToInv[itemId] ?? 0) < qty) {
      return { ok: false, error: 'المستلم لا يملك العدد المطلوب من السلع' };
    }
    nextToInv[itemId] -= qty;
    nextFromInv[itemId] = (nextFromInv[itemId] ?? 0) + qty;
  }

  if (!hasAnyValue) {
    return { ok: false, error: 'العرض فارغ' };
  }

  return {
    ok: true,
    nextFrom: {
      cash: from.cash - offerCash + requestCash,
      inventory: nextFromInv
    },
    nextTo: {
      cash: to.cash - requestCash + offerCash,
      inventory: nextToInv
    }
  };
}

export function scoreTradingMarketRound(params: {
  players: Array<{ id: string; name: string; avatar: string }>;
  cash: Record<string, number>;
  inventories: Record<string, Record<string, number>>;
  finalPrices: Record<string, number>;
}): Array<{
  playerId: string;
  playerName: string;
  avatar: string;
  cash: number;
  inventoryValue: number;
  totalWealth: number;
  pointsEarned: number;
  inventory: Record<string, number>;
}> {
  const computed = params.players.map((p) => {
    const pCash = params.cash[p.id] ?? 0;
    const inv = params.inventories[p.id] ?? {};
    let inventoryValue = 0;
    for (const [itemId, qty] of Object.entries(inv)) {
      inventoryValue += (params.finalPrices[itemId] ?? 0) * qty;
    }
    return {
      playerId: p.id,
      playerName: p.name,
      avatar: p.avatar,
      cash: pCash,
      inventoryValue,
      totalWealth: pCash + inventoryValue,
      pointsEarned: 50,
      inventory: inv
    };
  });

  computed.sort((a, b) => b.totalWealth - a.totalWealth);
  const rankPoints = [300, 200, 100];
  computed.forEach((entry, idx) => {
    entry.pointsEarned = idx < rankPoints.length ? rankPoints[idx] : 50;
  });

  return computed;
}

export function getCourtTeamSize(playerCount: number): number {
  if (playerCount <= 5) return 1;
  if (playerCount <= 11) return 2;
  return 3;
}

export function generateCourtCase(
  players: Array<{ id: string; name: string }>,
  roleHistory: Record<string, string[]>,
  usedCaseIdsOrRand: string[] | (() => number) = [],
  maybeRandomFn: () => number = Math.random
): {
  judgeId: string;
  prosecutionIds: string[];
  defenseIds: string[];
  jurorIds: string[];
  legalCase: CourtCaseDef;
  resetCasePool: boolean;
  prosecutionExhibits: CourtExhibitItem[];
  defenseExhibits: CourtExhibitItem[];
} {
  const usedCaseIds = Array.isArray(usedCaseIdsOrRand) ? usedCaseIdsOrRand : [];
  const randomFn =
    typeof usedCaseIdsOrRand === 'function' ? usedCaseIdsOrRand : maybeRandomFn;

  advanceRoleRound(roleHistory);
  const ids = players.map((p) => p.id);
  const picked = new Set<string>();

  const judgeId = pickBalancedRolePlayer(ids, 'judge', roleHistory, [], randomFn);
  saveRoleAssignment(roleHistory, 'judge', judgeId);
  picked.add(judgeId);

  const teamSize = getCourtTeamSize(ids.length);
  const prosecutionIds: string[] = [];
  for (let i = 0; i < teamSize; i++) {
    const pid = pickBalancedRolePlayer(
      ids,
      'prosecution',
      roleHistory,
      Array.from(picked),
      randomFn
    );
    saveRoleAssignment(roleHistory, 'prosecution', pid);
    prosecutionIds.push(pid);
    picked.add(pid);
  }

  const defenseIds: string[] = [];
  for (let i = 0; i < teamSize; i++) {
    const did = pickBalancedRolePlayer(
      ids,
      'defense',
      roleHistory,
      Array.from(picked),
      randomFn
    );
    saveRoleAssignment(roleHistory, 'defense', did);
    defenseIds.push(did);
    picked.add(did);
  }

  const jurorIds = ids.filter((id) => !picked.has(id));
  for (const jid of jurorIds) {
    saveRoleAssignment(roleHistory, 'juror', jid);
  }

  const drawnCase = drawFromPersistentDeck(COURT_CASES_POOL, usedCaseIds, randomFn);
  const legalCase = drawnCase.item;

  const prosecutionExhibits: CourtExhibitItem[] = legalCase.prosecutionEvidence.map(
    (text, index) => ({
      id: `ex_p_${index + 1}`,
      side: 'prosecution',
      index: index + 1,
      text
    })
  );
  const defenseExhibits: CourtExhibitItem[] = legalCase.defenseEvidence.map((text, index) => ({
    id: `ex_d_${index + 1}`,
    side: 'defense',
    index: index + 1,
    text
  }));

  return {
    judgeId,
    prosecutionIds,
    defenseIds,
    jurorIds,
    legalCase,
    resetCasePool: drawnCase.resetPool,
    prosecutionExhibits,
    defenseExhibits
  };
}

export function scoreCourtRound(params: {
  playerIds: string[];
  judgeId: string;
  prosecutionIds: string[];
  defenseIds: string[];
  jurorIds: string[];
  verdicts: Record<string, { judgment: CourtSide; bestAdvocateId: string }>;
}): {
  pointsEarned: Record<string, number>;
  winningSide: CourtSide;
  prosecutionWeightedVotes: number;
  defenseWeightedVotes: number;
  judgeVote?: CourtSide;
  jurorVotes: Array<{ voterId: string; choice: CourtSide }>;
  bestAdvocateId?: string;
} {
  const pointsEarned: Record<string, number> = {};
  for (const id of params.playerIds) pointsEarned[id] = 0;

  let prosecutionWeightedVotes = 0;
  let defenseWeightedVotes = 0;

  const judgeEntry = params.verdicts[params.judgeId];
  const judgeVote = judgeEntry?.judgment;
  if (judgeVote === 'prosecution') prosecutionWeightedVotes += 2;
  else if (judgeVote === 'defense') defenseWeightedVotes += 2;

  const jurorVotes: Array<{ voterId: string; choice: CourtSide }> = [];
  for (const jid of params.jurorIds) {
    const entry = params.verdicts[jid];
    if (!entry) continue;
    jurorVotes.push({ voterId: jid, choice: entry.judgment });
    if (entry.judgment === 'prosecution') prosecutionWeightedVotes += 1;
    else defenseWeightedVotes += 1;
  }

  let winningSide: CourtSide;
  if (prosecutionWeightedVotes > defenseWeightedVotes) {
    winningSide = 'prosecution';
  } else if (defenseWeightedVotes > prosecutionWeightedVotes) {
    winningSide = 'defense';
  } else {
    winningSide = judgeVote ?? 'prosecution';
  }

  const winningTeamIds = winningSide === 'prosecution' ? params.prosecutionIds : params.defenseIds;
  for (const id of winningTeamIds) {
    pointsEarned[id] = (pointsEarned[id] ?? 0) + 80;
  }

  pointsEarned[params.judgeId] = (pointsEarned[params.judgeId] ?? 0) + 60;

  for (const jv of jurorVotes) {
    if (jv.choice === winningSide) {
      pointsEarned[jv.voterId] = (pointsEarned[jv.voterId] ?? 0) + 50;
    }
  }

  const advocateSet = new Set([...params.prosecutionIds, ...params.defenseIds]);
  const advocateTally = new Map<string, number>();
  const voters = [params.judgeId, ...params.jurorIds];
  for (const vid of voters) {
    const pick = params.verdicts[vid]?.bestAdvocateId;
    if (pick && advocateSet.has(pick)) {
      advocateTally.set(pick, (advocateTally.get(pick) ?? 0) + 1);
    }
  }

  let bestAdvocateId: string | undefined;
  let bestCount = 0;
  for (const [aid, cnt] of advocateTally.entries()) {
    if (cnt > bestCount) {
      bestCount = cnt;
      bestAdvocateId = aid;
    } else if (cnt === bestCount && cnt > 0 && judgeEntry?.bestAdvocateId === aid) {
      bestAdvocateId = aid;
    }
  }

  if (bestAdvocateId) {
    pointsEarned[bestAdvocateId] = (pointsEarned[bestAdvocateId] ?? 0) + 30;
  }

  return {
    pointsEarned,
    winningSide,
    prosecutionWeightedVotes,
    defenseWeightedVotes,
    judgeVote,
    jurorVotes,
    bestAdvocateId
  };
}

// === GAME 8: TABOO ===
export function balanceTabooTeams(
  playerIds: string[],
  randomFn: () => number = Math.random
): Record<string, TabooTeam> {
  const shuffled = fisherYatesShuffle(playerIds, randomFn);
  const teams: Record<string, TabooTeam> = {};
  shuffled.forEach((pid, idx) => {
    teams[pid] = idx % 2 === 0 ? 'falcons' : 'wolves';
  });
  return teams;
}

// === GAME 9: TIME BOMB ===
export function getTimeBombVetoThreshold(connectedCount: number): number {
  return connectedCount <= 3 ? 1 : 2;
}

// === GAME 10: WHISPER CHAIN ===
export interface WhisperChainInternal {
  chainId: string;
  originPlayerId: string;
  assigneeOrder: string[]; // Length K = min(N, 6), step 0 = originPlayerId
  steps: Array<{
    stepIndex: number;
    authorId: string;
    text: string;
  }>;
}

export function buildWhisperChains(
  playerIds: string[],
  randomFn: () => number = Math.random
): { chains: WhisperChainInternal[]; totalSteps: number } {
  const n = playerIds.length;
  const totalSteps = Math.max(2, Math.min(n, 6));
  const ring = fisherYatesShuffle(playerIds, randomFn);

  const chains: WhisperChainInternal[] = ring.map((originId, idx) => {
    const assigneeOrder: string[] = [];
    for (let s = 0; s < totalSteps; s++) {
      assigneeOrder.push(ring[(idx + s) % n]);
    }
    return {
      chainId: `wc_${idx}_${originId.slice(0, 6)}`,
      originPlayerId: originId,
      assigneeOrder,
      steps: []
    };
  });

  return { chains, totalSteps };
}

export function bridgeWhisperChainOnRemoval(
  chains: WhisperChainInternal[],
  currentStepIndex: number,
  removedPlayerId: string,
  activePlayerIds: string[]
): void {
  const activeSet = new Set(activePlayerIds);
  for (const chain of chains) {
    for (let s = currentStepIndex; s < chain.assigneeOrder.length; s++) {
      if (chain.assigneeOrder[s] === removedPlayerId || !activeSet.has(chain.assigneeOrder[s])) {
        const usedInChain = new Set(chain.assigneeOrder.slice(0, s));
        const candidate =
          activePlayerIds.find((pid) => pid !== removedPlayerId && !usedInChain.has(pid)) ??
          activePlayerIds.find((pid) => pid !== removedPlayerId);
        if (candidate) {
          chain.assigneeOrder[s] = candidate;
        }
      }
    }
  }
}

// === GAME 11: CODENAMES ===
export function balanceCodenamesTeams(
  playerIds: string[],
  randomFn: () => number = Math.random
): Record<string, CodenamesTeam> {
  const shuffled = fisherYatesShuffle(playerIds, randomFn);
  const teams: Record<string, CodenamesTeam> = {};
  shuffled.forEach((pid, idx) => {
    teams[pid] = idx % 2 === 0 ? 'red' : 'blue';
  });
  return teams;
}

export function generateCodenamesBoard(
  wordsPool: Array<{ id: string; word: string }>,
  seenIds: string[] = [],
  startingTeam: CodenamesTeam = 'red',
  randomFn: () => number = Math.random
): {
  tiles: Array<{
    index: number;
    wordId: string;
    word: string;
    color: CodenamesCardColor;
    revealed: boolean;
    selectedByIds: string[];
  }>;
  nextUsedIds: string[];
  resetPool: boolean;
} {
  const drawn = drawMultipleFromDeck(wordsPool, 25, seenIds, randomFn);
  const otherTeam: CodenamesTeam = startingTeam === 'red' ? 'blue' : 'red';
  const colors: CodenamesCardColor[] = [
    ...Array<CodenamesCardColor>(8).fill(startingTeam),
    ...Array<CodenamesCardColor>(7).fill(otherTeam),
    ...Array<CodenamesCardColor>(9).fill('neutral'),
    'bomb'
  ];
  const shuffledColors = fisherYatesShuffle(colors, randomFn);

  const tiles = drawn.items.map((item, idx) => ({
    index: idx,
    wordId: item.id,
    word: item.word,
    color: shuffledColors[idx],
    revealed: false,
    selectedByIds: [] as string[]
  }));

  return {
    tiles,
    nextUsedIds: drawn.nextUsedIds,
    resetPool: drawn.resetPool
  };
}

export function validateCodenamesClue(
  rawWord: string,
  rawNumber: number,
  boardWords: Array<{ word: string; revealed: boolean }>
): { ok: boolean; word?: string; number?: number; error?: string } {
  const trimmed = rawWord.trim();
  if (!trimmed || trimmed.length < 2) {
    return { ok: false, error: 'اكتب كلمة تلميح واضحة من حرفين على الأقل' };
  }
  if (/\s/.test(trimmed)) {
    return { ok: false, error: 'التلميح يجب أن يكون كلمة واحدة فقط بدون مسافات' };
  }
  if (/[0-9٠-٩]/.test(trimmed)) {
    return { ok: false, error: 'لا يُسمح بكتابة أرقام داخل كلمة التلميح' };
  }

  const clueNumber = Math.floor(Number(rawNumber));
  if (!Number.isFinite(clueNumber) || clueNumber < 1 || clueNumber > 5) {
    return { ok: false, error: 'اختر عدداً صحيحاً من ١ إلى ٥ كلمات' };
  }

  const normClue = normalizeArabicText(trimmed);
  const stripAl = (s: string) => s.replace(/^ال/, '').trim();
  const baseClue = stripAl(normClue);

  for (const tile of boardWords) {
    if (tile.revealed) continue;
    const normTile = normalizeArabicText(tile.word);
    const baseTile = stripAl(normTile);
    if (
      normClue === normTile ||
      baseClue === baseTile ||
      (baseClue.length >= 3 && baseTile.length >= 3 && (baseTile.includes(baseClue) || baseClue.includes(baseTile)))
    ) {
      return {
        ok: false,
        error: `التلميح ممنوع لأنه يطابق أو يشابه كلمة "${tile.word}" غير المكشوفة!`
      };
    }
  }

  return { ok: true, word: trimmed, number: clueNumber };
}

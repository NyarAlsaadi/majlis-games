import {
  CRIME_EVIDENCE,
  CRIME_LOCATIONS,
  CRIME_MOTIVES,
  CRIME_TOOLS,
  FORENSIC_CLUE_TILES
} from '../shared/datasets/crimeScene.ts';
import { MARKET_ITEMS_POOL } from '../shared/datasets/tradingMarket.ts';
import {
  COURT_CHARGES,
  COURT_COMPENSATIONS,
  COURT_EVIDENCE_BOMBS
} from '../shared/datasets/alHadhbCourt.ts';
import type {
  MarketItemDef,
  SuspectProfile
} from '../shared/types.ts';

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
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Fisher-Yates shuffle + anti-streak rule:
 * Prevents two photos from the same photographer appearing back-to-back whenever possible
 * (always possible when >= 3 photographers or balanced counts).
 */
export function shufflePhotoQueueNoStreak<T extends { ownerId: string }>(
  items: T[],
  randomFn: () => number = Math.random
): T[] {
  if (items.length <= 1) return [...items];
  const shuffled = shuffleArray(items, randomFn);
  const remaining = [...shuffled];
  const result: T[] = [];

  while (remaining.length > 0) {
    const lastOwner = result.length > 0 ? result[result.length - 1].ownerId : null;
    // Count remaining items per owner to prioritize owners with most photos left (prevents dead-end streaks)
    const ownerCounts = new Map<string, number>();
    for (const item of remaining) {
      ownerCounts.set(item.ownerId, (ownerCounts.get(item.ownerId) ?? 0) + 1);
    }

    const candidates = lastOwner
      ? remaining.filter((item) => item.ownerId !== lastOwner)
      : remaining;

    const pool = candidates.length > 0 ? candidates : remaining;
    let maxRemaining = 0;
    for (const item of pool) {
      const c = ownerCounts.get(item.ownerId) ?? 0;
      if (c > maxRemaining) maxRemaining = c;
    }
    const topPool = pool.filter((item) => (ownerCounts.get(item.ownerId) ?? 0) === maxRemaining);
    const chosen = topPool[Math.floor(randomFn() * topPool.length)];
    result.push(chosen);
    const idx = remaining.indexOf(chosen);
    if (idx !== -1) remaining.splice(idx, 1);
  }

  return result;
}

export function selectUnseenItem<T extends { id: string }>(
  pool: T[],
  seenIds: string[] = [],
  randomFn: () => number = Math.random
): { item: T; resetPool: boolean } {
  const seenSet = new Set(seenIds);
  const unseen = pool.filter((entry) => !seenSet.has(entry.id));
  if (unseen.length > 0) {
    const idx = Math.floor(randomFn() * unseen.length);
    return { item: unseen[idx], resetPool: false };
  }
  const idx = Math.floor(randomFn() * pool.length);
  return { item: pool[idx], resetPool: true };
}

export function startRoleRound(roleHistory: Record<string, string[]>): void {
  roleHistory.__prevRound = [...(roleHistory.__curRound ?? [])];
  roleHistory.__curRound = [];
}

/**
 * Weighted smart role assignment:
 * - 0 special roles so far -> 10x weight
 * - Fewer roles than others -> 3x weight
 * - Held a special role in immediately preceding round (or last holder of this roleKey) -> 0x weight
 */
export function pickFairRolePlayer(
  playerIds: string[],
  roleKey: string,
  roleHistory: Record<string, string[]>,
  excludeIds: string[] = [],
  randomFn: () => number = Math.random
): string {
  const excluded = new Set(excludeIds);
  const eligible = playerIds.filter((id) => !excluded.has(id));
  const candidates = eligible.length > 0 ? eligible : playerIds;

  const historyList = roleHistory[roleKey] ?? [];
  const lastRoleHolder = historyList.length > 0 ? historyList[historyList.length - 1] : null;
  const prevRoundHolders = new Set(roleHistory.__prevRound ?? []);

  // Total special roles across all real role keys
  const totalRoleCounts = new Map<string, number>();
  for (const id of candidates) {
    totalRoleCounts.set(id, 0);
  }
  for (const [k, holders] of Object.entries(roleHistory)) {
    if (k.startsWith('__')) continue;
    for (const h of holders) {
      if (totalRoleCounts.has(h)) {
        totalRoleCounts.set(h, (totalRoleCounts.get(h) ?? 0) + 1);
      }
    }
  }

  let maxRoleCount = 0;
  for (const count of totalRoleCounts.values()) {
    if (count > maxRoleCount) maxRoleCount = count;
  }

  const weights: number[] = candidates.map((id) => {
    const heldPrev =
      candidates.length > 1 && (id === lastRoleHolder || prevRoundHolders.has(id));
    if (heldPrev) return 0;

    const total = totalRoleCounts.get(id) ?? 0;
    if (total === 0) return 10;
    if (total < maxRoleCount || maxRoleCount === 0) return 3;
    return 1;
  });

  const totalWeight = weights.reduce<number>((s, w) => s + w, 0);
  if (totalWeight <= 0) {
    // Fallback if all eligible candidates held a role last round (e.g. 2-3 players)
    return candidates[Math.floor(randomFn() * candidates.length)];
  }

  let roll = randomFn() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    const w = weights[i];
    if (w <= 0) continue;
    if (roll < w) {
      return candidates[i];
    }
    roll -= w;
  }
  const fallbackIdx = weights.findIndex((w) => w > 0);
  return candidates[fallbackIdx >= 0 ? fallbackIdx : candidates.length - 1];
}

export function recordRoleAssignment(
  roleHistory: Record<string, string[]>,
  roleKey: string,
  playerId: string
): void {
  if (!roleHistory[roleKey]) {
    roleHistory[roleKey] = [];
  }
  roleHistory[roleKey].push(playerId);
  if (!roleHistory.__curRound) {
    roleHistory.__curRound = [];
  }
  if (!roleHistory.__curRound.includes(playerId)) {
    roleHistory.__curRound.push(playerId);
  }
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

export function scoreNoseyRound(params: {
  noseyId: string;
  playerIds: string[];
  votes: Array<{ voterId: string; targetId: string }>;
  guessedRealQuestion: boolean;
}): {
  pointsEarned: Record<string, number>;
  wasCaught: boolean;
} {
  const pointsEarned: Record<string, number> = {};
  for (const id of params.playerIds) pointsEarned[id] = 0;

  const tally = new Map<string, number>();
  for (const v of params.votes) {
    tally.set(v.targetId, (tally.get(v.targetId) ?? 0) + 1);
  }

  let maxVotes = 0;
  for (const count of tally.values()) {
    if (count > maxVotes) maxVotes = count;
  }

  const noseyVotes = tally.get(params.noseyId) ?? 0;
  const topCandidates = Array.from(tally.entries())
    .filter(([, count]) => count === maxVotes)
    .map(([id]) => id);

  // Tie-breaker: if there's a tie for top votes (topCandidates.length !== 1), the suspect escapes!
  const wasCaught =
    noseyVotes > 0 && topCandidates.length === 1 && topCandidates[0] === params.noseyId;

  if (!wasCaught) {
    pointsEarned[params.noseyId] = 200;
    for (const v of params.votes) {
      if (v.voterId !== params.noseyId && v.targetId === params.noseyId) {
        pointsEarned[v.voterId] = (pointsEarned[v.voterId] ?? 0) + 100;
      }
    }
  } else {
    for (const v of params.votes) {
      if (v.voterId !== params.noseyId && v.targetId === params.noseyId) {
        pointsEarned[v.voterId] = (pointsEarned[v.voterId] ?? 0) + 100;
      }
    }
    if (params.guessedRealQuestion) {
      pointsEarned[params.noseyId] = 100;
    }
  }

  return { pointsEarned, wasCaught };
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
      pointsEarned[v.voterId] = (pointsEarned[v.voterId] ?? 0) + 100;
    } else if (chosen.authorId && chosen.authorId !== v.voterId) {
      pointsEarned[chosen.authorId] = (pointsEarned[chosen.authorId] ?? 0) + 50;
    }
  }
  return pointsEarned;
}

export function scoreFrequencyGuess(guess: number, target: number): number {
  const diff = Math.abs(guess - target);
  if (diff <= 3) return 150;
  if (diff <= 8) return 100;
  if (diff <= 15) return 50;
  return 0;
}

export function scoreFrequencyRound(params: {
  transmitterId: string;
  secretTarget: number;
  guesses: Array<{ playerId: string; value: number }>;
}): {
  guessResults: Array<{ playerId: string; value: number; points: number }>;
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

export function generateCrimeSceneSetup(
  players: Array<{ id: string; name: string; avatar: string }>,
  roleHistory: Record<string, string[]>,
  randomFn: () => number = Math.random
): {
  murdererId: string;
  eyewitnessId: string;
  trueCrimeTool: string;
  profiles: SuspectProfile[];
  forensicTiles: string[];
} {
  startRoleRound(roleHistory);
  const playerIds = players.map((p) => p.id);
  const murdererId = pickFairRolePlayer(playerIds, 'murderer', roleHistory, [], randomFn);
  recordRoleAssignment(roleHistory, 'murderer', murdererId);

  const eyewitnessId = pickFairRolePlayer(
    playerIds,
    'eyewitness',
    roleHistory,
    [murdererId],
    randomFn
  );
  recordRoleAssignment(roleHistory, 'eyewitness', eyewitnessId);

  const tools = shuffleArray(CRIME_TOOLS, randomFn);
  const evidences = shuffleArray(CRIME_EVIDENCE, randomFn);
  const locations = shuffleArray(CRIME_LOCATIONS, randomFn);
  const motives = shuffleArray(CRIME_MOTIVES, randomFn);

  const profiles: SuspectProfile[] = players.map((p, idx) => ({
    playerId: p.id,
    playerName: p.name,
    avatar: p.avatar,
    tool: tools[idx % tools.length],
    evidence: evidences[idx % evidences.length],
    location: locations[idx % locations.length],
    motive: motives[idx % motives.length]
  }));

  const murdererProfile = profiles.find((pr) => pr.playerId === murdererId)!;

  return {
    murdererId,
    eyewitnessId,
    trueCrimeTool: murdererProfile.tool,
    profiles,
    forensicTiles: [...FORENSIC_CLUE_TILES]
  };
}

export function scoreCrimeSceneRound(params: {
  playerIds: string[];
  murdererId: string;
  eyewitnessId: string;
  trueCrimeTool: string;
  votes: Array<{ voterId: string; suspectId: string; tool: string }>;
  lastBulletTargetId?: string;
}): {
  pointsEarned: Record<string, number>;
  detectivesCaughtMurdererAndTool: boolean;
  murdererShotEyewitness: boolean;
} {
  const pointsEarned: Record<string, number> = {};
  for (const id of params.playerIds) pointsEarned[id] = 0;

  let exactHitCount = 0;
  const pairTally = new Map<string, number>();
  const detectiveVoters = params.playerIds.filter(
    (id) => id !== params.murdererId && id !== params.eyewitnessId
  );

  for (const v of params.votes) {
    if (v.voterId === params.murdererId || v.voterId === params.eyewitnessId) continue;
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

  // Tie-breaker: suspect escapes if there is a tie at the top or majority threshold isn't met
  const detectivesCaughtMurdererAndTool =
    detectiveVoters.length > 0 &&
    exactHitCount >= Math.ceil(detectiveVoters.length / 2) &&
    topPairs.length === 1 &&
    topPairs[0] === trueKey;

  const murdererShotEyewitness =
    detectivesCaughtMurdererAndTool && params.lastBulletTargetId === params.eyewitnessId;

  if (!detectivesCaughtMurdererAndTool || murdererShotEyewitness) {
    pointsEarned[params.murdererId] = 250;
  } else {
    pointsEarned[params.eyewitnessId] = 150;
  }

  return {
    pointsEarned,
    detectivesCaughtMurdererAndTool,
    murdererShotEyewitness
  };
}

export function generateMarketRoundSetup(
  playerIds: string[],
  randomFn: () => number = Math.random
): {
  roundItems: MarketItemDef[];
  finalPrices: Record<string, number>;
  inventories: Record<string, Record<string, number>>;
  cash: Record<string, number>;
  leaks: Record<string, { itemId: string; itemName: string; text: string }>;
} {
  const roundItems = shuffleArray(MARKET_ITEMS_POOL, randomFn).slice(0, 6);
  const pricePool = shuffleArray([0, 50, 150, 250, 350, 450, 550, 650, 750, 800], randomFn);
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

  return { roundItems, finalPrices, inventories, cash, leaks };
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

export function generateCourtCase(
  players: Array<{ id: string; name: string }>,
  roleHistory: Record<string, string[]>,
  randomFn: () => number = Math.random
): {
  judgeId: string;
  plaintiffId: string;
  defendantId: string;
  lawyerWitnessIds: string[];
  chargeText: string;
  compensationText: string;
  evidenceByPlayer: Record<string, Array<{ id: string; text: string; thrown: boolean }>>;
} {
  startRoleRound(roleHistory);
  const ids = players.map((p) => p.id);
  const nameById = new Map(players.map((p) => [p.id, p.name]));

  const judgeId = pickFairRolePlayer(ids, 'judge', roleHistory, [], randomFn);
  recordRoleAssignment(roleHistory, 'judge', judgeId);

  const plaintiffId = pickFairRolePlayer(ids, 'plaintiff', roleHistory, [judgeId], randomFn);
  recordRoleAssignment(roleHistory, 'plaintiff', plaintiffId);

  const defendantId = pickFairRolePlayer(
    ids,
    'defendant',
    roleHistory,
    [judgeId, plaintiffId],
    randomFn
  );
  recordRoleAssignment(roleHistory, 'defendant', defendantId);

  const lawyerWitnessIds = ids.filter(
    (id) => id !== judgeId && id !== plaintiffId && id !== defendantId
  );

  const witnessPool = lawyerWitnessIds.length > 0 ? lawyerWitnessIds : [judgeId];
  const randomWitnessName = nameById.get(
    witnessPool[Math.floor(randomFn() * witnessPool.length)]
  ) ?? 'أحد الشهود';

  const interpolate = (tpl: string, witnessOverride?: string) =>
    tpl
      .replaceAll('{P}', nameById.get(plaintiffId) ?? 'المدعي')
      .replaceAll('{D}', nameById.get(defendantId) ?? 'المدعى عليه')
      .replaceAll('{W}', witnessOverride ?? randomWitnessName);

  const chargeTemplate = COURT_CHARGES[Math.floor(randomFn() * COURT_CHARGES.length)];
  const compensationText =
    COURT_COMPENSATIONS[Math.floor(randomFn() * COURT_COMPENSATIONS.length)];

  const shuffledBombs = shuffleArray(COURT_EVIDENCE_BOMBS, randomFn);
  const evidenceByPlayer: Record<string, Array<{ id: string; text: string; thrown: boolean }>> = {};

  let bombIdx = 0;
  for (const lwId of lawyerWitnessIds) {
    const cards: Array<{ id: string; text: string; thrown: boolean }> = [];
    for (let k = 0; k < 2; k++) {
      const tpl = shuffledBombs[bombIdx % shuffledBombs.length];
      bombIdx++;
      cards.push({
        id: `ev_${lwId}_${k}`,
        text: interpolate(tpl, nameById.get(lwId) ?? randomWitnessName),
        thrown: false
      });
    }
    evidenceByPlayer[lwId] = cards;
  }

  return {
    judgeId,
    plaintiffId,
    defendantId,
    lawyerWitnessIds,
    chargeText: interpolate(chargeTemplate),
    compensationText,
    evidenceByPlayer
  };
}

export function scoreCourtRound(params: {
  playerIds: string[];
  judgeId: string;
  plaintiffId: string;
  defendantId: string;
  verdict: 'guilty' | 'innocent';
  ratings: Array<{ voterId: string; targetId: string; stars: number }>;
}): {
  pointsEarned: Record<string, number>;
  winnerRole: 'plaintiff' | 'defendant';
  starOfCourtId?: string;
  starAverage?: number;
} {
  const pointsEarned: Record<string, number> = {};
  for (const id of params.playerIds) pointsEarned[id] = 0;

  const winnerRole = params.verdict === 'guilty' ? 'plaintiff' : 'defendant';
  const winnerId = winnerRole === 'plaintiff' ? params.plaintiffId : params.defendantId;
  pointsEarned[winnerId] = 150;
  pointsEarned[params.judgeId] = 100;

  const starTotals = new Map<string, { sum: number; count: number }>();
  for (const r of params.ratings) {
    if (r.targetId === r.voterId) continue;
    const stars = Math.max(1, Math.min(5, Math.round(r.stars)));
    const cur = starTotals.get(r.targetId) ?? { sum: 0, count: 0 };
    cur.sum += stars;
    cur.count += 1;
    starTotals.set(r.targetId, cur);
  }

  let starOfCourtId: string | undefined;
  let bestAvg = 0;
  for (const [pid, data] of starTotals.entries()) {
    const avg = data.sum / data.count;
    if (avg > bestAvg) {
      bestAvg = avg;
      starOfCourtId = pid;
    }
  }

  if (starOfCourtId) {
    pointsEarned[starOfCourtId] = (pointsEarned[starOfCourtId] ?? 0) + 150;
  }

  return {
    pointsEarned,
    winnerRole,
    starOfCourtId,
    starAverage: starOfCourtId ? Number(bestAvg.toFixed(1)) : undefined
  };
}

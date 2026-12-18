import {
  getCourtCasesPool,
  getCrimeSceneDataset
} from '../shared/datasets/datasetCache.ts';
import type { ForensicTaggedEntry } from '../shared/datasets/crimeScene.ts';
import type { CourtCaseDef } from '../shared/datasets/alHadhbCourt.ts';
import {
  advanceRoleRound,
  buildAntiRepeatResetQueue,
  buildNoStreakTurnQueue,
  drawFromPersistentDeck,
  drawMultipleFromDeck,
  drawUniqueBatch,
  fisherYatesShuffle,
  pickBalancedRolePlayer,
  readPersistedBag,
  resetGameHistory,
  saveRoleAssignment,
  writePersistedBag
} from './smartRandom.ts';
import {
  isFuzzyArabicMatch,
  normalizeArabicWord,
  startsWithNormalizedArabicLetter
} from '../utils/arabicNormalize.ts';
import { drawDistinctRoles, type RoleRotationStore } from '../utils/roleRotation.ts';
import type {
  CategoriesReviewCellView,
  CodenamesCardColor,
  CodenamesTeam,
  CourtExhibitItem,
  CourtSide,
  HerdClusterView,
  SafeCrackClueView,
  SuspectProfile,
  TabooTeam
} from '../shared/types.ts';

export {
  advanceRoleRound,
  buildNoStreakTurnQueue,
  drawFromPersistentDeck,
  drawMultipleFromDeck,
  drawUniqueBatch,
  fisherYatesShuffle,
  pickBalancedRolePlayer,
  resetGameHistory,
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
  return normalizeArabicWord(input, { stripAl: false });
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
  const normGuess = normalizeArabicWord(guess);
  const normTruth = normalizeArabicWord(realAnswer);
  if (!normGuess || !normTruth) return false;
  if (normGuess === normTruth) return true;
  const stemGuess = normalizeArabicWord(guess, { stripAl: true });
  const stemTruth = normalizeArabicWord(realAnswer, { stripAl: true });
  return normTruth.length > 2 && stemGuess === stemTruth;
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

export function balanceTwoTeams<T extends string>(
  playerIds: string[],
  teamA: T,
  teamB: T,
  randomFn: () => number = Math.random
): Record<string, T> {
  const shuffled = fisherYatesShuffle(playerIds, randomFn);
  const teams: Record<string, T> = {};
  shuffled.forEach((pid, idx) => {
    teams[pid] = idx % 2 === 0 ? teamA : teamB;
  });
  return teams;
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
  maybeRandomFn: () => number = Math.random,
  rotationOpts?: { scopeKey?: string; store?: RoleRotationStore }
): {
  murdererId: string;
  accompliceId?: string;
  eyewitnessId: string;
  hasAccomplice: boolean;
  trueCrimeTool: string;
  usedToolId: string;
  resetToolPool: boolean;
  murdererToolOptions: string[];
  murdererEvidenceOptions: string[];
  profiles: SuspectProfile[];
  forensicTiles: string[];
  cohesiveTags: string[];
} {
  const usedToolIds = Array.isArray(usedCrimeToolIdsOrRand) ? usedCrimeToolIdsOrRand : [];
  const randomFn =
    typeof usedCrimeToolIdsOrRand === 'function' ? usedCrimeToolIdsOrRand : maybeRandomFn;

  advanceRoleRound(roleHistory);
  const playerIds = players.map((p) => p.id);
  const hasAccomplice = players.length >= 8;
  const distinctDrawn = drawDistinctRoles({
    scopeKey: rotationOpts?.scopeKey ?? 'crime_scene_local',
    gameId: 'crime_scene',
    store: rotationOpts?.store,
    randomFn,
    roles: [
      { roleKey: 'murderer', eligiblePlayers: playerIds, count: 1 },
      { roleKey: 'eyewitness', eligiblePlayers: playerIds, count: 1 },
      ...(hasAccomplice ? [{ roleKey: 'accomplice', eligiblePlayers: playerIds, count: 1 }] : [])
    ]
  });

  const murdererId =
    distinctDrawn.murderer?.[0] ||
    pickBalancedRolePlayer(playerIds, 'murderer', roleHistory, [], randomFn);
  saveRoleAssignment(roleHistory, 'murderer', murdererId);

  const eyewitnessId =
    distinctDrawn.eyewitness?.[0] ||
    pickBalancedRolePlayer(playerIds, 'eyewitness', roleHistory, [murdererId], randomFn);
  saveRoleAssignment(roleHistory, 'eyewitness', eyewitnessId);

  let accompliceId: string | undefined;
  if (hasAccomplice) {
    accompliceId =
      distinctDrawn.accomplice?.[0] ||
      pickBalancedRolePlayer(
        playerIds,
        'accomplice',
        roleHistory,
        [murdererId, eyewitnessId],
        randomFn
      );
    saveRoleAssignment(roleHistory, 'accomplice', accompliceId);
  }

  const {
    forensicClueTiles: FORENSIC_CLUE_TILES,
    toolEntries: CRIME_TOOL_ENTRIES,
    evidenceEntries: CRIME_EVIDENCE_ENTRIES,
    locationEntries: CRIME_LOCATION_ENTRIES,
    motiveEntries: CRIME_MOTIVE_ENTRIES
  } = getCrimeSceneDataset();

  // Draw an unseen Murderer primary tool + 3 extra tool choices (4 distinct Means total)
  const toolDeck = CRIME_TOOL_ENTRIES.map((e) => ({ ...e, id: e.text }));
  const drawnTool = drawFromPersistentDeck(toolDeck, usedToolIds, randomFn);
  const murdererToolEntry = drawnTool.item;

  const extraTools = fisherYatesShuffle(
    CRIME_TOOL_ENTRIES.filter((e) => e.text !== murdererToolEntry.text),
    randomFn
  ).slice(0, 3);
  const murdererToolOptions = fisherYatesShuffle(
    [murdererToolEntry.text, ...extraTools.map((t) => t.text)],
    randomFn
  );
  const toolReservedSet = new Set(murdererToolOptions);

  // Build cohesive evidence (+ 3 extra Clue/Evidence choices = 4 distinct Evidence total)
  const murdererTags = new Set<string>(murdererToolEntry.tags);
  const murdererEvidence = pickCohesiveEntry(CRIME_EVIDENCE_ENTRIES, murdererTags, randomFn);
  murdererEvidence.tags.forEach((t) => murdererTags.add(t));

  const extraEvidence = fisherYatesShuffle(
    CRIME_EVIDENCE_ENTRIES.filter((e) => e.text !== murdererEvidence.text),
    randomFn
  ).slice(0, 3);
  const murdererEvidenceOptions = fisherYatesShuffle(
    [murdererEvidence.text, ...extraEvidence.map((e) => e.text)],
    randomFn
  );
  const evidenceReservedSet = new Set(murdererEvidenceOptions);

  const murdererLocation = pickCohesiveEntry(CRIME_LOCATION_ENTRIES, murdererTags, randomFn);
  murdererLocation.tags.forEach((t) => murdererTags.add(t));
  const murdererMotive = pickCohesiveEntry(CRIME_MOTIVE_ENTRIES, murdererTags, randomFn);
  murdererMotive.tags.forEach((t) => murdererTags.add(t));

  // Assign non-overlapping tools and evidence to all other suspects so Murderer's 4+4 options never clash
  const otherTools = fisherYatesShuffle(
    CRIME_TOOL_ENTRIES.filter((e) => !toolReservedSet.has(e.text)),
    randomFn
  );
  const otherEvidence = fisherYatesShuffle(
    CRIME_EVIDENCE_ENTRIES.filter((e) => !evidenceReservedSet.has(e.text)),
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
    murdererToolOptions,
    murdererEvidenceOptions,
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

export function getCourtTeamSize(playerCount: number): number {
  if (playerCount <= 5) return 1;
  if (playerCount <= 11) return 2;
  return 3;
}

export function generateCourtCase(
  players: Array<{ id: string; name: string }>,
  roleHistory: Record<string, string[]>,
  usedCaseIdsOrRand: string[] | (() => number) = [],
  maybeRandomFn: () => number = Math.random,
  rotationOpts?: { scopeKey?: string; store?: RoleRotationStore }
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
  const teamSize = getCourtTeamSize(ids.length);
  const distinctDrawn = drawDistinctRoles({
    scopeKey: rotationOpts?.scopeKey ?? 'court_local',
    gameId: 'al_hadhb_court',
    store: rotationOpts?.store,
    randomFn,
    roles: [
      { roleKey: 'judge', eligiblePlayers: ids, count: 1 },
      { roleKey: 'prosecution', eligiblePlayers: ids, count: teamSize },
      { roleKey: 'defense', eligiblePlayers: ids, count: teamSize }
    ]
  });

  const picked = new Set<string>();

  const judgeId =
    distinctDrawn.judge?.[0] || pickBalancedRolePlayer(ids, 'judge', roleHistory, [], randomFn);
  saveRoleAssignment(roleHistory, 'judge', judgeId);
  picked.add(judgeId);

  const prosecutionIds: string[] = [];
  for (let i = 0; i < teamSize; i++) {
    const candidate = distinctDrawn.prosecution?.[i];
    const pid =
      candidate && !picked.has(candidate)
        ? candidate
        : pickBalancedRolePlayer(ids, 'prosecution', roleHistory, Array.from(picked), randomFn);
    saveRoleAssignment(roleHistory, 'prosecution', pid);
    prosecutionIds.push(pid);
    picked.add(pid);
  }

  const defenseIds: string[] = [];
  for (let i = 0; i < teamSize; i++) {
    const candidate = distinctDrawn.defense?.[i];
    const did =
      candidate && !picked.has(candidate)
        ? candidate
        : pickBalancedRolePlayer(ids, 'defense', roleHistory, Array.from(picked), randomFn);
    saveRoleAssignment(roleHistory, 'defense', did);
    defenseIds.push(did);
    picked.add(did);
  }

  const jurorIds = ids.filter((id) => !picked.has(id));
  for (const jid of jurorIds) {
    saveRoleAssignment(roleHistory, 'juror', jid);
  }

  const drawnCase = drawFromPersistentDeck(getCourtCasesPool(), usedCaseIds, randomFn);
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

// === TABOO ===
export function balanceTabooTeams(
  playerIds: string[],
  randomFn: () => number = Math.random
): Record<string, TabooTeam> {
  return balanceTwoTeams(playerIds, 'falcons', 'wolves', randomFn);
}

// === TIME BOMB ===
export function getTimeBombVetoThreshold(connectedCount: number): number {
  return connectedCount <= 3 ? 1 : 2;
}

export function isTimeBombDuplicateAnswer(
  candidateAnswer: string,
  previousAnswers: Array<{ answer: string }>
): boolean {
  const cleaned = candidateAnswer.trim();
  if (!cleaned) return false;
  return previousAnswers.some((prev) => isFuzzyArabicMatch(cleaned, prev.answer));
}

// === CODENAMES ===
export function balanceCodenamesTeams(
  playerIds: string[],
  randomFn: () => number = Math.random
): Record<string, CodenamesTeam> {
  return balanceTwoTeams(playerIds, 'red', 'blue', randomFn);
}

const CODENAMES_BAG_KEY = 'codenames_words';

type CodenamesPoolEntry = {
  id: string;
  word: string;
  tags?: string[];
  bridge?: boolean;
};

function pickSmartAssociativeWords<T extends CodenamesPoolEntry>(
  candidates: readonly T[],
  needed: number,
  randomFn: () => number
): T[] {
  if (needed <= 0 || candidates.length === 0) return [];
  if (candidates.length <= needed) return fisherYatesShuffle(candidates, randomFn);

  const selected: T[] = [];
  const selectedIds = new Set<string>();
  const tagCounts = new Map<string, number>();

  const addEntry = (entry: T) => {
    if (selectedIds.has(entry.id)) return;
    selected.push(entry);
    selectedIds.add(entry.id);
    for (const tag of entry.tags ?? []) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  };

  // 1. ~10 polysemous / bridge words
  const bridgeQuota = Math.min(10, Math.round((needed * 10) / 25));
  const bridgePool = fisherYatesShuffle(
    candidates.filter((c) => Boolean(c.bridge)),
    randomFn
  );
  for (const b of bridgePool) {
    if (selected.length >= bridgeQuota) break;
    addEntry(b);
  }

  // 2. ~10 semantically neighboring words forming subtle overlapping pairs/clusters
  const neighborTarget = Math.min(needed, selected.length + Math.round((needed * 10) / 25));
  const nonBridgePool = fisherYatesShuffle(
    candidates.filter((c) => !selectedIds.has(c.id)),
    randomFn
  );

  // Seed tags from bridge words + other tags present in remaining pool
  const availableTagSet = new Set<string>();
  for (const entry of nonBridgePool) {
    for (const tag of entry.tags ?? []) availableTagSet.add(tag);
  }
  const activeTags = Array.from(tagCounts.keys()).filter((t) => availableTagSet.has(t));
  const extraTags = fisherYatesShuffle(
    Array.from(availableTagSet).filter((t) => !tagCounts.has(t)),
    randomFn
  );
  const clusterTags = [...fisherYatesShuffle(activeTags, randomFn), ...extraTags];

  for (const tag of clusterTags) {
    if (selected.length >= neighborTarget) break;
    const tagMatches = nonBridgePool.filter(
      (c) => !selectedIds.has(c.id) && (c.tags ?? []).includes(tag)
    );
    if (tagMatches.length === 0) continue;
    const clusterSlice = Math.min(2, neighborTarget - selected.length, tagMatches.length);
    for (let i = 0; i < clusterSlice; i++) {
      addEntry(tagMatches[i]);
    }
  }

  // 3. ~5 distinct anchor words (prefer tags not over-represented yet for clean board balance)
  const remainingForAnchors = fisherYatesShuffle(
    candidates.filter((c) => !selectedIds.has(c.id)),
    randomFn
  ).sort((a, b) => {
    const score = (item: T) => {
      const tags = item.tags ?? [];
      if (tags.length === 0) return 0;
      return Math.min(...tags.map((t) => tagCounts.get(t) ?? 0));
    };
    return score(a) - score(b);
  });

  for (const anchor of remainingForAnchors) {
    if (selected.length >= needed) break;
    addEntry(anchor);
  }

  return fisherYatesShuffle(selected, randomFn);
}

export function generateCodenamesBoard(
  wordsPool: Array<CodenamesPoolEntry>,
  seenIds: string[] = [],
  startingTeam: CodenamesTeam = 'red',
  randomFn: () => number = Math.random,
  excludeWordIds: readonly string[] = []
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
  const isCustomRng = randomFn !== Math.random;
  const persistedIds = isCustomRng ? [] : readPersistedBag(CODENAMES_BAG_KEY);
  const effectiveUsedIds: string[] = [];
  const usedSet = new Set<string>();
  for (const id of [...persistedIds, ...seenIds]) {
    if (id && !usedSet.has(id)) {
      usedSet.add(id);
      effectiveUsedIds.push(id);
    }
  }

  const excludeSet = new Set(excludeWordIds);
  const unseenPrimary = wordsPool.filter((w) => !usedSet.has(w.id) && !excludeSet.has(w.id));

  let picked: CodenamesPoolEntry[] = [];
  let resetPool = false;

  if (unseenPrimary.length >= 25) {
    picked = pickSmartAssociativeWords(unseenPrimary, 25, randomFn);
  } else {
    resetPool = true;
    const pickedIds = new Set<string>();
    const firstPass = fisherYatesShuffle(unseenPrimary, randomFn);
    for (const item of firstPass) {
      picked.push(item);
      pickedIds.add(item.id);
    }

    const needed = 25 - picked.length;
    if (needed > 0) {
      const nonCarryoverRest = wordsPool.filter(
        (w) => !pickedIds.has(w.id) && !excludeSet.has(w.id)
      );
      const resetCandidates =
        nonCarryoverRest.length >= needed
          ? nonCarryoverRest
          : wordsPool.filter((w) => !pickedIds.has(w.id));

      const resetQueue = buildAntiRepeatResetQueue(
        resetCandidates,
        effectiveUsedIds,
        (w) => w.id,
        randomFn
      );
      // Prefer smart associative fill from older 80% before dipping into the tail 20%
      const safeCount = Math.max(needed, resetQueue.length - Math.max(1, Math.floor(resetQueue.length * 0.2)));
      const prioritizedSlice = resetQueue.slice(0, safeCount);
      const extraPicked = pickSmartAssociativeWords(prioritizedSlice, needed, randomFn);
      for (const item of extraPicked) {
        if (picked.length >= 25) break;
        if (!pickedIds.has(item.id)) {
          picked.push(item);
          pickedIds.add(item.id);
        }
      }
      if (picked.length < 25) {
        for (const item of resetQueue) {
          if (picked.length >= 25) break;
          if (!pickedIds.has(item.id)) {
            picked.push(item);
            pickedIds.add(item.id);
          }
        }
      }
    }
    picked = fisherYatesShuffle(picked, randomFn);
  }

  const nextUsedIds = resetPool
    ? picked.map((i) => i.id)
    : [...effectiveUsedIds, ...picked.map((i) => i.id).filter((id) => !usedSet.has(id))];

  if (!isCustomRng) {
    writePersistedBag(CODENAMES_BAG_KEY, nextUsedIds);
  }

  const otherTeam: CodenamesTeam = startingTeam === 'red' ? 'blue' : 'red';
  const colors: CodenamesCardColor[] = [
    ...Array<CodenamesCardColor>(9).fill(startingTeam),
    ...Array<CodenamesCardColor>(8).fill(otherTeam),
    ...Array<CodenamesCardColor>(7).fill('neutral'),
    'bomb'
  ];
  const shuffledColors = fisherYatesShuffle(colors, randomFn);

  const tiles = picked.map((item, idx) => ({
    index: idx,
    wordId: item.id,
    word: item.word,
    color: shuffledColors[idx],
    revealed: false,
    selectedByIds: [] as string[]
  }));

  return {
    tiles,
    nextUsedIds,
    resetPool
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

// === HERD MENTALITY ===
function refreshHerdTopFlags(clusters: HerdClusterView[]): HerdClusterView[] {
  const sorted = [...clusters].sort((a, b) => b.members.length - a.members.length);
  const maxLen = sorted.length > 0 ? sorted[0].members.length : 0;
  return sorted.map((c) => ({
    ...c,
    count: c.members.length,
    isTopGroup: maxLen >= 2 && c.members.length === maxLen
  }));
}

export function clusterHerdMentalityAnswers(
  submissions: Array<{ playerId: string; playerName: string; avatar: string; rawText: string }>
): HerdClusterView[] {
  const groups: Array<{
    clusterId: string;
    canonicalText: string;
    members: Array<{ playerId: string; playerName: string; avatar: string; rawText: string }>;
  }> = [];

  for (const sub of submissions) {
    const trimmed = sub.rawText.trim();
    if (!trimmed) continue;
    const match = groups.find((g) => isFuzzyArabicMatch(trimmed, g.canonicalText));
    if (match) {
      match.members.push({ ...sub, rawText: trimmed });
    } else {
      groups.push({
        clusterId: `hc_${groups.length + 1}`,
        canonicalText: trimmed,
        members: [{ ...sub, rawText: trimmed }]
      });
    }
  }

  return refreshHerdTopFlags(
    groups.map((g) => ({
      ...g,
      count: g.members.length,
      isTopGroup: false
    }))
  );
}

export function mergeHerdClusters(
  clusters: HerdClusterView[],
  sourceClusterId: string,
  targetClusterId: string
): HerdClusterView[] {
  if (sourceClusterId === targetClusterId) return clusters;
  const source = clusters.find((c) => c.clusterId === sourceClusterId);
  const target = clusters.find((c) => c.clusterId === targetClusterId);
  if (!source || !target) return clusters;

  const next = clusters
    .filter((c) => c.clusterId !== sourceClusterId)
    .map((c) =>
      c.clusterId === targetClusterId
        ? {
            ...c,
            members: [...c.members, ...source.members]
          }
        : c
    );

  return refreshHerdTopFlags(next);
}

export function scoreHerdMentalityClusters(
  playerIds: string[],
  clusters: HerdClusterView[]
): {
  pointsEarned: Record<string, number>;
  maxClusterSize: number;
  awardedPointsEach: number;
  isTieTop: boolean;
  finalizedClusters: HerdClusterView[];
} {
  const pointsEarned: Record<string, number> = {};
  for (const id of playerIds) pointsEarned[id] = 0;

  const finalizedClusters = refreshHerdTopFlags(clusters);
  const maxClusterSize = finalizedClusters.length > 0 ? finalizedClusters[0].count : 0;

  if (maxClusterSize < 2) {
    return {
      pointsEarned,
      maxClusterSize,
      awardedPointsEach: 0,
      isTieTop: false,
      finalizedClusters
    };
  }

  const topGroups = finalizedClusters.filter((c) => c.count === maxClusterSize);
  const isTieTop = topGroups.length > 1;
  const awardedPointsEach = isTieTop ? 40 : 50;

  for (const grp of topGroups) {
    for (const m of grp.members) {
      pointsEarned[m.playerId] = (pointsEarned[m.playerId] ?? 0) + awardedPointsEach;
    }
  }

  return {
    pointsEarned,
    maxClusterSize,
    awardedPointsEach,
    isTieTop,
    finalizedClusters
  };
}

// === MIND READER ===
export function scoreMindReaderRound(params: {
  playerIds: string[];
  starId: string;
  starPickIndex: number;
  guesses: Record<string, number>;
}): {
  pointsEarned: Record<string, number>;
  starPoints: number;
  correctGuesserIds: string[];
} {
  const pointsEarned: Record<string, number> = {};
  for (const id of params.playerIds) pointsEarned[id] = 0;

  const correctGuesserIds: string[] = [];
  for (const pid of params.playerIds) {
    if (pid === params.starId) continue;
    if (params.guesses[pid] === params.starPickIndex) {
      pointsEarned[pid] = 60;
      correctGuesserIds.push(pid);
    }
  }

  const starPoints = correctGuesserIds.length * 20;
  pointsEarned[params.starId] = starPoints;

  return { pointsEarned, starPoints, correctGuesserIds };
}

// === CATEGORIES STOP (حرف وفئة — بس!) ===
export function evaluateCategoriesStopRound(params: {
  playerIds: string[];
  letter: string;
  categoryIds: string[];
  drafts: Record<string, Record<string, string>>;
  vetoedKeys: Set<string>; // key = `${playerId}::${catId}`
}): {
  cellsByPlayer: Record<string, Record<string, CategoriesReviewCellView>>;
  roundTotals: Record<string, number>;
} {
  const cellsByPlayer: Record<string, Record<string, CategoriesReviewCellView>> = {};
  const roundTotals: Record<string, number> = {};

  for (const pid of params.playerIds) {
    cellsByPlayer[pid] = {};
    roundTotals[pid] = 0;
  }

  for (const catId of params.categoryIds) {
    const validAnswers: Array<{ pid: string; text: string }> = [];

    for (const pid of params.playerIds) {
      const raw = (params.drafts[pid]?.[catId] ?? '').trim();
      const vetoKey = `${pid}::${catId}`;
      const vetoed = params.vetoedKeys.has(vetoKey);
      const validLetter = raw.length >= 2 && startsWithNormalizedArabicLetter(raw, params.letter);

      let rejectionReason: string | undefined;
      if (!raw) {
        rejectionReason = 'فارغة';
      } else if (raw.length < 2) {
        rejectionReason = 'أقل من حرفين';
      } else if (!startsWithNormalizedArabicLetter(raw, params.letter)) {
        rejectionReason = 'تبدأ بحرف مختلف';
      } else if (vetoed) {
        rejectionReason = 'مرفوضة من المجلس';
      }

      if (validLetter && !vetoed) {
        validAnswers.push({ pid, text: raw });
      }
      cellsByPlayer[pid][catId] = {
        text: raw,
        validLetter,
        shared: false,
        vetoed,
        points: 0,
        rejectionReason
      };
    }

    for (const item of validAnswers) {
      const hasDuplicate = validAnswers.some(
        (other) => other.pid !== item.pid && isFuzzyArabicMatch(item.text, other.text)
      );
      const pts = hasDuplicate ? 5 : 20;
      cellsByPlayer[item.pid][catId].shared = hasDuplicate;
      cellsByPlayer[item.pid][catId].points = pts;
      if (hasDuplicate) {
        cellsByPlayer[item.pid][catId].rejectionReason = 'مكررة مع لاعب آخر';
      }
      roundTotals[item.pid] += pts;
    }
  }

  return { cellsByPlayer, roundTotals };
}

// === SAFE CRACK (UNIQUE-SOLUTION 4-DIGIT CONSTRAINT GENERATOR) ===
export function evaluateSafeCrackGuess(
  secretCode: string,
  guessCode: string
): { bulls: number; cows: number } {
  let bulls = 0;
  let cows = 0;
  for (let i = 0; i < 4; i++) {
    if (guessCode[i] === secretCode[i]) {
      bulls += 1;
    } else if (secretCode.includes(guessCode[i])) {
      cows += 1;
    }
  }
  return { bulls, cows };
}

interface SafeConstraint {
  text: string;
  test: (digits: [number, number, number, number]) => boolean;
}

const ALL_DISTINCT_4_DIGIT_CODES: Array<[number, number, number, number]> = (() => {
  const list: Array<[number, number, number, number]> = [];
  for (let a = 0; a <= 9; a++) {
    for (let b = 0; b <= 9; b++) {
      if (b === a) continue;
      for (let c = 0; c <= 9; c++) {
        if (c === a || c === b) continue;
        for (let d = 0; d <= 9; d++) {
          if (d === a || d === b || d === c) continue;
          list.push([a, b, c, d]);
        }
      }
    }
  }
  return list;
})();

const POS_NAMES = ['الأولى (يسار)', 'الثانية', 'الثالثة', 'الرابعة (يمين)'];

export function generateSafeCrackPuzzle(
  teamPlayerIds: string[],
  randomFn: () => number = Math.random
): {
  secretCode: string;
  cluesByPlayer: Record<string, SafeCrackClueView[]>;
  allClues: SafeCrackClueView[];
} {
  const pickedTuple =
    ALL_DISTINCT_4_DIGIT_CODES[Math.floor(randomFn() * ALL_DISTINCT_4_DIGIT_CODES.length)];
  const secretCode = pickedTuple.join('');

  const candidateConstraints: SafeConstraint[] = [];

  // 1. Parity constraints on each position
  for (let pos = 0; pos < 4; pos++) {
    const isEven = pickedTuple[pos] % 2 === 0;
    candidateConstraints.push({
      text: `الخانة ${POS_NAMES[pos]} عدد ${isEven ? 'زوجي' : 'فردي'}`,
      test: (digits) => (digits[pos] % 2 === 0) === isEven
    });
  }

  // 2. Pairwise comparisons between adjacent/selected positions
  for (const [i, j] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [0, 3]
  ]) {
    const gt = pickedTuple[i] > pickedTuple[j];
    candidateConstraints.push({
      text: `الخانة ${POS_NAMES[i]} ${gt ? 'أكبر' : 'أصغر'} من الخانة ${POS_NAMES[j]}`,
      test: (digits) => (gt ? digits[i] > digits[j] : digits[i] < digits[j])
    });
  }

  // 3. Total sum constraint & pair sums
  const totalSum = pickedTuple[0] + pickedTuple[1] + pickedTuple[2] + pickedTuple[3];
  candidateConstraints.push({
    text: `مجموع الأرقام الأربعة معاً يساوي ${toArabicDigits(totalSum)}`,
    test: (digits) => digits[0] + digits[1] + digits[2] + digits[3] === totalSum
  });

  const pair01Sum = pickedTuple[0] + pickedTuple[1];
  candidateConstraints.push({
    text: `مجموع الخانتين الأولى والثانية يساوي ${toArabicDigits(pair01Sum)}`,
    test: (digits) => digits[0] + digits[1] === pair01Sum
  });

  const pair23Sum = pickedTuple[2] + pickedTuple[3];
  candidateConstraints.push({
    text: `مجموع الخانتين الثالثة والرابعة يساوي ${toArabicDigits(pair23Sum)}`,
    test: (digits) => digits[2] + digits[3] === pair23Sum
  });

  // 4. Shuffled logic pool + calibrated Bulls & Cows constraints until EXACTLY 1 unique solution remains!
  const chosen: SafeConstraint[] = fisherYatesShuffle(candidateConstraints, randomFn).slice(0, 3);
  let remaining = ALL_DISTINCT_4_DIGIT_CODES.filter((d) => chosen.every((c) => c.test(d)));

  let safety = 0;
  while (remaining.length > 1 && safety < 20) {
    safety += 1;
    // Generate a probe code (prefer picking digits from remaining codes to maximally split solution space)
    const sampleOther = remaining[Math.floor(randomFn() * remaining.length)];
    const probeTuple: [number, number, number, number] =
      sampleOther.join('') !== secretCode
        ? sampleOther
        : ALL_DISTINCT_4_DIGIT_CODES[Math.floor(randomFn() * ALL_DISTINCT_4_DIGIT_CODES.length)];
    const probeStr = probeTuple.join('');
    if (probeStr === secretCode) continue;

    const { bulls, cows } = evaluateSafeCrackGuess(secretCode, probeStr);
    const probeConstraint: SafeConstraint = {
      text: `في التخمين (${probeStr}): ${toArabicDigits(bulls)} في مكانه الصحيح، و ${toArabicDigits(cows)} صحيح بمكان مختلف`,
      test: (digits) => {
        const res = evaluateSafeCrackGuess(digits.join(''), probeStr);
        return res.bulls === bulls && res.cows === cows;
      }
    };

    const nextRemaining = remaining.filter((d) => probeConstraint.test(d));
    if (nextRemaining.length < remaining.length && nextRemaining.length >= 1) {
      chosen.push(probeConstraint);
      remaining = nextRemaining;
    }
  }

  // Absolute fallback guarantee (should never trigger, but makes uniqueness 100% impossible to violate)
  if (remaining.length > 1) {
    for (let pos = 0; pos < 4 && remaining.length > 1; pos++) {
      const val = pickedTuple[pos];
      const exactConstraint: SafeConstraint = {
        text: `الرقم في الخانة ${POS_NAMES[pos]} هو ${toArabicDigits(val)}`,
        test: (digits) => digits[pos] === val
      };
      chosen.push(exactConstraint);
      remaining = remaining.filter((d) => exactConstraint.test(d));
    }
  }

  const allClues: SafeCrackClueView[] = chosen.map((c, idx) => ({
    id: `sc_${idx + 1}_${secretCode}`,
    text: c.text
  }));

  const cluesByPlayer: Record<string, SafeCrackClueView[]> = {};
  for (const pid of teamPlayerIds) cluesByPlayer[pid] = [];

  if (teamPlayerIds.length > 0) {
    allClues.forEach((clue, idx) => {
      const ownerId = teamPlayerIds[idx % teamPlayerIds.length];
      cluesByPlayer[ownerId].push(clue);
    });
  }

  return { secretCode, cluesByPlayer, allClues };
}

export function redistributeSafeCrackClues(
  cluesByPlayer: Record<string, SafeCrackClueView[]>,
  removedPlayerId: string,
  removedPlayerName: string,
  remainingTeamPlayerIds: string[]
): boolean {
  const orphanClues = cluesByPlayer[removedPlayerId];
  if (!orphanClues || orphanClues.length === 0 || remainingTeamPlayerIds.length === 0) {
    delete cluesByPlayer[removedPlayerId];
    return false;
  }

  orphanClues.forEach((clue, idx) => {
    const recipientId = remainingTeamPlayerIds[idx % remainingTeamPlayerIds.length];
    if (!cluesByPlayer[recipientId]) cluesByPlayer[recipientId] = [];
    cluesByPlayer[recipientId].push({
      ...clue,
      redistributedFromName: clue.redistributedFromName ?? removedPlayerName
    });
  });

  delete cluesByPlayer[removedPlayerId];
  return true;
}

export interface RoleTrackerState {
  roleCount: Record<string, number>;
  lastRoleRound: Record<string, Record<string, number>>;
  lastAnyRoleRound: Record<string, number>;
  currentRoundIndex: number;
  legacyLists: Record<string, string[]>;
}

/**
 * Fisher-Yates shuffle returning a new shuffled copy.
 */
export function fisherYatesShuffle<T>(
  items: readonly T[],
  randomFn: () => number = Math.random
): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Persistent Deck Without Replacement:
 * Selects a random unseen item from `pool` given `usedIds`.
 * Never repeats until 100% of `pool` has been exhausted, then resets cleanly.
 */
export function drawFromPersistentDeck<T extends { id: string }>(
  pool: readonly T[],
  usedIds: readonly string[] = [],
  randomFn: () => number = Math.random
): { item: T; resetPool: boolean; nextUsedIds: string[] } {
  if (pool.length === 0) {
    throw new Error('Cannot draw from an empty deck');
  }
  const seenSet = new Set(usedIds);
  const unseen = pool.filter((entry) => !seenSet.has(entry.id));

  if (unseen.length > 0) {
    const shuffled = fisherYatesShuffle(unseen, randomFn);
    const chosen = shuffled[0];
    return {
      item: chosen,
      resetPool: false,
      nextUsedIds: [...usedIds, chosen.id]
    };
  }

  const reshuffled = fisherYatesShuffle(pool, randomFn);
  const chosen = reshuffled[0];
  return {
    item: chosen,
    resetPool: true,
    nextUsedIds: [chosen.id]
  };
}

/**
 * Draws N distinct items from a deck without repeating across consecutive games/rounds
 * until 100% of the pool has been exhausted.
 */
export function drawMultipleFromDeck<T extends { id: string }>(
  pool: readonly T[],
  count: number,
  usedIds: readonly string[] = [],
  randomFn: () => number = Math.random
): { items: T[]; resetPool: boolean; nextUsedIds: string[] } {
  if (pool.length === 0 || count <= 0) {
    return { items: [], resetPool: false, nextUsedIds: [...usedIds] };
  }

  const targetCount = Math.min(count, pool.length);
  const seenSet = new Set(usedIds);
  let unseen = fisherYatesShuffle(
    pool.filter((entry) => !seenSet.has(entry.id)),
    randomFn
  );

  let resetPool = false;
  const picked: T[] = [];
  const pickedIds = new Set<string>();

  while (picked.length < targetCount) {
    if (unseen.length === 0) {
      resetPool = true;
      unseen = fisherYatesShuffle(
        pool.filter((entry) => !pickedIds.has(entry.id)),
        randomFn
      );
      if (unseen.length === 0) break;
    }
    const nextItem = unseen.shift()!;
    picked.push(nextItem);
    pickedIds.add(nextItem.id);
  }

  const nextUsedIds = resetPool
    ? picked.map((i) => i.id)
    : [...usedIds, ...picked.map((i) => i.id).filter((id) => !seenSet.has(id))];

  return { items: picked, resetPool, nextUsedIds };
}

/**
 * Advances round counter inside roleHistory (stored seamlessly in Record<string, string[]>
 * so Host localStorage JSON snapshots remain 100% serializable).
 */
export function advanceRoleRound(roleHistory: Record<string, string[]>): number {
  const prevRoundNum = Number(roleHistory.__roundNum?.[0] ?? '0') || 0;
  const nextRoundNum = prevRoundNum + 1;
  roleHistory.__roundNum = [String(nextRoundNum)];
  roleHistory.__prevRound = [...(roleHistory.__curRound ?? [])];
  roleHistory.__curRound = [];
  return nextRoundNum;
}

/**
 * Fair Role Distribution:
 * - Tracks `roleCount` and `lastRoleRound` per player across the session.
 * - Never assigns the same secret role (or consecutive special role when >= 4 players)
 *   to the same player in back-to-back rounds unless player count leaves no choice.
 * - Weights unpicked players (roleCount === 0) 10x higher, lower-count players 3x higher.
 */
export function pickBalancedRolePlayer(
  playerIds: readonly string[],
  roleKey: string,
  roleHistory: Record<string, string[]>,
  excludeIds: readonly string[] = [],
  randomFn: () => number = Math.random
): string {
  const excluded = new Set(excludeIds);
  const eligible = playerIds.filter((id) => !excluded.has(id));
  const candidates = eligible.length > 0 ? eligible : [...playerIds];
  if (candidates.length === 1) return candidates[0];

  const currentRound = Number(roleHistory.__roundNum?.[0] ?? '1') || 1;
  const roleHolders = roleHistory[roleKey] ?? [];
  const lastHolderOfThisRole = roleHolders.length > 0 ? roleHolders[roleHolders.length - 1] : null;
  const prevRoundHolders = new Set(roleHistory.__prevRound ?? []);

  // Compute total special roles held per candidate + last round each held this specific role
  const roleCount = new Map<string, number>();
  const lastRoundForRole = new Map<string, number>();
  for (const id of candidates) {
    roleCount.set(id, 0);
    lastRoundForRole.set(id, -999);
  }

  for (const [k, entries] of Object.entries(roleHistory)) {
    if (k.startsWith('__')) continue;
    for (const pid of entries) {
      if (roleCount.has(pid)) {
        roleCount.set(pid, (roleCount.get(pid) ?? 0) + 1);
      }
    }
  }

  const roundLog = roleHistory[`__lastRound_${roleKey}`] ?? [];
  for (const entry of roundLog) {
    const sep = entry.lastIndexOf(':');
    if (sep > 0) {
      const pid = entry.slice(0, sep);
      const rNum = Number(entry.slice(sep + 1));
      if (lastRoundForRole.has(pid) && Number.isFinite(rNum)) {
        lastRoundForRole.set(pid, Math.max(lastRoundForRole.get(pid)!, rNum));
      }
    }
  }

  let minCount = Infinity;
  let maxCount = 0;
  for (const c of roleCount.values()) {
    if (c < minCount) minCount = c;
    if (c > maxCount) maxCount = c;
  }

  const computeWeights = (blockPrevAnyRole: boolean): number[] =>
    candidates.map((id) => {
      const heldSameRolePrev =
        id === lastHolderOfThisRole || (lastRoundForRole.get(id) ?? -999) === currentRound - 1;
      if (heldSameRolePrev) return 0;
      if (blockPrevAnyRole && prevRoundHolders.has(id)) return 0;

      const count = roleCount.get(id) ?? 0;
      if (count === 0) return 10;
      if (count === minCount && minCount < maxCount) return 5;
      if (count < maxCount) return 3;
      return 1;
    });

  // First try strictly blocking anyone who held ANY special role last round as well as same role
  let weights = computeWeights(true);
  let totalWeight = weights.reduce((s, w) => s + w, 0);

  // If small player count forces someone from prevRound to hold a different role, still block same-role back-to-back
  if (totalWeight <= 0) {
    weights = computeWeights(false);
    totalWeight = weights.reduce((s, w) => s + w, 0);
  }

  if (totalWeight <= 0) {
    return candidates[Math.floor(randomFn() * candidates.length)];
  }

  let roll = randomFn() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    const w = weights[i];
    if (w <= 0) continue;
    if (roll < w) return candidates[i];
    roll -= w;
  }

  const fallbackIdx = weights.findIndex((w) => w > 0);
  return candidates[fallbackIdx >= 0 ? fallbackIdx : 0];
}

export function saveRoleAssignment(
  roleHistory: Record<string, string[]>,
  roleKey: string,
  playerId: string
): void {
  if (!roleHistory[roleKey]) roleHistory[roleKey] = [];
  roleHistory[roleKey].push(playerId);

  if (!roleHistory.__curRound) roleHistory.__curRound = [];
  if (!roleHistory.__curRound.includes(playerId)) {
    roleHistory.__curRound.push(playerId);
  }

  const roundNum = Number(roleHistory.__roundNum?.[0] ?? '1') || 1;
  const metaKey = `__lastRound_${roleKey}`;
  const list = (roleHistory[metaKey] ?? []).filter((x) => !x.startsWith(`${playerId}:`));
  list.push(`${playerId}:${roundNum}`);
  roleHistory[metaKey] = list.slice(-30);
}

/**
 * Interleaved Fisher-Yates No-Streak Queue:
 * Guarantees no two consecutive items belong to the same owner
 * unless only 1 player's items remain.
 */
export function buildNoStreakTurnQueue<T extends { ownerId: string }>(
  items: readonly T[],
  randomFn: () => number = Math.random
): T[] {
  if (items.length <= 1) return [...items];
  const shuffled = fisherYatesShuffle(items, randomFn);
  const remaining = [...shuffled];
  const result: T[] = [];

  while (remaining.length > 0) {
    const lastOwner = result.length > 0 ? result[result.length - 1].ownerId : null;

    const ownerCounts = new Map<string, number>();
    for (const item of remaining) {
      ownerCounts.set(item.ownerId, (ownerCounts.get(item.ownerId) ?? 0) + 1);
    }

    const nonStreakCandidates = lastOwner
      ? remaining.filter((item) => item.ownerId !== lastOwner)
      : remaining;

    const pool = nonStreakCandidates.length > 0 ? nonStreakCandidates : remaining;
    let maxLeft = 0;
    for (const item of pool) {
      const c = ownerCounts.get(item.ownerId) ?? 0;
      if (c > maxLeft) maxLeft = c;
    }

    const priorityPool = pool.filter((item) => (ownerCounts.get(item.ownerId) ?? 0) === maxLeft);
    const picked = priorityPool[Math.floor(randomFn() * priorityPool.length)];
    result.push(picked);
    const idx = remaining.indexOf(picked);
    if (idx !== -1) remaining.splice(idx, 1);
  }

  return result;
}

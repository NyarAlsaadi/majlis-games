import { fisherYatesShuffle } from '../engine/smartRandom.ts';

export interface RoleBagEntry {
  remainingQueue: string[];
  knownPlayerIds: string[];
  lastPickedId?: string;
}

export type RoleRotationStore = Record<string, RoleBagEntry>;

const STORAGE_PREFIX = 'majlis_role_rotation_v1_';

function canUseLocalStorage(): boolean {
  try {
    return typeof globalThis !== 'undefined' && typeof globalThis.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function normalizeScopeKey(scopeKey?: string | null): string {
  const clean = (scopeKey ?? '').trim();
  return clean.length > 0 ? clean : 'local';
}

export function makeRoleBagKey(scopeKey: string, gameId: string, roleKey: string): string {
  return `${normalizeScopeKey(scopeKey)}::${gameId}::${roleKey}`;
}

export function loadRoleRotationStore(scopeKey?: string | null): RoleRotationStore {
  const scope = normalizeScopeKey(scopeKey);
  if (!canUseLocalStorage()) return {};
  try {
    const raw = globalThis.localStorage.getItem(`${STORAGE_PREFIX}${scope}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: RoleRotationStore = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const obj = val as Record<string, unknown>;
      clean[key] = {
        remainingQueue: Array.isArray(obj.remainingQueue)
          ? obj.remainingQueue.filter((x): x is string => typeof x === 'string')
          : [],
        knownPlayerIds: Array.isArray(obj.knownPlayerIds)
          ? obj.knownPlayerIds.filter((x): x is string => typeof x === 'string')
          : [],
        lastPickedId: typeof obj.lastPickedId === 'string' ? obj.lastPickedId : undefined
      };
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveRoleRotationStore(scopeKey: string | null | undefined, store: RoleRotationStore): void {
  const scope = normalizeScopeKey(scopeKey);
  if (!canUseLocalStorage()) return;
  try {
    globalThis.localStorage.setItem(`${STORAGE_PREFIX}${scope}`, JSON.stringify(store));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export type EligiblePlayerInput =
  | string
  | { id: string; connected?: boolean; connectionState?: 'ONLINE' | 'WEAK' | 'AWAY' };

export function getOnlinePlayerIds(players: readonly EligiblePlayerInput[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of players) {
    if (typeof p === 'string') {
      if (p && !seen.has(p)) {
        seen.add(p);
        out.push(p);
      }
      continue;
    }
    const isAway = p.connectionState === 'AWAY' || p.connected === false;
    if (!isAway && p.id && !seen.has(p.id)) {
      seen.add(p.id);
      out.push(p.id);
    }
  }
  return out;
}

function getAllPlayerIds(players: readonly EligiblePlayerInput[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of players) {
    const id = typeof p === 'string' ? p : p.id;
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function resetRoleRotation(
  scopeKey: string | null | undefined,
  store?: RoleRotationStore,
  gameId?: string
): RoleRotationStore {
  const scope = normalizeScopeKey(scopeKey);
  const target = store ?? loadRoleRotationStore(scope);
  const prefix = gameId ? `${scope}::${gameId}::` : `${scope}::`;
  for (const key of Object.keys(target)) {
    if (key.startsWith(prefix)) {
      delete target[key];
    }
  }
  saveRoleRotationStore(scope, target);
  return target;
}

export interface DrawRolePlayerParams {
  scopeKey?: string | null;
  gameId: string;
  roleKey: string;
  eligiblePlayers: readonly EligiblePlayerInput[];
  excludeIds?: readonly string[];
  store?: RoleRotationStore;
  randomFn?: () => number;
}

export function drawRolePlayer({
  scopeKey,
  gameId,
  roleKey,
  eligiblePlayers,
  excludeIds = [],
  store,
  randomFn = Math.random
}: DrawRolePlayerParams): string {
  const scope = normalizeScopeKey(scopeKey);
  const onlineIds = getOnlinePlayerIds(eligiblePlayers);
  const allIds = getAllPlayerIds(eligiblePlayers);
  const activeIds = onlineIds.length > 0 ? onlineIds : allIds;
  if (activeIds.length === 0) return '';

  const excludeSet = new Set(excludeIds);
  const eligibleOnline = activeIds.filter((id) => !excludeSet.has(id));
  const fallbackPool = eligibleOnline.length > 0 ? eligibleOnline : activeIds;
  const activeSet = new Set(activeIds);
  const onlineCapableSet = new Set(fallbackPool);

  const activeStore = store ?? loadRoleRotationStore(scope);
  if (!store && Object.keys(activeStore).length === 0) {
    // fresh store already empty
  }
  const bagKey = makeRoleBagKey(scope, gameId, roleKey);
  const existing = activeStore[bagKey];

  let entry: RoleBagEntry;
  if (!existing) {
    entry = {
      remainingQueue: fisherYatesShuffle(allIds, randomFn),
      knownPlayerIds: [...allIds],
      lastPickedId: undefined
    };
  } else {
    entry = {
      remainingQueue: [...existing.remainingQueue],
      knownPlayerIds: [...existing.knownPlayerIds],
      lastPickedId: existing.lastPickedId
    };

    // Dynamically insert late joiners at random spots in remainingQueue without resetting the bag
    const knownSet = new Set(entry.knownPlayerIds);
    for (const pid of activeIds) {
      if (!knownSet.has(pid)) {
        knownSet.add(pid);
        entry.knownPlayerIds.push(pid);
        if (!entry.remainingQueue.includes(pid)) {
          const insertIdx = Math.floor(randomFn() * (entry.remainingQueue.length + 1));
          entry.remainingQueue.splice(insertIdx, 0, pid);
        }
      }
    }
    // Keep all known IDs updated for anyone in allIds
    for (const pid of allIds) {
      if (!knownSet.has(pid)) {
        knownSet.add(pid);
        entry.knownPlayerIds.push(pid);
      }
    }
  }

  // Note: Do NOT drop AWAY players from remainingQueue; only look for the first online eligible player
  let pickedIndex = entry.remainingQueue.findIndex(
    (id) => onlineCapableSet.has(id) && !excludeSet.has(id)
  );

  if (pickedIndex === -1) {
    // Current online players exhausted their cycle — replenish a fresh Fisher-Yates cycle
    // Preserve any unserved AWAY players already waiting in remainingQueue so they still get their turn upon returning
    const preservedAway = entry.remainingQueue.filter((id) => !activeSet.has(id));
    const freshCycle = fisherYatesShuffle(activeIds, randomFn);

    // Anti-back-to-back across cycle boundary when >= 2 active players exist
    if (
      freshCycle.length >= 2 &&
      entry.lastPickedId &&
      freshCycle[0] === entry.lastPickedId
    ) {
      const swapCandidates = freshCycle
        .map((id, idx) => ({ id, idx }))
        .filter((x) => x.idx > 0 && !excludeSet.has(x.id));
      if (swapCandidates.length > 0) {
        const chosen =
          swapCandidates[Math.floor(randomFn() * swapCandidates.length)] ?? swapCandidates[0];
        const tmp = freshCycle[0];
        freshCycle[0] = freshCycle[chosen.idx];
        freshCycle[chosen.idx] = tmp;
      }
    }

    // Re-queue without duplicating ids already preserved in preservedAway
    const preservedSet = new Set(preservedAway);
    entry.remainingQueue = [
      ...preservedAway,
      ...freshCycle.filter((id) => !preservedSet.has(id))
    ];
    entry.knownPlayerIds = Array.from(new Set([...entry.knownPlayerIds, ...allIds]));

    pickedIndex = entry.remainingQueue.findIndex((id) => onlineCapableSet.has(id));
    if (pickedIndex === -1) {
      // Fallback: pick directly from fallbackPool without violating anti-repeat if possible
      const nonLast = fallbackPool.filter((id) => id !== entry.lastPickedId);
      const source = nonLast.length > 0 ? nonLast : fallbackPool;
      const picked = source[Math.floor(randomFn() * source.length)] ?? fallbackPool[0];
      entry.lastPickedId = picked;
      activeStore[bagKey] = entry;
      saveRoleRotationStore(scope, activeStore);
      return picked;
    }
  }

  // If picked candidate equals lastPickedId and another online eligible candidate is available in the same cycle,
  // swap with the next eligible candidate in queue to prevent boundary back-to-back repeats
  if (
    entry.lastPickedId &&
    entry.remainingQueue[pickedIndex] === entry.lastPickedId &&
    fallbackPool.length >= 2
  ) {
    const altIdx = entry.remainingQueue.findIndex(
      (id, idx) => idx > pickedIndex && onlineCapableSet.has(id) && id !== entry.lastPickedId
    );
    if (altIdx !== -1) {
      const tmp = entry.remainingQueue[pickedIndex];
      entry.remainingQueue[pickedIndex] = entry.remainingQueue[altIdx];
      entry.remainingQueue[altIdx] = tmp;
    }
  }

  const [picked] = entry.remainingQueue.splice(pickedIndex, 1);
  entry.lastPickedId = picked;
  activeStore[bagKey] = entry;
  saveRoleRotationStore(scope, activeStore);
  return picked;
}

export function drawRolePlayers(params: DrawRolePlayerParams & { count: number }): string[] {
  const result: string[] = [];
  const used = new Set(params.excludeIds ?? []);
  const onlineIds = getOnlinePlayerIds(params.eligiblePlayers);
  const maxAvailable = Math.min(params.count, onlineIds.filter((id) => !used.has(id)).length);
  for (let i = 0; i < maxAvailable; i++) {
    const picked = drawRolePlayer({
      ...params,
      excludeIds: Array.from(used)
    });
    if (!picked || used.has(picked)) break;
    used.add(picked);
    result.push(picked);
  }
  return result;
}

export interface DistinctRoleSpec {
  roleKey: string;
  eligiblePlayers: readonly EligiblePlayerInput[];
  count?: number;
}

export function drawDistinctRoles(params: {
  scopeKey?: string | null;
  gameId: string;
  roles: DistinctRoleSpec[];
  excludeIds?: readonly string[];
  store?: RoleRotationStore;
  randomFn?: () => number;
}): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const excluded = new Set(params.excludeIds ?? []);

  for (const spec of params.roles) {
    const count = Math.max(1, spec.count ?? 1);
    const drawn: string[] = [];
    for (let i = 0; i < count; i++) {
      const picked = drawRolePlayer({
        scopeKey: params.scopeKey,
        gameId: params.gameId,
        roleKey: spec.roleKey,
        eligiblePlayers: spec.eligiblePlayers,
        excludeIds: Array.from(excluded),
        store: params.store,
        randomFn: params.randomFn
      });
      if (!picked || excluded.has(picked)) break;
      excluded.add(picked);
      drawn.push(picked);
    }
    out[spec.roleKey] = drawn;
  }

  return out;
}

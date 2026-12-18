export type ScrollOriginKey = 'HOME_CATALOG' | 'LOBBY';

export interface ViewMemorySnapshot {
  origin: ScrollOriginKey;
  scrollY: number;
  searchQuery?: string;
  categoryFilter?: string;
  playerFilter?: string;
  lastGameId?: string;
  lobbyCatalogOpen?: boolean;
  lobbyCatalogScrollTop?: number;
  savedAt: number;
}

const SESSION_PREFIX = 'majlis_view_memory_v1_';
const inMemoryStore = new Map<ScrollOriginKey, ViewMemorySnapshot>();

function canUseSessionStorage(): boolean {
  try {
    return typeof globalThis !== 'undefined' && typeof globalThis.sessionStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function saveViewMemory(
  origin: ScrollOriginKey,
  snapshot: Omit<ViewMemorySnapshot, 'origin' | 'savedAt'>
): ViewMemorySnapshot {
  const entry: ViewMemorySnapshot = {
    origin,
    scrollY: Math.max(0, Math.round(snapshot.scrollY || 0)),
    searchQuery: snapshot.searchQuery ?? '',
    categoryFilter: snapshot.categoryFilter,
    playerFilter: snapshot.playerFilter,
    lastGameId: snapshot.lastGameId,
    lobbyCatalogOpen: snapshot.lobbyCatalogOpen,
    lobbyCatalogScrollTop:
      typeof snapshot.lobbyCatalogScrollTop === 'number'
        ? Math.max(0, Math.round(snapshot.lobbyCatalogScrollTop))
        : undefined,
    savedAt: Date.now()
  };

  inMemoryStore.set(origin, entry);

  if (canUseSessionStorage()) {
    try {
      globalThis.sessionStorage.setItem(`${SESSION_PREFIX}${origin}`, JSON.stringify(entry));
    } catch {
      // Ignore storage quota errors
    }
  }

  return entry;
}

export function loadViewMemory(origin: ScrollOriginKey): ViewMemorySnapshot | null {
  const mem = inMemoryStore.get(origin);
  if (mem) return mem;

  if (!canUseSessionStorage()) return null;
  try {
    const raw = globalThis.sessionStorage.getItem(`${SESSION_PREFIX}${origin}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ViewMemorySnapshot;
    if (!parsed || typeof parsed !== 'object') return null;
    inMemoryStore.set(origin, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function clearViewMemory(origin: ScrollOriginKey): void {
  inMemoryStore.delete(origin);
  if (canUseSessionStorage()) {
    try {
      globalThis.sessionStorage.removeItem(`${SESSION_PREFIX}${origin}`);
    } catch {
      // Ignore storage error
    }
  }
}

/**
 * Restores vertical scroll reliably across mobile Safari/Chrome after dynamic sections mount.
 */
export function restoreScrollPosition(
  targetY: number,
  containerEl?: HTMLElement | null
): () => void {
  const safeY = Math.max(0, Math.round(targetY || 0));
  if (typeof window === 'undefined') return () => {};

  const applyScroll = () => {
    if (containerEl) {
      containerEl.scrollTo({ top: safeY, behavior: 'instant' as ScrollBehavior });
    } else {
      window.scrollTo({ top: safeY, behavior: 'instant' as ScrollBehavior });
    }
  };

  let raf1 = 0;
  let raf2 = 0;
  const timers: number[] = [];

  raf1 = window.requestAnimationFrame(() => {
    applyScroll();
    raf2 = window.requestAnimationFrame(() => {
      applyScroll();
    });
  });

  timers.push(window.setTimeout(applyScroll, 120));
  timers.push(window.setTimeout(applyScroll, 280));

  return () => {
    window.cancelAnimationFrame(raf1);
    window.cancelAnimationFrame(raf2);
    for (const t of timers) window.clearTimeout(t);
  };
}

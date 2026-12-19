import type { SoloGameId, SoloPerGameStats, SoloStatsMap } from '../shared/soloTypes';

const SOLO_STATS_KEY = 'majlis_solo_stats_v1';

const EMPTY_ENTRY = (): SoloPerGameStats => ({
  bestScore: 0,
  bestStreak: 0,
  gamesPlayed: 0,
  duelWins: 0,
  duelLosses: 0
});

export function createEmptySoloStats(): SoloStatsMap {
  return {
    wordle: EMPTY_ENTRY(),
    sudoku: EMPTY_ENTRY(),
    chimp_test: EMPTY_ENTRY(),
    simon_says: EMPTY_ENTRY(),
    stroop: EMPTY_ENTRY(),
    millionaire: EMPTY_ENTRY(),
    guess_place: EMPTY_ENTRY(),
    fact_or_rumor: EMPTY_ENTRY(),
    connections: EMPTY_ENTRY(),
    higher_lower: EMPTY_ENTRY(),
    spelling_bee: EMPTY_ENTRY()
  };
}

export function loadSoloStats(): SoloStatsMap {
  try {
    const raw = localStorage.getItem(SOLO_STATS_KEY);
    if (!raw) return createEmptySoloStats();
    const parsed = JSON.parse(raw) as Partial<SoloStatsMap>;
    const base = createEmptySoloStats();
    for (const key of Object.keys(base) as SoloGameId[]) {
      const entry = parsed[key];
      if (entry && typeof entry === 'object') {
        base[key] = {
          bestScore: Number.isFinite(entry.bestScore) ? Math.max(0, Number(entry.bestScore)) : 0,
          bestStreak: Number.isFinite(entry.bestStreak) ? Math.max(0, Number(entry.bestStreak)) : 0,
          gamesPlayed: Number.isFinite(entry.gamesPlayed) ? Math.max(0, Number(entry.gamesPlayed)) : 0,
          duelWins: Number.isFinite(entry.duelWins) ? Math.max(0, Number(entry.duelWins)) : 0,
          duelLosses: Number.isFinite(entry.duelLosses) ? Math.max(0, Number(entry.duelLosses)) : 0
        };
      }
    }
    return base;
  } catch {
    return createEmptySoloStats();
  }
}

export function saveSoloStats(stats: SoloStatsMap): void {
  try {
    localStorage.setItem(SOLO_STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

export function recordSoloOutcome(
  gameId: SoloGameId,
  update: {
    score?: number;
    streak?: number;
    duelResult?: 'win' | 'loss' | 'draw';
  }
): SoloStatsMap {
  const stats = loadSoloStats();
  const prev = stats[gameId] ?? EMPTY_ENTRY();
  const next: SoloPerGameStats = {
    bestScore: Math.max(prev.bestScore, Math.round(update.score ?? 0)),
    bestStreak: Math.max(prev.bestStreak, Math.round(update.streak ?? 0)),
    gamesPlayed: prev.gamesPlayed + 1,
    duelWins: prev.duelWins + (update.duelResult === 'win' ? 1 : 0),
    duelLosses: prev.duelLosses + (update.duelResult === 'loss' ? 1 : 0)
  };
  stats[gameId] = next;
  saveSoloStats(stats);
  return stats;
}

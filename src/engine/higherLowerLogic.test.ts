import test from 'node:test';
import assert from 'node:assert/strict';
import { HIGHER_LOWER_ITEMS, type HigherLowerMetricGroup } from '../data/higherLowerData.ts';
import {
  buildHigherLowerDeck,
  buildHigherLowerShareText,
  evaluateHigherLowerAnswer,
  formatMetricValue,
  getMetricGroupMeta,
  HIGHER_LOWER_BAG_KEY,
  HIGHER_LOWER_BASE_PTS,
  HIGHER_LOWER_METRIC_GROUPS,
  isDifficultySpreadFairForOpening,
  makeNormalizedPairKey,
  pickNextEndlessPair,
  resolveHigherLowerTiebreaker
} from './higherLowerLogic.ts';
import {
  advanceToNextDuelRound,
  checkDuelRoundTimeout,
  createDuelEngineRuntimeState,
  HIGHER_LOWER_BUZZ_HOLD_MS,
  HIGHER_LOWER_ROUND_MS,
  HIGHER_LOWER_SYNC_HOLD_MS,
  processDuelSubmission
} from './duelSyncEngine.ts';
import { setHigherLowerCache } from '../shared/datasets/datasetCache.ts';
import { mulberry32 } from '../utils/seededRandom.ts';
import { resolveDuelWinner } from './soloGamesLogic.ts';
import { HostGameEngine } from './hostEngine.ts';

function withMockLocalStorage(fn: (store: Map<string, string>) => void): void {
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    }
  };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: mockStorage
  });
  try {
    fn(store);
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', prevDescriptor);
    } else {
      delete (globalThis as Record<string, unknown>).localStorage;
    }
  }
}

test('higherLowerData audit: 112 verified timeless entries across 5 single-unit metricGroups with unique values', () => {
  assert.ok(HIGHER_LOWER_ITEMS.length >= 100);
  assert.equal(HIGHER_LOWER_ITEMS.length, 112);

  const expectedCounts: Record<HigherLowerMetricGroup, number> = {
    area_km2: 26,
    height_m: 22,
    river_km: 20,
    year_ce: 26,
    space_diameter_km: 18
  };

  const ids = new Set<string>();
  const volatilePattern = /(متابع|ثروة|صافي ثروة|سعر|قيمة سوقية|عدد سكان|مواليد|عمره)/;

  for (const groupMeta of HIGHER_LOWER_METRIC_GROUPS) {
    const groupItems = HIGHER_LOWER_ITEMS.filter((item) => item.metricGroup === groupMeta.id);
    assert.equal(
      groupItems.length,
      expectedCounts[groupMeta.id],
      `Unexpected count for ${groupMeta.id}`
    );

    const units = new Set(groupItems.map((i) => i.unitDisplay));
    assert.equal(units.size, 1, `Mixed units inside ${groupMeta.id}`);
    assert.equal([...units][0], groupMeta.unitDisplay);

    const values = new Set<number>();
    for (const item of groupItems) {
      assert.ok(item.id.trim().length > 0);
      assert.equal(ids.has(item.id), false, `Duplicate item id: ${item.id}`);
      ids.add(item.id);

      assert.ok(item.title.trim().length > 0);
      assert.ok(item.subtitle.trim().length > 0);
      assert.ok(item.shortFact.trim().length > 10);
      assert.ok(item.icon.trim().length > 0);
      assert.ok(Number.isFinite(item.numericValue) && item.numericValue > 0);

      assert.equal(
        values.has(item.numericValue),
        false,
        `Duplicate numericValue ${item.numericValue} in ${groupMeta.id}`
      );
      values.add(item.numericValue);

      assert.equal(
        volatilePattern.test(`${item.title} ${item.subtitle} ${item.shortFact}`),
        false,
        `Volatile wording detected in ${item.id}`
      );
    }
  }
});

test('dynamic year Arabic labels and formatting omit commas on years', () => {
  const yearMeta = getMetricGroupMeta('year_ce');
  assert.equal(yearMeta.higherLabel, 'أحدث (بعده) ▲');
  assert.equal(yearMeta.lowerLabel, 'أقدم (قبله) ▼');
  assert.equal(yearMeta.prompt, 'مقارنة بالحدث الأول، الثاني:');

  const areaMeta = getMetricGroupMeta('area_km2');
  assert.equal(areaMeta.higherLabel, 'أعلى ▲');
  assert.equal(areaMeta.lowerLabel, 'أقل ▼');

  assert.equal(formatMetricValue(1969, 'م'), '1969 م');
  assert.equal(formatMetricValue(17098246, 'كم²'), '17,098,246 كم²');
  assert.equal(formatMetricValue(8849, 'متر'), '8,849 متر');
  assert.equal(formatMetricValue(6650, 'كم'), '6,650 كم');
});

test('buildHigherLowerDeck enforces same-unit pairs, opening ramp, determinism, and solo anti-repeat', () => {
  // Deterministic 1v1 deck bypasses localStorage
  withMockLocalStorage((store) => {
    const deckA = buildHigherLowerDeck({
      items: HIGHER_LOWER_ITEMS,
      count: 10,
      rng: mulberry32(424242),
      selectedCategories: ['all'],
      usePersistentBag: true
    });
    const deckB = buildHigherLowerDeck({
      items: HIGHER_LOWER_ITEMS,
      count: 10,
      rng: mulberry32(424242),
      selectedCategories: ['all'],
      usePersistentBag: true
    });

    assert.equal(store.size, 0, 'Seeded deck must bypass localStorage persistence');
    assert.equal(deckA.length, 10);
    assert.deepEqual(
      deckA.map((p) => [p.itemA.id, p.itemB.id, p.correctDirection]),
      deckB.map((p) => [p.itemA.id, p.itemB.id, p.correctDirection])
    );

    for (let i = 0; i < deckA.length; i++) {
      const p = deckA[i];
      assert.equal(p.itemA.metricGroup, p.itemB.metricGroup);
      assert.equal(p.metricGroup, p.itemA.metricGroup);
      assert.equal(p.itemA.unitDisplay, p.itemB.unitDisplay);
      assert.notEqual(p.itemA.numericValue, p.itemB.numericValue);
      assert.equal(
        p.correctDirection,
        p.itemB.numericValue > p.itemA.numericValue ? 'higher' : 'lower'
      );
      if (i < 3) {
        assert.equal(
          isDifficultySpreadFairForOpening(p.itemA, p.itemB),
          true,
          `Opening pair #${i} should satisfy fair spread`
        );
      }
    }

    // Solo persistent bag saves pairs and avoids immediate repeats
    const soloFirst = buildHigherLowerDeck({
      items: HIGHER_LOWER_ITEMS,
      count: 5,
      rng: Math.random,
      selectedCategories: ['area_km2'],
      usePersistentBag: true
    });
    assert.equal(soloFirst.length, 5);
    assert.ok([...store.keys()].some((k) => k.includes(HIGHER_LOWER_BAG_KEY)));

    const firstKeys = new Set(soloFirst.map((p) => makeNormalizedPairKey(p.itemA.id, p.itemB.id)));
    const soloSecond = buildHigherLowerDeck({
      items: HIGHER_LOWER_ITEMS,
      count: 5,
      rng: Math.random,
      selectedCategories: ['area_km2'],
      usePersistentBag: true
    });
    for (const p of soloSecond) {
      assert.equal(
        firstKeys.has(makeNormalizedPairKey(p.itemA.id, p.itemB.id)),
        false,
        'Persisted bag should avoid repeating recent solo pairs'
      );
    }
  });
});

test('pickNextEndlessPair chains itemB -> itemA strictly within same metricGroup', () => {
  const rng = mulberry32(777);
  const start = buildHigherLowerDeck({
    items: HIGHER_LOWER_ITEMS,
    count: 1,
    rng,
    selectedCategories: ['height_m'],
    usePersistentBag: false
  })[0];
  assert.ok(start);

  const used = new Set<string>([makeNormalizedPairKey(start.itemA.id, start.itemB.id)]);
  let prevB = start.itemB;

  for (let step = 1; step <= 8; step++) {
    const next = pickNextEndlessPair({
      items: HIGHER_LOWER_ITEMS,
      previousItemB: prevB,
      usedPairKeys: used,
      selectedCategories: ['height_m'],
      rng,
      streakIndex: step,
      allowGroupSwitch: false
    });
    assert.ok(next);
    assert.equal(next.chainShifted, true);
    assert.equal(next.pair.itemA.id, prevB.id);
    assert.equal(next.pair.metricGroup, prevB.metricGroup);
    assert.equal(next.pair.itemA.unitDisplay, next.pair.itemB.unitDisplay);
    assert.notEqual(next.pair.itemA.numericValue, next.pair.itemB.numericValue);
    used.add(next.pairKey);
    prevB = next.pair.itemB;
  }

  // Group switch allowed under 'all' never mixes units within any pair
  const multi = pickNextEndlessPair({
    items: HIGHER_LOWER_ITEMS,
    previousItemB: prevB,
    usedPairKeys: used,
    selectedCategories: ['all'],
    rng: mulberry32(999),
    streakIndex: 9,
    allowGroupSwitch: true
  });
  assert.ok(multi);
  assert.equal(multi.pair.itemA.metricGroup, multi.pair.itemB.metricGroup);
  assert.equal(multi.pair.itemA.unitDisplay, multi.pair.itemB.unitDisplay);
});

test('evaluation, spoiler-free share text, and tiebreaker rules', () => {
  const pair = buildHigherLowerDeck({
    items: HIGHER_LOWER_ITEMS,
    count: 1,
    rng: mulberry32(12345),
    usePersistentBag: false
  })[0];
  assert.deepEqual(evaluateHigherLowerAnswer(pair, pair.correctDirection), {
    isPass: false,
    isCorrect: true,
    pointsEarned: HIGHER_LOWER_BASE_PTS
  });
  const wrongDir = pair.correctDirection === 'higher' ? 'lower' : 'higher';
  assert.deepEqual(evaluateHigherLowerAnswer(pair, wrongDir), {
    isPass: false,
    isCorrect: false,
    pointsEarned: 0
  });
  assert.deepEqual(evaluateHigherLowerAnswer(pair, 'give_up'), {
    isPass: true,
    isCorrect: false,
    pointsEarned: 0
  });

  const shareEndless = buildHigherLowerShareText({
    modeLabel: 'سلسلة لا نهائية',
    streak: 7,
    bestStreak: 9,
    categoryLabel: 'الكل'
  });
  assert.ok(shareEndless.includes('أعلى ولا أقل؟'));
  assert.ok(shareEndless.includes('7'));
  assert.ok(shareEndless.includes('9'));
  assert.equal(shareEndless.includes(pair.itemA.title), false);
  assert.equal(shareEndless.includes(pair.itemB.title), false);

  const shareFixed = buildHigherLowerShareText({
    modeLabel: 'جولة محددة',
    streak: 4,
    bestStreak: 9,
    correctCount: 8,
    totalRounds: 10
  });
  assert.ok(shareFixed.includes('8/10'));

  assert.equal(
    resolveHigherLowerTiebreaker({ score: 80, elapsedMs: 9000 }, { score: 70, elapsedMs: 4000 }).winner,
    'p1'
  );
  assert.equal(
    resolveHigherLowerTiebreaker({ score: 80, elapsedMs: 9000 }, { score: 80, elapsedMs: 6500 }).winner,
    'p2'
  );
  assert.equal(
    resolveHigherLowerTiebreaker({ score: 80, elapsedMs: 5000 }, { score: 80, elapsedMs: 5000 }).winner,
    'draw'
  );

  assert.equal(
    resolveDuelWinner(
      'higher_lower',
      'host',
      { stageLabel: 'تم', score: 60, finished: true, elapsedMs: 12000 },
      'guest',
      { stageLabel: 'تم', score: 60, finished: true, elapsedMs: 9000 }
    ).winnerId,
    'guest'
  );
  assert.equal(
    resolveDuelWinner(
      'higher_lower',
      'host',
      { stageLabel: 'تم', score: 60, finished: true, elapsedMs: 9000 },
      'guest',
      { stageLabel: 'تم', score: 60, finished: true, elapsedMs: 9000 }
    ).winnerId,
    'draw'
  );
});

test('duelSyncEngine simulations: BUZZ_RACE and SYNC_ROUND timers, steals, stale seq, and finish', () => {
  setHigherLowerCache([...HIGHER_LOWER_ITEMS]);

  // BUZZ_RACE: wrong/pass locks only that player so rival steals; hold = 2.2s
  const t0 = 1_000_000;
  let buzz = createDuelEngineRuntimeState({
    gameId: 'higher_lower',
    duelMode: 'BUZZ_RACE',
    matchSeed: 202601,
    playerIds: ['host', 'guest'],
    playerNames: { host: 'نواف', guest: 'سعد' },
    selectedCategories: ['all'],
    totalRounds: 10,
    startedAt: t0
  });
  assert.equal(buzz.totalQuestions, 10);
  assert.equal(buzz.roundEndsAt, t0 + HIGHER_LOWER_ROUND_MS);

  const r0Bool = buzz.questionMetaList[0].correctBool!;
  // Host answers wrong first -> only host locked
  const wrongHost = processDuelSubmission(
    buzz,
    { roundSeq: 0, playerId: 'host', answer: !r0Bool, isCorrect: true, isPass: false, elapsedMs: 700 },
    t0 + 700
  );
  assert.equal(wrongHost.didResolveRound, false);
  assert.deepEqual(wrongHost.nextState.lockedWrongPlayerIds, ['host']);
  assert.equal(wrongHost.nextState.scores.host, 0, 'Authoritative check must reject spoofed isCorrect');
  buzz = wrongHost.nextState;

  // Duplicate submission from host ignored
  const dup = processDuelSubmission(
    buzz,
    { roundSeq: 0, playerId: 'host', answer: r0Bool, isCorrect: true, isPass: false, elapsedMs: 900 },
    t0 + 900
  );
  assert.equal(dup.ignoredReason, 'duplicate_submission');

  // Guest steals with correct answer -> resolves immediately with 2.2s hold
  const stealGuest = processDuelSubmission(
    buzz,
    { roundSeq: 0, playerId: 'guest', answer: r0Bool, isCorrect: true, isPass: false, elapsedMs: 1400 },
    t0 + 1400
  );
  assert.equal(stealGuest.didResolveRound, true);
  assert.equal(stealGuest.nextState.phase, 'round_resolved');
  assert.equal(stealGuest.nextState.resolved?.winnerPlayerId, 'guest');
  assert.equal(stealGuest.nextState.resolved?.nextAdvanceAt, t0 + 1400 + HIGHER_LOWER_BUZZ_HOLD_MS);
  assert.equal(stealGuest.nextState.scores.guest, HIGHER_LOWER_BASE_PTS);

  // Stale roundSeq ignored
  const stale = processDuelSubmission(
    stealGuest.nextState,
    { roundSeq: 0, playerId: 'guest', answer: r0Bool, isCorrect: true, isPass: false, elapsedMs: 1600 },
    t0 + 1600
  );
  assert.equal(stale.ignoredReason, 'phase_not_active');

  // SYNC_ROUND: 10s shared timer, 2.5s hold, waits for both or timeout
  let sync = createDuelEngineRuntimeState({
    gameId: 'higher_lower',
    duelMode: 'SYNC_ROUND',
    matchSeed: 202602,
    playerIds: ['host', 'guest'],
    playerNames: { host: 'نواف', guest: 'سعد' },
    selectedCategories: ['year_ce'],
    totalRounds: 2,
    startedAt: t0
  });
  assert.equal(sync.roundEndsAt, t0 + HIGHER_LOWER_ROUND_MS);
  const s0Bool = sync.questionMetaList[0].correctBool!;

  const p1Sub = processDuelSubmission(
    sync,
    { roundSeq: 0, playerId: 'host', answer: s0Bool, isCorrect: true, isPass: false, elapsedMs: 1100 },
    t0 + 1100
  );
  assert.equal(p1Sub.didResolveRound, false);
  const p2Sub = processDuelSubmission(
    p1Sub.nextState,
    { roundSeq: 0, playerId: 'guest', answer: s0Bool, isCorrect: true, isPass: false, elapsedMs: 900 },
    t0 + 1300
  );
  assert.equal(p2Sub.didResolveRound, true);
  assert.equal(p2Sub.nextState.resolved?.winnerPlayerId, 'guest');
  assert.equal(p2Sub.nextState.resolved?.nextAdvanceAt, t0 + 1300 + HIGHER_LOWER_SYNC_HOLD_MS);

  // Advance to round 1 and test timeout resolution
  const adv1 = advanceToNextDuelRound(p2Sub.nextState, t0 + 4000);
  assert.equal(adv1.didFinishMatch, false);
  assert.equal(adv1.nextState.roundSeq, 1);
  const timedOut = checkDuelRoundTimeout(adv1.nextState, t0 + 4000 + HIGHER_LOWER_ROUND_MS + 1);
  assert.equal(timedOut.didResolveRound, true);
  assert.equal(timedOut.nextState.resolved?.reason, 'timeout');

  const advEnd = advanceToNextDuelRound(timedOut.nextState, t0 + 18000);
  assert.equal(advEnd.didFinishMatch, true);
  assert.equal(advEnd.nextState.phase, 'finished');
});

test('HostGameEngine dual-client 1v1 flow: Host-first & Guest-first across INDEPENDENT, BUZZ_RACE, SYNC_ROUND + rematch', () => {
  setHigherLowerCache([...HIGHER_LOWER_ITEMS]);

  for (const initiator of ['host', 'guest'] as const) {
    for (const duelMode of ['INDEPENDENT', 'BUZZ_RACE', 'SYNC_ROUND'] as const) {
      const engine = new HostGameEngine(
        {
          roomCode: 'HL5B',
          hostId: 'h1',
          hostPeerId: 'peer-h1',
          hostName: 'نواف',
          hostAvatar: '🦁',
          flashDelayMs: 0
        },
        {
          sendToPlayer: () => {},
          onHistorySync: () => {}
        }
      );

      const joinRes = engine.handleJoin('peer-g1', 'سعد', '🦅');
      assert.equal(joinRes.ok, true);
      const g1Id = joinRes.snapshot!.myPlayerId;

      const challengerId = initiator === 'host' ? 'h1' : g1Id;
      const opponentId = initiator === 'host' ? g1Id : 'h1';

      let createAck: { ok: boolean; error?: string } | undefined;
      engine.handleAction(
        challengerId,
        'duel:create',
        {
          gameId: 'higher_lower',
          opponentId,
          duelMode,
          selectedCategories: ['all'],
          totalRounds: 2
        },
        (ack) => {
          createAck = ack;
        }
      );
      assert.equal(createAck?.ok, true, `Failed duel:create for ${initiator}/${duelMode}`);
      let snap = engine.buildSnapshot('h1');
      assert.equal(snap.activeDuel?.status, 'pending');
      assert.equal(snap.activeDuel?.duelMode, duelMode);

      let acceptAck: { ok: boolean; error?: string } | undefined;
      engine.handleAction(opponentId, 'duel:accept', {}, (ack) => {
        acceptAck = ack;
      });
      assert.equal(acceptAck?.ok, true);
      snap = engine.buildSnapshot(g1Id);
      assert.equal(snap.activeDuel?.status, 'active');

      const firstSeed = snap.activeDuel!.matchSeed;
      assert.equal(snap.activeDuel?.syncState?.totalQuestions, 2);

      if (duelMode === 'INDEPENDENT') {
        engine.handleAction(challengerId, 'duel:progress', {
          progress: { stageLabel: 'أنهى (2/2)', score: 20, finished: true, elapsedMs: 6000 }
        });
        engine.handleAction(opponentId, 'duel:progress', {
          progress: { stageLabel: 'أنهى (2/2)', score: 20, finished: true, elapsedMs: 4200 }
        });
        snap = engine.buildSnapshot('h1');
        assert.equal(snap.activeDuel?.status, 'finished');
        assert.equal(snap.activeDuel?.winnerId, opponentId);
      } else {
        const syncRuntime = (engine as unknown as {
          duelSyncRuntime: { questionMetaList: Array<{ correctBool?: boolean }> } | null;
        }).duelSyncRuntime;
        assert.ok(syncRuntime);
        const r0Bool = Boolean(syncRuntime.questionMetaList[0].correctBool);
        const r1Bool = Boolean(syncRuntime.questionMetaList[1].correctBool);

        // Round 0: challenger answers right first
        engine.handleAction(challengerId, 'duel:submit', {
          roundSeq: 0,
          answer: r0Bool,
          isCorrect: true,
          isPass: false,
          elapsedMs: 800
        });
        if (duelMode === 'SYNC_ROUND') {
          snap = engine.buildSnapshot('h1');
          assert.equal(snap.activeDuel?.syncState?.phase, 'active');
          engine.handleAction(opponentId, 'duel:submit', {
            roundSeq: 0,
            answer: false,
            isCorrect: false,
            isPass: true,
            elapsedMs: 950
          });
        }
        snap = engine.buildSnapshot('h1');
        assert.equal(snap.activeDuel?.syncState?.phase, 'round_resolved');
        assert.equal(snap.activeDuel?.syncState?.resolved?.winnerPlayerId, challengerId);

        // Advance to round 1 -> opponent wins round 1 faster
        engine.handleAction(challengerId, 'duel:advance', { roundSeq: 0 });
        engine.handleAction(opponentId, 'duel:submit', {
          roundSeq: 1,
          answer: r1Bool,
          isCorrect: true,
          isPass: false,
          elapsedMs: 650
        });
        if (duelMode === 'SYNC_ROUND') {
          engine.handleAction(challengerId, 'duel:submit', {
            roundSeq: 1,
            answer: r1Bool,
            isCorrect: true,
            isPass: false,
            elapsedMs: 1100
          });
        }
        snap = engine.buildSnapshot('h1');
        assert.equal(snap.activeDuel?.syncState?.resolved?.winnerPlayerId, opponentId);

        // Finish match cleanly via duel:advance after final round
        engine.handleAction(opponentId, 'duel:advance', { roundSeq: 1 });
        snap = engine.buildSnapshot('h1');
        assert.equal(snap.activeDuel?.status, 'finished');
      }

      // Atomic rematch resets state and produces a new matchSeed
      engine.handleAction(challengerId, 'duel:rematch', {});
      snap = engine.buildSnapshot('h1');
      assert.equal(snap.activeDuel?.status, 'active');
      assert.notEqual(snap.activeDuel?.matchSeed, firstSeed);
      assert.equal(snap.activeDuel?.challengerProgress.score, 0);
      assert.equal(snap.activeDuel?.opponentProgress.score, 0);
      assert.equal(snap.activeDuel?.winnerId, undefined);

      // Clean up internal timers so Node test exits cleanly
      engine.handleAction('h1', 'duel:close', {});
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GAMES_CATALOG,
  filterCatalogGames,
  getCatalogCategoryLabel,
  getInteractionModeLabel
} from './gamesCatalog.ts';
import { GAMES_META } from '../shared/types.ts';
import { SOLO_GAMES_META } from '../shared/soloTypes.ts';
import { normalizeRoomCodeInput } from '../utils/arabicNormalize.ts';

test('GAMES_CATALOG contains all 26 unique games (15 party + 11 solo/1v1) with rich metadata and zero 2048', () => {
  assert.equal(GAMES_CATALOG.length, 26);

  const ids = new Set(GAMES_CATALOG.map((g) => g.id));
  assert.equal(ids.size, 26);
  assert.equal(ids.has('2048' as never), false);
  assert.equal(SOLO_GAMES_META.some((s) => (s.id as string) === '2048'), false);
  assert.equal(GAMES_CATALOG.find((g) => g.id === 'connections')?.badge, 'جديد');
  assert.equal(GAMES_CATALOG.find((g) => g.id === 'higher_lower')?.badge, 'جديد');
  assert.equal(GAMES_CATALOG.find((g) => g.id === 'spelling_bee')?.badge, 'جديد');

  for (const g of GAMES_META) {
    assert.ok(ids.has(g.id), `Missing party game ${g.id} in catalog`);
  }
  for (const s of SOLO_GAMES_META) {
    assert.ok(ids.has(s.id), `Missing solo game ${s.id} in catalog`);
  }

  for (const entry of GAMES_CATALOG) {
    assert.ok(entry.title.trim().length > 2);
    assert.ok(entry.icon.trim().length >= 1);
    assert.ok(entry.tagline.trim().length > 5);
    assert.ok(entry.overview.trim().length > 15);
    assert.equal(entry.howToPlaySteps.length, 3);
    for (const step of entry.howToPlaySteps) {
      assert.ok(step.trim().length > 8, `Step too short for ${entry.id}`);
    }
    assert.ok(entry.majlisVibe.trim().length > 10);
    assert.ok(entry.minPlayers >= 1 && entry.maxPlayers >= entry.minPlayers);
    assert.ok(getCatalogCategoryLabel(entry.category).length > 0);
    assert.ok(getInteractionModeLabel(entry.interactionMode).length > 0);
  }
});

test('filterCatalogGames supports Arabic normalized search, categories, and player counts', () => {
  // Categories
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'all' }).length, 26);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'party_solo' }).length, 7);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'party_mystery' }).length, 3);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'party_teams' }).length, 5);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'solo_1v1' }).length, 11);

  // Player count chips
  assert.equal(filterCatalogGames(GAMES_CATALOG, { playerFilter: '1-2' }).length, 11);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { playerFilter: '3' }).length, 8);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { playerFilter: '4+' }).length, 15);

  // Normalized Arabic search (hamza / taa marbuta / Al-prefix tolerance)
  const courtHits = filterCatalogGames(GAMES_CATALOG, { search: 'محكمه الهضب' });
  assert.ok(courtHits.some((g) => g.id === 'al_hadhb_court'));

  const wordleHits = filterCatalogGames(GAMES_CATALOG, { search: 'ووردل' });
  assert.ok(wordleHits.some((g) => g.id === 'wordle'));

  const connHits = filterCatalogGames(GAMES_CATALOG, { search: 'روابط' });
  assert.ok(connHits.some((g) => g.id === 'connections'));

  const hlHitsA = filterCatalogGames(GAMES_CATALOG, { search: 'اعلي' });
  assert.ok(hlHitsA.some((g) => g.id === 'higher_lower'));
  const hlHitsB = filterCatalogGames(GAMES_CATALOG, { search: 'أعلى' });
  assert.ok(hlHitsB.some((g) => g.id === 'higher_lower'));

  const beeHitsA = filterCatalogGames(GAMES_CATALOG, { search: 'خليه الحروف' });
  assert.ok(beeHitsA.some((g) => g.id === 'spelling_bee'));
  const beeHitsB = filterCatalogGames(GAMES_CATALOG, { search: 'خلية' });
  assert.ok(beeHitsB.some((g) => g.id === 'spelling_bee'));

  const combined = filterCatalogGames(GAMES_CATALOG, {
    category: 'solo_1v1',
    playerFilter: '1-2',
    search: 'مليون'
  });
  assert.equal(combined.length, 1);
  assert.equal(combined[0].id, 'millionaire');
});

test('normalizeRoomCodeInput normalizes Arabic-Indic digits and legacy room codes', () => {
  assert.equal(normalizeRoomCodeInput('١٢٣٤'), '1234');
  assert.equal(normalizeRoomCodeInput(' ٥٠٩٨ '), '5098');
  assert.equal(normalizeRoomCodeInput('ab-cd!'), 'ABCD');
  assert.equal(normalizeRoomCodeInput('١٢٣٤٥٦'), '1234');
});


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
import { FAMILY_GAME_IDS } from '../shared/familyTypes.ts';
import { normalizeRoomCodeInput } from '../utils/arabicNormalize.ts';

const RETIRED_IDS = [
  // Original 8 retired
  'convincing_lie',
  'poison_honey',
  'safe_crack',
  'chimp_test',
  'simon_says',
  'stroop',
  'connections',
  'higher_lower',
  '2048',
  // 7 overlapping removed
  'bra_alsalfa',
  'family_feud',
  'five_seconds',
  'who_am_i',
  'two_truths',
  'riddles',
  'proverbs'
];

test('GAMES_CATALOG contains exactly 30 unique non-overlapping games and zero retired/duplicate games', () => {
  assert.equal(GAMES_CATALOG.length, 30);

  const ids = new Set(GAMES_CATALOG.map((g) => g.id));
  assert.equal(ids.size, 30);

  for (const retired of RETIRED_IDS) {
    assert.equal(ids.has(retired as never), false, `Retired/duplicate game ${retired} must not be in catalog`);
  }

  for (const g of GAMES_META) {
    assert.ok(ids.has(g.id), `Missing party game ${g.id} in catalog`);
  }
  for (const s of SOLO_GAMES_META) {
    assert.ok(ids.has(s.id), `Missing solo game ${s.id} in catalog`);
  }
  for (const f of FAMILY_GAME_IDS) {
    assert.ok(ids.has(f), `Missing family game ${f} in catalog`);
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

test('filterCatalogGames supports exact 30-game categories and normalized Arabic search', () => {
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'all' }).length, 30);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'family' }).length, 8);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'party_solo' }).length, 6);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'party_mystery' }).length, 3);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'party_teams' }).length, 3);
  assert.equal(filterCatalogGames(GAMES_CATALOG, { category: 'solo_1v1' }).length, 10);

  // Normalized Arabic search over the new unique games
  assert.ok(filterCatalogGames(GAMES_CATALOG, { search: 'ارسم' }).some((g) => g.id === 'pictionary'));
  assert.ok(filterCatalogGames(GAMES_CATALOG, { search: 'سين جيم' }).some((g) => g.id === 'seen_jeem'));
  assert.ok(filterCatalogGames(GAMES_CATALOG, { search: 'السلم والثعبان' }).some((g) => g.id === 'snakes_ladders'));
  assert.ok(filterCatalogGames(GAMES_CATALOG, { search: 'لو خيروك' }).some((g) => g.id === 'would_you_rather'));
  assert.ok(filterCatalogGames(GAMES_CATALOG, { search: 'قصتنا' }).some((g) => g.id === 'chain_story'));
  assert.ok(filterCatalogGames(GAMES_CATALOG, { search: 'نقاط ومربعات' }).some((g) => g.id === 'dots_boxes'));
  assert.ok(filterCatalogGames(GAMES_CATALOG, { search: 'معركه الخليج' }).some((g) => g.id === 'battleship'));
  assert.ok(filterCatalogGames(GAMES_CATALOG, { search: 'المحيبس' }).some((g) => g.id === 'muhaibis'));
  assert.ok(filterCatalogGames(GAMES_CATALOG, { search: 'بدون كلام' }).some((g) => g.id === 'charades'));
  assert.ok(filterCatalogGames(GAMES_CATALOG, { search: 'اربع في صف' }).some((g) => g.id === 'connect_four'));
});

test('normalizeRoomCodeInput normalizes Arabic-Indic digits and legacy room codes', () => {
  assert.equal(normalizeRoomCodeInput('١٢٣٤'), '1234');
  assert.equal(normalizeRoomCodeInput(' ٥٠٩٨ '), '5098');
  assert.equal(normalizeRoomCodeInput('ab-cd!'), 'ABCD');
  assert.equal(normalizeRoomCodeInput('١٢٣٤٥٦'), '1234');
});

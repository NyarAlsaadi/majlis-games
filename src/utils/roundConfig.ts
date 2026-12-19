import type { GameId } from '../shared/types.ts';
import type { SoloGameId } from '../shared/soloTypes.ts';
import { toArabicDigits } from '../engine/gameLogic.ts';

export type RoundConfigMode = 'AUTO' | 'CUSTOM' | 'UNLIMITED';

export interface StoredRoundPreference {
  mode: RoundConfigMode;
  customRounds: number;
}

export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 30;
export const ROUND_PRESETS = [1, 3, 5, 10, 15, 20] as const;

const PREF_STORAGE_PREFIX = 'majlis_rounds_pref_';

export const ROUND_CONFIG_SUPPORTED_SOLO_GAMES: readonly SoloGameId[] = [
  'guess_place',
  'fact_or_rumor',
  'higher_lower'
];

export type RoundConfigurableGameId = GameId | 'guess_place' | 'fact_or_rumor' | 'higher_lower';

export function isRoundConfigSupportedForSolo(gameId: SoloGameId): boolean {
  return gameId === 'guess_place' || gameId === 'fact_or_rumor' || gameId === 'higher_lower';
}

export function clampCustomRounds(raw: unknown, fallback = 3): number {
  const num = Number(raw);
  if (raw === '' || raw === null || raw === undefined || !Number.isFinite(num)) {
    return Math.max(MIN_ROUNDS, Math.min(MAX_ROUNDS, fallback));
  }
  return Math.max(MIN_ROUNDS, Math.min(MAX_ROUNDS, Math.floor(num)));
}

/**
 * Smart Per-Game Default Rounds ("تلقائي")
 */
export function getSmartAutoRounds(
  gameId: RoundConfigurableGameId | string,
  playerCount = 4,
  mode: 'party' | 'solo' | 'duel' = 'party'
): number | null {
  const safeCount = Math.max(2, Math.floor(playerCount || 4));

  // Question-based Solo/1v1 games
  if (gameId === 'guess_place') {
    return mode === 'duel' ? 5 : 10;
  }
  if (gameId === 'fact_or_rumor') {
    return mode === 'duel' ? 10 : null; // Solo fact_or_rumor runs until 3 lives / endless deck
  }
  if (gameId === 'higher_lower') {
    return 10;
  }

  // Long, deep multi-phase party games
  if (
    gameId === 'al_hadhb_court' ||
    gameId === 'crime_scene' ||
    gameId === 'codenames' ||
    gameId === 'photographer'
  ) {
    return 1;
  }

  // Fast spotlight / rotation party games
  if (
    gameId === 'frequency' ||
    gameId === 'mind_reader' ||
    gameId === 'nosey' ||
    gameId === 'convincing_lie' ||
    gameId === 'herd_mentality' ||
    gameId === 'categories_stop' ||
    gameId === 'time_bomb'
  ) {
    return Math.max(3, Math.min(safeCount, 8));
  }

  // Balanced team / alternating duel party games
  if (
    gameId === 'poison_honey' ||
    gameId === 'taboo' ||
    gameId === 'chess_clock' ||
    gameId === 'safe_crack'
  ) {
    return 2;
  }

  return 3;
}

export function getAutoRoundCoverageHint(
  gameId: RoundConfigurableGameId | string,
  playerCount = 4,
  mode: 'party' | 'solo' | 'duel' = 'party'
): string {
  const safeCount = Math.max(2, Math.floor(playerCount || 4));
  if (gameId === 'guess_place') {
    return mode === 'duel'
      ? 'الوضع التلقائي يضبط التحدي على ٥ جولات متكافئة لكلا اللاعبين'
      : 'الوضع التلقائي يضبط التحدي على ١٠ جولات متنوعة';
  }
  if (gameId === 'fact_or_rumor') {
    return mode === 'duel'
      ? 'الوضع التلقائي يضبط التحدي على ١٠ عبارات متطابقة (١٢ث لكل عبارة)'
      : 'الوضع التلقائي مفتوح حتى نفاد الأرواح (٣ أرواح)';
  }
  if (gameId === 'higher_lower') {
    return mode === 'duel'
      ? 'الوضع التلقائي يضبط التحدي على ١٠ مقارنات متطابقة لكلا اللاعبين'
      : 'الوضع التلقائي يضبط الجولة على ١٠ مقارنات متنوعة';
  }
  if (
    gameId === 'al_hadhb_court' ||
    gameId === 'crime_scene' ||
    gameId === 'codenames' ||
    gameId === 'photographer'
  ) {
    return 'لعبة طويلة وعميقة — التلقائي: جولة واحدة كاملة ومتكاملة';
  }
  if (gameId === 'frequency' || gameId === 'mind_reader') {
    const autoCount = getSmartAutoRounds(gameId, safeCount, mode) ?? 3;
    return safeCount <= 8
      ? `تلقائي: ${toArabicDigits(autoCount)} جولات لياخذ كل لاعب دوره (${toArabicDigits(safeCount)} لاعبين)`
      : `تلقائي: ${toArabicDigits(autoCount)} جولات لأدوار سريعة ومتوازنة لـ ${toArabicDigits(safeCount)} لاعباً`;
  }
  if (
    gameId === 'nosey' ||
    gameId === 'convincing_lie' ||
    gameId === 'herd_mentality' ||
    gameId === 'categories_stop' ||
    gameId === 'time_bomb'
  ) {
    const autoCount = getSmartAutoRounds(gameId, safeCount, mode) ?? 3;
    return `تلقائي: ${toArabicDigits(autoCount)} جولات تناسب ${toArabicDigits(safeCount)} لاعبين بإيقاع سريع`;
  }
  return 'تلقائي: جولتان لتبادل الهجوم والدفاع وتكافؤ الفرص بين الفريقين';
}

export function loadRoundPreference(
  gameId: string,
  playerCount = 4,
  mode: 'party' | 'solo' | 'duel' = 'party'
): StoredRoundPreference {
  const smart = getSmartAutoRounds(gameId, playerCount, mode);
  const defaultPref: StoredRoundPreference = {
    mode: 'AUTO',
    customRounds: typeof smart === 'number' ? smart : 10
  };
  try {
    if (typeof globalThis === 'undefined' || typeof globalThis.localStorage === 'undefined') {
      return defaultPref;
    }
    const raw = globalThis.localStorage.getItem(`${PREF_STORAGE_PREFIX}${gameId}`);
    if (!raw) return defaultPref;
    const parsed = JSON.parse(raw) as Partial<StoredRoundPreference>;
    const prefMode: RoundConfigMode =
      parsed.mode === 'CUSTOM' || parsed.mode === 'UNLIMITED' || parsed.mode === 'AUTO'
        ? parsed.mode
        : 'AUTO';
    return {
      mode: prefMode,
      customRounds: clampCustomRounds(parsed.customRounds, defaultPref.customRounds)
    };
  } catch {
    return defaultPref;
  }
}

export function saveRoundPreference(gameId: string, pref: StoredRoundPreference): void {
  try {
    if (typeof globalThis === 'undefined' || typeof globalThis.localStorage === 'undefined') {
      return;
    }
    globalThis.localStorage.setItem(
      `${PREF_STORAGE_PREFIX}${gameId}`,
      JSON.stringify({
        mode: pref.mode,
        customRounds: clampCustomRounds(pref.customRounds, 3)
      })
    );
  } catch {
    // Ignore storage error
  }
}

export function resolveTotalRounds(
  gameId: RoundConfigurableGameId | string,
  pref: StoredRoundPreference,
  playerCount = 4,
  mode: 'party' | 'solo' | 'duel' = 'party'
): number | null {
  if (pref.mode === 'UNLIMITED') return null;
  if (pref.mode === 'CUSTOM') return clampCustomRounds(pref.customRounds, 3);
  return getSmartAutoRounds(gameId, playerCount, mode);
}

export function formatRoundsArabicLabel(totalRounds: number | null): string {
  if (totalRounds === null) return 'مفتوح ♾️';
  if (totalRounds === 1) return 'جولة واحدة';
  if (totalRounds === 2) return 'جولتان';
  if (totalRounds <= 10) return `${toArabicDigits(totalRounds)} جولات`;
  return `${toArabicDigits(totalRounds)} جولة`;
}

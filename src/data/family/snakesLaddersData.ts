export interface BoardJump {
  from: number;
  to: number;
}

/**
 * Balanced classic 10x10 Snakes & Ladders board (1..100).
 * Verified: no jump starts on 1 or 100, no jump endpoint overlaps another start (no infinite loops).
 */
export const SNAKES_AND_LADDERS_LADDERS: BoardJump[] = [
  { from: 4, to: 14 },
  { from: 9, to: 31 },
  { from: 20, to: 38 },
  { from: 28, to: 84 },
  { from: 40, to: 59 },
  { from: 51, to: 67 },
  { from: 63, to: 81 },
  { from: 71, to: 91 }
];

export const SNAKES_AND_LADDERS_SNAKES: BoardJump[] = [
  { from: 17, to: 7 },
  { from: 54, to: 34 },
  { from: 62, to: 19 },
  { from: 64, to: 60 },
  { from: 87, to: 24 },
  { from: 93, to: 73 },
  { from: 95, to: 75 },
  { from: 99, to: 78 }
];

export const BOARD_JUMP_MAP: Record<number, { type: 'ladder' | 'snake'; to: number }> = {
  ...Object.fromEntries(
    SNAKES_AND_LADDERS_LADDERS.map((l) => [l.from, { type: 'ladder' as const, to: l.to }])
  ),
  ...Object.fromEntries(
    SNAKES_AND_LADDERS_SNAKES.map((s) => [s.from, { type: 'snake' as const, to: s.to }])
  )
};

export const SNAKES_PLAYER_TOKENS = [
  { name: 'اللاعب ١', color: '#E9C686', emoji: '🦁' },
  { name: 'اللاعب ٢', color: '#38BDF8', emoji: '🦅' },
  { name: 'اللاعب ٣', color: '#10B981', emoji: '🦊' },
  { name: 'اللاعب ٤', color: '#EC4899', emoji: '🐼' }
];

import type { DuelProgressUpdate, SudokuDifficulty } from '../../shared/soloTypes';

export interface SoloGameComponentProps {
  mode: 'solo' | 'duel';
  matchSeed: number;
  difficulty?: SudokuDifficulty;
  duelStartedAt?: number | null;
  onProgress?: (update: DuelProgressUpdate) => void;
  onSoloComplete?: (score: number, streak?: number) => void;
  onRestartSolo?: () => void;
}

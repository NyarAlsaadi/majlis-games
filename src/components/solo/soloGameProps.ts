import type { DuelProgressUpdate, SudokuDifficulty } from '../../shared/soloTypes';

export interface SoloGameComponentProps {
  mode: 'solo' | 'duel';
  matchSeed: number;
  difficulty?: SudokuDifficulty;
  wordleDailyMode?: boolean;
  selectedCategories?: string[];
  totalRounds?: number | null;
  onCategoriesChange?: (categories: string[]) => void;
  duelStartedAt?: number | null;
  onProgress?: (update: DuelProgressUpdate) => void;
  onSoloComplete?: (score: number, streak?: number) => void;
  onRestartSolo?: () => void;
}

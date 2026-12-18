import type {
  DuelPacingMode,
  DuelProgressUpdate,
  DuelSubmissionPayload,
  DuelSyncSnapshot,
  SudokuDifficulty
} from '../../shared/soloTypes';

export interface SoloGameComponentProps {
  mode: 'solo' | 'duel';
  matchSeed: number;
  difficulty?: SudokuDifficulty;
  wordleDailyMode?: boolean;
  selectedCategories?: string[];
  totalRounds?: number | null;
  onCategoriesChange?: (categories: string[]) => void;
  duelStartedAt?: number | null;
  duelMode?: DuelPacingMode;
  myPlayerId?: string;
  duelSyncState?: DuelSyncSnapshot | null;
  clockOffsetMs?: number;
  duelRivalFinished?: boolean;
  onDuelSubmit?: (payload: Omit<DuelSubmissionPayload, 'playerId'>) => void;
  onDuelAdvanceRound?: (roundSeq: number) => void;
  onProgress?: (update: DuelProgressUpdate) => void;
  onSoloComplete?: (score: number, streak?: number) => void;
  onRestartSolo?: () => void;
}

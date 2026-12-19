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
  connectionsDailyMode?: boolean;
  higherLowerEndlessMode?: boolean;
  higherLowerTimerEnabled?: boolean;
  spellingBeeMode?: 'daily' | 'open' | 'timed';
  spellingBeeTimerMinutes?: 3 | 5 | 10;
  selectedCategories?: string[];
  totalRounds?: number | null;
  onCategoriesChange?: (categories: string[]) => void;
  duelStartedAt?: number | null;
  duelMode?: DuelPacingMode;
  myPlayerId?: string;
  duelSyncState?: DuelSyncSnapshot | null;
  clockOffsetMs?: number;
  duelRivalFinished?: boolean;
  duelFinished?: boolean;
  duelWinner?: 'me' | 'opponent' | 'draw' | null;
  duelWinReason?: 'normal' | 'forfeit' | 'draw' | null;
  opponentName?: string;
  opponentAvatar?: string;
  opponentProgress?: DuelProgressUpdate;
  opponentConnected?: boolean;
  rematchRequestedByMe?: boolean;
  rematchRequestedByOpponent?: boolean;
  onDuelSubmit?: (payload: Omit<DuelSubmissionPayload, 'playerId'>) => void;
  onDuelAdvanceRound?: (roundSeq: number) => void;
  onProgress?: (update: DuelProgressUpdate) => void;
  onSoloComplete?: (score: number, streak?: number) => void;
  onRestartSolo?: () => void;
  onRequestRematch?: () => void;
  onExit?: () => void;
}

import {
  GAMES_META,
  type ActiveGameClientState,
  type AlHadhbCourtClientState,
  type AwayEligiblePlayer,
  type BottleneckRecoveryAction,
  type CategoriesStopClientState,
  type ChessClockClientState,
  type ChessClockTeam,
  type CodenamesBoardSize,
  type CodenamesCardColor,
  type CodenamesClientState,
  type CodenamesClueLogEntry,
  type CodenamesDifficultySetting,
  type CodenamesEffectiveDifficulty,
  type CodenamesTeam,
  type ConnectionState,
  type ConvincingLieClientState,
  type CourtBriefEntry,
  type CourtExhibitItem,
  type CourtObjectionBanner,
  type CourtRole,
  type CourtSide,
  type CourtTimelineEvent,
  type CrimeSceneClientState,
  type FrequencyClientState,
  type GameId,
  type HerdClusterView,
  type HerdMentalityClientState,
  type MindReaderClientState,
  type NoseyClientState,
  type PendingSeatReclaim,
  type PhotographerClientState,
  type PhotographerMode,
  type PlayedHistory,
  type PoisonHoneyClientState,
  type PoisonHoneyTeam,
  type RoomClientSnapshot,
  type RoomStatus,
  type SafeCrackAttemptView,
  type SafeCrackClientState,
  type SafeCrackClueView,
  type SafeCrackTeam,
  type SessionCupAward,
  type SuspectProfile,
  type TabooClientState,
  type TabooTeam,
  type TimeBombClientState
} from '../shared/types.ts';
import {
  getCategoriesStopDataset,
  getChessClockPrompts,
  getCodenamesWords,
  getConvincingLies,
  getFrequencySpectrums,
  getHerdMentalityPrompts,
  getMindReaderPrompts,
  getNoseyQuestions,
  getPoisonHoneyItems,
  getTabooCards,
  getTimeBombPrompts
} from '../shared/datasets/datasetCache.ts';
import {
  isPartyDatasetLoaded,
  preloadPartyGameData,
  preloadSoloGameData
} from '../shared/datasets/lazyLoaders.ts';
import { normalizeArabicWord } from '../utils/arabicNormalize.ts';
import {
  advanceRoleRound,
  balanceCodenamesTeams,
  balanceTabooTeams,
  balanceTwoTeams,
  buildNoStreakTurnQueue,
  cleanBluffFormatting,
  clusterHerdMentalityAnswers,
  computeNoseyStats,
  evaluateCategoriesStopRound,
  evaluateSafeCrackGuess,
  fisherYatesShuffle,
  generateCodenamesBoard,
  generateCourtCase,
  generateCrimeSceneSetup,
  generateSafeCrackPuzzle,
  getCodenamesTurnTimers,
  getNoseyOutsiderCount,
  getTimeBombVetoThreshold,
  isDuplicateLie,
  isTimeBombDuplicateAnswer,
  isTruthMatch,
  mergeHerdClusters,
  normalizeArabicText,
  pickBalancedRolePlayer,
  redistributeSafeCrackClues,
  resolveCodenamesDifficulty,
  saveRoleAssignment,
  scoreConvincingLieFunniest,
  scoreConvincingLieRound,
  scoreCourtRound,
  scoreCrimeSceneRound,
  scoreFrequencyRound,
  scoreHerdMentalityClusters,
  scoreMindReaderRound,
  scoreNoseyRound,
  scorePhotographerRound,
  selectUnseenItem,
  toArabicDigits,
  validateCodenamesClue
} from './gameLogic.ts';
import {
  isDuelPacingSupported,
  SOLO_GAMES_META,
  type DuelPacingMode,
  type DuelProgressUpdate,
  type DuelSubmissionPayload,
  type LobbyDuelState,
  type SoloGameId,
  type SudokuDifficulty
} from '../shared/soloTypes.ts';
import { generateMatchSeed } from '../utils/seededRandom.ts';
import { resolveDuelWinner } from './soloGamesLogic.ts';
import {
  advanceToNextDuelRound,
  checkDuelRoundTimeout,
  CONNECTIONS_GRACE_MS,
  createDuelEngineRuntimeState,
  type DuelEngineRuntimeState,
  processDuelSubmission,
  ROUND_RESULT_HOLD_MS,
  SUDOKU_GRACE_MS,
  toDuelSyncSnapshot,
  triggerPuzzleGraceCountdown,
  WORDLE_GRACE_MS
} from './duelSyncEngine.ts';
import { normalizeDigits, parseNormalizedNumber } from '../utils/digits.ts';
import {
  CHESS_CLOCK_PACKS,
  CONVINCING_LIE_PACKS,
  TABOO_PACKS,
  TIME_BOMB_PACKS,
  mapRawCategoryToPack,
  type CategoryPackOption
} from '../shared/categoryPacks.ts';
import {
  drawRolePlayer,
  getOnlinePlayerIds,
  loadRoleRotationStore,
  resetRoleRotation,
  type RoleRotationStore
} from '../utils/roleRotation.ts';
import {
  clampCustomRounds,
  getSmartAutoRounds,
  type RoundConfigMode
} from '../utils/roundConfig.ts';

export interface PlayerInternal {
  id: string;
  peerId: string;
  name: string;
  avatar: string;
  score: number;
  connected: boolean;
  connectionState?: ConnectionState;
  awaySince?: number | null;
}

interface PhotographerQueueItem {
  id: string;
  ownerId: string;
  kind: 'photo' | 'story';
  content: string;
}

interface PhotographerServerState {
  gameId: 'photographer';
  mode: PhotographerMode;
  phase: 'upload' | 'reveal_discuss' | 'vote' | 'round_result';
  requiredPhotos: number;
  uploadedPhotos: Record<string, string[]>;
  uploadedStories: Record<string, string[]>;
  itemQueue: PhotographerQueueItem[];
  currentPhotoIndex: number;
  votes: Record<string, string>;
  roundResult?: PhotographerClientState['roundResult'];
}

interface NoseyServerState {
  gameId: 'nosey';
  phase: 'input' | 'interrogate' | 'vote' | 'round_result';
  itemId: string;
  realQuestion: string;
  decoyQuestion: string;
  outsiderIds: string[];
  numbers: Record<string, number>;
  votes: Record<string, string[]>;
  roundResult?: NoseyClientState['roundResult'];
}

interface ConvincingLieServerState {
  gameId: 'convincing_lie';
  phase: 'bluff' | 'vote' | 'round_result';
  itemId: string;
  category: string;
  prompt: string;
  realAnswer: string;
  lies: Record<string, string>;
  shuffledEntries: Array<{ id: string; text: string; isTruth: boolean; authorId?: string }>;
  votes: Record<string, string>;
  funnyVotes: Record<string, string>;
  funnyBonusApplied: Record<string, number>;
  roundResult?: ConvincingLieClientState['roundResult'];
}

interface FrequencyServerState {
  gameId: 'frequency';
  phase: 'clue' | 'guess' | 'reveal';
  difficulty: 1 | 2 | 3;
  itemId: string;
  leftLabel: string;
  rightLabel: string;
  transmitterId: string;
  secretTarget: number;
  clue: string;
  guesses: Record<string, number>;
  roundResult?: FrequencyClientState['roundResult'];
}

interface CrimeSceneServerState {
  gameId: 'crime_scene';
  phase: 'night' | 'clue_1' | 'interrogate_1' | 'clue_2' | 'dual_vote' | 'round_result';
  readyNightIds: string[];
  murdererId: string;
  accompliceId?: string;
  eyewitnessId: string;
  hasAccomplice: boolean;
  trueCrimeTool: string;
  murdererToolOptions: string[];
  murdererEvidenceOptions: string[];
  murdererConfirmedCrime: boolean;
  profiles: SuspectProfile[];
  forensicTiles: string[];
  selectedClues: string[];
  votes: Record<string, { suspectId: string; tool: string }>;
  roundResult?: CrimeSceneClientState['roundResult'];
}

interface CourtServerState {
  gameId: 'al_hadhb_court';
  phase: 'indictment' | 'pleading' | 'verdict' | 'round_result';
  caseId: string;
  caseCategory: string;
  caseNumber: string;
  caseTitle: string;
  caseFacts: string;
  judgeId: string;
  prosecutionIds: string[];
  defenseIds: string[];
  jurorIds: string[];
  prosecutionExhibits: CourtExhibitItem[];
  defenseExhibits: CourtExhibitItem[];
  presentedExhibits: CourtExhibitItem[];
  judgeQuestion?: string;
  judgeQuestionSpotlighted?: boolean;
  briefs: Record<string, CourtBriefEntry>;
  lastObjection?: CourtObjectionBanner;
  lastObjectionAtByPlayer: Record<string, number>;
  timelineEvents?: CourtTimelineEvent[];
  verdicts: Record<string, { judgment: CourtSide; bestAdvocateId: string }>;
  roundResult?: AlHadhbCourtClientState['roundResult'];
}

interface TabooServerState {
  gameId: 'taboo';
  phase: 'setup' | 'turn' | 'turn_result' | 'round_result';
  teams: Record<string, TabooTeam>;
  teamScores: Record<TabooTeam, number>;
  roundStartScores: Record<TabooTeam, number>;
  activeTeam: TabooTeam;
  turnsRemainingInRound: number;
  describerId: string;
  skipsUsed: number;
  maxSkips: number;
  turnPoints: number;
  correctCount: number;
  buzzCount: number;
  buzzerLockedUntil: number;
  lastActionNotice?: string;
  currentCard?: {
    id: string;
    word: string;
    forbidden: [string, string, string, string];
  };
  turnSummary?: TabooClientState['turnSummary'];
  roundResult?: TabooClientState['roundResult'];
}

interface TimeBombServerState {
  gameId: 'time_bomb';
  phase: 'active' | 'exploded';
  promptId: string;
  prompt: string;
  bombHolderId: string;
  lastPasserId?: string;
  lastAnswerText?: string;
  previousAnswers: Array<{ playerId: string; playerName: string; answer: string }>;
  fuseEndsAt: number;
  vetoWindowEndsAt: number;
  vetoVoterIds: string[];
  passCount: number;
  vetoAlert?: string;
  roundResult?: TimeBombClientState['roundResult'];
}

interface CodenamesServerState {
  gameId: 'codenames';
  phase: 'setup' | 'clue' | 'guess' | 'round_result';
  boardSize: CodenamesBoardSize;
  difficultySetting: CodenamesDifficultySetting;
  effectiveDifficulty: CodenamesEffectiveDifficulty;
  timerEnabled: boolean;
  turnDurationSeconds: number;
  preSetupPlayedIds?: string[];
  matchCounterIncremented?: boolean;
  timeoutStampLabel?: string;
  teams: Record<string, CodenamesTeam>;
  redSpymasterId: string;
  blueSpymasterId: string;
  activeTeam: CodenamesTeam;
  startingTeam: CodenamesTeam;
  board: Array<{
    index: number;
    wordId: string;
    word: string;
    color: CodenamesCardColor;
    revealed: boolean;
    selectedByIds: string[];
  }>;
  activeClue?: { word: string; number: number; authorName: string };
  clueHistory?: CodenamesClueLogEntry[];
  guessesMadeThisTurn: number;
  guessesAllowedThisTurn: number;
  turnNotice?: string;
  roundResult?: CodenamesClientState['roundResult'];
}

interface HerdMentalityServerState {
  gameId: 'herd_mentality';
  phase: 'answer' | 'cluster_review' | 'round_result';
  itemId: string;
  category: string;
  prompt: string;
  answers: Record<string, string>;
  clusters: HerdClusterView[];
  roundResult?: HerdMentalityClientState['roundResult'];
}

interface MindReaderServerState {
  gameId: 'mind_reader';
  phase: 'star_pick' | 'guess' | 'reveal';
  itemId: string;
  starId: string;
  prompt: string;
  options: [string, string, string, string];
  starPickIndex?: number;
  guesses: Record<string, number>;
  roundResult?: MindReaderClientState['roundResult'];
}

interface CategoriesStopServerState {
  gameId: 'categories_stop';
  phase: 'setup' | 'play' | 'review' | 'round_result';
  selectedCategoryIds: string[];
  letter: string;
  drafts: Record<string, Record<string, string>>;
  vetoedKeys: string[];
  stoppedById?: string;
  stoppedByName?: string;
  reviewSnapshot?: {
    cellsByPlayer: Record<string, Record<string, import('../shared/types.ts').CategoriesReviewCellView>>;
    roundTotals: Record<string, number>;
  };
  roundResult?: CategoriesStopClientState['roundResult'];
}

interface ChessClockServerState {
  gameId: 'chess_clock';
  phase: 'setup' | 'duel' | 'round_result';
  teams: Record<string, ChessClockTeam>;
  activeTeam: ChessClockTeam;
  activeSpeakerId: string;
  prompt: string;
  clocksMs: Record<ChessClockTeam, number>;
  turnStartedAt: number;
  lastPasserTeam?: ChessClockTeam;
  rejectCooldownUntil: number;
  passCount: number;
  lastActionNotice?: string;
  roundResult?: ChessClockClientState['roundResult'];
}

interface PoisonHoneyServerState {
  gameId: 'poison_honey';
  phase: 'setup' | 'plant' | 'taste' | 'turn_result' | 'round_result';
  teams: Record<string, PoisonHoneyTeam>;
  teamScores: Record<PoisonHoneyTeam, number>;
  placingTeam: PoisonHoneyTeam;
  tastingTeam: PoisonHoneyTeam;
  turnsRemainingInRound: number;
  itemId: string;
  prompt: string;
  category: string;
  poisonCountRequired: number;
  cards: Array<{ index: number; text: string; isPoison: boolean; revealed: boolean }>;
  selectedPoisonIndices: number[];
  bankedTurnPoints: number;
  eatenSafeCount: number;
  hitPoison: boolean;
  lastActionNotice?: string;
  turnSummary?: PoisonHoneyClientState['turnSummary'];
  roundResult?: PoisonHoneyClientState['roundResult'];
}

interface SafeCrackServerState {
  gameId: 'safe_crack';
  phase: 'setup' | 'race' | 'round_result';
  teams: Record<string, SafeCrackTeam>;
  redSecretCode: string;
  blueSecretCode: string;
  redCluesByPlayer: Record<string, SafeCrackClueView[]>;
  blueCluesByPlayer: Record<string, SafeCrackClueView[]>;
  redAttempts: SafeCrackAttemptView[];
  blueAttempts: SafeCrackAttemptView[];
  redCracked: boolean;
  blueCracked: boolean;
  turnNotice?: string;
  roundResult?: SafeCrackClientState['roundResult'];
}

type ServerGameState =
  | PhotographerServerState
  | NoseyServerState
  | ConvincingLieServerState
  | FrequencyServerState
  | CrimeSceneServerState
  | CourtServerState
  | TabooServerState
  | TimeBombServerState
  | CodenamesServerState
  | HerdMentalityServerState
  | MindReaderServerState
  | CategoriesStopServerState
  | ChessClockServerState
  | PoisonHoneyServerState
  | SafeCrackServerState;

export interface RoomInternal {
  code: string;
  hostId: string;
  status: RoomStatus;
  selectedGameId: GameId | null;
  photographerMode: PhotographerMode;
  lobbyTotalRounds?: number | null;
  totalRounds: number | null;
  roundConfigMode?: RoundConfigMode;
  currentRound: number;
  players: PlayerInternal[];
  readyPlayerIds: string[];
  roleHistory: Record<string, string[]>;
  roleRotation?: RoleRotationStore;
  playedHistory: PlayedHistory;
  selectedGameCategories?: Partial<Record<GameId, string[]>>;
  gameState: ServerGameState | null;
  activeDuel?: LobbyDuelState | null;
  phaseEndsAt: number | null;
  phaseTotalSeconds: number;
  phaseToken: number;
  timerPaused?: boolean;
  pausedRemainingSeconds?: number;
  codenamesMatchesPlayed?: number;
  codenamesBoardSize?: CodenamesBoardSize;
  codenamesDifficultySetting?: CodenamesDifficultySetting;
  codenamesTimerEnabled?: boolean;
  allDoneFlash?: boolean;
  pendingSeatReclaims?: PendingSeatReclaim[];
  sessionCupEnabled?: boolean;
  sessionCupGamesPlayed?: number;
  sessionCupTotals?: Record<string, number>;
  sessionCupWinCounts?: Record<string, number>;
  sessionCupGameHistory?: Array<Record<string, number>>;
  systemNotice?: string | null;
  lastActivityAt: number;
}

export interface HostTransport {
  sendToPlayer: (playerId: string, event: string, payload: unknown) => void;
  onHistorySync: (history: PlayedHistory) => void;
  onRoomPersist?: (room: RoomInternal) => void;
  onKickPeer?: (peerId: string) => void;
}

function genId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizePlayedHistory(raw: unknown): PlayedHistory {
  const base: PlayedHistory = {
    photographer: [],
    convincing_lie: [],
    frequency: [],
    time_bomb: [],
    herd_mentality: [],
    mind_reader: [],
    categories_stop: [],
    nosey: [],
    crime_scene: [],
    al_hadhb_court: [],
    taboo: [],
    codenames: [],
    chess_clock: [],
    poison_honey: [],
    safe_crack: []
  };
  if (!raw || typeof raw !== 'object') return base;
  for (const key of Object.keys(base) as GameId[]) {
    const val = (raw as Record<string, unknown>)[key];
    if (Array.isArray(val)) {
      base[key] = val.filter((x): x is string => typeof x === 'string').slice(-500);
    }
  }
  return base;
}

function normalizeFourDigitCode(raw: unknown): string | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const normalized = normalizeDigits(String(raw)).replace(/\s+/g, '');
  if (!/^\d{4}$/.test(normalized)) return null;
  if (new Set(normalized.split('')).size !== 4) return null;
  return normalized;
}

export class HostGameEngine {
  private room: RoomInternal;
  private transport: HostTransport;
  private timer?: ReturnType<typeof setTimeout>;
  private flashTimer?: ReturnType<typeof setTimeout>;
  private duelDisconnectTimer?: ReturnType<typeof setTimeout>;
  private duelDisconnectedPlayerId?: string;
  private duelSyncRuntime: DuelEngineRuntimeState | null = null;
  private duelRoundTimer?: ReturnType<typeof setTimeout>;
  private duelAdvanceTimer?: ReturnType<typeof setTimeout>;
  private duelGraceTimer?: ReturnType<typeof setTimeout>;
  private currentPhaseExpireCb?: () => void;
  private pausedRemainingMs?: number;
  private pausedExpireCb?: () => void;
  private pendingFlashAdvance = false;
  private flashDelayMs: number;
  private phaseSkippedPlayerIds = new Set<string>();
  private explicitLobbyRounds: number | null | undefined = undefined;

  constructor(
    params: {
      roomCode: string;
      hostId?: string;
      hostPeerId: string;
      hostName: string;
      hostAvatar: string;
      playedHistory?: PlayedHistory;
      existingRoom?: RoomInternal;
      flashDelayMs?: number;
    },
    transport: HostTransport
  ) {
    this.transport = transport;
    this.flashDelayMs = typeof params.flashDelayMs === 'number' ? params.flashDelayMs : 800;
    if (params.existingRoom) {
      const restoredRounds =
        params.existingRoom.totalRounds === null
          ? null
          : clampCustomRounds(params.existingRoom.totalRounds, 3);
      this.room = {
        ...params.existingRoom,
        photographerMode: params.existingRoom.photographerMode || 'photos',
        lobbyTotalRounds:
          params.existingRoom.lobbyTotalRounds === null
            ? null
            : clampCustomRounds(params.existingRoom.lobbyTotalRounds ?? restoredRounds, 3),
        totalRounds: restoredRounds,
        roundConfigMode: params.existingRoom.roundConfigMode ?? 'AUTO',
        roleRotation:
          params.existingRoom.roleRotation ?? loadRoleRotationStore(params.roomCode),
        playedHistory: sanitizePlayedHistory(params.existingRoom.playedHistory),
        readyPlayerIds: Array.isArray(params.existingRoom.readyPlayerIds)
          ? params.existingRoom.readyPlayerIds
          : [],
        pendingSeatReclaims: Array.isArray(params.existingRoom.pendingSeatReclaims)
          ? params.existingRoom.pendingSeatReclaims
          : [],
        sessionCupEnabled: params.existingRoom.sessionCupEnabled ?? true,
        sessionCupGamesPlayed: params.existingRoom.sessionCupGamesPlayed ?? 0,
        sessionCupTotals: params.existingRoom.sessionCupTotals ?? {},
        sessionCupWinCounts: params.existingRoom.sessionCupWinCounts ?? {},
        sessionCupGameHistory: Array.isArray(params.existingRoom.sessionCupGameHistory)
          ? params.existingRoom.sessionCupGameHistory
          : [],
        codenamesMatchesPlayed: params.existingRoom.codenamesMatchesPlayed ?? 0,
        codenamesBoardSize: params.existingRoom.codenamesBoardSize ?? '5x5',
        codenamesDifficultySetting: params.existingRoom.codenamesDifficultySetting ?? 'AUTO',
        codenamesTimerEnabled: params.existingRoom.codenamesTimerEnabled ?? true,
        timerPaused: false,
        pausedRemainingSeconds: undefined
      };
      for (const p of this.room.players) {
        if (p.id === this.room.hostId) {
          p.peerId = params.hostPeerId;
          p.connected = true;
          p.connectionState = 'ONLINE';
          p.awaySince = null;
        } else {
          p.connected = false;
          p.connectionState = 'AWAY';
          p.awaySince = p.awaySince ?? Date.now();
        }
      }
      if (this.room.phaseEndsAt && this.room.status === 'playing') {
        const remainingSec = Math.max(1, Math.ceil((this.room.phaseEndsAt - Date.now()) / 1000));
        this.schedulePhaseTimer(remainingSec, () => this.advancePhaseNow());
      }
    } else {
      const hostId = params.hostId || genId();
      this.room = {
        code: params.roomCode,
        hostId,
        status: 'lobby',
        selectedGameId: null,
        photographerMode: 'photos',
        lobbyTotalRounds: 3,
        totalRounds: 3,
        roundConfigMode: 'AUTO',
        currentRound: 0,
        players: [
          {
            id: hostId,
            peerId: params.hostPeerId,
            name: this.cleanName(params.hostName) || 'المضيف',
            avatar: this.cleanAvatar(params.hostAvatar),
            score: 0,
            connected: true,
            connectionState: 'ONLINE',
            awaySince: null
          }
        ],
        readyPlayerIds: [],
        roleHistory: {},
        roleRotation: loadRoleRotationStore(params.roomCode),
        playedHistory: sanitizePlayedHistory(params.playedHistory),
        selectedGameCategories: {},
        gameState: null,
        phaseEndsAt: null,
        phaseTotalSeconds: 0,
        phaseToken: 0,
        pendingSeatReclaims: [],
        sessionCupEnabled: true,
        sessionCupGamesPlayed: 0,
        sessionCupTotals: {},
        sessionCupWinCounts: {},
        sessionCupGameHistory: [],
        codenamesMatchesPlayed: 0,
        codenamesBoardSize: '5x5',
        codenamesDifficultySetting: 'AUTO',
        codenamesTimerEnabled: true,
        timerPaused: false,
        lastActivityAt: Date.now()
      };
    }
  }

  public destroy(): void {
    this.clearTimer();
    this.clearDuelDisconnectTimer();
    this.clearLobbyDuelSyncTimers();
  }

  public getRoom(): RoomInternal {
    return this.room;
  }

  public getHostSnapshot(): RoomClientSnapshot {
    return this.buildSnapshot(this.room.hostId);
  }

  public getPlayerByPeerId(peerId: string): PlayerInternal | undefined {
    return this.room.players.find((p) => p.peerId === peerId);
  }

  private cleanName(raw: unknown): string {
    if (typeof raw !== 'string') return '';
    return raw.trim().slice(0, 20);
  }

  private cleanAvatar(raw: unknown): string {
    if (typeof raw !== 'string' || !raw.trim()) return '🦁';
    return raw.trim().slice(0, 8);
  }

  private touch(): void {
    this.room.lastActivityAt = Date.now();
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    if (this.flashTimer) {
      clearTimeout(this.flashTimer);
      this.flashTimer = undefined;
    }
    this.currentPhaseExpireCb = undefined;
    this.pendingFlashAdvance = false;
    this.room.allDoneFlash = false;
  }

  private enterTimerlessPhase(preserveNotice = false): void {
    this.clearTimer();
    this.phaseSkippedPlayerIds.clear();
    this.room.timerPaused = false;
    this.room.pausedRemainingSeconds = undefined;
    this.pausedRemainingMs = undefined;
    this.pausedExpireCb = undefined;
    if (!preserveNotice) {
      this.room.systemNotice = null;
    }
    this.room.phaseToken += 1;
    this.room.phaseTotalSeconds = 0;
    this.room.phaseEndsAt = null;
  }

  private schedulePhaseTimer(seconds: number, onExpire: () => void, preserveNotice = false): void {
    this.clearTimer();
    this.phaseSkippedPlayerIds.clear();
    this.room.timerPaused = false;
    this.room.pausedRemainingSeconds = undefined;
    this.pausedRemainingMs = undefined;
    this.pausedExpireCb = undefined;
    if (!preserveNotice) {
      this.room.systemNotice = null;
    }
    this.room.phaseToken += 1;
    const expectedToken = this.room.phaseToken;
    this.currentPhaseExpireCb = onExpire;
    this.room.phaseTotalSeconds = seconds;
    this.room.phaseEndsAt = Date.now() + seconds * 1000;
    this.timer = setTimeout(() => {
      if (this.room.phaseToken !== expectedToken) return;
      onExpire();
    }, seconds * 1000);
  }

  private getConnectedPlayers(): PlayerInternal[] {
    return this.room.players.filter((p) => p.connected);
  }

  private isCriticalRoleHolder(playerId: string): boolean {
    const gs = this.room.gameState;
    if (this.room.status !== 'playing' || !gs) return false;
    if (gs.gameId === 'nosey' && gs.phase !== 'round_result') {
      return gs.outsiderIds.includes(playerId);
    }
    if (gs.gameId === 'frequency' && gs.phase !== 'reveal') {
      return gs.transmitterId === playerId;
    }
    if (gs.gameId === 'mind_reader' && gs.phase !== 'reveal') {
      return gs.starId === playerId;
    }
    if (gs.gameId === 'crime_scene' && gs.phase !== 'round_result') {
      return (
        gs.murdererId === playerId ||
        gs.eyewitnessId === playerId ||
        gs.accompliceId === playerId
      );
    }
    if (gs.gameId === 'al_hadhb_court' && gs.phase !== 'round_result') {
      if (gs.judgeId === playerId) return true;
      if (gs.prosecutionIds.includes(playerId) && gs.prosecutionIds.length <= 1) return true;
      if (gs.defenseIds.includes(playerId) && gs.defenseIds.length <= 1) return true;
      if (gs.jurorIds.includes(playerId) && gs.jurorIds.length <= 1) return true;
      return false;
    }
    return false;
  }

  private handleCriticalRoleDeparture(wasKicked = false): void {
    const meta = GAMES_META.find((g) => g.id === this.room.selectedGameId);
    const connected = this.getConnectedPlayers();
    if (meta && connected.length < meta.minPlayers) {
      this.room.systemNotice = 'قل عدد اللاعبين المتصلين عن الحد الأدنى، تم العودة للوبي.';
      this.returnToLobby(true);
      return;
    }
    this.room.systemNotice = wasKicked
      ? 'تم استبعاد اللاعب، جاري متابعة الجولة...'
      : 'غادر صاحب الدور الحساس، جاري إعادة الجولة تلقائياً...';
    this.startSelectedGameRound(true);
  }

  private checkReadyGateComplete(): boolean {
    if (this.room.status !== 'how_to_play') return false;
    const connected = this.getConnectedPlayers();
    if (connected.length === 0) return false;
    const readySet = new Set(this.room.readyPlayerIds);
    if (connected.every((p) => readySet.has(p.id))) {
      this.startSelectedGameRound();
      return true;
    }
    return false;
  }

  public setPlayerConnectionState(peerId: string, state: ConnectionState): void {
    const p = this.room.players.find((pl) => pl.peerId === peerId && pl.id !== this.room.hostId);
    if (!p) return;
    const prevState = p.connectionState ?? (p.connected ? 'ONLINE' : 'AWAY');
    if (prevState === state) return;
    p.connectionState = state;
    if (state === 'AWAY') {
      p.connected = false;
      p.awaySince = p.awaySince ?? Date.now();
      if (this.room.status === 'lobby' && this.room.activeDuel) {
        this.handleLobbyDuelPlayerDisconnected(p.id);
      }
    } else {
      p.connected = true;
      p.awaySince = null;
      if (this.duelDisconnectedPlayerId === p.id) {
        this.clearDuelDisconnectTimer();
      }
    }
    this.syncAutoSetupRounds();
    this.touch();
    this.broadcastRoom();
  }

  private getRoleRotationStore(): RoleRotationStore {
    if (!this.room.roleRotation) {
      this.room.roleRotation = loadRoleRotationStore(this.room.code);
    }
    return this.room.roleRotation;
  }

  private drawRoomRole(
    gameId: GameId | string,
    roleKey: string,
    eligiblePlayers: readonly (PlayerInternal | string)[],
    excludeIds: readonly string[] = []
  ): string {
    return drawRolePlayer({
      scopeKey: this.room.code,
      gameId,
      roleKey,
      eligiblePlayers,
      excludeIds,
      store: this.getRoleRotationStore()
    });
  }

  private syncAutoSetupRounds(): void {
    if (
      this.room.status === 'how_to_play' &&
      this.room.roundConfigMode === 'AUTO' &&
      this.room.selectedGameId
    ) {
      const connectedCount = this.getConnectedPlayers().length || this.room.players.length;
      this.room.totalRounds = getSmartAutoRounds(
        this.room.selectedGameId,
        connectedCount,
        'party'
      );
    }
  }

  public prepareHostTransfer(targetPlayerId: string): { ok: boolean; room?: RoomInternal; targetPeerId?: string; error?: string } {
    if (targetPlayerId === this.room.hostId) {
      return { ok: false, error: 'أنت الهوست الحالي بالفعل' };
    }
    const target = this.room.players.find((p) => p.id === targetPlayerId);
    if (!target || target.connectionState === 'AWAY' || !target.connected) {
      return { ok: false, error: 'اختر لاعباً متصلاً لاستلام صلاحيات الهوست' };
    }
    const updatedRoom: RoomInternal = {
      ...this.room,
      hostId: targetPlayerId,
      lastActivityAt: Date.now()
    };
    this.room.hostId = targetPlayerId;
    this.transport.onRoomPersist?.(updatedRoom);
    return { ok: true, room: updatedRoom, targetPeerId: target.peerId };
  }

  public handleJoin(
    peerId: string,
    rawName?: string,
    rawAvatar?: string,
    clientPlayerId?: string
  ): { ok: boolean; snapshot?: RoomClientSnapshot; error?: string } {
    const cleanClientPid = typeof clientPlayerId === 'string' && clientPlayerId.trim().length >= 4 ? clientPlayerId.trim() : '';
    if (cleanClientPid) {
      const existingById = this.room.players.find((p) => p.id === cleanClientPid);
      if (existingById) {
        return this.handleReconnect(peerId, cleanClientPid);
      }
    }

    const name = this.cleanName(rawName);
    const avatar = this.cleanAvatar(rawAvatar);
    if (!name) return { ok: false, error: 'الرجاء كتابة اسمك أولاً' };
    if (this.room.players.length >= 15) {
      return { ok: false, error: 'الغرفة مكتملة (الحد الأقصى 15 لاعباً)' };
    }

    // Check if an AWAY player matches by normalized Arabic name for host-confirmed seat reclaim
    const normalizedCandidate = normalizeArabicWord(name, { stripAl: false });
    const awayMatch = normalizedCandidate
      ? this.room.players.find(
          (p) =>
            (p.connectionState === 'AWAY' || !p.connected) &&
            p.id !== this.room.hostId &&
            normalizeArabicWord(p.name, { stripAl: false }) === normalizedCandidate
        )
      : undefined;

    let finalName = name;
    const hasExactName = (candidate: string) =>
      this.room.players.some((p) => p.name.toLowerCase() === candidate.toLowerCase());
    if (hasExactName(finalName)) {
      let idx = 1;
      while (hasExactName(`${name} ${toArabicDigits(idx)}`)) {
        idx += 1;
      }
      finalName = `${name} ${toArabicDigits(idx)}`;
    }

    const newId = cleanClientPid && !this.room.players.some((p) => p.id === cleanClientPid)
      ? cleanClientPid
      : genId();

    const player: PlayerInternal = {
      id: newId,
      peerId,
      name: finalName,
      avatar,
      score: 0,
      connected: true,
      connectionState: 'ONLINE',
      awaySince: null
    };
    this.room.players.push(player);

    if (awayMatch) {
      const reclaims = this.room.pendingSeatReclaims ?? [];
      if (!reclaims.some((r) => r.targetPlayerId === awayMatch.id && r.tempPlayerId === player.id)) {
        reclaims.push({
          tempPlayerId: player.id,
          tempName: player.name,
          targetPlayerId: awayMatch.id,
          targetName: awayMatch.name,
          targetAvatar: awayMatch.avatar,
          requestedAt: Date.now()
        });
      }
      this.room.pendingSeatReclaims = reclaims;
    }

    this.syncAutoSetupRounds();
    this.touch();
    const snapshot = this.buildSnapshot(player.id);
    this.broadcastRoom();
    return { ok: true, snapshot };
  }

  public handleReconnect(
    peerId: string,
    playerId: string
  ): { ok: boolean; snapshot?: RoomClientSnapshot; error?: string } {
    const existing = this.room.players.find((p) => p.id === playerId);
    if (!existing) {
      return { ok: false, error: 'لم تعد عضواً في هذه الغرفة' };
    }
    existing.peerId = peerId;
    existing.connected = true;
    existing.connectionState = 'ONLINE';
    existing.awaySince = null;
    if (this.room.pendingSeatReclaims?.length) {
      this.room.pendingSeatReclaims = this.room.pendingSeatReclaims.filter(
        (r) => r.targetPlayerId !== playerId
      );
    }
    if (this.duelDisconnectedPlayerId === existing.id) {
      this.clearDuelDisconnectTimer();
    }
    this.syncAutoSetupRounds();
    this.touch();
    const snapshot = this.buildSnapshot(existing.id);
    this.broadcastRoom();
    return { ok: true, snapshot };
  }

  public handleDisconnect(peerId: string): void {
    const p = this.room.players.find((pl) => pl.peerId === peerId && pl.id !== this.room.hostId);
    if (!p) return;
    const alreadyAway = p.connectionState === 'AWAY' && !p.connected;
    p.connected = false;
    p.connectionState = 'AWAY';
    p.awaySince = p.awaySince ?? Date.now();
    this.syncAutoSetupRounds();
    this.touch();

    if (this.room.status === 'lobby' && this.room.activeDuel && !alreadyAway) {
      this.handleLobbyDuelPlayerDisconnected(p.id);
    }

    // Non-destructive disconnect: preserve seat, score, role, team, and submissions!
    this.broadcastRoom();
  }

  private handleMidGameParticipantRemoved(removedId: string, wasKicked: boolean): boolean {
    const gs = this.room.gameState;
    if (!gs) return false;
    const connected = this.getConnectedPlayers();
    const activeIds = connected.map((p) => p.id);
    const removedName = this.room.players.find((p) => p.id === removedId)?.name ?? 'عضو مغادر';

    if (gs.gameId === 'taboo') {
      if (wasKicked) delete gs.teams[removedId];
      if (gs.phase === 'turn' && gs.describerId === removedId) {
        const teamPlayers = this.room.players.filter((p) => gs.teams[p.id] === gs.activeTeam);
        const onlineTeam = teamPlayers.filter((p) => p.connected && p.connectionState !== 'AWAY');
        if (onlineTeam.length === 0) {
          this.finishTabooTurn();
          return true;
        }
        gs.describerId = this.drawRoomRole('taboo', `describer_${gs.activeTeam}`, teamPlayers);
        gs.lastActionNotice = 'تم استبدال المتحدث تلقائياً لمتابعة الدور';
        this.broadcastRoom();
        return true;
      }
    }

    if (gs.gameId === 'time_bomb' && gs.phase === 'active') {
      if (gs.bombHolderId === removedId && activeIds.length > 0) {
        gs.bombHolderId = this.drawRoomRole('time_bomb', 'holder_recovery', this.room.players, [removedId]);
        gs.vetoWindowEndsAt = 0;
        gs.vetoVoterIds = [];
        gs.vetoAlert = '💣 انتقلت القنبلة تلقائياً للاعب التالي!';
        this.broadcastRoom();
        return true;
      }
    }

    if (gs.gameId === 'chess_clock') {
      const removedTeam = gs.teams[removedId];
      if (wasKicked) delete gs.teams[removedId];
      if (gs.phase === 'duel') {
        const goldTeam = activeIds.filter((id) => gs.teams[id] === 'gold');
        const purpleTeam = activeIds.filter((id) => gs.teams[id] === 'purple');
        if (goldTeam.length < 1 || purpleTeam.length < 1) {
          this.finishChessClockRound(goldTeam.length < 1 ? 'gold' : 'purple');
          return true;
        }
        if (gs.activeSpeakerId === removedId && removedTeam) {
          const teamPlayers = this.room.players.filter((p) => gs.teams[p.id] === removedTeam);
          gs.activeSpeakerId = this.drawRoomRole('chess_clock', `speaker_${removedTeam}`, teamPlayers);
          gs.lastActionNotice = 'تم تعيين متحدث جديد تلقائياً لمتابعة ساعة الشطرنج';
          this.broadcastRoom();
          return true;
        }
      }
    }

    if (gs.gameId === 'poison_honey') {
      if (wasKicked) delete gs.teams[removedId];
      if (gs.phase !== 'round_result') {
        const honeyTeam = activeIds.filter((id) => gs.teams[id] === 'honey');
        const waspTeam = activeIds.filter((id) => gs.teams[id] === 'wasp');
        if (honeyTeam.length < 1 || waspTeam.length < 1) {
          this.room.systemNotice = 'قل عدد أحد الفريقين، تم إعادة توازن الفرق...';
          this.startSelectedGameRound(true);
          return true;
        }
      }
    }

    if (gs.gameId === 'safe_crack') {
      const teamOfRemoved = gs.teams[removedId];
      if (wasKicked) delete gs.teams[removedId];
      if (gs.phase === 'race' && teamOfRemoved) {
        const remainingTeam = activeIds.filter((id) => gs.teams[id] === teamOfRemoved);
        if (remainingTeam.length === 0) {
          this.finishSafeCrackRound(teamOfRemoved === 'red' ? 'blue' : 'red');
          return true;
        }
        const clueMap = teamOfRemoved === 'red' ? gs.redCluesByPlayer : gs.blueCluesByPlayer;
        const moved = redistributeSafeCrackClues(clueMap, removedId, removedName, remainingTeam);
        if (moved) {
          gs.turnNotice = `تم إعادة توزيع شروط (${removedName}) على زملائه لمتابعة كسر الخزنة!`;
        }
        this.broadcastRoom();
        return true;
      }
    }

    if (gs.gameId === 'codenames') {
      if (wasKicked) delete gs.teams[removedId];
      for (const tile of gs.board) {
        tile.selectedByIds = tile.selectedByIds.filter((id) => id !== removedId);
      }
      if (gs.phase !== 'round_result') {
        const redTeam = activeIds.filter((id) => gs.teams[id] === 'red');
        const blueTeam = activeIds.filter((id) => gs.teams[id] === 'blue');
        if (redTeam.length < 1 || blueTeam.length < 1) {
          this.room.systemNotice = 'قل عدد أحد الفريقين، تم إعادة التوازن...';
          this.startSelectedGameRound(true);
          return true;
        }
        if (gs.redSpymasterId === removedId) {
          gs.redSpymasterId = this.drawRoomRole(
            'codenames',
            'spymaster_red',
            this.room.players.filter((p) => gs.teams[p.id] === 'red'),
            [removedId]
          );
          gs.turnNotice = 'تم تعيين قائد جديد للفريق الأحمر';
        }
        if (gs.blueSpymasterId === removedId) {
          gs.blueSpymasterId = this.drawRoomRole(
            'codenames',
            'spymaster_blue',
            this.room.players.filter((p) => gs.teams[p.id] === 'blue'),
            [removedId]
          );
          gs.turnNotice = 'تم تعيين قائد جديد للفريق الأزرق';
        }
        this.broadcastRoom();
        return true;
      }
    }

    if (gs.gameId === 'al_hadhb_court' && gs.phase !== 'round_result') {
      if (
        gs.judgeId === removedId ||
        (gs.prosecutionIds.includes(removedId) && gs.prosecutionIds.length <= 1) ||
        (gs.defenseIds.includes(removedId) && gs.defenseIds.length <= 1) ||
        (gs.jurorIds.includes(removedId) && gs.jurorIds.length <= 1)
      ) {
        return false;
      }
      if (wasKicked) {
        gs.prosecutionIds = gs.prosecutionIds.filter((id) => id !== removedId);
        gs.defenseIds = gs.defenseIds.filter((id) => id !== removedId);
        gs.jurorIds = gs.jurorIds.filter((id) => id !== removedId);
        delete gs.briefs[removedId];
        delete gs.verdicts[removedId];
      }
      if (this.checkAutoAdvance()) return true;
    }

    return false;
  }

  public handleAction(
    playerId: string,
    event: string,
    payload: Record<string, unknown> = {},
    cb?: (res: { ok: boolean; error?: string; snapshot?: RoomClientSnapshot }) => void
  ): void {
    const player = this.room.players.find((p) => p.id === playerId);
    if (!player) {
      cb?.({ ok: false, error: 'اللاعب غير موجود' });
      return;
    }
    const isHost = playerId === this.room.hostId;
    const gs = this.room.gameState;

    if (event === 'room:leave') {
      if (isHost) return;
      if (this.room.activeDuel && (this.room.activeDuel.challengerId === playerId || this.room.activeDuel.opponentId === playerId)) {
        this.forfeitLobbyDuelParticipant(playerId);
      }
      this.room.players = this.room.players.filter((p) => p.id !== playerId);
      this.room.readyPlayerIds = this.room.readyPlayerIds.filter((id) => id !== playerId);
      this.touch();
      if (this.room.status === 'how_to_play' && this.checkReadyGateComplete()) return;
      if (this.room.status === 'playing' && this.room.gameState) {
        if (this.handleMidGameParticipantRemoved(playerId, true)) return;
        if (this.isCriticalRoleHolder(playerId)) {
          this.handleCriticalRoleDeparture(true);
          return;
        }
        if (this.checkAutoAdvance()) return;
      }
      this.broadcastRoom();
      return;
    }

    if (event === 'duel:create') {
      if (this.room.status !== 'lobby') {
        cb?.({ ok: false, error: 'التحديات الفردية متاحة فقط داخل اللوبي' });
        return;
      }
      const existing = this.room.activeDuel;
      if (existing && existing.status !== 'finished') {
        cb?.({ ok: false, error: 'يوجد تحدي ١ ضد ١ قائم حالياً في الغرفة' });
        return;
      }
      const gameId = payload?.gameId as SoloGameId;
      if (!SOLO_GAMES_META.some((g) => g.id === gameId)) {
        cb?.({ ok: false, error: 'اللعبة غير صالحة' });
        return;
      }
      const opponentId = typeof payload?.opponentId === 'string' ? payload.opponentId : '';
      const opponent = this.room.players.find((p) => p.id === opponentId && p.connected && p.id !== playerId);
      if (!opponent) {
        cb?.({ ok: false, error: 'اختر خصماً متصلاً لبدء التحدي' });
        return;
      }
      const rawDiff = payload?.difficulty as SudokuDifficulty | undefined;
      const difficulty: SudokuDifficulty = rawDiff === 'easy' || rawDiff === 'hard' ? rawDiff : 'medium';
      const rawMode = payload?.duelMode as DuelPacingMode | undefined;
      const duelMode: DuelPacingMode =
        isDuelPacingSupported(gameId) && (rawMode === 'BUZZ_RACE' || rawMode === 'SYNC_ROUND')
          ? rawMode
          : 'INDEPENDENT';
      const selectedCategories = Array.isArray(payload?.selectedCategories)
        ? payload.selectedCategories
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .slice(0, 20)
        : undefined;
      const duelRounds =
        payload?.totalRounds === null
          ? null
          : typeof payload?.totalRounds === 'number' && Number.isFinite(payload.totalRounds)
            ? clampCustomRounds(payload.totalRounds, gameId === 'guess_place' ? 5 : 10)
            : undefined;

      this.clearDuelDisconnectTimer();
      this.clearLobbyDuelSyncTimers();
      this.duelSyncRuntime = null;
      if (gameId === 'higher_lower' || gameId === 'spelling_bee') {
        void preloadSoloGameData(gameId);
      }
      this.room.activeDuel = {
        duelId: genId(),
        gameId,
        duelMode,
        matchSeed: generateMatchSeed(),
        difficulty,
        selectedCategories: selectedCategories && selectedCategories.length > 0 ? selectedCategories : undefined,
        totalRounds: duelRounds,
        challengerId: player.id,
        challengerName: player.name,
        challengerAvatar: player.avatar,
        opponentId: opponent.id,
        opponentName: opponent.name,
        opponentAvatar: opponent.avatar,
        status: 'pending',
        challengerProgress: { stageLabel: 'جاهز', score: 0, finished: false },
        opponentProgress: { stageLabel: 'بانتظار القبول...', score: 0, finished: false }
      };
      this.touch();
      this.broadcastRoom();
      cb?.({ ok: true });
      return;
    }

    if (event === 'duel:accept') {
      const duel = this.room.activeDuel;
      if (!duel || duel.status !== 'pending' || duel.opponentId !== playerId) return;
      this.clearDuelDisconnectTimer();
      const now = Date.now();
      duel.status = 'active';
      duel.startedAt = now;
      duel.matchSeed = generateMatchSeed();
      duel.challengerProgress = { stageLabel: 'جاري اللعب', score: 0, finished: false };
      duel.opponentProgress = { stageLabel: 'جاري اللعب', score: 0, finished: false };
      duel.winnerId = undefined;
      duel.winReason = undefined;
      this.initLobbyDuelSync(duel, now);
      this.touch();
      this.broadcastRoom();
      cb?.({ ok: true });
      return;
    }

    if (event === 'duel:decline') {
      const duel = this.room.activeDuel;
      if (!duel) return;
      if (duel.challengerId !== playerId && duel.opponentId !== playerId && !isHost) return;
      this.clearDuelDisconnectTimer();
      this.clearLobbyDuelSyncTimers();
      this.duelSyncRuntime = null;
      this.room.activeDuel = null;
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'duel:submit') {
      const duel = this.room.activeDuel;
      if (!duel || duel.status !== 'active' || !this.duelSyncRuntime) return;
      if (playerId !== duel.challengerId && playerId !== duel.opponentId) return;
      const now = Date.now();
      const raw = payload as Partial<DuelSubmissionPayload>;
      const submission: DuelSubmissionPayload = {
        roundSeq: typeof raw.roundSeq === 'number' ? raw.roundSeq : -1,
        playerId,
        answer: raw.answer,
        isCorrect: Boolean(raw.isCorrect),
        isPass: Boolean(raw.isPass),
        elapsedMs: typeof raw.elapsedMs === 'number' ? raw.elapsedMs : 500,
        scoreDelta: typeof raw.scoreDelta === 'number' ? raw.scoreDelta : undefined,
        clueIndex: typeof raw.clueIndex === 'number' ? raw.clueIndex : undefined
      };
      const { nextState, didResolveRound, ignoredReason } = processDuelSubmission(
        this.duelSyncRuntime,
        submission,
        now
      );
      if (ignoredReason) return;
      this.duelSyncRuntime = nextState;
      this.syncLobbyDuelScoresFromRuntime(duel, nextState, now);
      if (didResolveRound) {
        if (this.duelRoundTimer) {
          clearTimeout(this.duelRoundTimer);
          this.duelRoundTimer = undefined;
        }
        this.scheduleLobbyDuelAdvance();
      }
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'duel:advance') {
      const duel = this.room.activeDuel;
      if (!duel || duel.status !== 'active' || !this.duelSyncRuntime) return;
      if (playerId !== duel.challengerId && playerId !== duel.opponentId && !isHost) return;
      const reqSeq = typeof payload?.roundSeq === 'number' ? payload.roundSeq : this.duelSyncRuntime.roundSeq;
      if (this.duelSyncRuntime.roundSeq === reqSeq && this.duelSyncRuntime.phase === 'round_resolved') {
        this.executeLobbyDuelAdvance();
      }
      return;
    }

    if (event === 'duel:grace_finish') {
      const duel = this.room.activeDuel;
      if (!duel || duel.status !== 'active') return;
      if (playerId !== duel.challengerId && playerId !== duel.opponentId && !isHost) return;
      this.forceFinishLobbyDuelGrace();
      return;
    }

    if (event === 'duel:progress') {
      const duel = this.room.activeDuel;
      if (!duel || duel.status !== 'active') return;
      if (playerId !== duel.challengerId && playerId !== duel.opponentId) return;
      const rawProg = payload?.progress as DuelProgressUpdate | undefined;
      if (!rawProg || typeof rawProg.score !== 'number') return;

      const cleanProg: DuelProgressUpdate = {
        stageLabel: String(rawProg.stageLabel || '').slice(0, 40),
        score: Number.isFinite(rawProg.score) ? rawProg.score : 0,
        finished: Boolean(rawProg.finished),
        won: typeof rawProg.won === 'boolean' ? rawProg.won : undefined,
        tieValue: typeof rawProg.tieValue === 'number' ? rawProg.tieValue : undefined,
        elapsedMs: typeof rawProg.elapsedMs === 'number' ? rawProg.elapsedMs : undefined,
        detailText: typeof rawProg.detailText === 'string' ? rawProg.detailText.slice(0, 80) : undefined,
        gaveUp: typeof rawProg.gaveUp === 'boolean' ? rawProg.gaveUp : undefined,
        solved: typeof rawProg.solved === 'boolean' ? rawProg.solved : undefined,
        attempts: typeof rawProg.attempts === 'number' ? rawProg.attempts : undefined,
        mistakes: typeof rawProg.mistakes === 'number' ? rawProg.mistakes : undefined,
        filledCells: typeof rawProg.filledCells === 'number' ? rawProg.filledCells : undefined,
        pangramCount: typeof rawProg.pangramCount === 'number' ? Math.max(0, Math.floor(rawProg.pangramCount)) : undefined,
        lastScoreAtMs: typeof rawProg.lastScoreAtMs === 'number' ? Math.max(0, Math.round(rawProg.lastScoreAtMs)) : undefined,
        foundWords:
          Boolean(rawProg.finished) && Array.isArray(rawProg.foundWords)
            ? rawProg.foundWords
                .filter((w): w is string => typeof w === 'string' && w.length >= 3 && w.length <= 20)
                .slice(0, 120)
            : undefined
      };

      if (playerId === duel.challengerId) {
        duel.challengerProgress = cleanProg;
      } else {
        duel.opponentProgress = cleanProg;
      }

      if (
        (duel.gameId === 'wordle' || duel.gameId === 'sudoku' || duel.gameId === 'connections') &&
        cleanProg.finished &&
        cleanProg.won &&
        !(duel.challengerProgress.finished && duel.opponentProgress.finished)
      ) {
        this.maybeStartLobbyDuelGrace(duel, playerId);
      }

      if (duel.challengerProgress.finished && duel.opponentProgress.finished) {
        this.clearLobbyDuelSyncTimers();
        const res = resolveDuelWinner(
          duel.gameId,
          duel.challengerId,
          duel.challengerProgress,
          duel.opponentId,
          duel.opponentProgress
        );
        duel.status = 'finished';
        duel.winnerId = res.winnerId;
        duel.winReason = res.reason;
        if (this.duelSyncRuntime) {
          this.duelSyncRuntime = { ...this.duelSyncRuntime, phase: 'finished' };
          duel.syncState = toDuelSyncSnapshot(this.duelSyncRuntime, Date.now());
        }
      }
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'duel:rematch') {
      const duel = this.room.activeDuel;
      if (!duel || duel.status !== 'finished') return;
      if (playerId !== duel.challengerId && playerId !== duel.opponentId && !isHost) return;
      this.clearDuelDisconnectTimer();
      const now = Date.now();
      duel.status = 'active';
      duel.matchSeed = generateMatchSeed();
      duel.startedAt = now;
      duel.challengerProgress = { stageLabel: 'جاري اللعب', score: 0, finished: false };
      duel.opponentProgress = { stageLabel: 'جاري اللعب', score: 0, finished: false };
      duel.winnerId = undefined;
      duel.winReason = undefined;
      this.initLobbyDuelSync(duel, now);
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'duel:close') {
      const duel = this.room.activeDuel;
      if (!duel) return;
      if (playerId !== duel.challengerId && playerId !== duel.opponentId && !isHost) return;
      this.clearDuelDisconnectTimer();
      this.clearLobbyDuelSyncTimers();
      this.duelSyncRuntime = null;
      if (duel.status === 'active' && !isHost) {
        this.forfeitLobbyDuelParticipant(playerId);
      } else {
        this.room.activeDuel = null;
      }
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'room:set_rounds') {
      if (!isHost || (this.room.status !== 'lobby' && this.room.status !== 'how_to_play')) return;
      const requestedMode = payload?.mode as RoundConfigMode | undefined;
      const connectedCount = this.getConnectedPlayers().length || this.room.players.length;

      let nextMode: RoundConfigMode;
      let nextRounds: number | null;

      if (requestedMode === 'UNLIMITED' || payload?.totalRounds === null) {
        nextMode = 'UNLIMITED';
        nextRounds = null;
      } else if (requestedMode === 'AUTO' && this.room.selectedGameId) {
        nextMode = 'AUTO';
        nextRounds = getSmartAutoRounds(this.room.selectedGameId, connectedCount, 'party');
      } else {
        nextMode = requestedMode === 'AUTO' ? 'AUTO' : 'CUSTOM';
        nextRounds = clampCustomRounds(payload?.totalRounds, 3);
      }

      if (this.room.status === 'lobby') {
        this.explicitLobbyRounds = nextRounds;
        this.room.lobbyTotalRounds = nextRounds;
      }
      this.room.roundConfigMode = nextMode;
      this.room.totalRounds = nextRounds;
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'room:set_photographer_mode') {
      if (!isHost || this.room.status !== 'lobby') return;
      const m = payload?.mode;
      if (m !== 'photos' && m !== 'stories' && m !== 'cocktail') return;
      this.room.photographerMode = m;
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'room:set_game_categories') {
      if (!isHost) return;
      if (this.room.status !== 'how_to_play' && this.room.status !== 'playing') return;
      const targetGameId = (payload?.gameId as GameId | undefined) ?? this.room.selectedGameId;
      if (
        targetGameId !== 'taboo' &&
        targetGameId !== 'time_bomb' &&
        targetGameId !== 'chess_clock' &&
        targetGameId !== 'convincing_lie'
      ) {
        return;
      }
      const rawCategories = Array.isArray(payload?.categories) ? payload.categories : [];
      const cleanCategories = Array.from(
        new Set(
          rawCategories
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((x) => x.trim().slice(0, 40))
        )
      ).slice(0, 20);
      this.room.selectedGameCategories = {
        ...(this.room.selectedGameCategories ?? {}),
        [targetGameId]: cleanCategories
      };
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'game:start') {
      if (!isHost) {
        cb?.({ ok: false, error: 'فقط منشئ الغرفة يمكنه بدء اللعبة' });
        return;
      }
      const meta = GAMES_META.find((g) => g.id === payload?.gameId);
      if (!meta) {
        cb?.({ ok: false, error: 'اللعبة غير موجودة' });
        return;
      }
      if (this.room.players.length < meta.minPlayers) {
        cb?.({ ok: false, error: `تحتاج هذه اللعبة إلى ${meta.minPlayers} لاعبين على الأقل` });
        return;
      }
      if (payload?.playedHistory) {
        this.room.playedHistory = sanitizePlayedHistory(payload.playedHistory);
      }
      if (!isPartyDatasetLoaded(meta.id)) {
        void preloadPartyGameData(meta.id);
      }

      this.clearTimer();
      for (const p of this.room.players) p.score = 0;

      const connectedCount = this.getConnectedPlayers().length || this.room.players.length;
      const requestedMode = payload?.roundMode as RoundConfigMode | undefined;
      if (requestedMode === 'UNLIMITED' || payload?.totalRounds === null) {
        this.room.roundConfigMode = 'UNLIMITED';
        this.room.totalRounds = null;
      } else if (requestedMode === 'CUSTOM') {
        this.room.roundConfigMode = 'CUSTOM';
        this.room.totalRounds = clampCustomRounds(payload?.totalRounds, 3);
      } else if (requestedMode === 'AUTO') {
        this.room.roundConfigMode = 'AUTO';
        this.room.totalRounds = getSmartAutoRounds(meta.id, connectedCount, 'party');
      } else if (meta.id === 'mind_reader' || meta.id === 'frequency') {
        this.room.roundConfigMode = 'AUTO';
        this.room.totalRounds = Math.max(meta.minPlayers, connectedCount);
      } else if (this.explicitLobbyRounds !== undefined) {
        this.room.roundConfigMode =
          this.explicitLobbyRounds === null ? 'UNLIMITED' : 'CUSTOM';
        this.room.totalRounds = this.explicitLobbyRounds;
      } else {
        this.room.roundConfigMode = 'AUTO';
        this.room.totalRounds = getSmartAutoRounds(meta.id, connectedCount, 'party');
      }

      this.clearDuelDisconnectTimer();
      this.room.activeDuel = null;
      this.room.selectedGameId = meta.id;
      this.room.currentRound = 1;
      this.room.status = 'how_to_play';
      this.room.readyPlayerIds = [];
      this.room.systemNotice = null;
      this.room.gameState = null;
      this.room.phaseEndsAt = null;
      this.room.phaseTotalSeconds = 0;
      this.touch();

      this.broadcastRoom();
      cb?.({ ok: true });
      return;
    }

    if (event === 'how_to_play:ready') {
      if (this.room.status !== 'how_to_play') return;
      if (!this.room.readyPlayerIds.includes(playerId)) {
        this.room.readyPlayerIds.push(playerId);
      }
      this.touch();
      if (!this.checkReadyGateComplete()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'how_to_play:skip') {
      if (!isHost || this.room.status !== 'how_to_play') return;
      this.startSelectedGameRound();
      return;
    }

    if (event === 'host:skip_phase') {
      if (!isHost) return;
      if (this.room.status === 'how_to_play') {
        this.startSelectedGameRound();
      } else if (this.room.status === 'playing' && this.room.gameState) {
        this.advancePhaseNow();
      }
      return;
    }

    if (event === 'host:end_discussion') {
      if (!isHost || this.room.status !== 'playing' || !gs) return;
      const isDiscussion =
        (gs.gameId === 'nosey' && gs.phase === 'interrogate') ||
        (gs.gameId === 'crime_scene' && gs.phase === 'interrogate_1') ||
        (gs.gameId === 'photographer' && gs.phase === 'reveal_discuss') ||
        (gs.gameId === 'al_hadhb_court' && gs.phase === 'pleading');
      if (!isDiscussion) return;
      this.advancePhaseNow();
      return;
    }

    if (event === 'host:toggle_pause_timer') {
      if (!isHost || this.room.status !== 'playing' || !gs) return;
      const now = Date.now();
      if (!this.room.timerPaused) {
        if (this.room.phaseEndsAt === null || !this.currentPhaseExpireCb) return;
        const remainingMs = Math.max(1000, this.room.phaseEndsAt - now);
        this.pausedRemainingMs = remainingMs;
        this.pausedExpireCb = this.currentPhaseExpireCb;
        this.clearTimer();
        this.room.phaseToken += 1;
        this.room.phaseEndsAt = null;
        this.room.timerPaused = true;
        this.room.pausedRemainingSeconds = Math.max(1, Math.ceil(remainingMs / 1000));
        this.room.systemNotice = '⏸️ تم إيقاف المؤقت مؤقتاً من الهوست';
        this.touch();
        this.broadcastRoom();
      } else {
        const remainingMs = this.pausedRemainingMs ?? 15000;
        const expireCb = this.pausedExpireCb;
        const prevTotal = this.room.phaseTotalSeconds;
        this.room.timerPaused = false;
        this.room.pausedRemainingSeconds = undefined;
        this.pausedRemainingMs = undefined;
        this.pausedExpireCb = undefined;
        if (expireCb) {
          const nextSec = Math.max(1, Math.ceil(remainingMs / 1000));
          this.schedulePhaseTimer(nextSec, expireCb, true);
          this.room.phaseTotalSeconds = Math.max(prevTotal, nextSec);
          this.room.phaseEndsAt = now + remainingMs;
          if (gs.gameId === 'time_bomb' && gs.phase === 'active') {
            gs.fuseEndsAt = this.room.phaseEndsAt;
          }
        }
        this.room.systemNotice = '▶️ تم استئناف المؤقت';
        this.touch();
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'host:adjust_timer') {
      if (!isHost || this.room.status !== 'playing' || !gs) return;
      const rawDelta = Math.round(Number(payload?.deltaSeconds) || 0);
      if (!rawDelta) return;
      const deltaSeconds = Math.max(-60, Math.min(60, rawDelta));
      const now = Date.now();

      if (this.room.timerPaused && this.pausedRemainingMs !== undefined) {
        this.pausedRemainingMs = Math.max(
          3000,
          Math.min(180000, this.pausedRemainingMs + deltaSeconds * 1000)
        );
        this.room.pausedRemainingSeconds = Math.max(1, Math.ceil(this.pausedRemainingMs / 1000));
        this.touch();
        this.broadcastRoom();
        return;
      }

      if (this.room.phaseEndsAt !== null && this.currentPhaseExpireCb) {
        const expireCb = this.currentPhaseExpireCb;
        const currentRemainingMs = Math.max(0, this.room.phaseEndsAt - now);
        const nextRemainingMs = Math.max(
          3000,
          Math.min(180000, currentRemainingMs + deltaSeconds * 1000)
        );
        const nextSec = Math.ceil(nextRemainingMs / 1000);
        const prevTotal = this.room.phaseTotalSeconds;
        this.schedulePhaseTimer(nextSec, expireCb, true);
        this.room.phaseTotalSeconds = Math.max(prevTotal, nextSec);
        this.room.phaseEndsAt = now + nextRemainingMs;

        if (gs.gameId === 'time_bomb' && gs.phase === 'active') {
          gs.fuseEndsAt = this.room.phaseEndsAt;
        } else if (gs.gameId === 'chess_clock' && gs.phase === 'duel') {
          gs.clocksMs[gs.activeTeam] = nextRemainingMs;
          gs.turnStartedAt = now;
        }

        this.touch();
        for (const p of this.getConnectedPlayers()) {
          this.transport.sendToPlayer(p.id, 'timer:adjusted', {
            type: 'TIMER_ADJUSTED',
            deltaSeconds,
            newPhaseEndsAt: this.room.phaseEndsAt
          });
        }
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'host:kick_player') {
      if (!isHost) return;
      const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
      if (!targetId || targetId === this.room.hostId) return;
      const target = this.room.players.find((p) => p.id === targetId);
      if (!target) return;

      const heldCriticalRole = this.isCriticalRoleHolder(target.id);

      this.transport.sendToPlayer(target.id, 'room:kicked', {
        message: 'تم إخراجك من الغرفة من قبل الهوست'
      });
      this.transport.onKickPeer?.(target.peerId);

      // Call midgame removal BEFORE removing player name if safe_crack needs name
      const preRemovalName = target.name;
      if (this.room.status === 'playing' && gs?.gameId === 'safe_crack' && gs.phase === 'race') {
        const team = gs.teams[targetId];
        if (team) {
          const clueMap = team === 'red' ? gs.redCluesByPlayer : gs.blueCluesByPlayer;
          const remaining = this.getConnectedPlayers()
            .filter((p) => p.id !== targetId && gs.teams[p.id] === team)
            .map((p) => p.id);
          if (remaining.length > 0 && redistributeSafeCrackClues(clueMap, targetId, preRemovalName, remaining)) {
            gs.turnNotice = `تم إعادة توزيع شروط (${preRemovalName}) على زملائه تلقائياً!`;
          }
        }
      }

      if (this.room.activeDuel && (this.room.activeDuel.challengerId === targetId || this.room.activeDuel.opponentId === targetId)) {
        this.forfeitLobbyDuelParticipant(targetId);
      }
      this.room.players = this.room.players.filter((p) => p.id !== targetId);
      this.room.readyPlayerIds = this.room.readyPlayerIds.filter((id) => id !== targetId);
      this.touch();

      const meta = GAMES_META.find((g) => g.id === this.room.selectedGameId);

      if (this.room.status === 'how_to_play') {
        if (meta && this.room.players.length < meta.minPlayers) {
          this.room.systemNotice = 'قل عدد اللاعبين عن الحد الأدنى، تم العودة للوبي.';
          this.returnToLobby(true);
          return;
        }
        if (!this.checkReadyGateComplete()) {
          this.broadcastRoom();
        }
        return;
      }

      if (this.room.status === 'playing' && gs) {
        if (meta && this.room.players.length < meta.minPlayers) {
          this.room.systemNotice = 'قل عدد اللاعبين عن الحد الأدنى، تم العودة للوبي.';
          this.returnToLobby(true);
          return;
        }

        if (gs.gameId === 'photographer') {
          if (gs.phase === 'upload') {
            delete gs.uploadedPhotos[targetId];
            delete gs.uploadedStories[targetId];
            this.room.systemNotice = 'تم استبعاد اللاعب، جاري متابعة الجولة...';
            if (!this.checkAutoAdvance()) {
              this.broadcastRoom();
            }
            return;
          }
          const beforeQueue = gs.itemQueue;
          const head = beforeQueue.slice(0, gs.currentPhotoIndex + 1);
          const futureFiltered = beforeQueue
            .slice(gs.currentPhotoIndex + 1)
            .filter((item) => item.ownerId !== targetId);
          gs.itemQueue = [...head, ...futureFiltered];
          delete gs.votes[targetId];

          const currentItem = gs.itemQueue[gs.currentPhotoIndex];
          if (currentItem && currentItem.ownerId === targetId && gs.phase !== 'round_result') {
            this.room.systemNotice = 'تم استبعاد اللاعب، جاري متابعة الجولة...';
            if (gs.currentPhotoIndex + 1 < gs.itemQueue.length) {
              this.room.totalRounds = gs.itemQueue.length;
              gs.currentPhotoIndex += 1;
              this.room.currentRound = gs.currentPhotoIndex + 1;
              gs.votes = {};
              gs.roundResult = undefined;
              this.beginPhotographerReveal(true, true);
            } else {
              this.room.totalRounds = Math.max(1, this.room.currentRound);
              this.nextRoundOrPodium(true);
            }
            return;
          }

          this.room.totalRounds = Math.max(this.room.currentRound, gs.itemQueue.length);
          this.room.systemNotice = 'تم استبعاد اللاعب، جاري متابعة الجولة...';
          if (!this.checkAutoAdvance()) {
            this.broadcastRoom();
          }
          return;
        }

        if (this.handleMidGameParticipantRemoved(targetId, true)) {
          return;
        }

        if (heldCriticalRole) {
          this.handleCriticalRoleDeparture(true);
          return;
        }
        this.room.systemNotice = 'تم استبعاد اللاعب، جاري متابعة الجولة...';
        if (!this.checkAutoAdvance()) {
          this.broadcastRoom();
        }
        return;
      }

      this.broadcastRoom();
      return;
    }

    if (event === 'host:end_game' || event === 'podium:return_lobby') {
      if (!isHost) return;
      this.returnToLobby();
      return;
    }

    if (event === 'host:finish_to_podium') {
      if (!isHost) return;
      if (this.room.status !== 'playing' && this.room.status !== 'how_to_play') return;
      this.finishGameToPodium();
      return;
    }

    if (event === 'host:reset_role_rotation') {
      if (!isHost) return;
      const targetGameId = typeof payload?.gameId === 'string' ? payload.gameId : undefined;
      this.room.roleRotation = resetRoleRotation(
        this.room.code,
        this.getRoleRotationStore(),
        targetGameId
      );
      this.room.systemNotice = '🔄 تم تصفير دور الأدوار وبدء دورة جديدة من البداية.';
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'session:toggle_cup') {
      if (!isHost) return;
      const next = typeof payload?.enabled === 'boolean' ? payload.enabled : !(this.room.sessionCupEnabled ?? true);
      this.room.sessionCupEnabled = next;
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'session:reset_cup') {
      if (!isHost) return;
      this.room.sessionCupGamesPlayed = 0;
      this.room.sessionCupTotals = {};
      this.room.sessionCupWinCounts = {};
      this.room.sessionCupGameHistory = [];
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'host:confirm_reclaim_seat') {
      if (!isHost) return;
      const tempPlayerId = typeof payload?.tempPlayerId === 'string' ? payload.tempPlayerId : '';
      const accept = Boolean(payload?.accept);
      const reclaims = this.room.pendingSeatReclaims ?? [];
      const req = reclaims.find((r) => r.tempPlayerId === tempPlayerId);
      if (!req) return;

      this.room.pendingSeatReclaims = reclaims.filter((r) => r.tempPlayerId !== tempPlayerId);
      if (!accept) {
        this.touch();
        this.broadcastRoom();
        return;
      }

      const tempPlayer = this.room.players.find((p) => p.id === req.tempPlayerId);
      const targetPlayer = this.room.players.find((p) => p.id === req.targetPlayerId);
      if (!tempPlayer || !targetPlayer) {
        this.touch();
        this.broadcastRoom();
        return;
      }

      targetPlayer.peerId = tempPlayer.peerId;
      targetPlayer.connected = true;
      targetPlayer.connectionState = 'ONLINE';
      targetPlayer.awaySince = null;

      this.room.players = this.room.players.filter((p) => p.id !== tempPlayer.id);
      this.room.readyPlayerIds = this.room.readyPlayerIds.filter((id) => id !== tempPlayer.id);
      if (this.duelDisconnectedPlayerId === targetPlayer.id) {
        this.clearDuelDisconnectTimer();
      }

      this.touch();
      const restoredSnap = this.buildSnapshot(targetPlayer.id);
      this.transport.sendToPlayer(targetPlayer.id, 'host:seat_reclaimed', {
        type: 'SEAT_RECLAIMED',
        newPlayerId: targetPlayer.id,
        snapshot: restoredSnap
      });
      this.broadcastRoom();
      return;
    }

    if (event === 'host:skip_away_step') {
      if (!isHost) return;
      const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
      const awayList = this.room.players.filter(
        (p) => (p.connectionState === 'AWAY' || !p.connected) && (!targetId || p.id === targetId)
      );
      if (this.room.status === 'how_to_play') {
        for (const p of awayList) {
          if (!this.room.readyPlayerIds.includes(p.id)) {
            this.room.readyPlayerIds.push(p.id);
          }
        }
        this.touch();
        if (!this.checkReadyGateComplete()) {
          this.broadcastRoom();
        }
        return;
      }
      if (this.room.status !== 'playing' || !gs) return;

      for (const p of awayList) {
        this.phaseSkippedPlayerIds.add(p.id);
      }

      // Handle solo-blocking AWAY roles gracefully so game never locks
      if (
        (gs.gameId === 'frequency' && gs.phase === 'clue' && this.phaseSkippedPlayerIds.has(gs.transmitterId)) ||
        (gs.gameId === 'mind_reader' && gs.phase === 'star_pick' && this.phaseSkippedPlayerIds.has(gs.starId)) ||
        (gs.gameId === 'crime_scene' && (gs.phase === 'clue_1' || gs.phase === 'clue_2') && this.phaseSkippedPlayerIds.has(gs.eyewitnessId))
      ) {
        this.advancePhaseNow();
        return;
      }

      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'host:share_safe_clues') {
      if (!isHost || !gs || gs.gameId !== 'safe_crack' || gs.phase !== 'race') return;
      const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
      if (!targetId) return;
      const target = this.room.players.find((p) => p.id === targetId);
      const team = gs.teams[targetId];
      if (!team) return;
      const clueMap = team === 'red' ? gs.redCluesByPlayer : gs.blueCluesByPlayer;
      const remaining = this.getConnectedPlayers()
        .filter((p) => p.id !== targetId && gs.teams[p.id] === team && p.connectionState !== 'AWAY')
        .map((p) => p.id);
      if (remaining.length > 0 && redistributeSafeCrackClues(clueMap, targetId, target?.name ?? 'زميلك', remaining)) {
        gs.turnNotice = `تمت مشاركة شروط (${target?.name ?? 'اللاعب'}) مع فريقه لمتابعة كسر الخزنة!`;
        this.touch();
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'host:reassign_active_role') {
      if (!isHost || this.room.status !== 'playing' || !gs) return;
      const onlineIds = getOnlinePlayerIds(this.room.players);
      if (onlineIds.length === 0) return;

      if (gs.gameId === 'taboo' && gs.phase === 'turn') {
        const teamPlayers = this.room.players.filter((p) => gs.teams[p.id] === gs.activeTeam);
        const candidates = teamPlayers.filter((p) => p.id !== gs.describerId);
        if (candidates.length === 0 && onlineIds.filter((id) => id !== gs.describerId).length === 0) {
          this.finishTabooTurn();
          return;
        }
        gs.describerId = this.drawRoomRole(
          'taboo',
          `describer_${gs.activeTeam}`,
          teamPlayers.length > 1 ? teamPlayers : this.room.players,
          [gs.describerId]
        );
        gs.lastActionNotice = 'تم تمرير دور المتحدث للاعب متصل';
        this.touch();
        this.broadcastRoom();
        return;
      }

      if (gs.gameId === 'chess_clock' && gs.phase === 'duel') {
        const teamPlayers = this.room.players.filter((p) => gs.teams[p.id] === gs.activeTeam);
        const others = getOnlinePlayerIds(teamPlayers).filter((id) => id !== gs.activeSpeakerId);
        if (others.length === 0) return;
        gs.activeSpeakerId = this.drawRoomRole(
          'chess_clock',
          `speaker_${gs.activeTeam}`,
          teamPlayers,
          [gs.activeSpeakerId]
        );
        gs.lastActionNotice = 'تم تعيين متحدث متصل لمتابعة ساعة الشطرنج';
        this.touch();
        this.broadcastRoom();
        return;
      }

      if (gs.gameId === 'codenames' && gs.phase !== 'round_result') {
        const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
        if (targetId === gs.redSpymasterId) {
          const redPlayers = this.room.players.filter((p) => gs.teams[p.id] === 'red');
          if (getOnlinePlayerIds(redPlayers).some((id) => id !== gs.redSpymasterId)) {
            gs.redSpymasterId = this.drawRoomRole('codenames', 'spymaster_red', redPlayers, [
              gs.redSpymasterId
            ]);
            gs.turnNotice = 'تم تعيين قائد متصل للفريق الأحمر';
          }
        } else if (targetId === gs.blueSpymasterId) {
          const bluePlayers = this.room.players.filter((p) => gs.teams[p.id] === 'blue');
          if (getOnlinePlayerIds(bluePlayers).some((id) => id !== gs.blueSpymasterId)) {
            gs.blueSpymasterId = this.drawRoomRole('codenames', 'spymaster_blue', bluePlayers, [
              gs.blueSpymasterId
            ]);
            gs.turnNotice = 'تم تعيين قائد متصل للفريق الأزرق';
          }
        }
        this.touch();
        this.broadcastRoom();
        return;
      }

      if (gs.gameId === 'time_bomb' && gs.phase === 'active') {
        const others = onlineIds.filter((id) => id !== gs.bombHolderId);
        if (others.length > 0) {
          gs.bombHolderId = this.drawRoomRole('time_bomb', 'holder_recovery', this.room.players, [
            gs.bombHolderId
          ]);
          gs.vetoWindowEndsAt = 0;
          gs.vetoVoterIds = [];
          gs.vetoAlert = '💣 تم تمرير القنبلة للاعب متصل!';
          this.touch();
          this.broadcastRoom();
        }
        return;
      }

      if (gs.gameId === 'frequency' && gs.phase === 'clue') {
        const others = onlineIds.filter((id) => id !== gs.transmitterId);
        if (others.length > 0) {
          gs.transmitterId = this.drawRoomRole('frequency', 'transmitter', this.room.players, [
            gs.transmitterId
          ]);
          this.touch();
          this.broadcastRoom();
        }
        return;
      }

      if (gs.gameId === 'mind_reader' && gs.phase === 'star_pick') {
        const others = onlineIds.filter((id) => id !== gs.starId);
        if (others.length > 0) {
          gs.starId = this.drawRoomRole('mind_reader', 'star', this.room.players, [gs.starId]);
          this.touch();
          this.broadcastRoom();
        }
      }
      return;
    }

    // === PHOTOGRAPHER ===
    if (event === 'photographer:set_required_photos') {
      if (!isHost || this.room.status !== 'playing' || !gs || gs.gameId !== 'photographer' || gs.phase !== 'upload') return;
      gs.requiredPhotos = Number(payload?.requiredPhotos) === 2 ? 2 : 1;
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'host:start_photos_now') {
      if (!isHost || this.room.status !== 'playing' || !gs || gs.gameId !== 'photographer' || gs.phase !== 'upload') return;
      const hasAnyItem =
        Object.values(gs.uploadedPhotos).some((arr) => arr.length > 0) ||
        Object.values(gs.uploadedStories).some((arr) => arr.length > 0);
      if (!hasAnyItem) return;
      this.beginPhotographerReveal();
      return;
    }

    if (event === 'photographer:upload') {
      if (this.room.status !== 'playing' || !gs || gs.gameId !== 'photographer' || gs.phase !== 'upload') return;
      if (gs.mode === 'stories') {
        cb?.({ ok: false, error: 'هذا الوضع مخصص للسواليف المكتوبة فقط' });
        return;
      }
      const dataUrl = typeof payload?.dataUrl === 'string' ? payload.dataUrl : '';
      if (!dataUrl.startsWith('data:image/jpeg;base64,') || dataUrl.length > 180_000) {
        cb?.({ ok: false, error: 'حجم الصورة كبير جداً أو الصيغة غير مدعومة' });
        return;
      }
      const maxPhotos = gs.mode === 'cocktail' ? 1 : gs.requiredPhotos;
      const existing = gs.uploadedPhotos[playerId] ?? [];
      if (existing.length >= maxPhotos) {
        cb?.({ ok: false, error: 'رفعت الحد المطلوب من الصور' });
        return;
      }
      existing.push(dataUrl);
      gs.uploadedPhotos[playerId] = existing;
      this.touch();
      cb?.({ ok: true });
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'photographer:submit_story') {
      if (this.room.status !== 'playing' || !gs || gs.gameId !== 'photographer' || gs.phase !== 'upload') return;
      if (gs.mode === 'photos') {
        cb?.({ ok: false, error: 'هذا الوضع مخصص للصور فقط' });
        return;
      }
      const story = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 240) : '';
      if (story.length < 4) {
        cb?.({ ok: false, error: 'اكتب سالفة أو موقف واضح من ٤ أحرف على الأقل' });
        return;
      }
      const maxStories = gs.mode === 'cocktail' ? 1 : gs.requiredPhotos;
      const existing = gs.uploadedStories[playerId] ?? [];
      if (existing.length >= maxStories) {
        cb?.({ ok: false, error: 'أرسلت الحد المطلوب من السواليف' });
        return;
      }
      if (existing.some((s) => normalizeArabicText(s) === normalizeArabicText(story))) {
        cb?.({ ok: false, error: 'سبق وأرسلت نفس السالفة!' });
        return;
      }
      existing.push(story);
      gs.uploadedStories[playerId] = existing;
      this.touch();
      cb?.({ ok: true });
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'photographer:vote') {
      if (!gs || gs.gameId !== 'photographer' || gs.phase !== 'vote') return;
      const targetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
      if (!targetId || targetId === playerId || !this.room.players.some((p) => p.id === targetId)) return;
      gs.votes[playerId] = targetId;
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    // === NOSEY ===
    if (event === 'nosey:submit_number') {
      if (!gs || gs.gameId !== 'nosey' || gs.phase !== 'input') return;
      const num = parseNormalizedNumber(payload?.value as string | number);
      if (num === null || num < -100000 || num > 1000000) {
        cb?.({ ok: false, error: 'الرجاء إدخال رقم صحيح' });
        return;
      }
      gs.numbers[playerId] = Math.round(num * 10) / 10;
      cb?.({ ok: true });
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'nosey:vote') {
      if (!gs || gs.gameId !== 'nosey' || gs.phase !== 'vote') return;
      if (gs.outsiderIds.includes(playerId)) return;
      const requiredCount = gs.outsiderIds.length;
      const rawList = Array.isArray(payload?.targetIds)
        ? (payload.targetIds as unknown[]).filter((x): x is string => typeof x === 'string')
        : typeof payload?.targetId === 'string'
          ? [payload.targetId]
          : [];
      const distinct = Array.from(new Set(rawList)).filter(
        (id) => id !== playerId && this.room.players.some((p) => p.id === id)
      );
      if (distinct.length !== requiredCount) {
        cb?.({ ok: false, error: `اختر ${requiredCount} لاعبين بالضبط` });
        return;
      }
      gs.votes[playerId] = distinct;
      cb?.({ ok: true });
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    // === CONVINCING LIE ===
    if (event === 'lie:submit') {
      if (!gs || gs.gameId !== 'convincing_lie' || gs.phase !== 'bluff') return;
      const rawText = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 80) : '';
      const cleaned = cleanBluffFormatting(rawText);
      if (!cleaned) {
        cb?.({ ok: false, error: 'اكتب كذبة مقنعة أولاً' });
        return;
      }
      if (isTruthMatch(cleaned, gs.realAnswer)) {
        cb?.({ ok: false, error: 'جبت الإجابة الصح! اكتب كذبة عشان تخدعهم' });
        return;
      }
      if (isDuplicateLie(cleaned, gs.lies, playerId)) {
        cb?.({ ok: false, error: 'تم استخدام هذه الإجابة، اكتب كذبة مختلفة!' });
        return;
      }
      gs.lies[playerId] = cleaned;
      this.touch();
      cb?.({ ok: true });
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'lie:vote') {
      if (!gs || gs.gameId !== 'convincing_lie' || gs.phase !== 'vote') return;
      const entry = gs.shuffledEntries.find((e) => e.id === payload?.choiceId);
      if (!entry || entry.authorId === playerId) return;
      gs.votes[playerId] = entry.id;
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'lie:funny_vote') {
      if (!gs || gs.gameId !== 'convincing_lie' || gs.phase !== 'round_result' || !gs.roundResult) return;
      const entry = gs.shuffledEntries.find((e) => e.id === payload?.choiceId);
      if (!entry || entry.isTruth || entry.authorId === playerId) return;

      gs.funnyVotes[playerId] = entry.id;
      const funnyScored = scoreConvincingLieFunniest({
        entries: gs.shuffledEntries,
        funnyVotes: gs.funnyVotes
      });

      for (const p of this.room.players) {
        const prevBonus = gs.funnyBonusApplied[p.id] ?? 0;
        const nextBonus = funnyScored.bonusByPlayer[p.id] ?? 0;
        const delta = nextBonus - prevBonus;
        if (delta !== 0) {
          p.score += delta;
          gs.roundResult.pointsEarned[p.id] = (gs.roundResult.pointsEarned[p.id] ?? 0) + delta;
          gs.funnyBonusApplied[p.id] = nextBonus;
        }
      }

      const funniestSet = new Set(funnyScored.funniestEntryIds);
      gs.roundResult.entries = gs.roundResult.entries.map((e) => ({
        ...e,
        funnyVotes: funnyScored.funnyCounts[e.id] ?? 0,
        isFunniest: funniestSet.has(e.id)
      }));

      this.touch();
      this.broadcastRoom();
      return;
    }

    // === FREQUENCY ===
    if (event === 'frequency:submit_clue') {
      if (!gs || gs.gameId !== 'frequency' || gs.phase !== 'clue') return;
      if (playerId !== gs.transmitterId) return;
      const clue = typeof payload?.clue === 'string' ? payload.clue.trim().slice(0, 60) : '';
      if (!clue) return;
      gs.clue = clue;
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'frequency:submit_guess') {
      if (!gs || gs.gameId !== 'frequency' || gs.phase !== 'guess') return;
      if (playerId === gs.transmitterId) return;
      const parsed = parseNormalizedNumber(payload?.value as string | number);
      const val = Math.max(0, Math.min(100, Math.round(parsed ?? 0)));
      gs.guesses[playerId] = val;
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    // === CRIME SCENE ===
    if (event === 'crime:murderer_choose') {
      if (!gs || gs.gameId !== 'crime_scene' || gs.phase !== 'night') return;
      if (playerId !== gs.murdererId) return;
      const tool = typeof payload?.tool === 'string' ? payload.tool : '';
      const evidence = typeof payload?.evidence === 'string' ? payload.evidence : '';
      if (!gs.murdererToolOptions.includes(tool) || !gs.murdererEvidenceOptions.includes(evidence)) {
        cb?.({ ok: false, error: 'اختر أداة وأثراً صحيحين من خياراتك' });
        return;
      }
      gs.trueCrimeTool = tool;
      const murdererProfile = gs.profiles.find((p) => p.playerId === gs.murdererId);
      if (murdererProfile) {
        murdererProfile.tool = tool;
        murdererProfile.evidence = evidence;
      }
      gs.murdererConfirmedCrime = true;
      if (!gs.readyNightIds.includes(playerId)) {
        gs.readyNightIds.push(playerId);
      }
      this.touch();
      cb?.({ ok: true });
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'crime:ready_night') {
      if (!gs || gs.gameId !== 'crime_scene' || gs.phase !== 'night') return;
      if (playerId === gs.murdererId) {
        gs.murdererConfirmedCrime = true;
      }
      if (!gs.readyNightIds.includes(playerId)) {
        gs.readyNightIds.push(playerId);
      }
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'crime:eyewitness_clue') {
      if (!gs || gs.gameId !== 'crime_scene' || playerId !== gs.eyewitnessId) return;
      const tile = typeof payload?.tile === 'string' ? payload.tile : '';
      if (!gs.forensicTiles.includes(tile) || gs.selectedClues.includes(tile)) return;

      if (gs.phase === 'clue_1' && gs.selectedClues.length < 2) {
        gs.selectedClues.push(tile);
        this.touch();
        if (!this.checkAutoAdvance()) {
          this.broadcastRoom();
        }
      } else if (gs.phase === 'clue_2' && gs.selectedClues.length < 3) {
        gs.selectedClues.push(tile);
        this.touch();
        if (!this.checkAutoAdvance()) {
          this.broadcastRoom();
        }
      }
      return;
    }

    if (event === 'crime:dual_vote') {
      if (!gs || gs.gameId !== 'crime_scene' || gs.phase !== 'dual_vote') return;
      if (playerId === gs.murdererId || playerId === gs.eyewitnessId) return;
      const profile = gs.profiles.find((pr) => pr.playerId === payload?.suspectId);
      if (!profile || profile.tool !== payload?.tool) return;
      gs.votes[playerId] = { suspectId: profile.playerId, tool: profile.tool };
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    // === AL-HADHB COURT ===
    if (event === 'court:submit_brief') {
      if (!gs || gs.gameId !== 'al_hadhb_court' || gs.phase !== 'indictment') return;
      const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 260) : '';
      if (text.length < 4) {
        cb?.({ ok: false, error: 'الرجاء كتابة نص واضح من ٤ أحرف على الأقل' });
        return;
      }
      const role = this.getCourtRole(gs, playerId);
      const entry: CourtBriefEntry = {
        playerId,
        playerName: player.name,
        role,
        text,
        submittedAt: Date.now()
      };
      gs.briefs[playerId] = entry;
      if (role === 'judge') {
        gs.judgeQuestion = text;
      }
      this.touch();
      cb?.({ ok: true });
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'court:present_exhibit') {
      if (!gs || gs.gameId !== 'al_hadhb_court' || gs.phase !== 'pleading') return;
      const role = this.getCourtRole(gs, playerId);
      if (role !== 'prosecution' && role !== 'defense') return;
      const exhibitId = typeof payload?.exhibitId === 'string' ? payload.exhibitId : '';
      const pool = role === 'prosecution' ? gs.prosecutionExhibits : gs.defenseExhibits;
      const exhibit = pool.find((ex) => ex.id === exhibitId);
      if (!exhibit || exhibit.presentedAt) return;

      exhibit.presentedById = playerId;
      exhibit.presentedByName = player.name;
      exhibit.presentedAt = Date.now();
      gs.presentedExhibits.unshift({ ...exhibit });
      gs.timelineEvents = [
        {
          id: genId(),
          kind: 'exhibit' as const,
          side: exhibit.side,
          actorName: player.name,
          text: exhibit.text,
          at: exhibit.presentedAt
        },
        ...(gs.timelineEvents ?? [])
      ].slice(0, 40);
      this.touch();
      for (const p of this.getConnectedPlayers()) {
        this.transport.sendToPlayer(p.id, 'court:evidence_bomb', {
          id: exhibit.id,
          authorId: playerId,
          authorName: player.name,
          side: exhibit.side,
          text: exhibit.text,
          thrownAt: exhibit.presentedAt
        });
      }
      this.broadcastRoom();
      return;
    }

    if (event === 'court:objection') {
      if (!gs || gs.gameId !== 'al_hadhb_court' || gs.phase !== 'pleading') return;
      const role = this.getCourtRole(gs, playerId);
      if (role !== 'prosecution' && role !== 'defense') return;
      const now = Date.now();
      const prevAt = gs.lastObjectionAtByPlayer[playerId] ?? 0;
      if (now - prevAt < 4000) {
        cb?.({ ok: false, error: 'انتظر ٤ ثوانٍ قبل إرسال اعتراض نظامي جديد' });
        return;
      }
      gs.lastObjectionAtByPlayer[playerId] = now;
      const banner: CourtObjectionBanner = {
        id: genId(),
        side: role,
        authorName: player.name,
        createdAt: now
      };
      gs.lastObjection = banner;
      gs.timelineEvents = [
        {
          id: banner.id,
          kind: 'objection' as const,
          side: role,
          actorName: player.name,
          text: role === 'prosecution' ? 'اعترض الادعاء العام على السير الإجرائي' : 'اعترض فريق الدفاع وطلب تثبيت الملاحظة',
          at: now
        },
        ...(gs.timelineEvents ?? [])
      ].slice(0, 40);
      this.touch();
      cb?.({ ok: true });
      for (const p of this.getConnectedPlayers()) {
        this.transport.sendToPlayer(p.id, 'court:objection', banner);
      }
      this.broadcastRoom();
      return;
    }

    if (event === 'court:gavel') {
      if (!gs || gs.gameId !== 'al_hadhb_court' || gs.phase === 'round_result') return;
      if (playerId !== gs.judgeId) return;
      const now = Date.now();
      gs.timelineEvents = [
        {
          id: genId(),
          kind: 'gavel' as const,
          side: 'judge' as const,
          actorName: player.name,
          text: 'طرق القاضي مطرقة النظام لضبط الجلسة',
          at: now
        },
        ...(gs.timelineEvents ?? [])
      ].slice(0, 40);
      this.touch();
      for (const p of this.getConnectedPlayers()) {
        this.transport.sendToPlayer(p.id, 'court:gavel', { judgeName: player.name });
      }
      this.broadcastRoom();
      return;
    }

    if (event === 'court:spotlight_question') {
      if (!gs || gs.gameId !== 'al_hadhb_court' || gs.phase !== 'pleading') return;
      if (playerId !== gs.judgeId) return;
      if (!gs.judgeQuestion) {
        gs.judgeQuestion = 'ما هو المستند القطعي الذي يثبت حق موكلكم في هذه الواقعة؟';
      }
      gs.judgeQuestionSpotlighted = true;
      gs.timelineEvents = [
        {
          id: genId(),
          kind: 'spotlight' as const,
          side: 'judge' as const,
          actorName: player.name,
          text: gs.judgeQuestion,
          at: Date.now()
        },
        ...(gs.timelineEvents ?? [])
      ].slice(0, 40);
      this.touch();
      for (const p of this.getConnectedPlayers()) {
        this.transport.sendToPlayer(p.id, 'court:spotlight', {
          judgeName: player.name,
          question: gs.judgeQuestion
        });
      }
      this.broadcastRoom();
      return;
    }

    if (event === 'court:cast_verdict') {
      if (!gs || gs.gameId !== 'al_hadhb_court' || gs.phase !== 'verdict') return;
      const role = this.getCourtRole(gs, playerId);
      if (role !== 'judge' && role !== 'juror') return;
      const judgment = payload?.judgment;
      if (judgment !== 'prosecution' && judgment !== 'defense') {
        cb?.({ ok: false, error: 'اختر الحكم أولاً' });
        return;
      }
      const bestAdvocateId =
        typeof payload?.bestAdvocateId === 'string' ? payload.bestAdvocateId : '';
      const validAdvocate =
        gs.prosecutionIds.includes(bestAdvocateId) || gs.defenseIds.includes(bestAdvocateId);
      if (!validAdvocate) {
        cb?.({ ok: false, error: 'اختر الفائز بوسام أفضل مرافعة من الفريقين' });
        return;
      }
      gs.verdicts[playerId] = { judgment, bestAdvocateId };
      this.touch();
      cb?.({ ok: true });
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    // === TABOO ===
    if (event === 'taboo:shuffle_teams') {
      if (!isHost || !gs || gs.gameId !== 'taboo' || gs.phase !== 'setup') return;
      const activeIds = this.getConnectedPlayers().map((p) => p.id);
      gs.teams = balanceTabooTeams(activeIds);
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'taboo:swap_team') {
      if (!isHost || !gs || gs.gameId !== 'taboo' || gs.phase !== 'setup') return;
      const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
      if (!gs.teams[targetId]) return;
      const nextTeam: TabooTeam = gs.teams[targetId] === 'falcons' ? 'wolves' : 'falcons';
      const activeIds = this.getConnectedPlayers().map((p) => p.id);
      const currentTeamCount = activeIds.filter((id) => gs.teams[id] === gs.teams[targetId]).length;
      if (currentTeamCount <= 2) {
        cb?.({ ok: false, error: 'يجب أن يضم كل فريق لاعبين اثنين على الأقل' });
        return;
      }
      gs.teams[targetId] = nextTeam;
      cb?.({ ok: true });
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'taboo:start_round') {
      if (!isHost || !gs || gs.gameId !== 'taboo' || gs.phase !== 'setup') return;
      this.beginTabooTurn('falcons');
      return;
    }

    if (event === 'taboo:correct') {
      if (!gs || gs.gameId !== 'taboo' || gs.phase !== 'turn') return;
      if (playerId !== gs.describerId) return;
      gs.turnPoints += 1;
      gs.correctCount += 1;
      gs.teamScores[gs.activeTeam] += 1;
      gs.lastActionNotice = '✅ كلمة صحيحة! +١ نقطة';
      this.drawNextTabooCard(gs);
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'taboo:skip') {
      if (!gs || gs.gameId !== 'taboo' || gs.phase !== 'turn') return;
      if (playerId !== gs.describerId) return;
      if (gs.skipsUsed >= gs.maxSkips) return;
      gs.skipsUsed += 1;
      gs.lastActionNotice = `⏭️ تخطي (${gs.skipsUsed}/${gs.maxSkips})`;
      this.drawNextTabooCard(gs);
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'taboo:buzz') {
      if (!gs || gs.gameId !== 'taboo' || gs.phase !== 'turn') return;
      const callerTeam = gs.teams[playerId];
      if (!callerTeam || callerTeam === gs.activeTeam) return;
      const now = Date.now();
      if (now < gs.buzzerLockedUntil) {
        cb?.({ ok: false, error: 'الزمارة في فترة تهدئة لحظية' });
        return;
      }
      gs.buzzerLockedUntil = now + 1500;
      gs.turnPoints -= 1;
      gs.buzzCount += 1;
      gs.teamScores[gs.activeTeam] -= 1;
      gs.lastActionNotice = '🚨 زمارة مخالفة! -١ نقطة';
      this.drawNextTabooCard(gs);
      cb?.({ ok: true });
      this.touch();
      this.broadcastRoom();
      return;
    }

    // === TIME BOMB (SYNCHRONIZED COUNTDOWN + TYPED DEDUP) ===
    if (event === 'bomb:submit_answer') {
      if (!gs || gs.gameId !== 'time_bomb' || gs.phase !== 'active') return;
      if (playerId !== gs.bombHolderId) {
        cb?.({ ok: false, error: 'القنبلة ليست في يدك الآن' });
        return;
      }
      const rawAnswer = typeof payload?.answer === 'string' ? payload.answer.trim().slice(0, 60) : '';
      if (rawAnswer.length < 2) {
        cb?.({ ok: false, error: 'مرفوضة: أقل من حرفين، اكتب كلمة واضحة!' });
        return;
      }
      if (isTimeBombDuplicateAnswer(rawAnswer, gs.previousAnswers)) {
        cb?.({ ok: false, error: 'مرفوضة: مكررة — سبق ذكرها أو تشابه إجابة سابقة!' });
        return;
      }

      const connected = this.getConnectedPlayers();
      const others = connected.filter((p) => p.id !== playerId);
      if (others.length === 0) return;

      let nextTargetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
      if (!nextTargetId || !others.some((p) => p.id === nextTargetId)) {
        const myIdx = connected.findIndex((p) => p.id === playerId);
        nextTargetId = connected[(myIdx + 1) % connected.length].id;
      }

      const now = Date.now();
      gs.previousAnswers.push({ playerId, playerName: player.name, answer: rawAnswer });
      gs.lastAnswerText = rawAnswer;
      gs.lastPasserId = playerId;
      gs.bombHolderId = nextTargetId;
      gs.passCount += 1;
      gs.vetoWindowEndsAt = now + 2500;
      gs.vetoVoterIds = [];
      gs.vetoAlert = undefined;
      cb?.({ ok: true });
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'bomb:veto') {
      if (!gs || gs.gameId !== 'time_bomb' || gs.phase !== 'active') return;
      const now = Date.now();
      if (!gs.lastPasserId || now > gs.vetoWindowEndsAt) return;
      if (playerId === gs.lastPasserId) return;
      if (!gs.vetoVoterIds.includes(playerId)) {
        gs.vetoVoterIds.push(playerId);
      }
      const threshold = getTimeBombVetoThreshold(this.getConnectedPlayers().length);
      if (gs.vetoVoterIds.length >= threshold) {
        if (gs.previousAnswers.length > 0 && gs.previousAnswers[gs.previousAnswers.length - 1].playerId === gs.lastPasserId) {
          gs.previousAnswers.pop();
        }
        gs.bombHolderId = gs.lastPasserId;
        gs.lastPasserId = undefined;
        gs.lastAnswerText = undefined;
        gs.vetoWindowEndsAt = 0;
        gs.vetoVoterIds = [];
        gs.vetoAlert = '🚫 تم رفض الإجابة! ارتدت القنبلة إليك!';
      }
      this.touch();
      this.broadcastRoom();
      return;
    }

    // === CODENAMES ===
    if (event === 'codenames:set_config') {
      if (!isHost || !gs || gs.gameId !== 'codenames' || gs.phase !== 'setup') return;
      const nextBoardSize: CodenamesBoardSize =
        payload?.boardSize === '5x6'
          ? '5x6'
          : payload?.boardSize === '5x5'
            ? '5x5'
            : gs.boardSize;
      const rawDiff = payload?.difficultySetting;
      const nextDifficultySetting: CodenamesDifficultySetting =
        rawDiff === 'AUTO' || rawDiff === 'EASY' || rawDiff === 'MEDIUM' || rawDiff === 'HARD'
          ? rawDiff
          : gs.difficultySetting;
      const nextTimerEnabled =
        typeof payload?.timerEnabled === 'boolean' ? payload.timerEnabled : gs.timerEnabled;

      const nextEffective = resolveCodenamesDifficulty(
        nextDifficultySetting,
        this.room.codenamesMatchesPlayed ?? 0
      );
      const needsBoardRegen =
        nextBoardSize !== gs.boardSize || nextEffective !== gs.effectiveDifficulty;

      this.room.codenamesBoardSize = nextBoardSize;
      this.room.codenamesDifficultySetting = nextDifficultySetting;
      this.room.codenamesTimerEnabled = nextTimerEnabled;

      gs.boardSize = nextBoardSize;
      gs.difficultySetting = nextDifficultySetting;
      gs.effectiveDifficulty = nextEffective;
      gs.timerEnabled = nextTimerEnabled;
      const { spymasterSec } = getCodenamesTurnTimers(nextEffective);
      gs.turnDurationSeconds = nextTimerEnabled ? spymasterSec : 0;

      if (needsBoardRegen) {
        const baseSeen = gs.preSetupPlayedIds ?? this.room.playedHistory.codenames;
        const boardRes = generateCodenamesBoard(
          getCodenamesWords(),
          baseSeen,
          gs.startingTeam,
          Math.random,
          { boardSize: nextBoardSize, difficulty: nextEffective }
        );
        gs.board = boardRes.tiles;
        this.room.playedHistory.codenames = boardRes.nextUsedIds;
        this.transport.onHistorySync(this.room.playedHistory);
      }

      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'codenames:reset_difficulty_counter') {
      if (!isHost) return;
      this.room.codenamesMatchesPlayed = 0;
      if (gs && gs.gameId === 'codenames' && gs.phase === 'setup') {
        const nextEffective = resolveCodenamesDifficulty(gs.difficultySetting, 0);
        const changed = nextEffective !== gs.effectiveDifficulty;
        gs.effectiveDifficulty = nextEffective;
        const { spymasterSec } = getCodenamesTurnTimers(nextEffective);
        gs.turnDurationSeconds = gs.timerEnabled ? spymasterSec : 0;
        if (changed) {
          const baseSeen = gs.preSetupPlayedIds ?? this.room.playedHistory.codenames;
          const boardRes = generateCodenamesBoard(
            getCodenamesWords(),
            baseSeen,
            gs.startingTeam,
            Math.random,
            { boardSize: gs.boardSize, difficulty: nextEffective }
          );
          gs.board = boardRes.tiles;
          this.room.playedHistory.codenames = boardRes.nextUsedIds;
          this.transport.onHistorySync(this.room.playedHistory);
        }
      }
      this.room.systemNotice = '🔄 تم إعادة عدّاد صعوبة فك الشفرة إلى البداية (سهل)';
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'codenames:shuffle_teams') {
      if (!isHost || !gs || gs.gameId !== 'codenames' || gs.phase !== 'setup') return;
      const activeIds = this.getConnectedPlayers().map((p) => p.id);
      gs.teams = balanceCodenamesTeams(activeIds);
      this.assignCodenamesSpymasters(gs, activeIds);
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'codenames:swap_spymasters') {
      if (!isHost || !gs || gs.gameId !== 'codenames' || gs.phase !== 'setup') return;
      const activeIds = this.getConnectedPlayers().map((p) => p.id);
      const redIds = activeIds.filter((id) => gs.teams[id] === 'red');
      const blueIds = activeIds.filter((id) => gs.teams[id] === 'blue');
      if (redIds.length > 1) {
        const nextRedIdx = (redIds.indexOf(gs.redSpymasterId) + 1) % redIds.length;
        gs.redSpymasterId = redIds[nextRedIdx];
        saveRoleAssignment(this.room.roleHistory, 'spymaster', gs.redSpymasterId);
      }
      if (blueIds.length > 1) {
        const nextBlueIdx = (blueIds.indexOf(gs.blueSpymasterId) + 1) % blueIds.length;
        gs.blueSpymasterId = blueIds[nextBlueIdx];
        saveRoleAssignment(this.room.roleHistory, 'spymaster', gs.blueSpymasterId);
      }
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'codenames:start_round') {
      if (!isHost || !gs || gs.gameId !== 'codenames' || gs.phase !== 'setup') return;
      if (!gs.matchCounterIncremented) {
        gs.matchCounterIncremented = true;
        this.room.codenamesMatchesPlayed = (this.room.codenamesMatchesPlayed ?? 0) + 1;
      }
      this.beginCodenamesCluePhase();
      return;
    }

    if (event === 'codenames:submit_clue') {
      if (!gs || gs.gameId !== 'codenames' || gs.phase !== 'clue') return;
      const activeSpy = gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId;
      if (playerId !== activeSpy) return;
      const check = validateCodenamesClue(
        String(payload?.word ?? ''),
        Number(payload?.number ?? 0),
        gs.board
      );
      if (!check.ok || !check.word || check.number === undefined) {
        cb?.({ ok: false, error: check.error || 'تلميح غير صالح' });
        return;
      }
      // Clear Spymaster timer immediately so it cannot double-fire during transition
      this.enterTimerlessPhase(true);
      gs.timeoutStampLabel = undefined;
      gs.activeClue = { word: check.word, number: check.number, authorName: player.name };
      gs.clueHistory = [
        { team: gs.activeTeam, word: check.word, number: check.number, authorName: player.name },
        ...(gs.clueHistory ?? [])
      ].slice(0, 30);
      gs.guessesMadeThisTurn = 0;
      gs.guessesAllowedThisTurn = check.number === 0 ? 30 : check.number + 1;
      gs.turnNotice = undefined;
      cb?.({ ok: true });
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'codenames:toggle_select') {
      if (!gs || gs.gameId !== 'codenames' || gs.phase !== 'guess') return;
      const activeSpy = gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId;
      if (gs.teams[playerId] !== gs.activeTeam || playerId === activeSpy) return;
      const idx = Math.floor(Number(payload?.index));
      const tile = gs.board[idx];
      if (!tile || tile.revealed) return;
      if (tile.selectedByIds.includes(playerId)) {
        tile.selectedByIds = tile.selectedByIds.filter((id) => id !== playerId);
      } else {
        tile.selectedByIds.push(playerId);
      }
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'codenames:confirm_reveal') {
      if (!gs || gs.gameId !== 'codenames' || gs.phase !== 'guess') return;
      const activeSpy = gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId;
      if (gs.teams[playerId] !== gs.activeTeam || playerId === activeSpy) return;
      const idx = Math.floor(Number(payload?.index));
      const tile = gs.board[idx];
      if (!tile || tile.revealed) return;

      gs.timeoutStampLabel = undefined;
      tile.revealed = true;
      tile.selectedByIds = [];
      gs.guessesMadeThisTurn += 1;
      this.touch();

      if (tile.color === 'bomb') {
        const winnerTeam: CodenamesTeam = gs.activeTeam === 'red' ? 'blue' : 'red';
        this.finishCodenamesRound(winnerTeam, 'bomb', gs.activeTeam);
        return;
      }

      if (tile.color === gs.activeTeam) {
        for (const p of this.room.players) {
          if (gs.teams[p.id] === gs.activeTeam) p.score += 20;
        }
        const remainingOwn = gs.board.filter((t) => t.color === gs.activeTeam && !t.revealed).length;
        if (remainingOwn === 0) {
          this.finishCodenamesRound(gs.activeTeam, 'words');
          return;
        }
        if (gs.guessesMadeThisTurn >= gs.guessesAllowedThisTurn) {
          this.switchCodenamesTurn(
            `انتهت محاولات الدور (${gs.guessesAllowedThisTurn})، انتقل الدور للفريق الآخر!`
          );
          return;
        }
        gs.turnNotice = '🎯 كلمة صحيحة! (+٢٠ للفريق)';
        this.broadcastRoom();
        return;
      }

      if (tile.color === 'neutral') {
        this.switchCodenamesTurn('بطاقة محايدة! انتقل الدور للفريق الآخر');
        return;
      }

      const otherTeam: CodenamesTeam = gs.activeTeam === 'red' ? 'blue' : 'red';
      for (const p of this.room.players) {
        if (gs.teams[p.id] === otherTeam) p.score += 20;
      }
      const remainingOther = gs.board.filter((t) => t.color === otherTeam && !t.revealed).length;
      if (remainingOther === 0) {
        this.finishCodenamesRound(otherTeam, 'words');
        return;
      }
      this.switchCodenamesTurn('كشفتم كلمة الخصم (+٢٠ لهم)! انتقل الدور');
      return;
    }

    if (event === 'codenames:end_turn') {
      if (!gs || gs.gameId !== 'codenames' || gs.phase !== 'guess') return;
      const activeSpy = gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId;
      if (gs.teams[playerId] !== gs.activeTeam || playerId === activeSpy) return;
      if (gs.guessesMadeThisTurn < 1) {
        cb?.({ ok: false, error: 'اكشف بطاقة واحدة على الأقل قبل إنهاء الدور' });
        return;
      }
      gs.timeoutStampLabel = undefined;
      cb?.({ ok: true });
      this.switchCodenamesTurn('تم إنهاء الدور، الآن دور الفريق الآخر');
      return;
    }

    // === NEW GAME: HERD MENTALITY ===
    if (event === 'herd:submit_answer') {
      if (!gs || gs.gameId !== 'herd_mentality' || gs.phase !== 'answer') return;
      const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 60) : '';
      if (text.length < 1) {
        cb?.({ ok: false, error: 'اكتب إجابة قصيرة أولاً' });
        return;
      }
      gs.answers[playerId] = text;
      cb?.({ ok: true });
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'herd:merge_groups') {
      if (!isHost || !gs || gs.gameId !== 'herd_mentality' || gs.phase !== 'cluster_review') return;
      const sourceId = typeof payload?.sourceClusterId === 'string' ? payload.sourceClusterId : '';
      const targetId = typeof payload?.targetClusterId === 'string' ? payload.targetClusterId : '';
      if (!sourceId || !targetId || sourceId === targetId) return;
      gs.clusters = mergeHerdClusters(gs.clusters, sourceId, targetId);
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'herd:confirm_results') {
      if (!isHost || !gs || gs.gameId !== 'herd_mentality' || gs.phase !== 'cluster_review') return;
      this.finishHerdMentalityRound();
      return;
    }

    // === NEW GAME: MIND READER ===
    if (event === 'mind:star_pick') {
      if (!gs || gs.gameId !== 'mind_reader' || gs.phase !== 'star_pick') return;
      if (playerId !== gs.starId) return;
      const pickIndex = Math.floor(Number(payload?.pickIndex));
      if (!Number.isFinite(pickIndex) || pickIndex < 0 || pickIndex > 3) return;
      gs.starPickIndex = pickIndex;
      cb?.({ ok: true });
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'mind:guess') {
      if (!gs || gs.gameId !== 'mind_reader' || gs.phase !== 'guess') return;
      if (playerId === gs.starId) return;
      const pickIndex = Math.floor(Number(payload?.pickIndex));
      if (!Number.isFinite(pickIndex) || pickIndex < 0 || pickIndex > 3) return;
      gs.guesses[playerId] = pickIndex;
      cb?.({ ok: true });
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    // === NEW GAME: CATEGORIES STOP (حرف وفئة — بس!) ===
    if (event === 'categories:toggle_category') {
      if (!isHost || !gs || gs.gameId !== 'categories_stop' || gs.phase !== 'setup') return;
      const catId = typeof payload?.categoryId === 'string' ? payload.categoryId : '';
      if (!getCategoriesStopDataset().list.some((c) => c.id === catId)) return;
      if (gs.selectedCategoryIds.includes(catId)) {
        if (gs.selectedCategoryIds.length <= 4) {
          cb?.({ ok: false, error: 'اختر ٤ فئات بالضبط؛ اضغط على فئة أخرى لإضافتها بدلاً من الحذف المباشر' });
          return;
        }
        gs.selectedCategoryIds = gs.selectedCategoryIds.filter((id) => id !== catId);
      } else {
        if (gs.selectedCategoryIds.length >= 4) {
          gs.selectedCategoryIds = [...gs.selectedCategoryIds.slice(1), catId];
        } else {
          gs.selectedCategoryIds.push(catId);
        }
      }
      cb?.({ ok: true });
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'categories:start_round') {
      if (!isHost || !gs || gs.gameId !== 'categories_stop' || gs.phase !== 'setup') return;
      if (gs.selectedCategoryIds.length !== 4) {
        cb?.({ ok: false, error: 'يجب اختيار ٤ فئات بالضبط' });
        return;
      }
      cb?.({ ok: true });
      this.beginCategoriesPlay();
      return;
    }

    if (event === 'categories:update_draft') {
      if (!gs || gs.gameId !== 'categories_stop' || gs.phase !== 'play') return;
      const drafts = payload?.drafts as Record<string, unknown> | undefined;
      if (!drafts || typeof drafts !== 'object') return;
      const clean: Record<string, string> = {};
      for (const catId of gs.selectedCategoryIds) {
        clean[catId] = typeof drafts[catId] === 'string' ? String(drafts[catId]).slice(0, 40) : '';
      }
      gs.drafts[playerId] = clean;
      return;
    }

    if (event === 'categories:stop_round') {
      if (!gs || gs.gameId !== 'categories_stop' || gs.phase !== 'play') return;
      const drafts = (payload?.drafts as Record<string, unknown> | undefined) ?? gs.drafts[playerId] ?? {};
      const clean: Record<string, string> = {};
      for (const catId of gs.selectedCategoryIds) {
        const val = typeof drafts[catId] === 'string' ? String(drafts[catId]).trim().slice(0, 40) : '';
        if (val.length < 2) {
          cb?.({ ok: false, error: 'املأ جميع الفئات الأربع بكلمات واضحة قبل الضغط على بس!' });
          return;
        }
        clean[catId] = val;
      }
      gs.drafts[playerId] = clean;
      gs.stoppedById = playerId;
      gs.stoppedByName = player.name;
      cb?.({ ok: true });
      this.beginCategoriesReview();
      return;
    }

    if (event === 'categories:toggle_veto') {
      if (!isHost || !gs || gs.gameId !== 'categories_stop' || gs.phase !== 'review') return;
      const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
      const catId = typeof payload?.categoryId === 'string' ? payload.categoryId : '';
      if (!targetId || !gs.selectedCategoryIds.includes(catId)) return;
      const key = `${targetId}::${catId}`;
      if (gs.vetoedKeys.includes(key)) {
        gs.vetoedKeys = gs.vetoedKeys.filter((k) => k !== key);
      } else {
        gs.vetoedKeys.push(key);
      }
      this.recomputeCategoriesReview(gs);
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'categories:confirm_results') {
      if (!isHost || !gs || gs.gameId !== 'categories_stop' || gs.phase !== 'review') return;
      this.finishCategoriesRound();
      return;
    }

    // === NEW GAME: CHESS CLOCK ===
    if (event === 'chess:shuffle_teams') {
      if (!isHost || !gs || gs.gameId !== 'chess_clock' || gs.phase !== 'setup') return;
      gs.teams = balanceTwoTeams(this.getConnectedPlayers().map((p) => p.id), 'gold', 'purple');
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'chess:swap_team') {
      if (!isHost || !gs || gs.gameId !== 'chess_clock' || gs.phase !== 'setup') return;
      const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
      if (!gs.teams[targetId]) return;
      const activeIds = this.getConnectedPlayers().map((p) => p.id);
      const currentTeam = gs.teams[targetId];
      if (activeIds.filter((id) => gs.teams[id] === currentTeam).length <= 2) {
        cb?.({ ok: false, error: 'يجب أن يضم كل فريق لاعبين اثنين على الأقل' });
        return;
      }
      gs.teams[targetId] = currentTeam === 'gold' ? 'purple' : 'gold';
      cb?.({ ok: true });
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'chess:start_round') {
      if (!isHost || !gs || gs.gameId !== 'chess_clock' || gs.phase !== 'setup') return;
      this.beginChessClockDuel();
      return;
    }

    if (event === 'chess:pass_turn') {
      if (!gs || gs.gameId !== 'chess_clock' || gs.phase !== 'duel') return;
      if (gs.teams[playerId] !== gs.activeTeam) return;
      const now = Date.now();
      const elapsed = Math.max(0, now - gs.turnStartedAt);
      const nextRemaining = Math.max(0, gs.clocksMs[gs.activeTeam] - elapsed);
      gs.clocksMs[gs.activeTeam] = nextRemaining;
      if (nextRemaining <= 0) {
        this.finishChessClockRound(gs.activeTeam);
        return;
      }

      const prevTeam = gs.activeTeam;
      const nextTeam: ChessClockTeam = prevTeam === 'gold' ? 'purple' : 'gold';
      gs.lastPasserTeam = prevTeam;
      gs.activeTeam = nextTeam;
      gs.passCount += 1;
      gs.rejectCooldownUntil = now + 3000;
      gs.lastActionNotice = `⏱️ انتقل الدور إلى الفريق ${nextTeam === 'gold' ? 'الذهبي 🟡' : 'البنفسجي 🟣'}`;

      const nextTeamPlayers = this.room.players.filter((p) => gs.teams[p.id] === nextTeam);
      advanceRoleRound(this.room.roleHistory);
      const nextSpeaker = this.drawRoomRole(
        'chess_clock',
        `speaker_${nextTeam}`,
        nextTeamPlayers.length > 0 ? nextTeamPlayers : this.room.players
      );
      saveRoleAssignment(this.room.roleHistory, 'describer', nextSpeaker);
      gs.activeSpeakerId = nextSpeaker;

      const { item, resetPool } = this.selectUnseenCategorizedItem(
        'chess_clock',
        getChessClockPrompts(),
        CHESS_CLOCK_PACKS
      );
      void resetPool;
      gs.prompt = item.text;

      this.scheduleChessClockActiveTimer(gs);
      cb?.({ ok: true });
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'chess:reject_pass') {
      if (!gs || gs.gameId !== 'chess_clock' || gs.phase !== 'duel') return;
      const now = Date.now();
      if (!gs.lastPasserTeam || now > gs.rejectCooldownUntil) return;
      if (gs.teams[playerId] === gs.lastPasserTeam) return;

      const elapsed = Math.max(0, now - gs.turnStartedAt);
      gs.clocksMs[gs.activeTeam] = Math.max(1000, gs.clocksMs[gs.activeTeam] - elapsed);
      gs.activeTeam = gs.lastPasserTeam;
      gs.lastPasserTeam = undefined;
      gs.rejectCooldownUntil = 0;
      gs.lastActionNotice = '🚨 مرفوضة! عادت الساعة إلى الفريق المخطئ';

      const backTeamPlayers = this.room.players.filter((p) => gs.teams[p.id] === gs.activeTeam);
      gs.activeSpeakerId = this.drawRoomRole(
        'chess_clock',
        `speaker_${gs.activeTeam}`,
        backTeamPlayers.length > 0 ? backTeamPlayers : this.room.players
      );

      this.scheduleChessClockActiveTimer(gs);
      this.touch();
      this.broadcastRoom();
      return;
    }

    // === NEW GAME: POISON HONEY ===
    if (event === 'poison:shuffle_teams') {
      if (!isHost || !gs || gs.gameId !== 'poison_honey' || gs.phase !== 'setup') return;
      gs.teams = balanceTwoTeams(this.getConnectedPlayers().map((p) => p.id), 'honey', 'wasp');
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'poison:swap_team') {
      if (!isHost || !gs || gs.gameId !== 'poison_honey' || gs.phase !== 'setup') return;
      const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
      if (!gs.teams[targetId]) return;
      const activeIds = this.getConnectedPlayers().map((p) => p.id);
      const currentTeam = gs.teams[targetId];
      if (activeIds.filter((id) => gs.teams[id] === currentTeam).length <= 2) {
        cb?.({ ok: false, error: 'يجب أن يضم كل فريق لاعبين اثنين على الأقل' });
        return;
      }
      gs.teams[targetId] = currentTeam === 'honey' ? 'wasp' : 'honey';
      cb?.({ ok: true });
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'poison:start_round') {
      if (!isHost || !gs || gs.gameId !== 'poison_honey' || gs.phase !== 'setup') return;
      this.beginPoisonPlant('honey');
      return;
    }

    if (event === 'poison:toggle_card') {
      if (!gs || gs.gameId !== 'poison_honey' || gs.phase !== 'plant') return;
      if (gs.teams[playerId] !== gs.placingTeam) return;
      const idx = Math.floor(Number(payload?.index));
      if (idx < 0 || idx >= gs.cards.length) return;
      if (gs.selectedPoisonIndices.includes(idx)) {
        gs.selectedPoisonIndices = gs.selectedPoisonIndices.filter((i) => i !== idx);
      } else {
        if (gs.selectedPoisonIndices.length >= gs.poisonCountRequired) {
          gs.selectedPoisonIndices = [...gs.selectedPoisonIndices.slice(1), idx];
        } else {
          gs.selectedPoisonIndices.push(idx);
        }
      }
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'poison:lock_trap') {
      if (!gs || gs.gameId !== 'poison_honey' || gs.phase !== 'plant') return;
      if (gs.teams[playerId] !== gs.placingTeam) return;
      if (gs.selectedPoisonIndices.length !== gs.poisonCountRequired) {
        cb?.({ ok: false, error: `اختر ${gs.poisonCountRequired} بطاقة لزرع السمّ أولاً` });
        return;
      }
      gs.cards.forEach((c, idx) => {
        c.isPoison = gs.selectedPoisonIndices.includes(idx);
      });
      cb?.({ ok: true });
      this.beginPoisonTaste();
      return;
    }

    if (event === 'poison:taste_card') {
      if (!gs || gs.gameId !== 'poison_honey' || gs.phase !== 'taste') return;
      if (gs.teams[playerId] !== gs.tastingTeam) return;
      const idx = Math.floor(Number(payload?.index));
      const card = gs.cards[idx];
      if (!card || card.revealed) return;
      card.revealed = true;

      if (card.isPoison) {
        gs.hitPoison = true;
        gs.bankedTurnPoints = 0;
        gs.teamScores[gs.placingTeam] += 40;
        gs.lastActionNotice = '☠️ تذوقوا السمّ! كسب الفريق الزارع +٤٠ نقطة';
        this.finishPoisonTurn(0, 40);
        return;
      }

      gs.eatenSafeCount += 1;
      gs.bankedTurnPoints += 30;
      const totalSafe = gs.cards.length - gs.poisonCountRequired;
      if (gs.eatenSafeCount >= totalSafe) {
        const finalPts = gs.bankedTurnPoints + 40;
        gs.teamScores[gs.tastingTeam] += finalPts;
        gs.lastActionNotice = `🍯 اكتمل العسل الصافي! +${finalPts} نقطة (شاملة +٤٠ بونص!)`;
        this.finishPoisonTurn(finalPts, 0);
        return;
      }

      gs.lastActionNotice = `🍯 بطاقة عسل آمنة! الرصيد الحالي: +${gs.bankedTurnPoints}`;
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'poison:bank_points') {
      if (!gs || gs.gameId !== 'poison_honey' || gs.phase !== 'taste') return;
      if (gs.teams[playerId] !== gs.tastingTeam) return;
      if (gs.eatenSafeCount < 1) {
        cb?.({ ok: false, error: 'تذوق بطاقة واحدة على الأقل قبل حفظ النقاط' });
        return;
      }
      const earned = gs.bankedTurnPoints;
      gs.teamScores[gs.tastingTeam] += earned;
      gs.lastActionNotice = `🏦 حفظ الفريق +${earned} نقطة قبل ملامسة السمّ!`;
      cb?.({ ok: true });
      this.finishPoisonTurn(earned, 0);
      return;
    }

    // === NEW GAME: SAFE CRACK ===
    if (event === 'safe:shuffle_teams') {
      if (!isHost || !gs || gs.gameId !== 'safe_crack' || gs.phase !== 'setup') return;
      gs.teams = balanceTwoTeams(this.getConnectedPlayers().map((p) => p.id), 'red', 'blue');
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'safe:swap_team') {
      if (!isHost || !gs || gs.gameId !== 'safe_crack' || gs.phase !== 'setup') return;
      const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
      if (!gs.teams[targetId]) return;
      const activeIds = this.getConnectedPlayers().map((p) => p.id);
      const currentTeam = gs.teams[targetId];
      if (activeIds.filter((id) => gs.teams[id] === currentTeam).length <= 2) {
        cb?.({ ok: false, error: 'يجب أن يضم كل فريق لاعبين اثنين على الأقل' });
        return;
      }
      gs.teams[targetId] = currentTeam === 'red' ? 'blue' : 'red';
      cb?.({ ok: true });
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'safe:start_round') {
      if (!isHost || !gs || gs.gameId !== 'safe_crack' || gs.phase !== 'setup') return;
      this.beginSafeCrackRace();
      return;
    }

    if (event === 'safe:submit_guess') {
      if (!gs || gs.gameId !== 'safe_crack' || gs.phase !== 'race') return;
      const team = gs.teams[playerId];
      if (!team) return;
      const code = normalizeFourDigitCode(payload?.code);
      if (!code) {
        cb?.({ ok: false, error: 'أدخل ٤ أرقام مختلفة (مثال: ٣٨١٤)' });
        return;
      }
      const secret = team === 'red' ? gs.redSecretCode : gs.blueSecretCode;
      const { bulls, cows } = evaluateSafeCrackGuess(secret, code);
      const attempt: SafeCrackAttemptView = { code, bulls, cows, byName: player.name };
      if (team === 'red') {
        gs.redAttempts.unshift(attempt);
      } else {
        gs.blueAttempts.unshift(attempt);
      }
      cb?.({ ok: true });
      this.touch();

      if (bulls === 4) {
        if (team === 'red') gs.redCracked = true;
        else gs.blueCracked = true;
        this.finishSafeCrackRound(team);
        return;
      }
      this.broadcastRoom();
    }
  }

  private getCourtRole(gs: CourtServerState, playerId: string): CourtRole {
    if (playerId === gs.judgeId) return 'judge';
    if (gs.prosecutionIds.includes(playerId)) return 'prosecution';
    if (gs.defenseIds.includes(playerId)) return 'defense';
    return 'juror';
  }

  private isPlayerEligible(playerId: string): boolean {
    const gs = this.room.gameState;
    if (!gs || this.room.status !== 'playing') return false;
    switch (gs.gameId) {
      case 'photographer':
        return gs.phase === 'upload' || gs.phase === 'vote';
      case 'nosey':
        if (gs.phase === 'input') return true;
        if (gs.phase === 'vote') return !gs.outsiderIds.includes(playerId);
        return false;
      case 'convincing_lie':
        return gs.phase === 'bluff' || gs.phase === 'vote';
      case 'frequency':
        if (gs.phase === 'clue') return playerId === gs.transmitterId;
        if (gs.phase === 'guess') return playerId !== gs.transmitterId;
        return false;
      case 'crime_scene':
        if (gs.phase === 'night') return true;
        if (gs.phase === 'clue_1' || gs.phase === 'clue_2') return playerId === gs.eyewitnessId;
        if (gs.phase === 'dual_vote') {
          return playerId !== gs.murdererId && playerId !== gs.eyewitnessId;
        }
        return false;
      case 'al_hadhb_court':
        if (gs.phase === 'indictment') return true;
        if (gs.phase === 'verdict') {
          return playerId === gs.judgeId || gs.jurorIds.includes(playerId);
        }
        return false;
      case 'codenames':
        if (gs.phase === 'clue') {
          return playerId === (gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId);
        }
        return false;
      case 'herd_mentality':
        return gs.phase === 'answer';
      case 'mind_reader':
        if (gs.phase === 'star_pick') return playerId === gs.starId;
        if (gs.phase === 'guess') return playerId !== gs.starId;
        return false;
      default:
        return false;
    }
  }

  private hasPlayerSubmitted(playerId: string): boolean {
    const gs = this.room.gameState;
    if (!gs) return false;
    switch (gs.gameId) {
      case 'photographer':
        if (gs.phase === 'upload') {
          const pCount = gs.uploadedPhotos[playerId]?.length ?? 0;
          const sCount = gs.uploadedStories[playerId]?.length ?? 0;
          if (gs.mode === 'photos') return pCount >= gs.requiredPhotos;
          if (gs.mode === 'stories') return sCount >= gs.requiredPhotos;
          return pCount >= 1 && sCount >= 1;
        }
        if (gs.phase === 'vote') return Boolean(gs.votes[playerId]);
        return false;
      case 'nosey':
        if (gs.phase === 'input') return gs.numbers[playerId] !== undefined;
        if (gs.phase === 'vote') {
          return gs.outsiderIds.includes(playerId) || (gs.votes[playerId]?.length ?? 0) === gs.outsiderIds.length;
        }
        return false;
      case 'convincing_lie':
        if (gs.phase === 'bluff') return gs.lies[playerId] !== undefined;
        if (gs.phase === 'vote') return Boolean(gs.votes[playerId]);
        return false;
      case 'frequency':
        if (gs.phase === 'clue') return playerId !== gs.transmitterId || gs.clue.length > 0;
        if (gs.phase === 'guess') return playerId === gs.transmitterId || gs.guesses[playerId] !== undefined;
        return false;
      case 'crime_scene':
        if (gs.phase === 'night') {
          if (playerId === gs.murdererId) {
            return gs.murdererConfirmedCrime && gs.readyNightIds.includes(playerId);
          }
          return gs.readyNightIds.includes(playerId);
        }
        if (gs.phase === 'clue_1') return playerId !== gs.eyewitnessId || gs.selectedClues.length >= 2;
        if (gs.phase === 'clue_2') return playerId !== gs.eyewitnessId || gs.selectedClues.length >= 3;
        if (gs.phase === 'dual_vote') {
          return playerId === gs.murdererId || playerId === gs.eyewitnessId || Boolean(gs.votes[playerId]);
        }
        return false;
      case 'al_hadhb_court':
        if (gs.phase === 'indictment') return Boolean(gs.briefs[playerId]);
        if (gs.phase === 'verdict') {
          if (playerId !== gs.judgeId && !gs.jurorIds.includes(playerId)) return true;
          return Boolean(gs.verdicts[playerId]);
        }
        return false;
      case 'codenames':
        if (gs.phase === 'clue') {
          const activeSpy = gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId;
          return playerId !== activeSpy || Boolean(gs.activeClue);
        }
        return false;
      case 'herd_mentality':
        return gs.phase === 'answer' && gs.answers[playerId] !== undefined;
      case 'mind_reader':
        if (gs.phase === 'star_pick') return playerId !== gs.starId || gs.starPickIndex !== undefined;
        if (gs.phase === 'guess') return playerId === gs.starId || gs.guesses[playerId] !== undefined;
        return false;
      default:
        return false;
    }
  }

  private buildClientGameState(viewerId: string): ActiveGameClientState | null {
    const gs = this.room.gameState;
    if (!gs) return null;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';
    const findAvatar = (id: string) => this.room.players.find((p) => p.id === id)?.avatar ?? '🎭';

    if (gs.gameId === 'photographer') {
      const current = gs.itemQueue[gs.currentPhotoIndex];
      const uploadedPhotoCount = gs.uploadedPhotos[viewerId]?.length ?? 0;
      const uploadedStoryCount = gs.uploadedStories[viewerId]?.length ?? 0;
      const totalUploadedPhotos =
        Object.values(gs.uploadedPhotos).reduce((sum, arr) => sum + arr.length, 0) +
        Object.values(gs.uploadedStories).reduce((sum, arr) => sum + arr.length, 0);

      const uploadedCount =
        gs.mode === 'photos'
          ? uploadedPhotoCount
          : gs.mode === 'stories'
            ? uploadedStoryCount
            : Math.min(1, uploadedPhotoCount) + Math.min(1, uploadedStoryCount);

      return {
        gameId: 'photographer',
        mode: gs.mode,
        phase: gs.phase,
        requiredPhotos: gs.mode === 'cocktail' ? 2 : gs.requiredPhotos,
        uploadedCount,
        uploadedPhotoCount,
        uploadedStoryCount,
        totalUploadedPhotos,
        currentItemKind: gs.phase === 'upload' ? undefined : current?.kind,
        currentPhotoDataUrl:
          gs.phase !== 'upload' && current?.kind === 'photo' ? current.content : undefined,
        currentStoryText:
          gs.phase !== 'upload' && current?.kind === 'story' ? current.content : undefined,
        currentPhotoIndex: gs.currentPhotoIndex,
        totalPhotos: gs.itemQueue.length,
        isActualPhotographer: current ? current.ownerId === viewerId : false,
        myVoteTargetId: gs.votes[viewerId],
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'nosey') {
      const isNosey = gs.outsiderIds.includes(viewerId);
      const fellowNoseyNames = isNosey
        ? gs.outsiderIds.filter((id) => id !== viewerId).map(findName)
        : undefined;
      const submissionValues = this.room.players
        .filter((p) => gs.numbers[p.id] !== undefined)
        .map((p) => gs.numbers[p.id]);
      return {
        gameId: 'nosey',
        phase: gs.phase,
        myQuestion: isNosey ? gs.decoyQuestion : gs.realQuestion,
        isNosey,
        outsiderCount: gs.outsiderIds.length,
        fellowNoseyNames: fellowNoseyNames && fellowNoseyNames.length > 0 ? fellowNoseyNames : undefined,
        realQuestion: gs.phase !== 'input' ? gs.realQuestion : undefined,
        submissions:
          gs.phase !== 'input'
            ? this.room.players
                .filter((p) => gs.numbers[p.id] !== undefined)
                .map((p) => ({
                  playerId: p.id,
                  playerName: p.name,
                  avatar: p.avatar,
                  value: gs.numbers[p.id]
                }))
            : undefined,
        stats: gs.phase !== 'input' ? computeNoseyStats(submissionValues) : undefined,
        myVoteTargetIds: gs.votes[viewerId],
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'convincing_lie') {
      const viewerRoundResult = gs.roundResult
        ? {
            ...gs.roundResult,
            entries: gs.roundResult.entries.map((e) => ({
              ...e,
              isMine: e.authorId === viewerId
            }))
          }
        : undefined;

      return {
        gameId: 'convincing_lie',
        phase: gs.phase,
        prompt: gs.prompt,
        category: gs.category,
        myLie: gs.lies[viewerId],
        choices:
          gs.phase === 'vote'
            ? gs.shuffledEntries.map((e) => ({
                id: e.id,
                text: e.text,
                isMine: e.authorId === viewerId
              }))
            : undefined,
        myVoteChoiceId: gs.votes[viewerId],
        myFunnyChoiceId: gs.funnyVotes[viewerId],
        roundResult: viewerRoundResult
      };
    }

    if (gs.gameId === 'frequency') {
      const isTransmitter = viewerId === gs.transmitterId;
      return {
        gameId: 'frequency',
        phase: gs.phase,
        difficulty: gs.difficulty,
        leftLabel: gs.leftLabel,
        rightLabel: gs.rightLabel,
        transmitterId: gs.transmitterId,
        transmitterName: findName(gs.transmitterId) || 'المرسل',
        isTransmitter,
        secretTarget: isTransmitter || gs.phase === 'reveal' ? gs.secretTarget : undefined,
        clue: gs.clue || undefined,
        myGuess: gs.guesses[viewerId],
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'crime_scene') {
      const myRole: CrimeSceneClientState['myRole'] =
        viewerId === gs.murdererId
          ? 'murderer'
          : viewerId === gs.accompliceId
            ? 'accomplice'
            : viewerId === gs.eyewitnessId
              ? 'eyewitness'
              : 'detective';
      const showMurderTeam =
        myRole === 'murderer' ||
        myRole === 'accomplice' ||
        myRole === 'eyewitness' ||
        gs.phase === 'round_result';
      const showAccomplice =
        myRole === 'murderer' || myRole === 'accomplice' || gs.phase === 'round_result';
      const murdererProfile = gs.profiles.find((p) => p.playerId === gs.murdererId);

      return {
        gameId: 'crime_scene',
        phase: gs.phase,
        myRole,
        hasAccomplice: gs.hasAccomplice,
        murdererId: showMurderTeam ? gs.murdererId : undefined,
        murdererName: showMurderTeam ? findName(gs.murdererId) : undefined,
        accompliceId: showAccomplice ? gs.accompliceId : undefined,
        accompliceName: showAccomplice && gs.accompliceId ? findName(gs.accompliceId) : undefined,
        trueCrimeTool: showMurderTeam ? gs.trueCrimeTool : undefined,
        murdererToolOptions: myRole === 'murderer' ? gs.murdererToolOptions : undefined,
        murdererEvidenceOptions: myRole === 'murderer' ? gs.murdererEvidenceOptions : undefined,
        murdererSelectedTool: myRole === 'murderer' ? murdererProfile?.tool : undefined,
        murdererSelectedEvidence: myRole === 'murderer' ? murdererProfile?.evidence : undefined,
        murdererConfirmedCrime: myRole === 'murderer' ? gs.murdererConfirmedCrime : undefined,
        profiles: gs.profiles,
        forensicTiles: gs.forensicTiles,
        selectedClues: gs.selectedClues,
        myVote: gs.votes[viewerId],
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'al_hadhb_court') {
      const myRole = this.getCourtRole(gs, viewerId);
      const mapTeam = (ids: string[]) =>
        ids.map((id) => ({ id, name: findName(id), avatar: findAvatar(id) }));

      const mySideExhibits =
        myRole === 'prosecution'
          ? gs.prosecutionExhibits
          : myRole === 'defense'
            ? gs.defenseExhibits
            : [];

      const allBriefs = Object.values(gs.briefs);
      const showAllBriefs = gs.phase !== 'indictment';
      const prosecutionBriefs =
        showAllBriefs || myRole === 'prosecution' || myRole === 'judge'
          ? allBriefs.filter((b) => b.role === 'prosecution')
          : [];
      const defenseBriefs =
        showAllBriefs || myRole === 'defense' || myRole === 'judge'
          ? allBriefs.filter((b) => b.role === 'defense')
          : [];
      const jurorNotes =
        showAllBriefs || myRole === 'juror' || myRole === 'judge'
          ? allBriefs.filter((b) => b.role === 'juror')
          : [];

      return {
        gameId: 'al_hadhb_court',
        phase: gs.phase,
        myRole,
        caseId: gs.caseId,
        caseCategory: gs.caseCategory,
        caseNumber: gs.caseNumber,
        caseTitle: gs.caseTitle,
        caseFacts: gs.caseFacts,
        judgeId: gs.judgeId,
        judgeName: findName(gs.judgeId),
        prosecutionTeam: mapTeam(gs.prosecutionIds),
        defenseTeam: mapTeam(gs.defenseIds),
        jurors: mapTeam(gs.jurorIds),
        mySideExhibits,
        presentedExhibits: gs.presentedExhibits,
        timelineEvents: gs.timelineEvents ?? [],
        judgeQuestion:
          showAllBriefs || myRole === 'judge' ? gs.judgeQuestion : undefined,
        judgeQuestionSpotlighted: gs.judgeQuestionSpotlighted,
        prosecutionBriefs,
        defenseBriefs,
        jurorNotes,
        myBriefSubmitted: Boolean(gs.briefs[viewerId]),
        myBriefText: gs.briefs[viewerId]?.text,
        lastObjection: gs.lastObjection,
        myVerdictChoice: gs.verdicts[viewerId]?.judgment,
        myBestAdvocateId: gs.verdicts[viewerId]?.bestAdvocateId,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'taboo') {
      const myTeam = gs.teams[viewerId] ?? 'falcons';
      const isDescriber = viewerId === gs.describerId;
      const isOpponent = myTeam !== gs.activeTeam;
      const showCard = gs.phase === 'turn' && (isDescriber || isOpponent);
      return {
        gameId: 'taboo',
        phase: gs.phase,
        teams: gs.teams,
        myTeam,
        teamScores: gs.teamScores,
        activeTeam: gs.activeTeam,
        describerId: gs.describerId,
        describerName: findName(gs.describerId),
        isDescriber,
        isOpponent,
        skipsUsed: gs.skipsUsed,
        maxSkips: gs.maxSkips,
        turnPoints: gs.turnPoints,
        buzzerLockedUntil: gs.buzzerLockedUntil,
        lastActionNotice: gs.lastActionNotice,
        card: showCard ? gs.currentCard : undefined,
        turnSummary: gs.turnSummary,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'time_bomb') {
      const now = Date.now();
      const connectedCount = this.getConnectedPlayers().length;
      const vetoThreshold = getTimeBombVetoThreshold(connectedCount);
      const vetoActive = Boolean(gs.lastPasserId) && now <= gs.vetoWindowEndsAt;
      return {
        gameId: 'time_bomb',
        phase: gs.phase,
        bombHolderId: gs.bombHolderId,
        bombHolderName: findName(gs.bombHolderId),
        amIHolder: viewerId === gs.bombHolderId,
        prompt: gs.prompt,
        passCount: gs.passCount,
        previousAnswers: gs.previousAnswers,
        lastPasserId: gs.lastPasserId,
        lastPasserName: gs.lastPasserId ? findName(gs.lastPasserId) : undefined,
        lastAnswerText: gs.lastAnswerText,
        vetoActive,
        canVeto: vetoActive && viewerId !== gs.lastPasserId,
        vetoCount: gs.vetoVoterIds.length,
        vetoThreshold,
        alreadyVetoed: gs.vetoVoterIds.includes(viewerId),
        vetoAlert: gs.vetoAlert,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'codenames') {
      const myTeam = gs.teams[viewerId] ?? 'red';
      const isSpymaster = viewerId === gs.redSpymasterId || viewerId === gs.blueSpymasterId;
      return {
        gameId: 'codenames',
        phase: gs.phase,
        boardSize: gs.boardSize,
        difficultySetting: gs.difficultySetting,
        effectiveDifficulty: gs.effectiveDifficulty,
        codenamesMatchesPlayed: this.room.codenamesMatchesPlayed ?? 0,
        timerEnabled: gs.timerEnabled,
        turnDurationSeconds: gs.turnDurationSeconds,
        timerPaused: Boolean(this.room.timerPaused),
        pausedRemainingSeconds: this.room.pausedRemainingSeconds,
        timeoutStampLabel: gs.timeoutStampLabel,
        teams: gs.teams,
        myTeam,
        redSpymasterId: gs.redSpymasterId,
        redSpymasterName: findName(gs.redSpymasterId),
        blueSpymasterId: gs.blueSpymasterId,
        blueSpymasterName: findName(gs.blueSpymasterId),
        isSpymaster,
        activeTeam: gs.activeTeam,
        board: gs.board.map((tile) => ({
          index: tile.index,
          word: tile.word,
          revealed: tile.revealed,
          color: isSpymaster || tile.revealed || gs.phase === 'round_result' ? tile.color : undefined,
          selectedByIds: tile.selectedByIds
        })),
        redRemaining: gs.board.filter((t) => t.color === 'red' && !t.revealed).length,
        blueRemaining: gs.board.filter((t) => t.color === 'blue' && !t.revealed).length,
        neutralRemaining: gs.board.filter((t) => t.color === 'neutral' && !t.revealed).length,
        activeClue: gs.activeClue,
        clueHistory: gs.clueHistory ?? [],
        guessesMadeThisTurn: gs.guessesMadeThisTurn,
        guessesAllowedThisTurn: gs.guessesAllowedThisTurn,
        turnNotice: gs.turnNotice,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'herd_mentality') {
      return {
        gameId: 'herd_mentality',
        phase: gs.phase,
        prompt: gs.prompt,
        category: gs.category,
        myAnswer: gs.answers[viewerId],
        clusters: gs.phase !== 'answer' ? gs.clusters : undefined,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'mind_reader') {
      const isStar = viewerId === gs.starId;
      const myPickIndex = isStar ? gs.starPickIndex : gs.guesses[viewerId];
      return {
        gameId: 'mind_reader',
        phase: gs.phase,
        starId: gs.starId,
        starName: findName(gs.starId),
        starAvatar: findAvatar(gs.starId),
        isStar,
        prompt: gs.prompt,
        options: gs.options,
        myPickIndex,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'categories_stop') {
      const catList = getCategoriesStopDataset().list;
      const selectedCats = gs.selectedCategoryIds
        .map((id) => catList.find((c) => c.id === id))
        .filter((c): c is (typeof catList)[number] => Boolean(c));
      const reviewRows =
        gs.phase === 'review' && gs.reviewSnapshot
          ? this.getConnectedPlayers().map((p) => ({
              playerId: p.id,
              playerName: p.name,
              avatar: p.avatar,
              cells: gs.reviewSnapshot!.cellsByPlayer[p.id] ?? {},
              roundTotal: gs.reviewSnapshot!.roundTotals[p.id] ?? 0
            }))
          : undefined;

      return {
        gameId: 'categories_stop',
        phase: gs.phase,
        letter: gs.letter,
        availableCategories: catList.map((c) => ({ id: c.id, label: c.label })),
        selectedCategoryIds: gs.selectedCategoryIds,
        categories: selectedCats.map((c) => ({ id: c.id, label: c.label, placeholder: c.placeholder })),
        myDraft: gs.drafts[viewerId] ?? {},
        stoppedById: gs.stoppedById,
        stoppedByName: gs.stoppedByName,
        reviewRows,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'chess_clock') {
      return {
        gameId: 'chess_clock',
        phase: gs.phase,
        teams: gs.teams,
        myTeam: gs.teams[viewerId] ?? 'gold',
        activeTeam: gs.activeTeam,
        activeSpeakerId: gs.activeSpeakerId,
        activeSpeakerName: findName(gs.activeSpeakerId),
        isActiveSpeaker: viewerId === gs.activeSpeakerId,
        prompt: gs.prompt,
        clocksMs: gs.clocksMs,
        turnStartedAt: gs.turnStartedAt,
        lastPasserTeam: gs.lastPasserTeam,
        rejectCooldownUntil: gs.rejectCooldownUntil,
        passCount: gs.passCount,
        lastActionNotice: gs.lastActionNotice,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'poison_honey') {
      const myTeam = gs.teams[viewerId] ?? 'honey';
      const isPlacingTeam = myTeam === gs.placingTeam;
      const isTastingTeam = myTeam === gs.tastingTeam;
      const showSecrets = isPlacingTeam || gs.phase === 'turn_result' || gs.phase === 'round_result';
      return {
        gameId: 'poison_honey',
        phase: gs.phase,
        teams: gs.teams,
        myTeam,
        teamScores: gs.teamScores,
        placingTeam: gs.placingTeam,
        tastingTeam: gs.tastingTeam,
        isPlacingTeam,
        isTastingTeam,
        prompt: gs.prompt,
        category: gs.category,
        poisonCountRequired: gs.poisonCountRequired,
        cards: gs.cards.map((c, idx) => ({
          index: c.index,
          text: c.text,
          revealed: c.revealed,
          isPoison: showSecrets || c.revealed ? c.isPoison : undefined,
          selectedPoison: isPlacingTeam ? gs.selectedPoisonIndices.includes(idx) : undefined
        })),
        bankedTurnPoints: gs.bankedTurnPoints,
        eatenSafeCount: gs.eatenSafeCount,
        totalSafeCount: gs.cards.length - gs.poisonCountRequired,
        hitPoison: gs.hitPoison,
        lastActionNotice: gs.lastActionNotice,
        turnSummary: gs.turnSummary,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'safe_crack') {
      const myTeam = gs.teams[viewerId] ?? 'red';
      const myClues = myTeam === 'red' ? gs.redCluesByPlayer[viewerId] ?? [] : gs.blueCluesByPlayer[viewerId] ?? [];
      return {
        gameId: 'safe_crack',
        phase: gs.phase,
        teams: gs.teams,
        myTeam,
        myClues,
        redAttempts: gs.redAttempts,
        blueAttempts: gs.blueAttempts,
        redCracked: gs.redCracked,
        blueCracked: gs.blueCracked,
        turnNotice: gs.turnNotice,
        roundResult: gs.roundResult
      };
    }

    return null;
  }

  private getAwayEligibleWaiting(): AwayEligiblePlayer[] {
    if (this.room.status === 'how_to_play') {
      const readySet = new Set(this.room.readyPlayerIds);
      return this.room.players
        .filter((p) => (p.connectionState === 'AWAY' || !p.connected) && !readySet.has(p.id))
        .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar }));
    }
    if (this.room.status !== 'playing' || !this.room.gameState) return [];
    return this.room.players
      .filter(
        (p) =>
          (p.connectionState === 'AWAY' || !p.connected) &&
          !this.phaseSkippedPlayerIds.has(p.id) &&
          this.isPlayerEligible(p.id) &&
          !this.hasPlayerSubmitted(p.id)
      )
      .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar }));
  }

  private buildBottleneckActions(): BottleneckRecoveryAction[] {
    const gs = this.room.gameState;
    if (this.room.status !== 'playing' || !gs) return [];
    const actions: BottleneckRecoveryAction[] = [];
    const isAway = (p: PlayerInternal) => p.connectionState === 'AWAY' || !p.connected;
    const findPlayer = (id?: string) => this.room.players.find((p) => p.id === id);

    if (gs.gameId === 'safe_crack' && gs.phase === 'race') {
      for (const p of this.room.players) {
        if (!isAway(p)) continue;
        const team = gs.teams[p.id];
        if (!team) continue;
        const map = team === 'red' ? gs.redCluesByPlayer : gs.blueCluesByPlayer;
        if ((map[p.id]?.length ?? 0) > 0) {
          actions.push({
            id: `share_safe_${p.id}`,
            type: 'share_safe_clues',
            label: `مشاركة شروط ${p.name} مع فريقه`,
            targetPlayerId: p.id,
            targetName: p.name
          });
        }
      }
    }

    if (gs.gameId === 'taboo' && gs.phase === 'turn') {
      const desc = findPlayer(gs.describerId);
      if (desc && isAway(desc)) {
        actions.push({
          id: 'reassign_taboo',
          type: 'reassign_role',
          label: `تبديل المتحدث (${desc.name})`,
          targetPlayerId: desc.id,
          targetName: desc.name
        });
      }
    }

    if (gs.gameId === 'chess_clock' && gs.phase === 'duel') {
      const spk = findPlayer(gs.activeSpeakerId);
      if (spk && isAway(spk)) {
        actions.push({
          id: 'reassign_chess',
          type: 'reassign_role',
          label: `تبديل المتحدث (${spk.name})`,
          targetPlayerId: spk.id,
          targetName: spk.name
        });
      }
    }

    if (gs.gameId === 'codenames' && gs.phase !== 'round_result') {
      const activeSpyId = gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId;
      const spy = findPlayer(activeSpyId);
      if (spy && isAway(spy)) {
        actions.push({
          id: `reassign_cn_${spy.id}`,
          type: 'reassign_role',
          label: `تبديل قائد الفريق (${spy.name})`,
          targetPlayerId: spy.id,
          targetName: spy.name
        });
      }
    }

    if (gs.gameId === 'time_bomb' && gs.phase === 'active') {
      const holder = findPlayer(gs.bombHolderId);
      if (holder && isAway(holder)) {
        actions.push({
          id: 'reassign_bomb',
          type: 'reassign_role',
          label: `تمرير القنبلة من ${holder.name}`,
          targetPlayerId: holder.id,
          targetName: holder.name
        });
      }
    }

    if (gs.gameId === 'frequency' && gs.phase === 'clue') {
      const tx = findPlayer(gs.transmitterId);
      if (tx && isAway(tx)) {
        actions.push({
          id: 'reassign_freq',
          type: 'reassign_role',
          label: `تمرير المرسل من ${tx.name}`,
          targetPlayerId: tx.id,
          targetName: tx.name
        });
      }
    }

    if (gs.gameId === 'mind_reader' && gs.phase === 'star_pick') {
      const star = findPlayer(gs.starId);
      if (star && isAway(star)) {
        actions.push({
          id: 'reassign_star',
          type: 'reassign_role',
          label: `تبديل نجم الجولة (${star.name})`,
          targetPlayerId: star.id,
          targetName: star.name
        });
      }
    }

    return actions;
  }

  private buildSessionCupAwards(): SessionCupAward[] {
    const gamesPlayed = this.room.sessionCupGamesPlayed ?? 0;
    const totals = this.room.sessionCupTotals ?? {};
    if (gamesPlayed < 1 || this.room.players.length === 0) return [];
    const awards: SessionCupAward[] = [];

    const ranked = [...this.room.players].sort(
      (a, b) => (totals[b.id] ?? 0) - (totals[a.id] ?? 0)
    );
    const top = ranked[0];
    if (top && (totals[top.id] ?? 0) > 0) {
      awards.push({
        key: 'cup_leader',
        title: 'بطل كأس السهرة',
        emoji: '🏆',
        playerId: top.id,
        playerName: top.name,
        avatar: top.avatar,
        detail: `${toArabicDigits(totals[top.id] ?? 0)} نقطة إجمالية`
      });
    }

    const winCounts = this.room.sessionCupWinCounts ?? {};
    const topWinner = [...this.room.players].sort(
      (a, b) => (winCounts[b.id] ?? 0) - (winCounts[a.id] ?? 0)
    )[0];
    if (topWinner && (winCounts[topWinner.id] ?? 0) > 0) {
      awards.push({
        key: 'most_wins',
        title: 'نجم التحديات',
        emoji: '🔥',
        playerId: topWinner.id,
        playerName: topWinner.name,
        avatar: topWinner.avatar,
        detail: `${toArabicDigits(winCounts[topWinner.id] ?? 0)} فوز`
      });
    }

    const history = this.room.sessionCupGameHistory ?? [];
    if (history.length >= 2) {
      const lastGame = history[history.length - 1];
      const prevGame = history[history.length - 2];
      let bestSurgePlayer: PlayerInternal | null = null;
      let bestSurge = 0;
      for (const p of this.room.players) {
        const diff = (lastGame[p.id] ?? 0) - (prevGame[p.id] ?? 0);
        if (diff > bestSurge) {
          bestSurge = diff;
          bestSurgePlayer = p;
        }
      }
      if (bestSurgePlayer && bestSurge > 0) {
        awards.push({
          key: 'comeback',
          title: 'صاحب العودة القوية',
          emoji: '🚀',
          playerId: bestSurgePlayer.id,
          playerName: bestSurgePlayer.name,
          avatar: bestSurgePlayer.avatar,
          detail: `+${toArabicDigits(bestSurge)} قفزة باللعبة الأخيرة`
        });
      }
    }

    return awards;
  }

  public buildSnapshot(viewerId: string): RoomClientSnapshot {
    const gs = this.room.gameState;
    const connectedEligible = this.getConnectedPlayers().filter(
      (p) => this.isPlayerEligible(p.id) && !this.phaseSkippedPlayerIds.has(p.id)
    );
    const hideSubmissionProgress = Boolean(
      this.room.status === 'playing' &&
        gs &&
        ((gs.gameId === 'mind_reader' && gs.phase === 'star_pick') ||
          (gs.gameId === 'crime_scene' &&
            (gs.phase === 'night' || gs.phase === 'clue_1' || gs.phase === 'clue_2')) ||
          (gs.gameId === 'frequency' && gs.phase === 'clue'))
    );

    const submissionProgress =
      this.room.status === 'playing' && connectedEligible.length > 0 && !hideSubmissionProgress
        ? {
            submitted: connectedEligible.filter((p) => this.hasPlayerSubmitted(p.id)).length,
            total: connectedEligible.length
          }
        : null;

    const awayEligibleWaiting = this.getAwayEligibleWaiting();
    const bottleneckActions = this.buildBottleneckActions();

    return {
      roomCode: this.room.code,
      hostId: this.room.hostId,
      myPlayerId: viewerId,
      status: this.room.status,
      selectedGameId: this.room.selectedGameId,
      photographerMode: this.room.photographerMode,
      totalRounds: this.room.totalRounds,
      roundConfigMode: this.room.roundConfigMode ?? 'AUTO',
      currentRound: this.room.currentRound,
      phaseEndsAt: this.room.phaseEndsAt,
      phaseTotalSeconds: this.room.phaseTotalSeconds,
      timerPaused: Boolean(this.room.timerPaused),
      pausedRemainingSeconds: this.room.pausedRemainingSeconds,
      players: this.room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        score: p.score,
        connected: p.connected,
        connectionState: p.connectionState ?? (p.connected ? 'ONLINE' : 'AWAY'),
        awaySince: p.awaySince ?? null,
        isHost: p.id === this.room.hostId,
        hasSubmitted: this.hasPlayerSubmitted(p.id),
        isEligible: this.isPlayerEligible(p.id)
      })),
      readyPlayerIds: this.room.readyPlayerIds,
      selectedGameCategories: this.room.selectedGameId
        ? this.room.selectedGameCategories?.[this.room.selectedGameId]
        : undefined,
      gameState: this.buildClientGameState(viewerId),
      activeDuel: this.room.activeDuel
        ? {
            ...this.room.activeDuel,
            syncState: this.duelSyncRuntime
              ? toDuelSyncSnapshot(this.duelSyncRuntime, Date.now())
              : this.room.activeDuel.syncState
                ? { ...this.room.activeDuel.syncState, serverNow: Date.now() }
                : undefined
          }
        : null,
      submissionProgress,
      hideSubmissionProgress,
      allDoneFlash: Boolean(this.room.allDoneFlash),
      awayEligibleWaiting: awayEligibleWaiting.length > 0 ? awayEligibleWaiting : undefined,
      pendingSeatReclaims:
        (this.room.pendingSeatReclaims?.length ?? 0) > 0
          ? this.room.pendingSeatReclaims
          : undefined,
      bottleneckActions: bottleneckActions.length > 0 ? bottleneckActions : undefined,
      sessionCupEnabled: this.room.sessionCupEnabled ?? true,
      sessionCupGamesPlayed: this.room.sessionCupGamesPlayed ?? 0,
      sessionCupTotals: this.room.sessionCupTotals ?? {},
      sessionCupAwards: this.buildSessionCupAwards(),
      systemNotice: this.room.systemNotice ?? null
    };
  }

  private clearDuelDisconnectTimer(): void {
    if (this.duelDisconnectTimer) {
      clearTimeout(this.duelDisconnectTimer);
      this.duelDisconnectTimer = undefined;
    }
    this.duelDisconnectedPlayerId = undefined;
  }

  private clearLobbyDuelSyncTimers(): void {
    if (this.duelRoundTimer) {
      clearTimeout(this.duelRoundTimer);
      this.duelRoundTimer = undefined;
    }
    if (this.duelAdvanceTimer) {
      clearTimeout(this.duelAdvanceTimer);
      this.duelAdvanceTimer = undefined;
    }
    if (this.duelGraceTimer) {
      clearTimeout(this.duelGraceTimer);
      this.duelGraceTimer = undefined;
    }
  }

  private initLobbyDuelSync(duel: LobbyDuelState, now: number): void {
    this.clearLobbyDuelSyncTimers();
    this.duelSyncRuntime = createDuelEngineRuntimeState({
      gameId: duel.gameId,
      duelMode: duel.duelMode ?? 'INDEPENDENT',
      matchSeed: duel.matchSeed,
      playerIds: [duel.challengerId, duel.opponentId],
      playerNames: {
        [duel.challengerId]: duel.challengerName,
        [duel.opponentId]: duel.opponentName
      },
      selectedCategories: duel.selectedCategories,
      totalRounds: duel.totalRounds,
      startedAt: now
    });
    duel.syncState = toDuelSyncSnapshot(this.duelSyncRuntime, now);
    this.scheduleLobbyDuelRoundTimeout();
  }

  private scheduleLobbyDuelRoundTimeout(): void {
    if (this.duelRoundTimer) {
      clearTimeout(this.duelRoundTimer);
      this.duelRoundTimer = undefined;
    }
    const rt = this.duelSyncRuntime;
    const duel = this.room.activeDuel;
    if (!rt || !duel || duel.status !== 'active' || rt.duelMode === 'INDEPENDENT' || rt.phase !== 'active' || !rt.roundEndsAt) {
      return;
    }
    const waitMs = Math.max(50, rt.roundEndsAt - Date.now() + 30);
    this.duelRoundTimer = setTimeout(() => {
      const currentDuel = this.room.activeDuel;
      if (!currentDuel || currentDuel.status !== 'active' || !this.duelSyncRuntime) return;
      const now = Date.now();
      const { nextState, didResolveRound } = checkDuelRoundTimeout(this.duelSyncRuntime, now);
      if (!didResolveRound) return;
      this.duelSyncRuntime = nextState;
      this.syncLobbyDuelScoresFromRuntime(currentDuel, nextState, now);
      this.scheduleLobbyDuelAdvance();
      this.touch();
      this.broadcastRoom();
    }, waitMs);
  }

  private scheduleLobbyDuelAdvance(): void {
    if (this.duelAdvanceTimer) {
      clearTimeout(this.duelAdvanceTimer);
      this.duelAdvanceTimer = undefined;
    }
    const rt = this.duelSyncRuntime;
    if (!rt || rt.phase !== 'round_resolved' || !rt.resolved) return;
    const waitMs = Math.max(120, rt.resolved.nextAdvanceAt - Date.now());
    this.duelAdvanceTimer = setTimeout(() => {
      this.executeLobbyDuelAdvance();
    }, waitMs);
  }

  private executeLobbyDuelAdvance(): void {
    const duel = this.room.activeDuel;
    if (!duel || duel.status !== 'active' || !this.duelSyncRuntime) return;
    if (this.duelSyncRuntime.phase !== 'round_resolved') return;
    if (this.duelAdvanceTimer) {
      clearTimeout(this.duelAdvanceTimer);
      this.duelAdvanceTimer = undefined;
    }
    const now = Date.now();
    const { nextState, didFinishMatch } = advanceToNextDuelRound(this.duelSyncRuntime, now);
    this.duelSyncRuntime = nextState;
    if (didFinishMatch) {
      const cScore = nextState.scores[duel.challengerId] ?? 0;
      const oScore = nextState.scores[duel.opponentId] ?? 0;
      const cCorrect = nextState.correctCounts[duel.challengerId] ?? 0;
      const oCorrect = nextState.correctCounts[duel.opponentId] ?? 0;
      duel.challengerProgress = {
        stageLabel: `أنهى (${cCorrect}/${nextState.totalQuestions})`,
        score: cScore,
        finished: true,
        tieValue: cCorrect,
        elapsedMs: nextState.elapsedTotals[duel.challengerId] ?? 0,
        detailText: `${cCorrect}/${nextState.totalQuestions} صحيحة (${cScore} نقطة)`
      };
      duel.opponentProgress = {
        stageLabel: `أنهى (${oCorrect}/${nextState.totalQuestions})`,
        score: oScore,
        finished: true,
        tieValue: oCorrect,
        elapsedMs: nextState.elapsedTotals[duel.opponentId] ?? 0,
        detailText: `${oCorrect}/${nextState.totalQuestions} صحيحة (${oScore} نقطة)`
      };
      const res = resolveDuelWinner(
        duel.gameId,
        duel.challengerId,
        duel.challengerProgress,
        duel.opponentId,
        duel.opponentProgress
      );
      duel.status = 'finished';
      duel.winnerId = res.winnerId;
      duel.winReason = res.reason;
      duel.syncState = toDuelSyncSnapshot(nextState, now);
      this.clearLobbyDuelSyncTimers();
    } else {
      this.syncLobbyDuelScoresFromRuntime(duel, nextState, now);
      this.scheduleLobbyDuelRoundTimeout();
    }
    this.touch();
    this.broadcastRoom();
  }

  private syncLobbyDuelScoresFromRuntime(
    duel: LobbyDuelState,
    rt: DuelEngineRuntimeState,
    now: number
  ): void {
    const qLabel = `سؤال ${Math.min(rt.roundSeq + 1, rt.totalQuestions)}/${rt.totalQuestions}`;
    duel.challengerProgress = {
      ...duel.challengerProgress,
      stageLabel: qLabel,
      score: rt.scores[duel.challengerId] ?? 0,
      tieValue: rt.correctCounts[duel.challengerId] ?? 0,
      elapsedMs: rt.elapsedTotals[duel.challengerId] ?? 0
    };
    duel.opponentProgress = {
      ...duel.opponentProgress,
      stageLabel: qLabel,
      score: rt.scores[duel.opponentId] ?? 0,
      tieValue: rt.correctCounts[duel.opponentId] ?? 0,
      elapsedMs: rt.elapsedTotals[duel.opponentId] ?? 0
    };
    duel.syncState = toDuelSyncSnapshot(rt, now);
  }

  private maybeStartLobbyDuelGrace(duel: LobbyDuelState, triggeredById: string): void {
    if (!this.duelSyncRuntime) return;
    const now = Date.now();
    const { nextState, triggered } = triggerPuzzleGraceCountdown(
      this.duelSyncRuntime,
      triggeredById,
      now
    );
    if (!triggered) return;
    this.duelSyncRuntime = nextState;
    duel.syncState = toDuelSyncSnapshot(nextState, now);
    const graceMs =
      duel.gameId === 'wordle'
        ? WORDLE_GRACE_MS
        : duel.gameId === 'connections'
          ? CONNECTIONS_GRACE_MS
          : SUDOKU_GRACE_MS;
    if (this.duelGraceTimer) clearTimeout(this.duelGraceTimer);
    this.duelGraceTimer = setTimeout(() => {
      this.forceFinishLobbyDuelGrace();
    }, graceMs + 150);
  }

  private forceFinishLobbyDuelGrace(): void {
    const duel = this.room.activeDuel;
    if (!duel || duel.status !== 'active') return;
    this.clearLobbyDuelSyncTimers();
    if (!duel.challengerProgress.finished) {
      duel.challengerProgress = {
        ...duel.challengerProgress,
        finished: true,
        won: false,
        stageLabel: 'انتهى وقت الفرصة ⏱️',
        detailText: 'انتهى وقت الفرصة الإضافي'
      };
    }
    if (!duel.opponentProgress.finished) {
      duel.opponentProgress = {
        ...duel.opponentProgress,
        finished: true,
        won: false,
        stageLabel: 'انتهى وقت الفرصة ⏱️',
        detailText: 'انتهى وقت الفرصة الإضافي'
      };
    }
    const res = resolveDuelWinner(
      duel.gameId,
      duel.challengerId,
      duel.challengerProgress,
      duel.opponentId,
      duel.opponentProgress
    );
    duel.status = 'finished';
    duel.winnerId = res.winnerId;
    duel.winReason = res.reason;
    if (this.duelSyncRuntime) {
      this.duelSyncRuntime = { ...this.duelSyncRuntime, phase: 'finished' };
      duel.syncState = toDuelSyncSnapshot(this.duelSyncRuntime, Date.now());
    }
    this.touch();
    this.broadcastRoom();
  }

  private forfeitLobbyDuelParticipant(leaverId: string): void {
    const duel = this.room.activeDuel;
    if (!duel) return;
    this.clearDuelDisconnectTimer();
    this.clearLobbyDuelSyncTimers();
    if (duel.status === 'pending') {
      this.duelSyncRuntime = null;
      this.room.activeDuel = null;
      return;
    }
    if (duel.status === 'active') {
      const res = resolveDuelWinner(
        duel.gameId,
        duel.challengerId,
        duel.challengerProgress,
        duel.opponentId,
        duel.opponentProgress,
        leaverId
      );
      duel.status = 'finished';
      duel.winnerId = res.winnerId;
      duel.winReason = res.reason;
    }
  }

  private handleLobbyDuelPlayerDisconnected(playerId: string): void {
    const duel = this.room.activeDuel;
    if (!duel) return;
    if (duel.challengerId !== playerId && duel.opponentId !== playerId) return;
    if (duel.status === 'pending') {
      this.room.activeDuel = null;
      return;
    }
    if (duel.status !== 'active') return;
    this.clearDuelDisconnectTimer();
    this.duelDisconnectedPlayerId = playerId;
    this.duelDisconnectTimer = setTimeout(() => {
      const current = this.room.activeDuel;
      const p = this.room.players.find((pl) => pl.id === playerId);
      if (current && current.status === 'active' && (!p || !p.connected)) {
        this.forfeitLobbyDuelParticipant(playerId);
        this.touch();
        this.broadcastRoom();
      }
    }, 45000);
  }

  private broadcastRoom(): void {
    this.transport.onRoomPersist?.(this.room);
    for (const player of this.room.players) {
      if (!player.connected) continue;
      this.transport.sendToPlayer(player.id, 'room:state', this.buildSnapshot(player.id));
    }
  }

  private emitHistoryUpdate(gameId: GameId, itemId: string, resetPool: boolean): void {
    if (resetPool) {
      this.room.playedHistory[gameId] = [itemId];
    } else if (!this.room.playedHistory[gameId].includes(itemId)) {
      this.room.playedHistory[gameId].push(itemId);
    }
    this.transport.onHistorySync(this.room.playedHistory);
  }

  private selectUnseenCategorizedItem<T extends { id: string; category: string }>(
    gameId: GameId,
    fullPool: T[],
    packs: CategoryPackOption[]
  ): { item: T; resetPool: boolean } {
    const selected = this.room.selectedGameCategories?.[gameId];
    let activePool = fullPool;
    if (selected && selected.length > 0 && selected.length < packs.length) {
      const selectedSet = new Set(selected);
      const filtered = fullPool.filter(
        (entry) =>
          selectedSet.has(entry.category) ||
          selectedSet.has(mapRawCategoryToPack(entry.category, packs))
      );
      if (filtered.length > 0) {
        activePool = filtered;
      }
    }

    const { item, resetPool } = selectUnseenItem(activePool, this.room.playedHistory[gameId]);
    if (resetPool && activePool.length < fullPool.length) {
      const activeIds = new Set(activePool.map((x) => x.id));
      const preservedOtherSeen = this.room.playedHistory[gameId].filter((id) => !activeIds.has(id));
      this.room.playedHistory[gameId] = [...preservedOtherSeen, item.id];
      this.transport.onHistorySync(this.room.playedHistory);
    } else {
      this.emitHistoryUpdate(gameId, item.id, resetPool);
    }
    return { item, resetPool };
  }

  private returnToLobby(preserveNotice = false): void {
    this.clearTimer();
    this.room.phaseToken += 1;
    this.room.status = 'lobby';
    this.room.selectedGameId = null;
    this.room.currentRound = 0;
    this.explicitLobbyRounds = undefined;
    this.room.totalRounds =
      this.room.lobbyTotalRounds === null
        ? null
        : clampCustomRounds(this.room.lobbyTotalRounds, 3);
    this.room.roundConfigMode = 'AUTO';
    this.room.readyPlayerIds = [];
    this.room.phaseEndsAt = null;
    this.room.phaseTotalSeconds = 0;
    if (!preserveNotice) this.room.systemNotice = null;
    if (this.room.gameState?.gameId === 'photographer') {
      this.room.gameState.uploadedPhotos = {};
      this.room.gameState.uploadedStories = {};
      this.room.gameState.itemQueue = [];
    }
    this.room.gameState = null;
    this.touch();
    this.broadcastRoom();
  }

  private finishGameToPodium(preserveNotice = false): void {
    this.clearTimer();
    this.room.phaseToken += 1;
    this.room.status = 'podium';
    this.room.phaseEndsAt = null;
    this.room.phaseTotalSeconds = 0;

    if (this.room.sessionCupEnabled ?? true) {
      const totals = { ...(this.room.sessionCupTotals ?? {}) };
      const winCounts = { ...(this.room.sessionCupWinCounts ?? {}) };
      const roundSnapshot: Record<string, number> = {};
      let topScore = -Infinity;
      for (const p of this.room.players) {
        totals[p.id] = (totals[p.id] ?? 0) + p.score;
        roundSnapshot[p.id] = p.score;
        if (p.score > topScore) topScore = p.score;
      }
      if (topScore > 0) {
        for (const p of this.room.players) {
          if (p.score === topScore) {
            winCounts[p.id] = (winCounts[p.id] ?? 0) + 1;
          }
        }
      }
      this.room.sessionCupTotals = totals;
      this.room.sessionCupWinCounts = winCounts;
      this.room.sessionCupGamesPlayed = (this.room.sessionCupGamesPlayed ?? 0) + 1;
      this.room.sessionCupGameHistory = [
        ...(this.room.sessionCupGameHistory ?? []),
        roundSnapshot
      ].slice(-15);
    }

    if (!preserveNotice) this.room.systemNotice = null;
    if (this.room.gameState?.gameId === 'photographer') {
      this.room.gameState.uploadedPhotos = {};
      this.room.gameState.uploadedStories = {};
      this.room.gameState.itemQueue = [];
    }
    this.room.gameState = null;
    this.touch();
    this.broadcastRoom();
  }

  private nextRoundOrPodium(preserveNotice = false): void {
    if (this.room.totalRounds !== null && this.room.currentRound >= this.room.totalRounds) {
      this.finishGameToPodium(preserveNotice);
      return;
    }

    this.room.currentRound += 1;
    this.startSelectedGameRound(preserveNotice);
  }

  private startSelectedGameRound(preserveNotice = false): void {
    this.room.status = 'playing';
    const gid = this.room.selectedGameId;
    if (!gid) {
      this.returnToLobby();
      return;
    }

    if (!isPartyDatasetLoaded(gid)) {
      void preloadPartyGameData(gid).then(() => {
        if (this.room.selectedGameId === gid && this.room.status === 'playing') {
          this.startSelectedGameRound(preserveNotice);
        }
      });
      return;
    }

    const connectedPlayers = this.getConnectedPlayers();
    const activePlayers = connectedPlayers.length > 0 ? connectedPlayers : this.room.players;
    const playerIds = activePlayers.map((p) => p.id);

    if (gid === 'photographer') {
      if (this.room.currentRound > 1 && this.room.gameState?.gameId === 'photographer') {
        const gs = this.room.gameState;
        if (gs.currentPhotoIndex + 1 < gs.itemQueue.length) {
          gs.currentPhotoIndex += 1;
          gs.votes = {};
          gs.roundResult = undefined;
          this.beginPhotographerReveal(true, preserveNotice);
          return;
        }
      }
      const mode = this.room.photographerMode || 'photos';
      const requiredPhotos = mode === 'cocktail' ? 2 : activePlayers.length <= 5 ? 2 : 1;
      this.room.gameState = {
        gameId: 'photographer',
        mode,
        phase: 'upload',
        requiredPhotos,
        uploadedPhotos: {},
        uploadedStories: {},
        itemQueue: [],
        currentPhotoIndex: 0,
        votes: {}
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'nosey') {
      const { item, resetPool } = selectUnseenItem(getNoseyQuestions(), this.room.playedHistory.nosey);
      this.emitHistoryUpdate('nosey', item.id, resetPool);

      advanceRoleRound(this.room.roleHistory);
      const targetOutsiders = Math.min(getNoseyOutsiderCount(activePlayers.length), Math.max(1, playerIds.length - 1));
      const outsiderIds: string[] = [];
      for (let i = 0; i < targetOutsiders; i++) {
        const picked = this.drawRoomRole('nosey', 'outsider', this.room.players, outsiderIds);
        saveRoleAssignment(this.room.roleHistory, 'nosey', picked);
        outsiderIds.push(picked);
      }

      this.room.gameState = {
        gameId: 'nosey',
        phase: 'input',
        itemId: item.id,
        realQuestion: item.real,
        decoyQuestion: item.decoy,
        outsiderIds,
        numbers: {},
        votes: {}
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'convincing_lie') {
      const { item } = this.selectUnseenCategorizedItem(
        'convincing_lie',
        getConvincingLies(),
        CONVINCING_LIE_PACKS
      );

      this.room.gameState = {
        gameId: 'convincing_lie',
        phase: 'bluff',
        itemId: item.id,
        category: item.category,
        prompt: item.prompt,
        realAnswer: cleanBluffFormatting(item.answer),
        lies: {},
        shuffledEntries: [],
        votes: {},
        funnyVotes: {},
        funnyBonusApplied: {}
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'frequency') {
      const targetDifficulty = Math.min(3, Math.max(1, ((this.room.currentRound - 1) % 3) + 1)) as 1 | 2 | 3;
      const tierPool = getFrequencySpectrums().filter((s) => s.difficulty === targetDifficulty);
      const tierIds = new Set(tierPool.map((s) => s.id));
      const { item, resetPool } = selectUnseenItem(tierPool, this.room.playedHistory.frequency);
      if (resetPool) {
        const otherTierSeen = this.room.playedHistory.frequency.filter((id) => !tierIds.has(id));
        this.room.playedHistory.frequency = [...otherTierSeen, item.id];
        this.transport.onHistorySync(this.room.playedHistory);
      } else {
        this.emitHistoryUpdate('frequency', item.id, false);
      }

      advanceRoleRound(this.room.roleHistory);
      const transmitterId = this.drawRoomRole('frequency', 'transmitter', this.room.players);
      saveRoleAssignment(this.room.roleHistory, 'transmitter', transmitterId);

      this.room.gameState = {
        gameId: 'frequency',
        phase: 'clue',
        difficulty: targetDifficulty,
        itemId: item.id,
        leftLabel: item.left,
        rightLabel: item.right,
        transmitterId,
        secretTarget: Math.floor(Math.random() * 91) + 5,
        clue: '',
        guesses: {}
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'crime_scene') {
      const setup = generateCrimeSceneSetup(
        activePlayers,
        this.room.roleHistory,
        this.room.playedHistory.crime_scene,
        Math.random,
        { scopeKey: this.room.code, store: this.getRoleRotationStore() }
      );
      this.emitHistoryUpdate('crime_scene', setup.usedToolId, setup.resetToolPool);

      this.room.gameState = {
        gameId: 'crime_scene',
        phase: 'night',
        readyNightIds: [],
        murdererId: setup.murdererId,
        accompliceId: setup.accompliceId,
        eyewitnessId: setup.eyewitnessId,
        hasAccomplice: setup.hasAccomplice,
        trueCrimeTool: setup.trueCrimeTool,
        murdererToolOptions: setup.murdererToolOptions,
        murdererEvidenceOptions: setup.murdererEvidenceOptions,
        murdererConfirmedCrime: false,
        profiles: setup.profiles,
        forensicTiles: setup.forensicTiles,
        selectedClues: [],
        votes: {}
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'al_hadhb_court') {
      const setup = generateCourtCase(
        activePlayers,
        this.room.roleHistory,
        this.room.playedHistory.al_hadhb_court,
        Math.random,
        { scopeKey: this.room.code, store: this.getRoleRotationStore() }
      );
      this.emitHistoryUpdate('al_hadhb_court', setup.legalCase.id, setup.resetCasePool);

      this.room.gameState = {
        gameId: 'al_hadhb_court',
        phase: 'indictment',
        caseId: setup.legalCase.id,
        caseCategory: setup.legalCase.category,
        caseNumber: setup.legalCase.caseNumber,
        caseTitle: setup.legalCase.title,
        caseFacts: setup.legalCase.facts,
        judgeId: setup.judgeId,
        prosecutionIds: setup.prosecutionIds,
        defenseIds: setup.defenseIds,
        jurorIds: setup.jurorIds,
        prosecutionExhibits: setup.prosecutionExhibits,
        defenseExhibits: setup.defenseExhibits,
        presentedExhibits: [],
        briefs: {},
        lastObjectionAtByPlayer: {},
        verdicts: {}
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'taboo') {
      const prevTeams =
        this.room.currentRound > 1 && this.room.gameState?.gameId === 'taboo'
          ? this.room.gameState.teams
          : balanceTabooTeams(playerIds);
      const prevScores =
        this.room.currentRound > 1 && this.room.gameState?.gameId === 'taboo'
          ? { ...this.room.gameState.teamScores }
          : { falcons: 0, wolves: 0 };

      const teams: Record<string, TabooTeam> = {};
      const missing: string[] = [];
      for (const pid of playerIds) {
        if (prevTeams[pid]) teams[pid] = prevTeams[pid];
        else missing.push(pid);
      }
      missing.forEach((pid) => {
        const fCount = Object.values(teams).filter((t) => t === 'falcons').length;
        const wCount = Object.values(teams).filter((t) => t === 'wolves').length;
        teams[pid] = fCount <= wCount ? 'falcons' : 'wolves';
      });

      const startingTabooTeam: TabooTeam = this.room.currentRound % 2 === 1 ? 'falcons' : 'wolves';
      this.room.gameState = {
        gameId: 'taboo',
        phase: this.room.currentRound === 1 ? 'setup' : 'turn',
        teams,
        teamScores: prevScores,
        roundStartScores: { ...prevScores },
        activeTeam: startingTabooTeam,
        turnsRemainingInRound: 2,
        describerId: '',
        skipsUsed: 0,
        maxSkips: 3,
        turnPoints: 0,
        correctCount: 0,
        buzzCount: 0,
        buzzerLockedUntil: 0
      };

      if (this.room.currentRound === 1) {
        this.enterTimerlessPhase(preserveNotice);
        this.broadcastRoom();
      } else {
        this.beginTabooTurn(startingTabooTeam, preserveNotice);
      }
      return;
    }

    if (gid === 'time_bomb') {
      const { item } = this.selectUnseenCategorizedItem(
        'time_bomb',
        getTimeBombPrompts(),
        TIME_BOMB_PACKS
      );
      const holderId = this.drawRoomRole('time_bomb', 'first_holder', this.room.players);
      const fuseSec = 28 + Math.floor(Math.random() * 21); // 28..48 seconds visible synchronized countdown

      this.room.gameState = {
        gameId: 'time_bomb',
        phase: 'active',
        promptId: item.id,
        prompt: item.text,
        bombHolderId: holderId,
        previousAnswers: [],
        fuseEndsAt: Date.now() + fuseSec * 1000,
        vetoWindowEndsAt: 0,
        vetoVoterIds: [],
        passCount: 0
      };
      this.schedulePhaseTimer(fuseSec, () => this.explodeTimeBomb(), preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'codenames') {
      const prevGs =
        this.room.currentRound > 1 && this.room.gameState?.gameId === 'codenames'
          ? this.room.gameState
          : null;
      const prevTeams = prevGs ? prevGs.teams : balanceCodenamesTeams(playerIds);
      const prevBoardWordIds = prevGs ? prevGs.board.map((t) => t.wordId) : [];
      const prevSpymasterIds = prevGs
        ? [prevGs.redSpymasterId, prevGs.blueSpymasterId].filter(Boolean)
        : [];

      const teams: Record<string, CodenamesTeam> = {};
      for (const pid of playerIds) {
        teams[pid] =
          prevTeams[pid] ??
          (Object.values(teams).filter((t) => t === 'red').length <=
          Object.values(teams).filter((t) => t === 'blue').length
            ? 'red'
            : 'blue');
      }
      const startingTeam: CodenamesTeam = this.room.currentRound % 2 === 1 ? 'red' : 'blue';
      const boardSize: CodenamesBoardSize =
        prevGs?.boardSize ?? this.room.codenamesBoardSize ?? '5x5';
      const difficultySetting: CodenamesDifficultySetting =
        prevGs?.difficultySetting ?? this.room.codenamesDifficultySetting ?? 'AUTO';
      const timerEnabled: boolean =
        prevGs?.timerEnabled ?? this.room.codenamesTimerEnabled ?? true;

      const matchesPlayedSoFar = this.room.codenamesMatchesPlayed ?? 0;
      const effectiveDifficulty = resolveCodenamesDifficulty(difficultySetting, matchesPlayedSoFar);
      const { spymasterSec } = getCodenamesTurnTimers(effectiveDifficulty);
      const preSetupPlayedIds = [...this.room.playedHistory.codenames];

      const boardRes = generateCodenamesBoard(
        getCodenamesWords(),
        this.room.playedHistory.codenames,
        startingTeam,
        Math.random,
        { boardSize, difficulty: effectiveDifficulty, excludeWordIds: prevBoardWordIds }
      );
      this.room.playedHistory.codenames = boardRes.nextUsedIds;
      this.transport.onHistorySync(this.room.playedHistory);

      const isSetupPhase = this.room.currentRound === 1;
      const cnState: CodenamesServerState = {
        gameId: 'codenames',
        phase: isSetupPhase ? 'setup' : 'clue',
        boardSize,
        difficultySetting,
        effectiveDifficulty,
        timerEnabled,
        turnDurationSeconds: timerEnabled ? spymasterSec : 0,
        preSetupPlayedIds,
        matchCounterIncremented: !isSetupPhase,
        teams,
        redSpymasterId: '',
        blueSpymasterId: '',
        activeTeam: startingTeam,
        startingTeam,
        board: boardRes.tiles,
        activeClue: undefined,
        clueHistory: [],
        turnNotice: undefined,
        roundResult: undefined,
        guessesMadeThisTurn: 0,
        guessesAllowedThisTurn: 0
      };
      if (!isSetupPhase) {
        this.room.codenamesMatchesPlayed = matchesPlayedSoFar + 1;
      }
      this.assignCodenamesSpymasters(cnState, playerIds, prevSpymasterIds);
      this.room.gameState = cnState;

      if (isSetupPhase) {
        this.enterTimerlessPhase(preserveNotice);
        this.broadcastRoom();
      } else {
        this.beginCodenamesCluePhase(preserveNotice);
      }
      return;
    }

    if (gid === 'herd_mentality') {
      const { item, resetPool } = selectUnseenItem(getHerdMentalityPrompts(), this.room.playedHistory.herd_mentality);
      this.emitHistoryUpdate('herd_mentality', item.id, resetPool);
      this.room.gameState = {
        gameId: 'herd_mentality',
        phase: 'answer',
        itemId: item.id,
        category: item.category,
        prompt: item.prompt,
        answers: {},
        clusters: []
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'mind_reader') {
      const { item, resetPool } = selectUnseenItem(getMindReaderPrompts(), this.room.playedHistory.mind_reader);
      this.emitHistoryUpdate('mind_reader', item.id, resetPool);

      advanceRoleRound(this.room.roleHistory);
      const starId = this.drawRoomRole('mind_reader', 'star', this.room.players);
      saveRoleAssignment(this.room.roleHistory, 'star', starId);

      this.room.gameState = {
        gameId: 'mind_reader',
        phase: 'star_pick',
        itemId: item.id,
        starId,
        prompt: item.prompt,
        options: item.options,
        guesses: {}
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'categories_stop') {
      const prevCats =
        this.room.currentRound > 1 && this.room.gameState?.gameId === 'categories_stop'
          ? this.room.gameState.selectedCategoryIds
          : [...getCategoriesStopDataset().defaultIds];

      this.room.gameState = {
        gameId: 'categories_stop',
        phase: this.room.currentRound === 1 ? 'setup' : 'play',
        selectedCategoryIds: prevCats,
        letter: '',
        drafts: {},
        vetoedKeys: []
      };

      if (this.room.currentRound === 1) {
        this.enterTimerlessPhase(preserveNotice);
        this.broadcastRoom();
      } else {
        this.beginCategoriesPlay(preserveNotice);
      }
      return;
    }

    if (gid === 'chess_clock') {
      const prevTeams =
        this.room.currentRound > 1 && this.room.gameState?.gameId === 'chess_clock'
          ? this.room.gameState.teams
          : balanceTwoTeams(playerIds, 'gold', 'purple');
      const teams: Record<string, ChessClockTeam> = {};
      for (const pid of playerIds) {
        teams[pid] =
          prevTeams[pid] ??
          (Object.values(teams).filter((t) => t === 'gold').length <=
          Object.values(teams).filter((t) => t === 'purple').length
            ? 'gold'
            : 'purple');
      }

      this.room.gameState = {
        gameId: 'chess_clock',
        phase: this.room.currentRound === 1 ? 'setup' : 'duel',
        teams,
        activeTeam: this.room.currentRound % 2 === 1 ? 'gold' : 'purple',
        activeSpeakerId: '',
        prompt: '',
        clocksMs: { gold: 90_000, purple: 90_000 },
        turnStartedAt: Date.now(),
        rejectCooldownUntil: 0,
        passCount: 0
      };

      if (this.room.currentRound === 1) {
        this.enterTimerlessPhase(preserveNotice);
        this.broadcastRoom();
      } else {
        this.beginChessClockDuel(preserveNotice);
      }
      return;
    }

    if (gid === 'poison_honey') {
      const prevTeams =
        this.room.currentRound > 1 && this.room.gameState?.gameId === 'poison_honey'
          ? this.room.gameState.teams
          : balanceTwoTeams(playerIds, 'honey', 'wasp');
      const prevScores =
        this.room.currentRound > 1 && this.room.gameState?.gameId === 'poison_honey'
          ? { ...this.room.gameState.teamScores }
          : { honey: 0, wasp: 0 };
      const teams: Record<string, PoisonHoneyTeam> = {};
      for (const pid of playerIds) {
        teams[pid] =
          prevTeams[pid] ??
          (Object.values(teams).filter((t) => t === 'honey').length <=
          Object.values(teams).filter((t) => t === 'wasp').length
            ? 'honey'
            : 'wasp');
      }

      const startingPoisonTeam: PoisonHoneyTeam = this.room.currentRound % 2 === 1 ? 'honey' : 'wasp';
      const secondPoisonTeam: PoisonHoneyTeam = startingPoisonTeam === 'honey' ? 'wasp' : 'honey';
      this.room.gameState = {
        gameId: 'poison_honey',
        phase: this.room.currentRound === 1 ? 'setup' : 'plant',
        teams,
        teamScores: prevScores,
        placingTeam: startingPoisonTeam,
        tastingTeam: secondPoisonTeam,
        turnsRemainingInRound: 2,
        itemId: '',
        prompt: '',
        category: '',
        poisonCountRequired: activePlayers.length >= 8 ? 2 : 1,
        cards: [],
        selectedPoisonIndices: [],
        bankedTurnPoints: 0,
        eatenSafeCount: 0,
        hitPoison: false
      };

      if (this.room.currentRound === 1) {
        this.enterTimerlessPhase(preserveNotice);
        this.broadcastRoom();
      } else {
        this.beginPoisonPlant(startingPoisonTeam, preserveNotice);
      }
      return;
    }

    if (gid === 'safe_crack') {
      const prevTeams =
        this.room.currentRound > 1 && this.room.gameState?.gameId === 'safe_crack'
          ? this.room.gameState.teams
          : balanceTwoTeams(playerIds, 'red', 'blue');
      const teams: Record<string, SafeCrackTeam> = {};
      for (const pid of playerIds) {
        teams[pid] =
          prevTeams[pid] ??
          (Object.values(teams).filter((t) => t === 'red').length <=
          Object.values(teams).filter((t) => t === 'blue').length
            ? 'red'
            : 'blue');
      }

      this.room.gameState = {
        gameId: 'safe_crack',
        phase: this.room.currentRound === 1 ? 'setup' : 'race',
        teams,
        redSecretCode: '',
        blueSecretCode: '',
        redCluesByPlayer: {},
        blueCluesByPlayer: {},
        redAttempts: [],
        blueAttempts: [],
        redCracked: false,
        blueCracked: false
      };

      if (this.room.currentRound === 1) {
        this.enterTimerlessPhase(preserveNotice);
        this.broadcastRoom();
      } else {
        this.beginSafeCrackRace(preserveNotice);
      }
    }
  }

  private checkAutoAdvance(): boolean {
    if (this.pendingFlashAdvance) return true;
    const gs = this.room.gameState;
    if (!gs || this.room.status !== 'playing') return false;

    // Wait instead of advancing if an AWAY eligible player hasn't submitted and hasn't been skipped by the Host
    const awayBlocked = this.room.players.some(
      (p) =>
        (p.connectionState === 'AWAY' || !p.connected) &&
        !this.phaseSkippedPlayerIds.has(p.id) &&
        this.isPlayerEligible(p.id) &&
        !this.hasPlayerSubmitted(p.id)
    );
    if (awayBlocked) return false;

    const onlineEligible = this.getConnectedPlayers().filter(
      (p) => p.connectionState !== 'AWAY' && !this.phaseSkippedPlayerIds.has(p.id) && this.isPlayerEligible(p.id)
    );
    if (onlineEligible.length === 0) return false;

    const allDone = onlineEligible.every((p) => this.hasPlayerSubmitted(p.id));
    if (allDone) {
      this.triggerInstantAllDoneAdvance();
      return true;
    }
    return false;
  }

  private triggerInstantAllDoneAdvance(): void {
    if (this.pendingFlashAdvance) return;
    this.clearTimer();
    this.room.phaseToken += 1;
    this.room.phaseEndsAt = null;
    this.room.phaseTotalSeconds = 0;

    if (this.flashDelayMs <= 0) {
      this.room.allDoneFlash = false;
      this.advancePhaseNow();
      return;
    }

    this.pendingFlashAdvance = true;
    this.room.allDoneFlash = true;
    this.broadcastRoom();

    const tokenAtFlash = this.room.phaseToken;
    this.flashTimer = setTimeout(() => {
      if (this.room.phaseToken !== tokenAtFlash) return;
      this.pendingFlashAdvance = false;
      this.flashTimer = undefined;
      this.room.allDoneFlash = false;
      this.advancePhaseNow();
    }, this.flashDelayMs);
  }

  private advancePhaseNow(): void {
    const gs = this.room.gameState;
    if (!gs) return;

    if (gs.gameId === 'photographer') {
      if (gs.phase === 'upload') this.beginPhotographerReveal();
      else if (gs.phase === 'reveal_discuss') this.beginPhotographerVote();
      else if (gs.phase === 'vote') this.finishPhotographerRound();
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'nosey') {
      if (gs.phase === 'input') this.beginNoseyInterrogate();
      else if (gs.phase === 'interrogate') this.beginNoseyVote();
      else if (gs.phase === 'vote') this.finishNoseyRound();
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'convincing_lie') {
      if (gs.phase === 'bluff') this.beginLieVote();
      else if (gs.phase === 'vote') this.finishLieRound();
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'frequency') {
      if (gs.phase === 'clue') this.beginFrequencyGuessPhase();
      else if (gs.phase === 'guess') this.finishFrequencyRound();
      else if (gs.phase === 'reveal') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'crime_scene') {
      if (gs.phase === 'night') this.beginCrimeClue1();
      else if (gs.phase === 'clue_1') this.beginCrimeInterrogate1();
      else if (gs.phase === 'interrogate_1') this.beginCrimeClue2();
      else if (gs.phase === 'clue_2') this.beginCrimeDualVote();
      else if (gs.phase === 'dual_vote') this.finishCrimeSceneRound();
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'al_hadhb_court') {
      if (gs.phase === 'indictment') this.beginCourtPleading();
      else if (gs.phase === 'pleading') this.beginCourtVerdict();
      else if (gs.phase === 'verdict') this.finishCourtRound();
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'taboo') {
      if (gs.phase === 'setup') this.beginTabooTurn('falcons');
      else if (gs.phase === 'turn') this.finishTabooTurn();
      else if (gs.phase === 'turn_result') this.advanceAfterTabooTurn();
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'time_bomb') {
      if (gs.phase === 'active') this.explodeTimeBomb();
      else if (gs.phase === 'exploded') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'codenames') {
      if (gs.phase === 'setup') this.beginCodenamesCluePhase();
      else if (gs.phase === 'clue') this.handleCodenamesClueTimeout();
      else if (gs.phase === 'guess') this.switchCodenamesTurn('انتهى الدور، انتقل الدور للفريق الآخر!');
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'herd_mentality') {
      if (gs.phase === 'answer') this.beginHerdClusterReview();
      else if (gs.phase === 'cluster_review') this.finishHerdMentalityRound();
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'mind_reader') {
      if (gs.phase === 'star_pick') this.beginMindReaderGuess();
      else if (gs.phase === 'guess') this.finishMindReaderRound();
      else if (gs.phase === 'reveal') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'categories_stop') {
      if (gs.phase === 'setup') this.beginCategoriesPlay();
      else if (gs.phase === 'play') this.beginCategoriesReview();
      else if (gs.phase === 'review') this.finishCategoriesRound();
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'chess_clock') {
      if (gs.phase === 'setup') this.beginChessClockDuel();
      else if (gs.phase === 'duel') this.finishChessClockRound(gs.activeTeam);
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'poison_honey') {
      if (gs.phase === 'setup') this.beginPoisonPlant('honey');
      else if (gs.phase === 'plant') {
        // Auto-pick required random poisons if host skips
        while (gs.selectedPoisonIndices.length < gs.poisonCountRequired) {
          const unused = gs.cards.map((_, i) => i).filter((i) => !gs.selectedPoisonIndices.includes(i));
          if (unused.length === 0) break;
          gs.selectedPoisonIndices.push(unused[0]);
        }
        gs.cards.forEach((c, idx) => {
          c.isPoison = gs.selectedPoisonIndices.includes(idx);
        });
        this.beginPoisonTaste();
      } else if (gs.phase === 'taste') {
        this.finishPoisonTurn(gs.bankedTurnPoints, 0);
      } else if (gs.phase === 'turn_result') {
        this.advanceAfterPoisonTurn();
      } else if (gs.phase === 'round_result') {
        this.nextRoundOrPodium();
      }
      return;
    }
    if (gs.gameId === 'safe_crack') {
      if (gs.phase === 'setup') this.beginSafeCrackRace();
      else if (gs.phase === 'race') this.finishSafeCrackRound('none');
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
    }
  }

  // === PHOTOGRAPHER HELPERS ===
  private beginPhotographerReveal(alreadyQueued = false, preserveNotice = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'photographer') return;
    if (!alreadyQueued) {
      const queue: PhotographerQueueItem[] = [];
      for (const [ownerId, urls] of Object.entries(gs.uploadedPhotos)) {
        for (const content of urls) queue.push({ id: genId(), ownerId, kind: 'photo', content });
      }
      for (const [ownerId, stories] of Object.entries(gs.uploadedStories)) {
        for (const content of stories) queue.push({ id: genId(), ownerId, kind: 'story', content });
      }
      gs.uploadedPhotos = {};
      gs.uploadedStories = {};
      gs.itemQueue = buildNoStreakTurnQueue(queue);
      gs.currentPhotoIndex = 0;
      if (gs.itemQueue.length === 0) {
        this.returnToLobby();
        return;
      }
      this.room.totalRounds = gs.itemQueue.length;
      this.room.currentRound = 1;
    }
    gs.phase = 'reveal_discuss';
    this.enterTimerlessPhase(preserveNotice);
    this.broadcastRoom();
  }

  private beginPhotographerVote(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'photographer') return;
    gs.phase = 'vote';
    gs.votes = {};
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishPhotographerRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'photographer') return;
    const currentItem = gs.itemQueue[gs.currentPhotoIndex];
    if (!currentItem) {
      this.nextRoundOrPodium();
      return;
    }
    const voteEntries = Object.entries(gs.votes).map(([voterId, targetId]) => ({ voterId, targetId }));
    const { pointsEarned, stealthBonus } = scorePhotographerRound({
      photographerId: currentItem.ownerId,
      playerIds: this.room.players.map((p) => p.id),
      votes: voteEntries
    });
    for (const p of this.room.players) p.score += pointsEarned[p.id] ?? 0;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';
    gs.roundResult = {
      itemKind: currentItem.kind,
      photographerId: currentItem.ownerId,
      photographerName: findName(currentItem.ownerId),
      votes: voteEntries.map((v) => ({
        voterId: v.voterId,
        voterName: findName(v.voterId),
        targetId: v.targetId,
        targetName: findName(v.targetId),
        isDecoy: v.voterId === currentItem.ownerId
      })),
      stealthBonus,
      pointsEarned
    };
    gs.phase = 'round_result';
    if (currentItem.kind === 'photo') currentItem.content = '';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === NOSEY HELPERS ===
  private beginNoseyInterrogate(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'nosey') return;
    for (const p of this.room.players) {
      if (gs.numbers[p.id] === undefined) gs.numbers[p.id] = 0;
    }
    gs.phase = 'interrogate';
    this.schedulePhaseTimer(120, () => this.beginNoseyVote());
    this.broadcastRoom();
  }

  private beginNoseyVote(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'nosey') return;
    gs.phase = 'vote';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishNoseyRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'nosey') return;
    const voteEntries = Object.entries(gs.votes).map(([voterId, targetIds]) => ({ voterId, targetIds }));
    const scored = scoreNoseyRound({
      outsiderIds: gs.outsiderIds,
      playerIds: this.room.players.map((p) => p.id),
      votes: voteEntries
    });
    for (const p of this.room.players) p.score += scored.pointsEarned[p.id] ?? 0;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';

    gs.roundResult = {
      outsiderIds: gs.outsiderIds,
      outsiderNames: gs.outsiderIds.map(findName),
      caughtOutsiderIds: scored.caughtOutsiderIds,
      escapedOutsiderIds: scored.escapedOutsiderIds,
      escapedByTie: scored.escapedByTie,
      realQuestion: gs.realQuestion,
      decoyQuestion: gs.decoyQuestion,
      votes: voteEntries,
      pointsEarned: scored.pointsEarned
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === CONVINCING LIE HELPERS ===
  private beginLieVote(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'convincing_lie') return;
    const entries: Array<{ id: string; text: string; isTruth: boolean; authorId?: string }> = [
      { id: 'truth', text: cleanBluffFormatting(gs.realAnswer), isTruth: true }
    ];
    for (const p of this.room.players) {
      const lie = gs.lies[p.id];
      if (lie) {
        entries.push({
          id: `lie_${p.id}`,
          text: cleanBluffFormatting(lie),
          isTruth: false,
          authorId: p.id
        });
      }
    }
    gs.shuffledEntries = fisherYatesShuffle(entries);
    gs.phase = 'vote';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishLieRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'convincing_lie') return;
    const voteEntries = Object.entries(gs.votes).map(([voterId, choiceId]) => ({ voterId, choiceId }));
    const pointsEarned = scoreConvincingLieRound({
      playerIds: this.room.players.map((p) => p.id),
      entries: gs.shuffledEntries,
      votes: voteEntries
    });
    for (const p of this.room.players) p.score += pointsEarned[p.id] ?? 0;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';
    gs.roundResult = {
      realAnswer: gs.realAnswer,
      entries: gs.shuffledEntries.map((e) => ({
        id: e.id,
        text: e.text,
        isTruth: e.isTruth,
        authorId: e.authorId,
        authorName: e.authorId ? findName(e.authorId) : undefined,
        isMine: false,
        voterNames: voteEntries.filter((v) => v.choiceId === e.id).map((v) => findName(v.voterId)),
        funnyVotes: 0,
        isFunniest: false
      })),
      pointsEarned
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === FREQUENCY HELPERS ===
  private beginFrequencyGuessPhase(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'frequency') return;
    if (!gs.clue) gs.clue = 'في المنتصف تقريباً';
    gs.phase = 'guess';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishFrequencyRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'frequency') return;
    const guessEntries = this.room.players
      .filter((p) => p.id !== gs.transmitterId && gs.guesses[p.id] !== undefined)
      .map((p) => ({
        playerId: p.id,
        value: gs.guesses[p.id]
      }));

    const scored = scoreFrequencyRound({
      transmitterId: gs.transmitterId,
      secretTarget: gs.secretTarget,
      guesses: guessEntries
    });

    for (const g of scored.guessResults) {
      const p = this.room.players.find((pl) => pl.id === g.playerId);
      if (p) p.score += g.points;
    }
    const tx = this.room.players.find((p) => p.id === gs.transmitterId);
    if (tx) tx.score += scored.transmitterPoints;

    gs.roundResult = {
      secretTarget: gs.secretTarget,
      clue: gs.clue,
      guesses: scored.guessResults.map((g) => {
        const p = this.room.players.find((pl) => pl.id === g.playerId);
        return {
          playerId: g.playerId,
          playerName: p?.name ?? '',
          avatar: p?.avatar ?? '🎯',
          value: g.value,
          points: g.points
        };
      }),
      transmitterPoints: scored.transmitterPoints
    };
    gs.phase = 'reveal';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === CRIME SCENE HELPERS ===
  private beginCrimeClue1(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'crime_scene') return;
    gs.phase = 'clue_1';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private beginCrimeInterrogate1(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'crime_scene') return;
    while (gs.selectedClues.length < 2) {
      const unused = gs.forensicTiles.filter((t) => !gs.selectedClues.includes(t));
      if (unused.length === 0) break;
      gs.selectedClues.push(unused[Math.floor(Math.random() * unused.length)]);
    }
    gs.phase = 'interrogate_1';
    this.schedulePhaseTimer(120, () => this.beginCrimeClue2());
    this.broadcastRoom();
  }

  private beginCrimeClue2(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'crime_scene') return;
    gs.phase = 'clue_2';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private beginCrimeDualVote(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'crime_scene') return;
    if (gs.selectedClues.length < 3) {
      const unused = gs.forensicTiles.filter((t) => !gs.selectedClues.includes(t));
      if (unused.length > 0) gs.selectedClues.push(unused[Math.floor(Math.random() * unused.length)]);
    }
    gs.phase = 'dual_vote';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishCrimeSceneRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'crime_scene') return;
    const voteEntries = Object.entries(gs.votes).map(([voterId, v]) => ({
      voterId,
      suspectId: v.suspectId,
      tool: v.tool
    }));
    const scored = scoreCrimeSceneRound({
      playerIds: this.room.players.map((p) => p.id),
      murdererId: gs.murdererId,
      accompliceId: gs.accompliceId,
      eyewitnessId: gs.eyewitnessId,
      trueCrimeTool: gs.trueCrimeTool,
      votes: voteEntries
    });
    for (const p of this.room.players) p.score += scored.pointsEarned[p.id] ?? 0;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';
    gs.roundResult = {
      murdererId: gs.murdererId,
      murdererName: findName(gs.murdererId),
      accompliceId: gs.accompliceId,
      accompliceName: gs.accompliceId ? findName(gs.accompliceId) : undefined,
      eyewitnessId: gs.eyewitnessId,
      eyewitnessName: findName(gs.eyewitnessId),
      trueCrimeTool: gs.trueCrimeTool,
      detectivesCaughtMurdererAndTool: scored.detectivesCaughtMurdererAndTool,
      escapedByTie: scored.escapedByTie,
      votes: voteEntries.map((v) => ({
        voterId: v.voterId,
        voterName: findName(v.voterId),
        suspectId: v.suspectId,
        tool: v.tool,
        isDecoy: v.voterId === gs.accompliceId
      })),
      pointsEarned: scored.pointsEarned
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === COURT HELPERS ===
  private beginCourtPleading(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'al_hadhb_court') return;
    if (!gs.judgeQuestion) {
      gs.judgeQuestion = 'ما الدليل القطعي الذي يثبت صحة موقف فريقكم في هذه القضية؟';
    }
    gs.phase = 'pleading';
    this.schedulePhaseTimer(150, () => this.beginCourtVerdict());
    this.broadcastRoom();
  }

  private beginCourtVerdict(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'al_hadhb_court') return;
    gs.phase = 'verdict';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishCourtRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'al_hadhb_court') return;
    const scored = scoreCourtRound({
      playerIds: this.room.players.map((p) => p.id),
      judgeId: gs.judgeId,
      prosecutionIds: gs.prosecutionIds,
      defenseIds: gs.defenseIds,
      jurorIds: gs.jurorIds,
      verdicts: gs.verdicts
    });
    for (const p of this.room.players) p.score += scored.pointsEarned[p.id] ?? 0;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';

    gs.roundResult = {
      winningSide: scored.winningSide,
      prosecutionWeightedVotes: scored.prosecutionWeightedVotes,
      defenseWeightedVotes: scored.defenseWeightedVotes,
      judgeVote: scored.judgeVote,
      jurorVotes: scored.jurorVotes.map((jv) => ({
        voterId: jv.voterId,
        voterName: findName(jv.voterId),
        choice: jv.choice
      })),
      bestAdvocateId: scored.bestAdvocateId,
      bestAdvocateName: scored.bestAdvocateId ? findName(scored.bestAdvocateId) : undefined,
      pointsEarned: scored.pointsEarned,
      allProsecutionExhibits: gs.prosecutionExhibits.map((e) => e.text),
      allDefenseExhibits: gs.defenseExhibits.map((e) => e.text)
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === TABOO HELPERS ===
  private drawNextTabooCard(gs: TabooServerState): void {
    const { item } = this.selectUnseenCategorizedItem('taboo', getTabooCards(), TABOO_PACKS);
    gs.currentCard = { id: item.id, word: item.word, forbidden: item.forbidden };
  }

  private beginTabooTurn(team: TabooTeam, preserveNotice = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'taboo') return;
    const teamPlayers = this.room.players.filter((p) => gs.teams[p.id] === team);
    const pool = teamPlayers.length > 0 ? teamPlayers : this.room.players;

    advanceRoleRound(this.room.roleHistory);
    const describerId = this.drawRoomRole('taboo', `describer_${team}`, pool);
    saveRoleAssignment(this.room.roleHistory, 'describer', describerId);

    gs.phase = 'turn';
    gs.activeTeam = team;
    gs.describerId = describerId;
    gs.skipsUsed = 0;
    gs.turnPoints = 0;
    gs.correctCount = 0;
    gs.buzzCount = 0;
    gs.buzzerLockedUntil = 0;
    gs.lastActionNotice = undefined;
    this.drawNextTabooCard(gs);
    this.schedulePhaseTimer(75, () => this.finishTabooTurn(), preserveNotice);
    this.broadcastRoom();
  }

  private finishTabooTurn(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'taboo') return;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';
    gs.turnSummary = {
      team: gs.activeTeam,
      describerName: findName(gs.describerId),
      pointsEarned: gs.turnPoints,
      correctCount: gs.correctCount,
      buzzCount: gs.buzzCount
    };
    gs.phase = 'turn_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private advanceAfterTabooTurn(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'taboo') return;
    gs.turnsRemainingInRound -= 1;
    if (gs.turnsRemainingInRound > 0) {
      const nextTeam: TabooTeam = gs.activeTeam === 'falcons' ? 'wolves' : 'falcons';
      this.beginTabooTurn(nextTeam);
      return;
    }

    const falconsGain = Math.max(0, gs.teamScores.falcons - gs.roundStartScores.falcons);
    const wolvesGain = Math.max(0, gs.teamScores.wolves - gs.roundStartScores.wolves);
    const winnerTeam: TabooTeam | 'tie' =
      falconsGain > wolvesGain ? 'falcons' : wolvesGain > falconsGain ? 'wolves' : 'tie';

    for (const p of this.room.players) {
      const pTeam = gs.teams[p.id];
      if (pTeam === 'falcons') {
        p.score += falconsGain * 25 + (winnerTeam === 'falcons' ? 50 : winnerTeam === 'tie' ? 25 : 0);
      } else if (pTeam === 'wolves') {
        p.score += wolvesGain * 25 + (winnerTeam === 'wolves' ? 50 : winnerTeam === 'tie' ? 25 : 0);
      }
    }

    gs.roundResult = {
      teamScores: { ...gs.teamScores },
      winnerTeam
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === TIME BOMB HELPERS ===
  private explodeTimeBomb(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'time_bomb' || gs.phase !== 'active') return;
    const loserId = gs.bombHolderId;
    const pointsEarned: Record<string, number> = {};
    for (const p of this.room.players) {
      if (p.id === loserId) {
        pointsEarned[p.id] = -20;
        p.score -= 20;
      } else {
        pointsEarned[p.id] = 25;
        p.score += 25;
      }
    }
    const loserName = this.room.players.find((p) => p.id === loserId)?.name ?? '';
    gs.roundResult = {
      loserId,
      loserName,
      prompt: gs.prompt,
      answerHistory: gs.previousAnswers.map((a) => ({ playerName: a.playerName, answer: a.answer })),
      pointsEarned
    };
    gs.phase = 'exploded';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === CODENAMES HELPERS ===
  private assignCodenamesSpymasters(
    gs: CodenamesServerState,
    playerIds: string[],
    excludePrevSpyIds: readonly string[] = []
  ): void {
    advanceRoleRound(this.room.roleHistory);
    const idSet = new Set(playerIds);
    const redPlayers = this.room.players.filter((p) => idSet.has(p.id) && gs.teams[p.id] === 'red');
    const bluePlayers = this.room.players.filter((p) => idSet.has(p.id) && gs.teams[p.id] === 'blue');
    const fallbackPlayers = this.room.players.filter((p) => idSet.has(p.id));

    const redPool = redPlayers.length > 0 ? redPlayers : fallbackPlayers;
    const redSpy = this.drawRoomRole('codenames', 'spymaster_red', redPool, excludePrevSpyIds);
    saveRoleAssignment(this.room.roleHistory, 'spymaster', redSpy);

    const bluePool = bluePlayers.length > 0 ? bluePlayers : fallbackPlayers;
    const blueExcludes = [...excludePrevSpyIds, redSpy];
    const blueSpy = this.drawRoomRole('codenames', 'spymaster_blue', bluePool, blueExcludes);
    saveRoleAssignment(this.room.roleHistory, 'spymaster', blueSpy);
    gs.redSpymasterId = redSpy;
    gs.blueSpymasterId = blueSpy;
  }

  private beginCodenamesCluePhase(preserveNotice = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'codenames') return;
    gs.phase = 'clue';
    gs.activeClue = undefined;
    gs.guessesMadeThisTurn = 0;
    gs.guessesAllowedThisTurn = 0;
    for (const t of gs.board) t.selectedByIds = [];

    const { spymasterSec } = getCodenamesTurnTimers(gs.effectiveDifficulty);
    if (gs.timerEnabled) {
      gs.turnDurationSeconds = spymasterSec;
      this.schedulePhaseTimer(
        spymasterSec,
        () => this.handleCodenamesSpymasterExpired(),
        preserveNotice
      );
    } else {
      gs.turnDurationSeconds = 0;
      this.enterTimerlessPhase(preserveNotice);
    }
    this.broadcastRoom();
  }

  private beginCodenamesGuessPhase(preserveNotice = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'codenames') return;
    gs.phase = 'guess';
    gs.timeoutStampLabel = undefined;
    const { guesserSec } = getCodenamesTurnTimers(gs.effectiveDifficulty);
    if (gs.timerEnabled) {
      gs.turnDurationSeconds = guesserSec;
      this.schedulePhaseTimer(
        guesserSec,
        () => this.handleCodenamesGuessExpired(),
        preserveNotice
      );
    } else {
      gs.turnDurationSeconds = 0;
      this.enterTimerlessPhase(preserveNotice);
    }
    this.broadcastRoom();
  }

  private handleCodenamesSpymasterExpired(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'codenames' || gs.phase !== 'clue' || gs.activeClue) return;
    gs.activeTeam = gs.activeTeam === 'red' ? 'blue' : 'red';
    gs.timeoutStampLabel = 'انتهى الوقت!';
    gs.turnNotice = '⏱️ انتهى وقت القائد! انتقل الدور لقائد الفريق الآخر.';
    this.beginCodenamesCluePhase(true);
  }

  private handleCodenamesGuessExpired(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'codenames' || gs.phase !== 'guess') return;
    gs.timeoutStampLabel = 'انتهى وقت التخمين!';
    this.switchCodenamesTurn('⏱️ انتهى وقت التخمين! انتقل الدور للفريق الآخر.');
  }

  private handleCodenamesClueTimeout(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'codenames') return;
    if (!gs.activeClue) {
      gs.activeTeam = gs.activeTeam === 'red' ? 'blue' : 'red';
      gs.timeoutStampLabel = undefined;
      gs.turnNotice = 'تم تخطي الدور، انتقل الدور للفريق الآخر!';
      this.beginCodenamesCluePhase(true);
    } else {
      this.beginCodenamesGuessPhase();
    }
  }

  private switchCodenamesTurn(notice: string): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'codenames') return;
    gs.activeTeam = gs.activeTeam === 'red' ? 'blue' : 'red';
    gs.turnNotice = notice;
    this.beginCodenamesCluePhase(true);
  }

  private finishCodenamesRound(
    winnerTeam: CodenamesTeam,
    reason: 'words' | 'bomb',
    bombTriggeredByTeam?: CodenamesTeam
  ): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'codenames') return;
    gs.timeoutStampLabel = undefined;
    const pointsEarned: Record<string, number> = {};
    const bonus = reason === 'bomb' ? 100 : 80;
    for (const p of this.room.players) {
      if (gs.teams[p.id] === winnerTeam) {
        pointsEarned[p.id] = bonus;
        p.score += bonus;
      } else {
        pointsEarned[p.id] = 0;
      }
    }
    gs.roundResult = {
      winnerTeam,
      reason,
      bombTriggeredByTeam,
      pointsEarned
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === HERD MENTALITY HELPERS ===
  private beginHerdClusterReview(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'herd_mentality') return;
    const submissions = this.getConnectedPlayers()
      .filter((p) => typeof gs.answers[p.id] === 'string' && gs.answers[p.id].trim().length > 0)
      .map((p) => ({
        playerId: p.id,
        playerName: p.name,
        avatar: p.avatar,
        rawText: gs.answers[p.id]
      }));
    gs.clusters = clusterHerdMentalityAnswers(submissions);
    gs.phase = 'cluster_review';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishHerdMentalityRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'herd_mentality') return;
    const scored = scoreHerdMentalityClusters(
      this.room.players.map((p) => p.id),
      gs.clusters
    );
    for (const p of this.room.players) p.score += scored.pointsEarned[p.id] ?? 0;
    gs.roundResult = {
      maxClusterSize: scored.maxClusterSize,
      awardedPointsEach: scored.awardedPointsEach,
      isTieTop: scored.isTieTop,
      clusters: scored.finalizedClusters,
      pointsEarned: scored.pointsEarned
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === MIND READER HELPERS ===
  private beginMindReaderGuess(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'mind_reader') return;
    if (gs.starPickIndex === undefined) {
      gs.starPickIndex = Math.floor(Math.random() * 4);
    }
    gs.phase = 'guess';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishMindReaderRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'mind_reader') return;
    const starPickIndex = gs.starPickIndex ?? 0;
    const scored = scoreMindReaderRound({
      playerIds: this.room.players.map((p) => p.id),
      starId: gs.starId,
      starPickIndex,
      guesses: gs.guesses
    });
    for (const p of this.room.players) p.score += scored.pointsEarned[p.id] ?? 0;

    gs.roundResult = {
      starPickIndex,
      starPickText: gs.options[starPickIndex],
      starPoints: scored.starPoints,
      guesses: this.room.players
        .filter((p) => p.id !== gs.starId && gs.guesses[p.id] !== undefined)
        .map((p) => ({
          playerId: p.id,
          playerName: p.name,
          avatar: p.avatar,
          pickIndex: gs.guesses[p.id],
          correct: gs.guesses[p.id] === starPickIndex,
          points: scored.pointsEarned[p.id] ?? 0
        }))
    };
    gs.phase = 'reveal';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === CATEGORIES STOP HELPERS ===
  private beginCategoriesPlay(preserveNotice = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'categories_stop') return;
    const letterPool = getCategoriesStopDataset().letters.map((l) => ({ id: l, letter: l }));
    const { item, resetPool } = selectUnseenItem(letterPool, this.room.playedHistory.categories_stop);
    this.emitHistoryUpdate('categories_stop', item.id, resetPool);

    gs.phase = 'play';
    gs.letter = item.letter;
    gs.drafts = {};
    gs.vetoedKeys = [];
    gs.stoppedById = undefined;
    gs.stoppedByName = undefined;
    gs.reviewSnapshot = undefined;
    this.enterTimerlessPhase(preserveNotice);
    this.broadcastRoom();
  }

  private recomputeCategoriesReview(gs: CategoriesStopServerState): void {
    const evaluated = evaluateCategoriesStopRound({
      playerIds: this.getConnectedPlayers().map((p) => p.id),
      letter: gs.letter,
      categoryIds: gs.selectedCategoryIds,
      drafts: gs.drafts,
      vetoedKeys: new Set(gs.vetoedKeys)
    });
    gs.reviewSnapshot = evaluated;
  }

  private beginCategoriesReview(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'categories_stop') return;
    gs.phase = 'review';
    this.recomputeCategoriesReview(gs);
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishCategoriesRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'categories_stop') return;
    if (!gs.reviewSnapshot) this.recomputeCategoriesReview(gs);
    const totals = gs.reviewSnapshot?.roundTotals ?? {};
    for (const p of this.room.players) {
      p.score += totals[p.id] ?? 0;
    }
    gs.roundResult = {
      letter: gs.letter,
      stoppedByName: gs.stoppedByName,
      standings: this.getConnectedPlayers()
        .map((p) => ({
          playerId: p.id,
          playerName: p.name,
          avatar: p.avatar,
          points: totals[p.id] ?? 0
        }))
        .sort((a, b) => b.points - a.points)
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === CHESS CLOCK HELPERS ===
  private scheduleChessClockActiveTimer(gs: ChessClockServerState, preserveNotice = true): void {
    const remainingMs = Math.max(1000, gs.clocksMs[gs.activeTeam]);
    gs.turnStartedAt = Date.now();
    this.schedulePhaseTimer(
      Math.max(1, Math.ceil(remainingMs / 1000)),
      () => {
        gs.clocksMs[gs.activeTeam] = 0;
        this.finishChessClockRound(gs.activeTeam);
      },
      preserveNotice
    );
    this.room.phaseTotalSeconds = 90;
    this.room.phaseEndsAt = Date.now() + remainingMs;
  }

  private beginChessClockDuel(preserveNotice = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'chess_clock') return;
    const teamPlayers = this.room.players.filter((p) => gs.teams[p.id] === gs.activeTeam);

    advanceRoleRound(this.room.roleHistory);
    const speakerId = this.drawRoomRole(
      'chess_clock',
      `speaker_${gs.activeTeam}`,
      teamPlayers.length > 0 ? teamPlayers : this.room.players
    );
    saveRoleAssignment(this.room.roleHistory, 'describer', speakerId);

    const { item } = this.selectUnseenCategorizedItem(
      'chess_clock',
      getChessClockPrompts(),
      CHESS_CLOCK_PACKS
    );

    gs.phase = 'duel';
    gs.activeSpeakerId = speakerId;
    gs.prompt = item.text;
    gs.clocksMs = { gold: 90_000, purple: 90_000 };
    gs.lastPasserTeam = undefined;
    gs.rejectCooldownUntil = 0;
    gs.passCount = 0;
    this.scheduleChessClockActiveTimer(gs, preserveNotice);
    this.broadcastRoom();
  }

  private finishChessClockRound(loserTeam: ChessClockTeam): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'chess_clock') return;
    const winnerTeam: ChessClockTeam = loserTeam === 'gold' ? 'purple' : 'gold';
    const pointsEarned: Record<string, number> = {};
    for (const p of this.room.players) {
      if (gs.teams[p.id] === winnerTeam) {
        pointsEarned[p.id] = 80;
        p.score += 80;
      } else {
        pointsEarned[p.id] = 0;
      }
    }
    gs.roundResult = {
      winnerTeam,
      loserTeam,
      finalClocksMs: { ...gs.clocksMs },
      pointsEarned
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === POISON HONEY HELPERS ===
  private beginPoisonPlant(placingTeam: PoisonHoneyTeam, preserveNotice = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'poison_honey') return;
    const { item, resetPool } = selectUnseenItem(getPoisonHoneyItems(), this.room.playedHistory.poison_honey);
    this.emitHistoryUpdate('poison_honey', item.id, resetPool);

    const connectedCount = this.getConnectedPlayers().length || this.room.players.length;
    gs.placingTeam = placingTeam;
    gs.tastingTeam = placingTeam === 'honey' ? 'wasp' : 'honey';
    gs.itemId = item.id;
    gs.prompt = item.prompt;
    gs.category = item.category;
    gs.poisonCountRequired = connectedCount >= 8 ? 2 : 1;
    gs.cards = fisherYatesShuffle([...item.realAnswers]).slice(0, 6).map((text, index) => ({
      index,
      text,
      isPoison: false,
      revealed: false
    }));
    gs.selectedPoisonIndices = [];
    gs.bankedTurnPoints = 0;
    gs.eatenSafeCount = 0;
    gs.hitPoison = false;
    gs.lastActionNotice = undefined;
    gs.phase = 'plant';
    this.enterTimerlessPhase(preserveNotice);
    this.broadcastRoom();
  }

  private beginPoisonTaste(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'poison_honey') return;
    gs.phase = 'taste';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishPoisonTurn(tastingPointsEarned: number, placingPointsEarned: number): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'poison_honey') return;
    gs.turnSummary = {
      placingTeam: gs.placingTeam,
      tastingTeam: gs.tastingTeam,
      hitPoison: gs.hitPoison,
      tastingPointsEarned,
      placingPointsEarned
    };
    gs.phase = 'turn_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private advanceAfterPoisonTurn(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'poison_honey') return;
    gs.turnsRemainingInRound -= 1;
    if (gs.turnsRemainingInRound > 0) {
      this.beginPoisonPlant(gs.tastingTeam);
      return;
    }

    const winnerTeam: PoisonHoneyTeam | 'tie' =
      gs.teamScores.honey > gs.teamScores.wasp
        ? 'honey'
        : gs.teamScores.wasp > gs.teamScores.honey
          ? 'wasp'
          : 'tie';
    for (const p of this.room.players) {
      const t = gs.teams[p.id];
      if (t) {
        p.score += gs.teamScores[t] + (winnerTeam === t ? 30 : 0);
      }
    }
    gs.roundResult = {
      teamScores: { ...gs.teamScores },
      winnerTeam
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === SAFE CRACK HELPERS ===
  private beginSafeCrackRace(preserveNotice = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'safe_crack') return;
    const activeIds = this.getConnectedPlayers().map((p) => p.id);
    const redIds = activeIds.filter((id) => gs.teams[id] === 'red');
    const blueIds = activeIds.filter((id) => gs.teams[id] === 'blue');

    const redPuzzle = generateSafeCrackPuzzle(redIds);
    const bluePuzzle = generateSafeCrackPuzzle(blueIds);

    gs.redSecretCode = redPuzzle.secretCode;
    gs.blueSecretCode = bluePuzzle.secretCode;
    gs.redCluesByPlayer = redPuzzle.cluesByPlayer;
    gs.blueCluesByPlayer = bluePuzzle.cluesByPlayer;
    gs.redAttempts = [];
    gs.blueAttempts = [];
    gs.redCracked = false;
    gs.blueCracked = false;
    gs.turnNotice = undefined;
    gs.phase = 'race';
    this.schedulePhaseTimer(100, () => this.finishSafeCrackRound('none'), preserveNotice);
    this.broadcastRoom();
  }

  private finishSafeCrackRound(winnerTeam: SafeCrackTeam | 'none'): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'safe_crack') return;
    const pointsEarned: Record<string, number> = {};
    for (const p of this.room.players) {
      if (winnerTeam !== 'none' && gs.teams[p.id] === winnerTeam) {
        pointsEarned[p.id] = 100;
        p.score += 100;
      } else {
        pointsEarned[p.id] = 0;
      }
    }
    gs.roundResult = {
      winnerTeam,
      secretCode:
        winnerTeam === 'blue'
          ? gs.blueSecretCode
          : gs.redSecretCode,
      redAttemptsCount: gs.redAttempts.length,
      blueAttemptsCount: gs.blueAttempts.length,
      pointsEarned
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }
}

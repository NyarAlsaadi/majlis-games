import {
  GAMES_META,
  type ActiveGameClientState,
  type AlHadhbCourtClientState,
  type CodenamesCardColor,
  type CodenamesClientState,
  type CodenamesTeam,
  type ConvincingLieClientState,
  type CourtBriefEntry,
  type CourtExhibitItem,
  type CourtObjectionBanner,
  type CourtRole,
  type CourtSide,
  type CrimeSceneClientState,
  type FrequencyClientState,
  type GameId,
  type MarketItemDef,
  type MarketTickerItem,
  type NoseyClientState,
  type PhotographerClientState,
  type PhotographerMode,
  type PlayedHistory,
  type RoomClientSnapshot,
  type RoomStatus,
  type SuspectProfile,
  type TabooClientState,
  type TabooTeam,
  type TimeBombClientState,
  type TradeOffer,
  type TradingMarketClientState,
  type WhisperChainClientState,
  type WhisperChainView
} from '../shared/types.ts';
import { NOSEY_QUESTIONS } from '../shared/datasets/noseyQuestions.ts';
import { CONVINCING_LIES } from '../shared/datasets/convincingLies.ts';
import { FREQUENCY_SPECTRUMS } from '../shared/datasets/frequencySpectrums.ts';
import { TABOO_CARDS } from '../shared/datasets/tabooCards.ts';
import { TIME_BOMB_PROMPTS } from '../shared/datasets/timeBombPrompts.ts';
import { CODENAMES_WORDS } from '../shared/datasets/codenamesWords.ts';
import {
  advanceRoleRound,
  balanceCodenamesTeams,
  balanceTabooTeams,
  bridgeWhisperChainOnRemoval,
  buildNoStreakTurnQueue,
  buildWhisperChains,
  cleanBluffFormatting,
  computeNoseyStats,
  fisherYatesShuffle,
  generateCodenamesBoard,
  generateCourtCase,
  generateCrimeSceneSetup,
  generateMarketRoundSetup,
  getNoseyOutsiderCount,
  getTimeBombVetoThreshold,
  isDuplicateLie,
  isTruthMatch,
  normalizeArabicText,
  pickBalancedRolePlayer,
  saveRoleAssignment,
  scoreConvincingLieFunniest,
  scoreConvincingLieRound,
  scoreCourtRound,
  scoreCrimeSceneRound,
  scoreFrequencyRound,
  scoreNoseyRound,
  scorePhotographerRound,
  scoreTradingMarketRound,
  selectUnseenItem,
  toArabicDigits,
  validateAndExecuteTrade,
  validateCodenamesClue,
  type WhisperChainInternal
} from './gameLogic.ts';
import { parseNormalizedNumber } from '../utils/digits.ts';

export interface PlayerInternal {
  id: string;
  peerId: string;
  name: string;
  avatar: string;
  score: number;
  connected: boolean;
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
  profiles: SuspectProfile[];
  forensicTiles: string[];
  selectedClues: string[];
  votes: Record<string, { suspectId: string; tool: string }>;
  roundResult?: CrimeSceneClientState['roundResult'];
}

interface TradingMarketServerState {
  gameId: 'trading_market';
  phase: 'leaks' | 'trading' | 'market_close';
  readyLeakIds: string[];
  roundItems: MarketItemDef[];
  finalPrices: Record<string, number>;
  cash: Record<string, number>;
  inventories: Record<string, Record<string, number>>;
  leaks: Record<string, { itemId: string; itemName: string; text: string }>;
  offers: TradeOffer[];
  tradeFeed: MarketTickerItem[];
  roundResult?: TradingMarketClientState['roundResult'];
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
  fuseEndsAt: number;
  receiveLockedUntil: number;
  vetoWindowEndsAt: number;
  vetoVoterIds: string[];
  passCount: number;
  vetoAlert?: string;
  roundResult?: TimeBombClientState['roundResult'];
}

interface WhisperChainServerState {
  gameId: 'whisper_chain';
  phase: 'write_rumor' | 'relay_step' | 'reveal_chains' | 'vote_awards' | 'round_result';
  totalSteps: number;
  currentStep: number;
  chains: WhisperChainInternal[];
  flashOpenedAt: Record<string, number>;
  flashExpiresAt: Record<string, number>;
  revealChainIndex: number;
  distortedVotes: Record<string, string>;
  memoryVotes: Record<string, string>;
  roundResult?: WhisperChainClientState['roundResult'];
}

interface CodenamesServerState {
  gameId: 'codenames';
  phase: 'setup' | 'clue' | 'guess' | 'round_result';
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
  guessesMadeThisTurn: number;
  guessesAllowedThisTurn: number;
  turnNotice?: string;
  roundResult?: CodenamesClientState['roundResult'];
}

type ServerGameState =
  | PhotographerServerState
  | NoseyServerState
  | ConvincingLieServerState
  | FrequencyServerState
  | CrimeSceneServerState
  | TradingMarketServerState
  | CourtServerState
  | TabooServerState
  | TimeBombServerState
  | WhisperChainServerState
  | CodenamesServerState;

export interface RoomInternal {
  code: string;
  hostId: string;
  status: RoomStatus;
  selectedGameId: GameId | null;
  photographerMode: PhotographerMode;
  totalRounds: number;
  currentRound: number;
  players: PlayerInternal[];
  readyPlayerIds: string[];
  roleHistory: Record<string, string[]>;
  playedHistory: PlayedHistory;
  gameState: ServerGameState | null;
  phaseEndsAt: number | null;
  phaseTotalSeconds: number;
  phaseToken: number;
  allDoneFlash?: boolean;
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
    nosey: [],
    convincing_lie: [],
    frequency: [],
    crime_scene: [],
    trading_market: [],
    al_hadhb_court: [],
    taboo: [],
    time_bomb: [],
    whisper_chain: [],
    codenames: []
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

const OFFER_TTL_MS = 20_000;

export class HostGameEngine {
  private room: RoomInternal;
  private transport: HostTransport;
  private timer?: ReturnType<typeof setTimeout>;
  private flashTimer?: ReturnType<typeof setTimeout>;
  private marketSweepTimer?: ReturnType<typeof setInterval>;
  private currentPhaseExpireCb?: () => void;
  private pendingFlashAdvance = false;
  private flashDelayMs: number;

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
      this.room = {
        ...params.existingRoom,
        photographerMode: params.existingRoom.photographerMode || 'photos',
        playedHistory: sanitizePlayedHistory(params.existingRoom.playedHistory),
        readyPlayerIds: Array.isArray(params.existingRoom.readyPlayerIds)
          ? params.existingRoom.readyPlayerIds
          : []
      };
      for (const p of this.room.players) {
        if (p.id === this.room.hostId) {
          p.peerId = params.hostPeerId;
          p.connected = true;
        } else {
          p.connected = false;
        }
      }
      if (this.room.status === 'playing' && this.room.gameState?.gameId === 'time_bomb' && this.room.gameState.phase === 'active') {
        const remMs = Math.max(1000, this.room.gameState.fuseEndsAt - Date.now());
        this.scheduleHiddenTimer(remMs, () => this.explodeTimeBomb());
      } else if (this.room.phaseEndsAt && this.room.status === 'playing') {
        const remainingSec = Math.max(1, Math.ceil((this.room.phaseEndsAt - Date.now()) / 1000));
        this.schedulePhaseTimer(remainingSec, () => this.advancePhaseNow());
      }
      if (
        this.room.status === 'playing' &&
        this.room.gameState?.gameId === 'trading_market' &&
        this.room.gameState.phase === 'trading'
      ) {
        this.startMarketSweepTimer();
      }
    } else {
      const hostId = params.hostId || genId();
      this.room = {
        code: params.roomCode,
        hostId,
        status: 'lobby',
        selectedGameId: null,
        photographerMode: 'photos',
        totalRounds: 3,
        currentRound: 0,
        players: [
          {
            id: hostId,
            peerId: params.hostPeerId,
            name: this.cleanName(params.hostName) || 'المضيف',
            avatar: this.cleanAvatar(params.hostAvatar),
            score: 0,
            connected: true
          }
        ],
        readyPlayerIds: [],
        roleHistory: {},
        playedHistory: sanitizePlayedHistory(params.playedHistory),
        gameState: null,
        phaseEndsAt: null,
        phaseTotalSeconds: 0,
        phaseToken: 0,
        lastActivityAt: Date.now()
      };
    }
  }

  public destroy(): void {
    this.clearTimer();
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
    if (this.marketSweepTimer) {
      clearInterval(this.marketSweepTimer);
      this.marketSweepTimer = undefined;
    }
    this.currentPhaseExpireCb = undefined;
    this.pendingFlashAdvance = false;
    this.room.allDoneFlash = false;
  }

  private startMarketSweepTimer(): void {
    if (this.marketSweepTimer) clearInterval(this.marketSweepTimer);
    this.marketSweepTimer = setInterval(() => {
      if (this.pruneExpiredOffers()) {
        this.broadcastRoom();
      }
    }, 2000);
  }

  private pruneExpiredOffers(): boolean {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'trading_market' || gs.phase !== 'trading') return false;
    const now = Date.now();
    let changed = false;
    for (const offer of gs.offers) {
      if (offer.status === 'pending' && now >= offer.expiresAt) {
        offer.status = 'expired';
        changed = true;
      }
    }
    return changed;
  }

  private enterTimerlessPhase(preserveNotice = false): void {
    this.clearTimer();
    if (!preserveNotice) {
      this.room.systemNotice = null;
    }
    this.room.phaseToken += 1;
    this.room.phaseTotalSeconds = 0;
    this.room.phaseEndsAt = null;
  }

  private schedulePhaseTimer(seconds: number, onExpire: () => void, preserveNotice = false): void {
    this.clearTimer();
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

  private scheduleHiddenTimer(ms: number, onExpire: () => void, preserveNotice = false): void {
    this.clearTimer();
    if (!preserveNotice) {
      this.room.systemNotice = null;
    }
    this.room.phaseToken += 1;
    const expectedToken = this.room.phaseToken;
    this.currentPhaseExpireCb = onExpire;
    this.room.phaseTotalSeconds = 0;
    this.room.phaseEndsAt = null;
    this.timer = setTimeout(() => {
      if (this.room.phaseToken !== expectedToken) return;
      onExpire();
    }, ms);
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

  public handleJoin(
    peerId: string,
    rawName?: string,
    rawAvatar?: string
  ): { ok: boolean; snapshot?: RoomClientSnapshot; error?: string } {
    const name = this.cleanName(rawName);
    const avatar = this.cleanAvatar(rawAvatar);
    if (!name) return { ok: false, error: 'الرجاء كتابة اسمك أولاً' };
    if (this.room.players.length >= 15) {
      return { ok: false, error: 'الغرفة مكتملة (الحد الأقصى 15 لاعباً)' };
    }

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

    const player: PlayerInternal = {
      id: genId(),
      peerId,
      name: finalName,
      avatar,
      score: 0,
      connected: true
    };
    this.room.players.push(player);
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
    this.touch();
    const snapshot = this.buildSnapshot(existing.id);
    this.broadcastRoom();
    return { ok: true, snapshot };
  }

  public handleDisconnect(peerId: string): void {
    const p = this.room.players.find((pl) => pl.peerId === peerId && pl.id !== this.room.hostId);
    if (!p || !p.connected) return;
    p.connected = false;
    this.touch();

    if (this.room.status === 'how_to_play') {
      if (this.checkReadyGateComplete()) return;
    }

    if (this.room.status === 'playing' && this.room.gameState) {
      if (this.handleMidGameParticipantRemoved(p.id, false)) {
        return;
      }
      if (this.isCriticalRoleHolder(p.id)) {
        this.handleCriticalRoleDeparture(false);
        return;
      }
      if (this.checkAutoAdvance()) return;
    }
    this.broadcastRoom();
  }

  private handleMidGameParticipantRemoved(removedId: string, wasKicked: boolean): boolean {
    const gs = this.room.gameState;
    if (!gs) return false;
    const connected = this.getConnectedPlayers();
    const activeIds = connected.map((p) => p.id);

    if (gs.gameId === 'taboo') {
      if (wasKicked) {
        delete gs.teams[removedId];
      }
      if (gs.phase === 'turn' && gs.describerId === removedId) {
        const teamIds = activeIds.filter((id) => gs.teams[id] === gs.activeTeam);
        if (teamIds.length === 0) {
          this.finishTabooTurn();
          return true;
        }
        gs.describerId = pickBalancedRolePlayer(teamIds, 'describer', this.room.roleHistory);
        gs.lastActionNotice = 'تم استبدال المتحدث تلقائياً لمتابعة الدور';
        this.broadcastRoom();
        return true;
      }
    }

    if (gs.gameId === 'time_bomb' && gs.phase === 'active') {
      if (gs.bombHolderId === removedId && activeIds.length > 0) {
        gs.bombHolderId = activeIds[0];
        gs.receiveLockedUntil = Date.now() + 800;
        gs.vetoWindowEndsAt = 0;
        gs.vetoVoterIds = [];
        gs.vetoAlert = '💣 انتقلت القنبلة تلقائياً للاعب التالي!';
        this.broadcastRoom();
        return true;
      }
    }

    if (gs.gameId === 'whisper_chain') {
      if (gs.phase === 'write_rumor' && wasKicked) {
        gs.chains = gs.chains.filter((c) => c.originPlayerId !== removedId);
        bridgeWhisperChainOnRemoval(gs.chains, gs.currentStep, removedId, activeIds);
      } else if (gs.phase === 'relay_step') {
        bridgeWhisperChainOnRemoval(gs.chains, gs.currentStep, removedId, activeIds);
      }
      if (this.checkAutoAdvance()) return true;
    }

    if (gs.gameId === 'codenames') {
      if (wasKicked) {
        delete gs.teams[removedId];
      }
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
          gs.redSpymasterId = redTeam[0];
          gs.turnNotice = 'تم تعيين قائد جديد للفريق الأحمر';
        }
        if (gs.blueSpymasterId === removedId) {
          gs.blueSpymasterId = blueTeam[0];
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
        return false; // Let handleCriticalRoleDeparture restart/recover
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

    if (event === 'room:set_rounds') {
      if (!isHost || this.room.status !== 'lobby') return;
      const rounds = Math.max(1, Math.min(5, Math.floor(Number(payload?.totalRounds) || 3)));
      this.room.totalRounds = rounds;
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

      this.clearTimer();
      for (const p of this.room.players) p.score = 0;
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

    if (event === 'host:adjust_timer') {
      if (!isHost || this.room.status !== 'playing' || !gs) return;
      const rawDelta = Math.round(Number(payload?.deltaSeconds) || 0);
      if (!rawDelta) return;
      const deltaSeconds = Math.max(-60, Math.min(60, rawDelta));
      const now = Date.now();

      if (gs.gameId === 'time_bomb' && gs.phase === 'active') {
        const nextFuseEndsAt = Math.max(now + 3000, Math.min(now + 180000, gs.fuseEndsAt + deltaSeconds * 1000));
        gs.fuseEndsAt = nextFuseEndsAt;
        this.scheduleHiddenTimer(nextFuseEndsAt - now, () => this.explodeTimeBomb(), true);
        this.touch();
        for (const p of this.getConnectedPlayers()) {
          this.transport.sendToPlayer(p.id, 'timer:adjusted', {
            type: 'TIMER_ADJUSTED',
            deltaSeconds,
            newPhaseEndsAt: null
          });
        }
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

        if (gs.gameId === 'trading_market') {
          for (const offer of gs.offers) {
            if (offer.status === 'pending' && (offer.fromId === targetId || offer.toId === targetId)) {
              offer.status = 'cancelled';
            }
          }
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

    // === GAME 1: PHOTOGRAPHER / STORIES / COCKTAIL ===
    if (event === 'photographer:set_required_photos') {
      if (!isHost || this.room.status !== 'playing' || !gs || gs.gameId !== 'photographer' || gs.phase !== 'upload') return;
      const nextCount = Number(payload?.requiredPhotos) === 2 ? 2 : 1;
      gs.requiredPhotos = nextCount;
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

    // === GAME 2: NOSEY ===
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

    // === GAME 3: CONVINCING LIE ===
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

    // === GAME 4: FREQUENCY ===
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

    // === GAME 5: CRIME SCENE ===
    if (event === 'crime:ready_night') {
      if (!gs || gs.gameId !== 'crime_scene' || gs.phase !== 'night') return;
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

    // === GAME 6: TRADING MARKET ===
    if (event === 'market:ready_leaks') {
      if (!gs || gs.gameId !== 'trading_market' || gs.phase !== 'leaks') return;
      if (!gs.readyLeakIds.includes(playerId)) {
        gs.readyLeakIds.push(playerId);
      }
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'market:propose_trade') {
      if (!gs || gs.gameId !== 'trading_market' || gs.phase !== 'trading') return;
      this.pruneExpiredOffers();
      const toId = typeof payload?.toId === 'string' ? payload.toId : '';
      const toPlayer = this.room.players.find((p) => p.id === toId);
      if (!toPlayer || toPlayer.id === playerId) {
        cb?.({ ok: false, error: 'تاجر غير صالح' });
        return;
      }
      const offerCash = Math.max(0, Math.floor(parseNormalizedNumber(payload?.offerCash as string | number) ?? 0));
      const requestCash = Math.max(0, Math.floor(parseNormalizedNumber(payload?.requestCash as string | number) ?? 0));
      const offerItems = (payload?.offerItems as Record<string, number>) ?? {};
      const requestItems = (payload?.requestItems as Record<string, number>) ?? {};

      const check = validateAndExecuteTrade(
        { cash: gs.cash[playerId] ?? 0, inventory: gs.inventories[playerId] ?? {} },
        { cash: gs.cash[toPlayer.id] ?? 0, inventory: gs.inventories[toPlayer.id] ?? {} },
        { offerCash, offerItems, requestCash, requestItems }
      );
      if (!check.ok) {
        cb?.({ ok: false, error: check.error });
        return;
      }

      const now = Date.now();
      gs.offers.push({
        id: genId(),
        fromId: playerId,
        fromName: player.name,
        toId: toPlayer.id,
        toName: toPlayer.name,
        offerCash,
        offerItems,
        requestCash,
        requestItems,
        status: 'pending',
        createdAt: now,
        expiresAt: now + OFFER_TTL_MS
      });
      this.touch();
      cb?.({ ok: true });
      this.broadcastRoom();
      return;
    }

    if (event === 'market:respond_trade') {
      if (!gs || gs.gameId !== 'trading_market' || gs.phase !== 'trading') return;
      this.pruneExpiredOffers();
      const offer = gs.offers.find(
        (o) => o.id === payload?.offerId && o.toId === playerId && o.status === 'pending'
      );
      if (!offer) {
        cb?.({ ok: false, error: 'انتهت صلاحية العرض أو لم يعد متاحاً' });
        this.broadcastRoom();
        return;
      }
      if (!payload?.accept) {
        offer.status = 'rejected';
        this.touch();
        cb?.({ ok: true });
        this.broadcastRoom();
        return;
      }

      const res = validateAndExecuteTrade(
        { cash: gs.cash[offer.fromId] ?? 0, inventory: gs.inventories[offer.fromId] ?? {} },
        { cash: gs.cash[offer.toId] ?? 0, inventory: gs.inventories[offer.toId] ?? {} },
        {
          offerCash: offer.offerCash,
          offerItems: offer.offerItems,
          requestCash: offer.requestCash,
          requestItems: offer.requestItems
        }
      );
      if (!res.ok || !res.nextFrom || !res.nextTo) {
        offer.status = 'cancelled';
        cb?.({ ok: false, error: res.error ?? 'تعذر إتمام الصفقة لتغير الرصيد' });
        this.broadcastRoom();
        return;
      }

      gs.cash[offer.fromId] = res.nextFrom.cash;
      gs.inventories[offer.fromId] = res.nextFrom.inventory;
      gs.cash[offer.toId] = res.nextTo.cash;
      gs.inventories[offer.toId] = res.nextTo.inventory;
      offer.status = 'accepted';

      const itemById = new Map(gs.roundItems.map((i) => [i.id, i]));
      const describeSide = (c: number, items: Record<string, number>) => {
        const parts: string[] = [];
        if (c > 0) parts.push(`${c} ريال`);
        for (const [itemId, q] of Object.entries(items)) {
          if (q > 0) parts.push(`${itemById.get(itemId)?.emoji ?? ''} ${itemById.get(itemId)?.name ?? itemId} ×${q}`);
        }
        return parts.join(' + ') || 'بدون مقابل';
      };
      gs.tradeFeed.unshift({
        id: genId(),
        text: `صفقة تمت 🤝: ${offer.fromName} (${describeSide(offer.offerCash, offer.offerItems)}) ⇄ ${offer.toName} (${describeSide(offer.requestCash, offer.requestItems)})`,
        ts: Date.now()
      });
      gs.tradeFeed = gs.tradeFeed.slice(0, 12);

      this.touch();
      cb?.({ ok: true });
      this.broadcastRoom();
      return;
    }

    if (event === 'market:cancel_trade') {
      if (!gs || gs.gameId !== 'trading_market' || gs.phase !== 'trading') return;
      this.pruneExpiredOffers();
      const offer = gs.offers.find(
        (o) => o.id === payload?.offerId && o.fromId === playerId && o.status === 'pending'
      );
      if (!offer) return;
      offer.status = 'cancelled';
      this.touch();
      this.broadcastRoom();
      return;
    }

    // === GAME 7: AL-HADHB COURT (REALISTIC COURTROOM) ===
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
      this.touch();
      for (const p of this.getConnectedPlayers()) {
        this.transport.sendToPlayer(p.id, 'court:gavel', { judgeName: player.name });
      }
      return;
    }

    if (event === 'court:spotlight_question') {
      if (!gs || gs.gameId !== 'al_hadhb_court' || gs.phase !== 'pleading') return;
      if (playerId !== gs.judgeId) return;
      if (!gs.judgeQuestion) {
        gs.judgeQuestion = 'ما هو المستند القطعي الذي يثبت حق موكلكم في هذه الواقعة؟';
      }
      gs.judgeQuestionSpotlighted = true;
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

    // === GAME 8: TABOO ===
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

    // === GAME 9: TIME BOMB ===
    if (event === 'bomb:pass') {
      if (!gs || gs.gameId !== 'time_bomb' || gs.phase !== 'active') return;
      if (playerId !== gs.bombHolderId) return;
      const now = Date.now();
      if (now < gs.receiveLockedUntil) {
        cb?.({ ok: false, error: 'قل إجابتك أولاً قبل التمرير!' });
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

      gs.lastPasserId = playerId;
      gs.bombHolderId = nextTargetId;
      gs.passCount += 1;
      gs.receiveLockedUntil = now + 800;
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
        gs.bombHolderId = gs.lastPasserId;
        gs.lastPasserId = undefined;
        gs.vetoWindowEndsAt = 0;
        gs.vetoVoterIds = [];
        gs.receiveLockedUntil = now + 800;
        gs.vetoAlert = '🚫 تم رفض الإجابة! ارتدت القنبلة إليك!';
      }
      this.touch();
      this.broadcastRoom();
      return;
    }

    // === GAME 10: WHISPER CHAIN ===
    if (event === 'whisper:submit_rumor') {
      if (!gs || gs.gameId !== 'whisper_chain' || gs.phase !== 'write_rumor') return;
      const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 160) : '';
      if (text.length < 4) {
        cb?.({ ok: false, error: 'اكتب إشاعة واضحة من ٤ أحرف على الأقل' });
        return;
      }
      const chain = gs.chains.find((c) => c.originPlayerId === playerId);
      if (!chain) return;
      chain.steps[0] = { stepIndex: 0, authorId: playerId, text };
      cb?.({ ok: true });
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'whisper:open_flash') {
      if (!gs || gs.gameId !== 'whisper_chain' || gs.phase !== 'relay_step') return;
      const chain = gs.chains.find((c) => c.assigneeOrder[gs.currentStep] === playerId);
      if (!chain || gs.flashOpenedAt[playerId]) return;
      const now = Date.now();
      gs.flashOpenedAt[playerId] = now;
      gs.flashExpiresAt[playerId] = now + 14000;
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'whisper:close_flash') {
      if (!gs || gs.gameId !== 'whisper_chain' || gs.phase !== 'relay_step') return;
      if (!gs.flashOpenedAt[playerId]) return;
      gs.flashExpiresAt[playerId] = Date.now() - 1;
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'whisper:submit_rewrite') {
      if (!gs || gs.gameId !== 'whisper_chain' || gs.phase !== 'relay_step') return;
      const chain = gs.chains.find((c) => c.assigneeOrder[gs.currentStep] === playerId);
      if (!chain) return;
      const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 160) : '';
      if (text.length < 2) {
        cb?.({ ok: false, error: 'أعد كتابة ما تذكرته أولاً' });
        return;
      }
      chain.steps[gs.currentStep] = { stepIndex: gs.currentStep, authorId: playerId, text };
      cb?.({ ok: true });
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'whisper:next_chain') {
      if (!isHost || !gs || gs.gameId !== 'whisper_chain' || gs.phase !== 'reveal_chains') return;
      if (gs.revealChainIndex + 1 < gs.chains.length) {
        gs.revealChainIndex += 1;
        this.enterTimerlessPhase();
        this.broadcastRoom();
      } else {
        this.beginWhisperAwardVote();
      }
      return;
    }

    if (event === 'whisper:vote_awards') {
      if (!gs || gs.gameId !== 'whisper_chain' || gs.phase !== 'vote_awards') return;
      const distortedChainId =
        typeof payload?.distortedChainId === 'string' ? payload.distortedChainId : '';
      const memoryPlayerId =
        typeof payload?.memoryPlayerId === 'string' ? payload.memoryPlayerId : '';
      if (distortedChainId && gs.chains.some((c) => c.chainId === distortedChainId)) {
        gs.distortedVotes[playerId] = distortedChainId;
      }
      if (memoryPlayerId && memoryPlayerId !== playerId && this.room.players.some((p) => p.id === memoryPlayerId)) {
        gs.memoryVotes[playerId] = memoryPlayerId;
      }
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    // === GAME 11: CODENAMES ===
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
      }
      if (blueIds.length > 1) {
        const nextBlueIdx = (blueIds.indexOf(gs.blueSpymasterId) + 1) % blueIds.length;
        gs.blueSpymasterId = blueIds[nextBlueIdx];
      }
      this.touch();
      this.broadcastRoom();
      return;
    }

    if (event === 'codenames:start_round') {
      if (!isHost || !gs || gs.gameId !== 'codenames' || gs.phase !== 'setup') return;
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
      if (!check.ok || !check.word || !check.number) {
        cb?.({ ok: false, error: check.error || 'تلميح غير صالح' });
        return;
      }
      gs.activeClue = { word: check.word, number: check.number, authorName: player.name };
      gs.guessesMadeThisTurn = 0;
      gs.guessesAllowedThisTurn = check.number + 1;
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
          if (gs.teams[p.id] === gs.activeTeam) {
            p.score += 20;
          }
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
        gs.turnNotice = `🎯 كلمة صحيحة! (+٢٠ للفريق)`;
        this.broadcastRoom();
        return;
      }

      if (tile.color === 'neutral') {
        this.switchCodenamesTurn(`كلمة محايدة! انتقل الدور للفريق الآخر`);
        return;
      }

      // Opposing team's card
      const otherTeam: CodenamesTeam = gs.activeTeam === 'red' ? 'blue' : 'red';
      for (const p of this.room.players) {
        if (gs.teams[p.id] === otherTeam) {
          p.score += 20;
        }
      }
      const remainingOther = gs.board.filter((t) => t.color === otherTeam && !t.revealed).length;
      if (remainingOther === 0) {
        this.finishCodenamesRound(otherTeam, 'words');
        return;
      }
      this.switchCodenamesTurn(`كشفتم كلمة الخصم (+٢٠ لهم)! انتقل الدور`);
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
      cb?.({ ok: true });
      this.switchCodenamesTurn('تم إنهاء الدور، الآن دور الفريق الآخر');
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
      case 'trading_market':
        return gs.phase === 'leaks';
      case 'al_hadhb_court':
        if (gs.phase === 'indictment') return true;
        if (gs.phase === 'verdict') {
          return playerId === gs.judgeId || gs.jurorIds.includes(playerId);
        }
        return false;
      case 'whisper_chain':
        if (gs.phase === 'write_rumor') return gs.chains.some((c) => c.originPlayerId === playerId);
        if (gs.phase === 'relay_step') return gs.chains.some((c) => c.assigneeOrder[gs.currentStep] === playerId);
        if (gs.phase === 'vote_awards') return true;
        return false;
      case 'codenames':
        if (gs.phase === 'clue') {
          return playerId === (gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId);
        }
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
        if (gs.phase === 'night') return gs.readyNightIds.includes(playerId);
        if (gs.phase === 'clue_1') return playerId !== gs.eyewitnessId || gs.selectedClues.length >= 2;
        if (gs.phase === 'clue_2') return playerId !== gs.eyewitnessId || gs.selectedClues.length >= 3;
        if (gs.phase === 'dual_vote') {
          return playerId === gs.murdererId || playerId === gs.eyewitnessId || Boolean(gs.votes[playerId]);
        }
        return false;
      case 'trading_market':
        if (gs.phase === 'leaks') return gs.readyLeakIds.includes(playerId);
        return false;
      case 'al_hadhb_court':
        if (gs.phase === 'indictment') return Boolean(gs.briefs[playerId]);
        if (gs.phase === 'verdict') {
          if (playerId !== gs.judgeId && !gs.jurorIds.includes(playerId)) return true;
          return Boolean(gs.verdicts[playerId]);
        }
        return false;
      case 'whisper_chain':
        if (gs.phase === 'write_rumor') {
          const c = gs.chains.find((ch) => ch.originPlayerId === playerId);
          return Boolean(c?.steps[0]);
        }
        if (gs.phase === 'relay_step') {
          const c = gs.chains.find((ch) => ch.assigneeOrder[gs.currentStep] === playerId);
          return !c || Boolean(c.steps[gs.currentStep]);
        }
        if (gs.phase === 'vote_awards') {
          return Boolean(gs.distortedVotes[playerId]) && Boolean(gs.memoryVotes[playerId]);
        }
        return false;
      case 'codenames':
        if (gs.phase === 'clue') {
          const activeSpy = gs.activeTeam === 'red' ? gs.redSpymasterId : gs.blueSpymasterId;
          return playerId !== activeSpy || Boolean(gs.activeClue);
        }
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
        profiles: gs.profiles,
        forensicTiles: gs.forensicTiles,
        selectedClues: gs.selectedClues,
        myVote: gs.votes[viewerId],
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'trading_market') {
      this.pruneExpiredOffers();
      return {
        gameId: 'trading_market',
        phase: gs.phase,
        roundItems: gs.roundItems,
        myLeak: gs.leaks[viewerId] ?? { itemId: '', itemName: '', text: '' },
        myCash: gs.cash[viewerId] ?? 0,
        myInventory: gs.inventories[viewerId] ?? {},
        allPortfolios: this.room.players.map((p) => ({
          playerId: p.id,
          playerName: p.name,
          avatar: p.avatar,
          itemCount: Object.values(gs.inventories[p.id] ?? {}).reduce((a, b) => a + b, 0)
        })),
        incomingOffers: gs.offers.filter((o) => o.toId === viewerId && o.status === 'pending'),
        outgoingOffers: gs.offers.filter((o) => o.fromId === viewerId && o.status === 'pending'),
        tradeFeed: gs.tradeFeed,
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
        canPassNow: viewerId === gs.bombHolderId && now >= gs.receiveLockedUntil,
        vetoActive,
        canVeto: vetoActive && viewerId !== gs.lastPasserId,
        vetoCount: gs.vetoVoterIds.length,
        vetoThreshold,
        alreadyVetoed: gs.vetoVoterIds.includes(viewerId),
        lastPasserId: gs.lastPasserId,
        lastPasserName: gs.lastPasserId ? findName(gs.lastPasserId) : undefined,
        vetoAlert: gs.vetoAlert,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'whisper_chain') {
      const mapChain = (c: WhisperChainInternal): WhisperChainView => ({
        chainId: c.chainId,
        originPlayerId: c.originPlayerId,
        originPlayerName: findName(c.originPlayerId),
        steps: c.steps
          .filter(Boolean)
          .map((s) => ({
            stepIndex: s.stepIndex,
            authorId: s.authorId,
            authorName: findName(s.authorId),
            authorAvatar: findAvatar(s.authorId),
            text: s.text
          }))
      });

      const myOriginChain = gs.chains.find((c) => c.originPlayerId === viewerId);
      const myStepChain = gs.chains.find((c) => c.assigneeOrder[gs.currentStep] === viewerId);
      const prevStep = myStepChain?.steps[gs.currentStep - 1];
      const openedAt = gs.flashOpenedAt[viewerId];
      const expiresAt = gs.flashExpiresAt[viewerId];
      const canSeeFlash = Boolean(openedAt && expiresAt && Date.now() <= expiresAt);

      return {
        gameId: 'whisper_chain',
        phase: gs.phase,
        currentStep: gs.currentStep,
        totalSteps: gs.totalSteps,
        myRumor: myOriginChain?.steps[0]?.text,
        incomingText:
          gs.phase === 'relay_step' && canSeeFlash && prevStep ? prevStep.text : undefined,
        flashOpenedAt: openedAt,
        flashExpiresAt: expiresAt,
        myStepSubmitted: Boolean(myStepChain?.steps[gs.currentStep]),
        revealedChains:
          gs.phase === 'reveal_chains' || gs.phase === 'vote_awards' || gs.phase === 'round_result'
            ? gs.chains.map(mapChain)
            : undefined,
        revealChainIndex: gs.revealChainIndex,
        myDistortedVoteChainId: gs.distortedVotes[viewerId],
        myMemoryVotePlayerId: gs.memoryVotes[viewerId],
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'codenames') {
      const myTeam = gs.teams[viewerId] ?? 'red';
      const isSpymaster = viewerId === gs.redSpymasterId || viewerId === gs.blueSpymasterId;
      return {
        gameId: 'codenames',
        phase: gs.phase,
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
        activeClue: gs.activeClue,
        guessesMadeThisTurn: gs.guessesMadeThisTurn,
        guessesAllowedThisTurn: gs.guessesAllowedThisTurn,
        turnNotice: gs.turnNotice,
        roundResult: gs.roundResult
      };
    }

    return null;
  }

  public buildSnapshot(viewerId: string): RoomClientSnapshot {
    const connectedEligible = this.getConnectedPlayers().filter((p) => this.isPlayerEligible(p.id));
    const submissionProgress =
      this.room.status === 'playing' && connectedEligible.length > 0
        ? {
            submitted: connectedEligible.filter((p) => this.hasPlayerSubmitted(p.id)).length,
            total: connectedEligible.length
          }
        : null;

    return {
      roomCode: this.room.code,
      hostId: this.room.hostId,
      myPlayerId: viewerId,
      status: this.room.status,
      selectedGameId: this.room.selectedGameId,
      photographerMode: this.room.photographerMode,
      totalRounds: this.room.totalRounds,
      currentRound: this.room.currentRound,
      phaseEndsAt: this.room.phaseEndsAt,
      phaseTotalSeconds: this.room.phaseTotalSeconds,
      players: this.room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        score: p.score,
        connected: p.connected,
        isHost: p.id === this.room.hostId,
        hasSubmitted: this.hasPlayerSubmitted(p.id),
        isEligible: this.isPlayerEligible(p.id)
      })),
      readyPlayerIds: this.room.readyPlayerIds,
      gameState: this.buildClientGameState(viewerId),
      submissionProgress,
      allDoneFlash: Boolean(this.room.allDoneFlash),
      systemNotice: this.room.systemNotice ?? null
    };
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

  private returnToLobby(preserveNotice = false): void {
    this.clearTimer();
    this.room.phaseToken += 1;
    this.room.status = 'lobby';
    this.room.selectedGameId = null;
    this.room.currentRound = 0;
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

  private nextRoundOrPodium(preserveNotice = false): void {
    if (this.room.currentRound >= this.room.totalRounds) {
      this.clearTimer();
      this.room.phaseToken += 1;
      this.room.status = 'podium';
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
      const { item, resetPool } = selectUnseenItem(NOSEY_QUESTIONS, this.room.playedHistory.nosey);
      this.emitHistoryUpdate('nosey', item.id, resetPool);

      advanceRoleRound(this.room.roleHistory);
      const targetOutsiders = Math.min(getNoseyOutsiderCount(activePlayers.length), Math.max(1, playerIds.length - 1));
      const outsiderIds: string[] = [];
      for (let i = 0; i < targetOutsiders; i++) {
        const picked = pickBalancedRolePlayer(playerIds, 'nosey', this.room.roleHistory, outsiderIds);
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
      const { item, resetPool } = selectUnseenItem(CONVINCING_LIES, this.room.playedHistory.convincing_lie);
      this.emitHistoryUpdate('convincing_lie', item.id, resetPool);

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
      const targetDifficulty = Math.min(3, Math.max(1, this.room.currentRound)) as 1 | 2 | 3;
      const tierPool = FREQUENCY_SPECTRUMS.filter((s) => s.difficulty === targetDifficulty);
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
      const transmitterId = pickBalancedRolePlayer(playerIds, 'transmitter', this.room.roleHistory);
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
        this.room.playedHistory.crime_scene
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
        profiles: setup.profiles,
        forensicTiles: setup.forensicTiles,
        selectedClues: [],
        votes: {}
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'trading_market') {
      const setup = generateMarketRoundSetup(playerIds, this.room.playedHistory.trading_market);
      this.room.playedHistory.trading_market = setup.nextUsedItemIds;
      this.transport.onHistorySync(this.room.playedHistory);

      this.room.gameState = {
        gameId: 'trading_market',
        phase: 'leaks',
        readyLeakIds: [],
        roundItems: setup.roundItems,
        finalPrices: setup.finalPrices,
        cash: setup.cash,
        inventories: setup.inventories,
        leaks: setup.leaks,
        offers: [],
        tradeFeed: []
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'al_hadhb_court') {
      const setup = generateCourtCase(
        activePlayers,
        this.room.roleHistory,
        this.room.playedHistory.al_hadhb_court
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

      this.room.gameState = {
        gameId: 'taboo',
        phase: this.room.currentRound === 1 ? 'setup' : 'turn',
        teams,
        teamScores: prevScores,
        roundStartScores: { ...prevScores },
        activeTeam: 'falcons',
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
        this.beginTabooTurn('falcons', preserveNotice);
      }
      return;
    }

    if (gid === 'time_bomb') {
      const { item, resetPool } = selectUnseenItem(TIME_BOMB_PROMPTS, this.room.playedHistory.time_bomb);
      this.emitHistoryUpdate('time_bomb', item.id, resetPool);
      const holder = activePlayers[Math.floor(Math.random() * activePlayers.length)];
      const fuseSec = 28 + Math.floor(Math.random() * 21); // 28..48 seconds
      const now = Date.now();

      this.room.gameState = {
        gameId: 'time_bomb',
        phase: 'active',
        promptId: item.id,
        prompt: item.text,
        bombHolderId: holder.id,
        fuseEndsAt: now + fuseSec * 1000,
        receiveLockedUntil: now + 800,
        vetoWindowEndsAt: 0,
        vetoVoterIds: [],
        passCount: 0
      };
      this.scheduleHiddenTimer(fuseSec * 1000, () => this.explodeTimeBomb(), preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'whisper_chain') {
      const { chains, totalSteps } = buildWhisperChains(playerIds);
      this.room.gameState = {
        gameId: 'whisper_chain',
        phase: 'write_rumor',
        totalSteps,
        currentStep: 0,
        chains,
        flashOpenedAt: {},
        flashExpiresAt: {},
        revealChainIndex: 0,
        distortedVotes: {},
        memoryVotes: {}
      };
      this.enterTimerlessPhase(preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'codenames') {
      const prevTeams =
        this.room.currentRound > 1 && this.room.gameState?.gameId === 'codenames'
          ? this.room.gameState.teams
          : balanceCodenamesTeams(playerIds);
      const teams: Record<string, CodenamesTeam> = {};
      for (const pid of playerIds) {
        teams[pid] = prevTeams[pid] ?? (Object.values(teams).filter((t) => t === 'red').length <= Object.values(teams).filter((t) => t === 'blue').length ? 'red' : 'blue');
      }
      const startingTeam: CodenamesTeam = this.room.currentRound % 2 === 1 ? 'red' : 'blue';
      const boardRes = generateCodenamesBoard(
        CODENAMES_WORDS,
        this.room.playedHistory.codenames,
        startingTeam
      );
      this.room.playedHistory.codenames = boardRes.nextUsedIds;
      this.transport.onHistorySync(this.room.playedHistory);

      const cnState: CodenamesServerState = {
        gameId: 'codenames',
        phase: this.room.currentRound === 1 ? 'setup' : 'clue',
        teams,
        redSpymasterId: '',
        blueSpymasterId: '',
        activeTeam: startingTeam,
        startingTeam,
        board: boardRes.tiles,
        guessesMadeThisTurn: 0,
        guessesAllowedThisTurn: 0
      };
      this.assignCodenamesSpymasters(cnState, playerIds);
      this.room.gameState = cnState;

      if (this.room.currentRound === 1) {
        this.enterTimerlessPhase(preserveNotice);
        this.broadcastRoom();
      } else {
        this.beginCodenamesCluePhase(preserveNotice);
      }
    }
  }

  private checkAutoAdvance(): boolean {
    if (this.pendingFlashAdvance) return true;
    const gs = this.room.gameState;
    if (!gs || this.room.status !== 'playing') return false;
    const connectedEligible = this.getConnectedPlayers().filter((p) => this.isPlayerEligible(p.id));
    if (connectedEligible.length === 0) return false;

    const allDone = connectedEligible.every((p) => this.hasPlayerSubmitted(p.id));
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
    if (gs.gameId === 'trading_market') {
      if (gs.phase === 'leaks') this.beginMarketTrading();
      else if (gs.phase === 'trading') this.finishMarketRound();
      else if (gs.phase === 'market_close') this.nextRoundOrPodium();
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
    if (gs.gameId === 'whisper_chain') {
      if (gs.phase === 'write_rumor' || gs.phase === 'relay_step') this.beginWhisperNextStep();
      else if (gs.phase === 'reveal_chains') this.advanceWhisperReveal();
      else if (gs.phase === 'vote_awards') this.finishWhisperRound();
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
      return;
    }
    if (gs.gameId === 'codenames') {
      if (gs.phase === 'setup') this.beginCodenamesCluePhase();
      else if (gs.phase === 'clue') this.handleCodenamesClueTimeout();
      else if (gs.phase === 'guess') this.switchCodenamesTurn('انتهى الوقت، انتقل الدور للفريق الآخر!');
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
    }
  }

  // === GAME 1 HELPERS ===
  private beginPhotographerReveal(alreadyQueued = false, preserveNotice = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'photographer') return;
    if (!alreadyQueued) {
      const queue: PhotographerQueueItem[] = [];
      for (const [ownerId, urls] of Object.entries(gs.uploadedPhotos)) {
        for (const content of urls) {
          queue.push({ id: genId(), ownerId, kind: 'photo', content });
        }
      }
      for (const [ownerId, stories] of Object.entries(gs.uploadedStories)) {
        for (const content of stories) {
          queue.push({ id: genId(), ownerId, kind: 'story', content });
        }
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
    if (currentItem.kind === 'photo') {
      currentItem.content = '';
    }
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === GAME 2 HELPERS ===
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

  // === GAME 3 HELPERS ===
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

  // === GAME 4 HELPERS ===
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

  // === GAME 5 HELPERS ===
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

  // === GAME 6 HELPERS ===
  private beginMarketTrading(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'trading_market') return;
    gs.phase = 'trading';
    this.schedulePhaseTimer(135, () => this.finishMarketRound());
    this.startMarketSweepTimer();
    this.broadcastRoom();
  }

  private finishMarketRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'trading_market') return;
    const standings = scoreTradingMarketRound({
      players: this.room.players,
      cash: gs.cash,
      inventories: gs.inventories,
      finalPrices: gs.finalPrices
    });
    for (const st of standings) {
      const p = this.room.players.find((pl) => pl.id === st.playerId);
      if (p) p.score += st.pointsEarned;
    }
    gs.roundResult = { finalPrices: gs.finalPrices, standings };
    gs.phase = 'market_close';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === GAME 7 HELPERS ===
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

  // === GAME 8: TABOO HELPERS ===
  private drawNextTabooCard(gs: TabooServerState): void {
    const { item, resetPool } = selectUnseenItem(TABOO_CARDS, this.room.playedHistory.taboo);
    this.emitHistoryUpdate('taboo', item.id, resetPool);
    gs.currentCard = { id: item.id, word: item.word, forbidden: item.forbidden };
  }

  private beginTabooTurn(team: TabooTeam, preserveNotice = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'taboo') return;
    const activeIds = this.getConnectedPlayers().map((p) => p.id);
    const teamIds = activeIds.filter((id) => gs.teams[id] === team);
    const pool = teamIds.length > 0 ? teamIds : activeIds;

    advanceRoleRound(this.room.roleHistory);
    const describerId = pickBalancedRolePlayer(pool, 'describer', this.room.roleHistory);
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

  // === GAME 9: TIME BOMB HELPERS ===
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
      pointsEarned
    };
    gs.phase = 'exploded';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === GAME 10: WHISPER CHAIN HELPERS ===
  private beginWhisperNextStep(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'whisper_chain') return;
    const activeIds = this.getConnectedPlayers().map((p) => p.id);

    for (const chain of gs.chains) {
      if (!chain.steps[gs.currentStep]) {
        const authorId = chain.assigneeOrder[gs.currentStep] ?? chain.originPlayerId;
        chain.steps[gs.currentStep] = {
          stepIndex: gs.currentStep,
          authorId,
          text: gs.currentStep === 0 ? 'سمعت إشاعة بس نسيت أكتبها!' : '(نسي الإشاعة تماماً!)'
        };
      }
    }

    if (gs.currentStep + 1 < gs.totalSteps) {
      gs.currentStep += 1;
      gs.flashOpenedAt = {};
      gs.flashExpiresAt = {};
      bridgeWhisperChainOnRemoval(gs.chains, gs.currentStep, '', activeIds);
      gs.phase = 'relay_step';
      this.enterTimerlessPhase();
      this.broadcastRoom();
    } else {
      gs.revealChainIndex = 0;
      gs.phase = 'reveal_chains';
      this.enterTimerlessPhase();
      this.broadcastRoom();
    }
  }

  private advanceWhisperReveal(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'whisper_chain') return;
    if (gs.revealChainIndex + 1 < gs.chains.length) {
      gs.revealChainIndex += 1;
      this.enterTimerlessPhase();
      this.broadcastRoom();
    } else {
      this.beginWhisperAwardVote();
    }
  }

  private beginWhisperAwardVote(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'whisper_chain') return;
    gs.phase = 'vote_awards';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  private finishWhisperRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'whisper_chain') return;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';
    const findAvatar = (id: string) => this.room.players.find((p) => p.id === id)?.avatar ?? '🎭';

    const distTally = new Map<string, number>();
    for (const cid of Object.values(gs.distortedVotes)) {
      distTally.set(cid, (distTally.get(cid) ?? 0) + 1);
    }
    let bestDistortedChainId: string | undefined;
    let maxDist = 0;
    for (const [cid, count] of distTally.entries()) {
      if (count > maxDist) {
        maxDist = count;
        bestDistortedChainId = cid;
      }
    }

    const memTally = new Map<string, number>();
    for (const pid of Object.values(gs.memoryVotes)) {
      memTally.set(pid, (memTally.get(pid) ?? 0) + 1);
    }
    let bestMemoryPlayerId: string | undefined;
    let maxMem = 0;
    for (const [pid, count] of memTally.entries()) {
      if (count > maxMem) {
        maxMem = count;
        bestMemoryPlayerId = pid;
      }
    }

    const pointsEarned: Record<string, number> = {};
    for (const p of this.room.players) pointsEarned[p.id] = 0;

    let bestDistortedOwnerName: string | undefined;
    if (bestDistortedChainId) {
      const winChain = gs.chains.find((c) => c.chainId === bestDistortedChainId);
      if (winChain) {
        bestDistortedOwnerName = findName(winChain.originPlayerId);
        pointsEarned[winChain.originPlayerId] = (pointsEarned[winChain.originPlayerId] ?? 0) + 40;
        const owner = this.room.players.find((p) => p.id === winChain.originPlayerId);
        if (owner) owner.score += 40;
      }
    }

    let bestMemoryPlayerName: string | undefined;
    if (bestMemoryPlayerId) {
      bestMemoryPlayerName = findName(bestMemoryPlayerId);
      pointsEarned[bestMemoryPlayerId] = (pointsEarned[bestMemoryPlayerId] ?? 0) + 40;
      const memOwner = this.room.players.find((p) => p.id === bestMemoryPlayerId);
      if (memOwner) memOwner.score += 40;
    }

    gs.roundResult = {
      chains: gs.chains.map((c) => ({
        chainId: c.chainId,
        originPlayerId: c.originPlayerId,
        originPlayerName: findName(c.originPlayerId),
        steps: c.steps
          .filter(Boolean)
          .map((s) => ({
            stepIndex: s.stepIndex,
            authorId: s.authorId,
            authorName: findName(s.authorId),
            authorAvatar: findAvatar(s.authorId),
            text: s.text
          }))
      })),
      bestDistortedChainId,
      bestDistortedOwnerName,
      bestMemoryPlayerId,
      bestMemoryPlayerName,
      pointsEarned
    };
    gs.phase = 'round_result';
    this.enterTimerlessPhase();
    this.broadcastRoom();
  }

  // === GAME 11: CODENAMES HELPERS ===
  private assignCodenamesSpymasters(gs: CodenamesServerState, playerIds: string[]): void {
    advanceRoleRound(this.room.roleHistory);
    const redIds = playerIds.filter((id) => gs.teams[id] === 'red');
    const blueIds = playerIds.filter((id) => gs.teams[id] === 'blue');
    const redSpy = pickBalancedRolePlayer(redIds.length > 0 ? redIds : playerIds, 'spymaster', this.room.roleHistory);
    saveRoleAssignment(this.room.roleHistory, 'spymaster', redSpy);
    const blueSpy = pickBalancedRolePlayer(
      blueIds.length > 0 ? blueIds : playerIds,
      'spymaster',
      this.room.roleHistory,
      [redSpy]
    );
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
    this.enterTimerlessPhase(preserveNotice);
    this.broadcastRoom();
  }

  private handleCodenamesClueTimeout(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'codenames') return;
    if (!gs.activeClue) {
      gs.activeTeam = gs.activeTeam === 'red' ? 'blue' : 'red';
      gs.turnNotice = 'تم تخطي الدور، انتقل الدور للفريق الآخر!';
      this.beginCodenamesCluePhase(true);
    } else {
      gs.phase = 'guess';
      this.enterTimerlessPhase();
      this.broadcastRoom();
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
}

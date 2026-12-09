import {
  GAMES_META,
  type ActiveGameClientState,
  type AlHadhbCourtClientState,
  type ConvincingLieClientState,
  type CourtEvidenceBomb,
  type CrimeSceneClientState,
  type FrequencyClientState,
  type GameId,
  type MarketItemDef,
  type NoseyClientState,
  type PhotographerClientState,
  type PlayedHistory,
  type RoomClientSnapshot,
  type RoomStatus,
  type SuspectProfile,
  type TradeOffer,
  type TradingMarketClientState
} from '../shared/types.ts';
import { NOSEY_QUESTIONS } from '../shared/datasets/noseyQuestions.ts';
import { CONVINCING_LIES } from '../shared/datasets/convincingLies.ts';
import { FREQUENCY_SPECTRUMS } from '../shared/datasets/frequencySpectrums.ts';
import {
  generateCourtCase,
  generateCrimeSceneSetup,
  generateMarketRoundSetup,
  isDuplicateLie,
  isTruthMatch,
  pickFairRolePlayer,
  recordRoleAssignment,
  scoreConvincingLieRound,
  scoreCourtRound,
  scoreCrimeSceneRound,
  scoreFrequencyRound,
  scoreNoseyRound,
  scorePhotographerRound,
  scoreTradingMarketRound,
  selectUnseenItem,
  shuffleArray,
  shufflePhotoQueueNoStreak,
  startRoleRound,
  toArabicDigits,
  validateAndExecuteTrade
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

interface PhotographerServerState {
  gameId: 'photographer';
  phase: 'upload' | 'reveal_discuss' | 'vote' | 'round_result';
  requiredPhotos: number;
  uploadedByPlayer: Record<string, string[]>;
  photoQueue: Array<{ ownerId: string; dataUrl: string }>;
  currentPhotoIndex: number;
  votes: Record<string, string>;
  roundResult?: PhotographerClientState['roundResult'];
}

interface NoseyServerState {
  gameId: 'nosey';
  phase: 'input' | 'interrogate' | 'vote' | 'turnaround' | 'round_result';
  itemId: string;
  realQuestion: string;
  decoyQuestion: string;
  turnaroundOptions: string[];
  noseyId: string;
  numbers: Record<string, number>;
  votes: Record<string, string>;
  turnaroundChoice?: string;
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
  roundResult?: ConvincingLieClientState['roundResult'];
}

interface FrequencyServerState {
  gameId: 'frequency';
  phase: 'clue' | 'guess' | 'reveal';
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
  phase: 'night' | 'clue_1' | 'interrogate_1' | 'clue_2_sabotage' | 'dual_vote' | 'last_bullet' | 'round_result';
  murdererId: string;
  eyewitnessId: string;
  trueCrimeTool: string;
  profiles: SuspectProfile[];
  forensicTiles: string[];
  selectedClues: string[];
  sabotageUsed: boolean;
  sabotagedTileFrom?: string;
  sabotagedTileTo?: string;
  votes: Record<string, { suspectId: string; tool: string }>;
  lastBulletTargetId?: string;
  roundResult?: CrimeSceneClientState['roundResult'];
}

interface TradingMarketServerState {
  gameId: 'trading_market';
  phase: 'leaks' | 'trading' | 'market_close';
  roundItems: MarketItemDef[];
  finalPrices: Record<string, number>;
  cash: Record<string, number>;
  inventories: Record<string, Record<string, number>>;
  leaks: Record<string, { itemId: string; itemName: string; text: string }>;
  offers: TradeOffer[];
  roundResult?: TradingMarketClientState['roundResult'];
}

interface CourtServerState {
  gameId: 'al_hadhb_court';
  phase: 'indictment' | 'pleading' | 'evidence' | 'verdict' | 'round_result';
  judgeId: string;
  plaintiffId: string;
  defendantId: string;
  lawyerWitnessIds: string[];
  chargeText: string;
  compensationText: string;
  evidenceByPlayer: Record<string, Array<{ id: string; text: string; thrown: boolean }>>;
  thrownEvidence: CourtEvidenceBomb[];
  verdict?: 'guilty' | 'innocent';
  ratings: Record<string, { targetId: string; stars: number }>;
  roundResult?: AlHadhbCourtClientState['roundResult'];
}

type ServerGameState =
  | PhotographerServerState
  | NoseyServerState
  | ConvincingLieServerState
  | FrequencyServerState
  | CrimeSceneServerState
  | TradingMarketServerState
  | CourtServerState;

export interface RoomInternal {
  code: string;
  hostId: string;
  status: RoomStatus;
  selectedGameId: GameId | null;
  totalRounds: number;
  currentRound: number;
  players: PlayerInternal[];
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
    al_hadhb_court: []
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

export class HostGameEngine {
  private room: RoomInternal;
  private transport: HostTransport;
  private timer?: ReturnType<typeof setTimeout>;
  private flashTimer?: ReturnType<typeof setTimeout>;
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
      this.room = params.existingRoom;
      for (const p of this.room.players) {
        if (p.id === this.room.hostId) {
          p.peerId = params.hostPeerId;
          p.connected = true;
        } else {
          p.connected = false;
        }
      }
      // Resume remaining phase timer if mid-game
      if (this.room.phaseEndsAt && this.room.status !== 'lobby' && this.room.status !== 'podium') {
        const remainingSec = Math.max(1, Math.ceil((this.room.phaseEndsAt - Date.now()) / 1000));
        this.schedulePhaseTimer(remainingSec, () => {
          if (this.room.status === 'how_to_play') {
            this.startSelectedGameRound();
          } else {
            this.advancePhaseNow();
          }
        });
      }
    } else {
      const hostId = params.hostId || genId();
      this.room = {
        code: params.roomCode,
        hostId,
        status: 'lobby',
        selectedGameId: null,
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
    this.pendingFlashAdvance = false;
    this.room.allDoneFlash = false;
  }

  private schedulePhaseTimer(seconds: number, onExpire: () => void, preserveNotice = false): void {
    this.clearTimer();
    if (!preserveNotice) {
      this.room.systemNotice = null;
    }
    this.room.phaseToken += 1;
    const expectedToken = this.room.phaseToken;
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
      return gs.noseyId === playerId;
    }
    if (gs.gameId === 'frequency' && gs.phase !== 'reveal') {
      return gs.transmitterId === playerId;
    }
    if (gs.gameId === 'crime_scene' && gs.phase !== 'round_result') {
      return gs.murdererId === playerId || gs.eyewitnessId === playerId;
    }
    if (gs.gameId === 'al_hadhb_court' && gs.phase !== 'round_result') {
      return (
        gs.judgeId === playerId ||
        gs.plaintiffId === playerId ||
        gs.defendantId === playerId
      );
    }
    return false;
  }

  private handleCriticalRoleDeparture(): void {
    const meta = GAMES_META.find((g) => g.id === this.room.selectedGameId);
    const connected = this.getConnectedPlayers();
    if (meta && connected.length < meta.minPlayers) {
      this.room.systemNotice = 'قل عدد اللاعبين المتصلين عن الحد الأدنى، تم العودة للوبي.';
      this.returnToLobby(true);
      return;
    }
    this.room.systemNotice = 'غادر صاحب الدور الحساس، جاري إعادة الجولة تلقائياً...';
    this.startSelectedGameRound(true);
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

    if (this.room.status === 'playing' && this.room.gameState) {
      if (this.isCriticalRoleHolder(p.id)) {
        this.handleCriticalRoleDeparture();
        return;
      }
      if (this.checkAutoAdvance()) return;
    }
    this.broadcastRoom();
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
      this.touch();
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

      for (const p of this.room.players) p.score = 0;
      this.room.selectedGameId = meta.id;
      this.room.currentRound = 1;
      this.room.status = 'how_to_play';
      this.room.gameState = null;
      this.touch();

      this.schedulePhaseTimer(8, () => this.startSelectedGameRound());
      this.broadcastRoom();
      cb?.({ ok: true });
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

    if (event === 'host:kick_player') {
      if (!isHost) return;
      const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
      if (!targetId || targetId === this.room.hostId) return;
      const target = this.room.players.find((p) => p.id === targetId);
      if (!target) return;

      const heldCriticalRole = this.isCriticalRoleHolder(target.id);

      this.transport.sendToPlayer(target.id, 'room:kicked', {
        message: 'تم إخراجك من الغرفة بواسطة المضيف'
      });
      this.transport.onKickPeer?.(target.peerId);

      this.room.players = this.room.players.filter((p) => p.id !== targetId);
      this.touch();

      if (this.room.status === 'playing' && gs) {
        const meta = GAMES_META.find((g) => g.id === this.room.selectedGameId);
        if (meta && this.room.players.length < meta.minPlayers) {
          this.room.systemNotice = 'قل عدد اللاعبين عن الحد الأدنى، تم العودة للوبي.';
          this.returnToLobby(true);
          return;
        }
        if (heldCriticalRole) {
          this.handleCriticalRoleDeparture();
          return;
        }
        if (this.checkAutoAdvance()) return;
      }
      this.broadcastRoom();
      return;
    }

    if (event === 'host:end_game' || event === 'podium:return_lobby') {
      if (!isHost) return;
      this.returnToLobby();
      return;
    }

    // === GAME 1: PHOTOGRAPHER ===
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
      const hasAnyPhoto = Object.values(gs.uploadedByPlayer).some((arr) => arr.length > 0);
      if (!hasAnyPhoto) return;
      this.beginPhotographerReveal();
      return;
    }

    if (event === 'photographer:upload') {
      if (this.room.status !== 'playing' || !gs || gs.gameId !== 'photographer' || gs.phase !== 'upload') return;
      const dataUrl = typeof payload?.dataUrl === 'string' ? payload.dataUrl : '';
      if (!dataUrl.startsWith('data:image/jpeg;base64,') || dataUrl.length > 180_000) {
        cb?.({ ok: false, error: 'حجم الصورة كبير جداً أو الصيغة غير مدعومة' });
        return;
      }
      const existing = gs.uploadedByPlayer[playerId] ?? [];
      if (existing.length >= gs.requiredPhotos) {
        cb?.({ ok: false, error: 'رفعت الحد المطلوب من الصور' });
        return;
      }
      existing.push(dataUrl);
      gs.uploadedByPlayer[playerId] = existing;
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
      if (playerId === gs.noseyId) return;
      const targetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
      if (!targetId || targetId === playerId || !this.room.players.some((p) => p.id === targetId)) return;
      gs.votes[playerId] = targetId;
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'nosey:turnaround_guess') {
      if (!gs || gs.gameId !== 'nosey' || gs.phase !== 'turnaround') return;
      if (playerId !== gs.noseyId || typeof payload?.questionText !== 'string') return;
      gs.turnaroundChoice = payload.questionText;
      this.touch();
      this.triggerInstantAllDoneAdvance();
      return;
    }

    // === GAME 3: CONVINCING LIE ===
    if (event === 'lie:submit') {
      if (!gs || gs.gameId !== 'convincing_lie' || gs.phase !== 'bluff') return;
      const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 80) : '';
      if (!text) {
        cb?.({ ok: false, error: 'اكتب كذبة مقنعة أولاً' });
        return;
      }
      if (isTruthMatch(text, gs.realAnswer)) {
        cb?.({ ok: false, error: 'جبت الإجابة الصح! اكتب كذبة عشان تخدعهم' });
        return;
      }
      if (isDuplicateLie(text, gs.lies, playerId)) {
        cb?.({ ok: false, error: 'تم استخدام هذه الإجابة، اكتب كذبة مختلفة!' });
        return;
      }
      gs.lies[playerId] = text;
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
      } else if (gs.phase === 'clue_2_sabotage' && gs.selectedClues.length < 3) {
        gs.selectedClues.push(tile);
        this.touch();
        if (!this.checkAutoAdvance()) {
          this.broadcastRoom();
        }
      }
      return;
    }

    if (event === 'crime:murderer_sabotage') {
      if (!gs || gs.gameId !== 'crime_scene' || gs.phase !== 'clue_2_sabotage') return;
      if (playerId !== gs.murdererId || gs.sabotageUsed) return;
      const idx = gs.selectedClues.indexOf(typeof payload?.replaceTile === 'string' ? payload.replaceTile : '');
      const withTile = typeof payload?.withTile === 'string' ? payload.withTile : '';
      if (idx === -1 || !gs.forensicTiles.includes(withTile) || gs.selectedClues.includes(withTile)) return;

      gs.sabotagedTileFrom = gs.selectedClues[idx];
      gs.sabotagedTileTo = withTile;
      gs.selectedClues[idx] = withTile;
      gs.sabotageUsed = true;
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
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

    if (event === 'crime:last_bullet') {
      if (!gs || gs.gameId !== 'crime_scene' || gs.phase !== 'last_bullet') return;
      if (playerId !== gs.murdererId) return;
      const targetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
      if (!targetId || targetId === gs.murdererId || !this.room.players.some((p) => p.id === targetId)) return;
      gs.lastBulletTargetId = targetId;
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    // === GAME 6: TRADING MARKET ===
    if (event === 'market:propose_trade') {
      if (!gs || gs.gameId !== 'trading_market' || gs.phase !== 'trading') return;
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
        status: 'pending'
      });
      this.touch();
      cb?.({ ok: true });
      this.broadcastRoom();
      return;
    }

    if (event === 'market:respond_trade') {
      if (!gs || gs.gameId !== 'trading_market' || gs.phase !== 'trading') return;
      const offer = gs.offers.find(
        (o) => o.id === payload?.offerId && o.toId === playerId && o.status === 'pending'
      );
      if (!offer) {
        cb?.({ ok: false, error: 'العرض لم يعد متاحاً' });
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
      this.touch();
      cb?.({ ok: true });
      this.broadcastRoom();
      return;
    }

    if (event === 'market:cancel_trade') {
      if (!gs || gs.gameId !== 'trading_market' || gs.phase !== 'trading') return;
      const offer = gs.offers.find(
        (o) => o.id === payload?.offerId && o.fromId === playerId && o.status === 'pending'
      );
      if (!offer) return;
      offer.status = 'cancelled';
      this.touch();
      this.broadcastRoom();
      return;
    }

    // === GAME 7: AL-HADHB COURT ===
    if (event === 'court:throw_evidence') {
      if (!gs || gs.gameId !== 'al_hadhb_court' || (gs.phase !== 'evidence' && gs.phase !== 'pleading')) return;
      const cards = gs.evidenceByPlayer[playerId];
      if (!cards) return;
      const card = cards.find((c) => c.id === payload?.cardId && !c.thrown);
      if (!card) return;
      card.thrown = true;
      const bomb: CourtEvidenceBomb = {
        id: card.id,
        authorId: playerId,
        authorName: player.name,
        text: card.text,
        thrownAt: Date.now()
      };
      gs.thrownEvidence.unshift(bomb);
      this.touch();
      for (const p of this.getConnectedPlayers()) {
        this.transport.sendToPlayer(p.id, 'court:evidence_bomb', bomb);
      }
      this.broadcastRoom();
      return;
    }

    if (event === 'court:judge_verdict') {
      if (!gs || gs.gameId !== 'al_hadhb_court' || gs.phase !== 'verdict') return;
      if (playerId !== gs.judgeId) return;
      if (payload?.verdict !== 'guilty' && payload?.verdict !== 'innocent') return;
      gs.verdict = payload.verdict;
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
      return;
    }

    if (event === 'court:rate_star') {
      if (!gs || gs.gameId !== 'al_hadhb_court' || gs.phase !== 'verdict') return;
      const targetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
      if (!targetId || targetId === playerId || !this.room.players.some((p) => p.id === targetId)) return;
      const stars = Math.max(1, Math.min(5, Math.round(Number(payload?.stars) || 5)));
      gs.ratings[playerId] = { targetId, stars };
      this.touch();
      if (!this.checkAutoAdvance()) {
        this.broadcastRoom();
      }
    }
  }

  private isPlayerEligible(playerId: string): boolean {
    const gs = this.room.gameState;
    if (!gs || this.room.status !== 'playing') return false;
    switch (gs.gameId) {
      case 'photographer':
        return gs.phase === 'upload' || gs.phase === 'vote';
      case 'nosey':
        if (gs.phase === 'input') return true;
        if (gs.phase === 'vote') return playerId !== gs.noseyId;
        if (gs.phase === 'turnaround') return playerId === gs.noseyId;
        return false;
      case 'convincing_lie':
        return gs.phase === 'bluff' || gs.phase === 'vote';
      case 'frequency':
        if (gs.phase === 'clue') return playerId === gs.transmitterId;
        if (gs.phase === 'guess') return playerId !== gs.transmitterId;
        return false;
      case 'crime_scene':
        if (gs.phase === 'clue_1') return playerId === gs.eyewitnessId;
        if (gs.phase === 'clue_2_sabotage') {
          return playerId === gs.eyewitnessId || playerId === gs.murdererId;
        }
        if (gs.phase === 'dual_vote') {
          return playerId !== gs.murdererId && playerId !== gs.eyewitnessId;
        }
        if (gs.phase === 'last_bullet') return playerId === gs.murdererId;
        return false;
      case 'al_hadhb_court':
        return gs.phase === 'verdict';
      default:
        return false;
    }
  }

  private hasPlayerSubmitted(playerId: string): boolean {
    const gs = this.room.gameState;
    if (!gs) return false;
    switch (gs.gameId) {
      case 'photographer':
        if (gs.phase === 'upload') return (gs.uploadedByPlayer[playerId]?.length ?? 0) >= gs.requiredPhotos;
        if (gs.phase === 'vote') return Boolean(gs.votes[playerId]);
        return false;
      case 'nosey':
        if (gs.phase === 'input') return gs.numbers[playerId] !== undefined;
        if (gs.phase === 'vote') return playerId === gs.noseyId || Boolean(gs.votes[playerId]);
        if (gs.phase === 'turnaround') return playerId !== gs.noseyId || Boolean(gs.turnaroundChoice);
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
        if (gs.phase === 'clue_1') return playerId !== gs.eyewitnessId || gs.selectedClues.length >= 2;
        if (gs.phase === 'clue_2_sabotage') {
          if (playerId === gs.eyewitnessId) return gs.selectedClues.length >= 3;
          if (playerId === gs.murdererId) return gs.sabotageUsed;
          return true;
        }
        if (gs.phase === 'dual_vote') {
          return playerId === gs.murdererId || playerId === gs.eyewitnessId || Boolean(gs.votes[playerId]);
        }
        if (gs.phase === 'last_bullet') return playerId !== gs.murdererId || Boolean(gs.lastBulletTargetId);
        return false;
      case 'al_hadhb_court':
        if (gs.phase === 'verdict') {
          const rated = Boolean(gs.ratings[playerId]);
          if (playerId === gs.judgeId) return Boolean(gs.verdict) && rated;
          return rated;
        }
        return false;
      default:
        return false;
    }
  }

  private buildClientGameState(viewerId: string): ActiveGameClientState | null {
    const gs = this.room.gameState;
    if (!gs) return null;

    if (gs.gameId === 'photographer') {
      const current = gs.photoQueue[gs.currentPhotoIndex];
      const totalUploadedPhotos = Object.values(gs.uploadedByPlayer).reduce(
        (sum, arr) => sum + arr.length,
        0
      );
      return {
        gameId: 'photographer',
        phase: gs.phase,
        requiredPhotos: gs.requiredPhotos,
        uploadedCount: gs.uploadedByPlayer[viewerId]?.length ?? 0,
        totalUploadedPhotos,
        currentPhotoDataUrl: gs.phase === 'upload' ? undefined : current?.dataUrl,
        currentPhotoIndex: gs.currentPhotoIndex,
        totalPhotos: gs.photoQueue.length,
        isActualPhotographer: current ? current.ownerId === viewerId : false,
        myVoteTargetId: gs.votes[viewerId],
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'nosey') {
      const isNosey = viewerId === gs.noseyId;
      return {
        gameId: 'nosey',
        phase: gs.phase,
        myQuestion: isNosey ? gs.decoyQuestion : gs.realQuestion,
        isNosey,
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
        myVoteTargetId: gs.votes[viewerId],
        turnaroundOptions: gs.phase === 'turnaround' && isNosey ? gs.turnaroundOptions : undefined,
        turnaroundSelected: isNosey ? gs.turnaroundChoice : undefined,
        caughtNoseyId: gs.phase === 'turnaround' ? gs.noseyId : undefined,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'convincing_lie') {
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
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'frequency') {
      const isTransmitter = viewerId === gs.transmitterId;
      const transmitter = this.room.players.find((p) => p.id === gs.transmitterId);
      return {
        gameId: 'frequency',
        phase: gs.phase,
        leftLabel: gs.leftLabel,
        rightLabel: gs.rightLabel,
        transmitterId: gs.transmitterId,
        transmitterName: transmitter?.name ?? 'المرسل',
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
          : viewerId === gs.eyewitnessId
            ? 'eyewitness'
            : 'detective';
      const murderer = this.room.players.find((p) => p.id === gs.murdererId);
      const showSecret = myRole === 'murderer' || myRole === 'eyewitness' || gs.phase === 'round_result';

      return {
        gameId: 'crime_scene',
        phase: gs.phase,
        myRole,
        murdererId: showSecret ? gs.murdererId : undefined,
        murdererName: showSecret ? murderer?.name : undefined,
        trueCrimeTool: showSecret ? gs.trueCrimeTool : undefined,
        profiles: gs.profiles,
        forensicTiles: gs.forensicTiles,
        selectedClues: gs.selectedClues,
        sabotageUsed: gs.sabotageUsed,
        myVote: gs.votes[viewerId],
        lastBulletTargetId: gs.lastBulletTargetId,
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'trading_market') {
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
        roundResult: gs.roundResult
      };
    }

    if (gs.gameId === 'al_hadhb_court') {
      const myRole: AlHadhbCourtClientState['myRole'] =
        viewerId === gs.judgeId
          ? 'judge'
          : viewerId === gs.plaintiffId
            ? 'plaintiff'
            : viewerId === gs.defendantId
              ? 'defendant'
              : 'lawyer_witness';
      const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';
      return {
        gameId: 'al_hadhb_court',
        phase: gs.phase,
        myRole,
        judgeId: gs.judgeId,
        judgeName: findName(gs.judgeId),
        plaintiffId: gs.plaintiffId,
        plaintiffName: findName(gs.plaintiffId),
        defendantId: gs.defendantId,
        defendantName: findName(gs.defendantId),
        chargeText: gs.chargeText,
        compensationText: gs.compensationText,
        myEvidenceCards: gs.evidenceByPlayer[viewerId] ?? [],
        thrownEvidence: gs.thrownEvidence,
        verdict: gs.verdict,
        myRatingTargetId: gs.ratings[viewerId]?.targetId,
        myRatingStars: gs.ratings[viewerId]?.stars,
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
    this.room.phaseEndsAt = null;
    this.room.phaseTotalSeconds = 0;
    if (!preserveNotice) this.room.systemNotice = null;
    if (this.room.gameState?.gameId === 'photographer') {
      this.room.gameState.uploadedByPlayer = {};
      this.room.gameState.photoQueue = [];
    }
    this.room.gameState = null;
    this.touch();
    this.broadcastRoom();
  }

  private nextRoundOrPodium(): void {
    if (this.room.currentRound >= this.room.totalRounds) {
      this.clearTimer();
      this.room.phaseToken += 1;
      this.room.status = 'podium';
      this.room.phaseEndsAt = null;
      this.room.phaseTotalSeconds = 0;
      if (this.room.gameState?.gameId === 'photographer') {
        this.room.gameState.uploadedByPlayer = {};
        this.room.gameState.photoQueue = [];
      }
      this.room.gameState = null;
      this.touch();
      this.broadcastRoom();
      return;
    }

    this.room.currentRound += 1;
    this.startSelectedGameRound();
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
        if (gs.currentPhotoIndex + 1 < gs.photoQueue.length) {
          gs.currentPhotoIndex += 1;
          gs.votes = {};
          gs.roundResult = undefined;
          this.beginPhotographerReveal(true);
          return;
        }
      }
      // Auto-scale: 2 photos/player for 3-5 players, 1 photo/player for 6-15 players
      const requiredPhotos = activePlayers.length <= 5 ? 2 : 1;
      this.room.gameState = {
        gameId: 'photographer',
        phase: 'upload',
        requiredPhotos,
        uploadedByPlayer: {},
        photoQueue: [],
        currentPhotoIndex: 0,
        votes: {}
      };
      this.schedulePhaseTimer(60, () => this.beginPhotographerReveal(), preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'nosey') {
      const { item, resetPool } = selectUnseenItem(NOSEY_QUESTIONS, this.room.playedHistory.nosey);
      this.emitHistoryUpdate('nosey', item.id, resetPool);

      startRoleRound(this.room.roleHistory);
      const noseyId = pickFairRolePlayer(playerIds, 'nosey', this.room.roleHistory);
      recordRoleAssignment(this.room.roleHistory, 'nosey', noseyId);

      this.room.gameState = {
        gameId: 'nosey',
        phase: 'input',
        itemId: item.id,
        realQuestion: item.real,
        decoyQuestion: item.decoy,
        turnaroundOptions: shuffleArray([item.real, ...item.distractors]),
        noseyId,
        numbers: {},
        votes: {}
      };
      this.schedulePhaseTimer(15, () => this.beginNoseyInterrogate(), preserveNotice);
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
        realAnswer: item.answer,
        lies: {},
        shuffledEntries: [],
        votes: {}
      };
      this.schedulePhaseTimer(30, () => this.beginLieVote(), preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'frequency') {
      const { item, resetPool } = selectUnseenItem(FREQUENCY_SPECTRUMS, this.room.playedHistory.frequency);
      this.emitHistoryUpdate('frequency', item.id, resetPool);

      startRoleRound(this.room.roleHistory);
      const transmitterId = pickFairRolePlayer(playerIds, 'transmitter', this.room.roleHistory);
      recordRoleAssignment(this.room.roleHistory, 'transmitter', transmitterId);

      this.room.gameState = {
        gameId: 'frequency',
        phase: 'clue',
        itemId: item.id,
        leftLabel: item.left,
        rightLabel: item.right,
        transmitterId,
        secretTarget: Math.floor(Math.random() * 91) + 5,
        clue: '',
        guesses: {}
      };
      this.schedulePhaseTimer(30, () => this.beginFrequencyGuessPhase(), preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'crime_scene') {
      const setup = generateCrimeSceneSetup(activePlayers, this.room.roleHistory);
      this.room.gameState = {
        gameId: 'crime_scene',
        phase: 'night',
        murdererId: setup.murdererId,
        eyewitnessId: setup.eyewitnessId,
        trueCrimeTool: setup.trueCrimeTool,
        profiles: setup.profiles,
        forensicTiles: setup.forensicTiles,
        selectedClues: [],
        sabotageUsed: false,
        votes: {}
      };
      this.schedulePhaseTimer(10, () => this.beginCrimeClue1(), preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'trading_market') {
      const setup = generateMarketRoundSetup(playerIds);
      this.room.gameState = {
        gameId: 'trading_market',
        phase: 'leaks',
        roundItems: setup.roundItems,
        finalPrices: setup.finalPrices,
        cash: setup.cash,
        inventories: setup.inventories,
        leaks: setup.leaks,
        offers: []
      };
      this.schedulePhaseTimer(15, () => this.beginMarketTrading(), preserveNotice);
      this.broadcastRoom();
      return;
    }

    if (gid === 'al_hadhb_court') {
      const setup = generateCourtCase(activePlayers, this.room.roleHistory);
      this.room.gameState = {
        gameId: 'al_hadhb_court',
        phase: 'indictment',
        judgeId: setup.judgeId,
        plaintiffId: setup.plaintiffId,
        defendantId: setup.defendantId,
        lawyerWitnessIds: setup.lawyerWitnessIds,
        chargeText: setup.chargeText,
        compensationText: setup.compensationText,
        evidenceByPlayer: setup.evidenceByPlayer,
        thrownEvidence: [],
        ratings: {}
      };
      this.schedulePhaseTimer(15, () => this.beginCourtPleading(), preserveNotice);
      this.broadcastRoom();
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
      else if (gs.phase === 'vote') this.resolveNoseyVote();
      else if (gs.phase === 'turnaround') this.finishNoseyRound();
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
      else if (gs.phase === 'interrogate_1') this.beginCrimeClue2Sabotage();
      else if (gs.phase === 'clue_2_sabotage') this.beginCrimeDualVote();
      else if (gs.phase === 'dual_vote') this.resolveCrimeDualVote();
      else if (gs.phase === 'last_bullet') this.finishCrimeSceneRound();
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
      else if (gs.phase === 'pleading') this.beginCourtEvidence();
      else if (gs.phase === 'evidence') this.beginCourtVerdict();
      else if (gs.phase === 'verdict') this.finishCourtRound();
      else if (gs.phase === 'round_result') this.nextRoundOrPodium();
    }
  }

  private beginPhotographerReveal(alreadyQueued = false): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'photographer') return;
    if (!alreadyQueued) {
      const queue: Array<{ ownerId: string; dataUrl: string }> = [];
      for (const [ownerId, urls] of Object.entries(gs.uploadedByPlayer)) {
        for (const dataUrl of urls) queue.push({ ownerId, dataUrl });
      }
      gs.uploadedByPlayer = {};
      gs.photoQueue = shufflePhotoQueueNoStreak(queue);
      gs.currentPhotoIndex = 0;
      if (gs.photoQueue.length === 0) {
        this.returnToLobby();
        return;
      }
      // Play EVERY valid queued photo!
      this.room.totalRounds = gs.photoQueue.length;
      this.room.currentRound = 1;
    }
    gs.phase = 'reveal_discuss';
    this.schedulePhaseTimer(45, () => this.beginPhotographerVote());
    this.broadcastRoom();
  }

  private beginPhotographerVote(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'photographer') return;
    gs.phase = 'vote';
    gs.votes = {};
    this.schedulePhaseTimer(20, () => this.finishPhotographerRound());
    this.broadcastRoom();
  }

  private finishPhotographerRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'photographer') return;
    const currentPhoto = gs.photoQueue[gs.currentPhotoIndex];
    if (!currentPhoto) {
      this.nextRoundOrPodium();
      return;
    }
    const voteEntries = Object.entries(gs.votes).map(([voterId, targetId]) => ({ voterId, targetId }));
    const { pointsEarned, stealthBonus } = scorePhotographerRound({
      photographerId: currentPhoto.ownerId,
      playerIds: this.room.players.map((p) => p.id),
      votes: voteEntries
    });
    for (const p of this.room.players) p.score += pointsEarned[p.id] ?? 0;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';
    gs.roundResult = {
      photographerId: currentPhoto.ownerId,
      photographerName: findName(currentPhoto.ownerId),
      votes: voteEntries.map((v) => ({
        voterId: v.voterId,
        voterName: findName(v.voterId),
        targetId: v.targetId,
        targetName: findName(v.targetId),
        isDecoy: v.voterId === currentPhoto.ownerId
      })),
      stealthBonus,
      pointsEarned
    };
    gs.phase = 'round_result';
    currentPhoto.dataUrl = '';
    this.schedulePhaseTimer(10, () => this.nextRoundOrPodium());
    this.broadcastRoom();
  }

  private beginNoseyInterrogate(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'nosey') return;
    for (const p of this.room.players) {
      if (gs.numbers[p.id] === undefined) gs.numbers[p.id] = 0;
    }
    gs.phase = 'interrogate';
    this.schedulePhaseTimer(60, () => this.beginNoseyVote());
    this.broadcastRoom();
  }

  private beginNoseyVote(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'nosey') return;
    gs.phase = 'vote';
    this.schedulePhaseTimer(20, () => this.resolveNoseyVote());
    this.broadcastRoom();
  }

  private resolveNoseyVote(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'nosey') return;
    const voteEntries = Object.entries(gs.votes).map(([voterId, targetId]) => ({ voterId, targetId }));
    const check = scoreNoseyRound({
      noseyId: gs.noseyId,
      playerIds: this.room.players.map((p) => p.id),
      votes: voteEntries,
      guessedRealQuestion: false
    });
    if (check.wasCaught) {
      gs.phase = 'turnaround';
      this.schedulePhaseTimer(10, () => this.finishNoseyRound());
      this.broadcastRoom();
    } else {
      this.finishNoseyRound();
    }
  }

  private finishNoseyRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'nosey') return;
    const voteEntries = Object.entries(gs.votes).map(([voterId, targetId]) => ({ voterId, targetId }));
    const guessedRealQuestion = gs.turnaroundChoice === gs.realQuestion;
    const scored = scoreNoseyRound({
      noseyId: gs.noseyId,
      playerIds: this.room.players.map((p) => p.id),
      votes: voteEntries,
      guessedRealQuestion
    });
    for (const p of this.room.players) p.score += scored.pointsEarned[p.id] ?? 0;
    gs.roundResult = {
      noseyId: gs.noseyId,
      noseyName: this.room.players.find((p) => p.id === gs.noseyId)?.name ?? '',
      realQuestion: gs.realQuestion,
      decoyQuestion: gs.decoyQuestion,
      wasCaught: scored.wasCaught,
      guessedRealQuestion,
      turnaroundChoice: gs.turnaroundChoice,
      votes: voteEntries,
      pointsEarned: scored.pointsEarned
    };
    gs.phase = 'round_result';
    this.schedulePhaseTimer(10, () => this.nextRoundOrPodium());
    this.broadcastRoom();
  }

  private beginLieVote(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'convincing_lie') return;
    const entries: Array<{ id: string; text: string; isTruth: boolean; authorId?: string }> = [
      { id: 'truth', text: gs.realAnswer, isTruth: true }
    ];
    for (const p of this.room.players) {
      const lie = gs.lies[p.id];
      if (lie) entries.push({ id: `lie_${p.id}`, text: lie, isTruth: false, authorId: p.id });
    }
    gs.shuffledEntries = shuffleArray(entries);
    gs.phase = 'vote';
    this.schedulePhaseTimer(20, () => this.finishLieRound());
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
        voterNames: voteEntries.filter((v) => v.choiceId === e.id).map((v) => findName(v.voterId))
      })),
      pointsEarned
    };
    gs.phase = 'round_result';
    this.schedulePhaseTimer(10, () => this.nextRoundOrPodium());
    this.broadcastRoom();
  }

  private beginFrequencyGuessPhase(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'frequency') return;
    if (!gs.clue) gs.clue = 'في المنتصف تقريباً';
    gs.phase = 'guess';
    this.schedulePhaseTimer(30, () => this.finishFrequencyRound());
    this.broadcastRoom();
  }

  private finishFrequencyRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'frequency') return;
    const guessEntries = this.room.players
      .filter((p) => p.id !== gs.transmitterId && gs.guesses[p.id] !== undefined)
      .map((p) => ({ playerId: p.id, value: gs.guesses[p.id] }));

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
    this.schedulePhaseTimer(10, () => this.nextRoundOrPodium());
    this.broadcastRoom();
  }

  private beginCrimeClue1(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'crime_scene') return;
    gs.phase = 'clue_1';
    this.schedulePhaseTimer(20, () => this.beginCrimeInterrogate1());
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
    this.schedulePhaseTimer(60, () => this.beginCrimeClue2Sabotage());
    this.broadcastRoom();
  }

  private beginCrimeClue2Sabotage(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'crime_scene') return;
    gs.phase = 'clue_2_sabotage';
    this.schedulePhaseTimer(20, () => this.beginCrimeDualVote());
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
    this.schedulePhaseTimer(25, () => this.resolveCrimeDualVote());
    this.broadcastRoom();
  }

  private resolveCrimeDualVote(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'crime_scene') return;
    const voteEntries = Object.entries(gs.votes).map(([voterId, v]) => ({
      voterId,
      suspectId: v.suspectId,
      tool: v.tool
    }));
    const check = scoreCrimeSceneRound({
      playerIds: this.room.players.map((p) => p.id),
      murdererId: gs.murdererId,
      eyewitnessId: gs.eyewitnessId,
      trueCrimeTool: gs.trueCrimeTool,
      votes: voteEntries
    });
    if (check.detectivesCaughtMurdererAndTool) {
      gs.phase = 'last_bullet';
      this.schedulePhaseTimer(15, () => this.finishCrimeSceneRound());
      this.broadcastRoom();
    } else {
      this.finishCrimeSceneRound();
    }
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
      eyewitnessId: gs.eyewitnessId,
      trueCrimeTool: gs.trueCrimeTool,
      votes: voteEntries,
      lastBulletTargetId: gs.lastBulletTargetId
    });
    for (const p of this.room.players) p.score += scored.pointsEarned[p.id] ?? 0;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';
    gs.roundResult = {
      murdererId: gs.murdererId,
      murdererName: findName(gs.murdererId),
      eyewitnessId: gs.eyewitnessId,
      eyewitnessName: findName(gs.eyewitnessId),
      trueCrimeTool: gs.trueCrimeTool,
      detectivesCaughtMurdererAndTool: scored.detectivesCaughtMurdererAndTool,
      murdererShotEyewitness: scored.murdererShotEyewitness,
      sabotagedTileFrom: gs.sabotagedTileFrom,
      sabotagedTileTo: gs.sabotagedTileTo,
      votes: voteEntries.map((v) => ({
        voterId: v.voterId,
        voterName: findName(v.voterId),
        suspectId: v.suspectId,
        tool: v.tool
      })),
      pointsEarned: scored.pointsEarned
    };
    gs.phase = 'round_result';
    this.schedulePhaseTimer(12, () => this.nextRoundOrPodium());
    this.broadcastRoom();
  }

  private beginMarketTrading(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'trading_market') return;
    gs.phase = 'trading';
    this.schedulePhaseTimer(150, () => this.finishMarketRound());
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
    this.schedulePhaseTimer(15, () => this.nextRoundOrPodium());
    this.broadcastRoom();
  }

  private beginCourtPleading(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'al_hadhb_court') return;
    gs.phase = 'pleading';
    this.schedulePhaseTimer(60, () => this.beginCourtEvidence());
    this.broadcastRoom();
  }

  private beginCourtEvidence(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'al_hadhb_court') return;
    gs.phase = 'evidence';
    this.schedulePhaseTimer(60, () => this.beginCourtVerdict());
    this.broadcastRoom();
  }

  private beginCourtVerdict(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'al_hadhb_court') return;
    gs.phase = 'verdict';
    this.schedulePhaseTimer(25, () => this.finishCourtRound());
    this.broadcastRoom();
  }

  private finishCourtRound(): void {
    const gs = this.room.gameState;
    if (!gs || gs.gameId !== 'al_hadhb_court') return;
    const verdict = gs.verdict ?? (Math.random() < 0.5 ? 'guilty' : 'innocent');
    const ratingsEntries = Object.entries(gs.ratings).map(([voterId, r]) => ({
      voterId,
      targetId: r.targetId,
      stars: r.stars
    }));
    const scored = scoreCourtRound({
      playerIds: this.room.players.map((p) => p.id),
      judgeId: gs.judgeId,
      plaintiffId: gs.plaintiffId,
      defendantId: gs.defendantId,
      verdict,
      ratings: ratingsEntries
    });
    for (const p of this.room.players) p.score += scored.pointsEarned[p.id] ?? 0;
    const findName = (id: string) => this.room.players.find((p) => p.id === id)?.name ?? '';
    gs.roundResult = {
      verdict,
      winnerRole: scored.winnerRole,
      winnerName: findName(scored.winnerRole === 'plaintiff' ? gs.plaintiffId : gs.defendantId),
      starOfCourtId: scored.starOfCourtId,
      starOfCourtName: scored.starOfCourtId ? findName(scored.starOfCourtId) : undefined,
      starAverage: scored.starAverage,
      pointsEarned: scored.pointsEarned
    };
    gs.phase = 'round_result';
    this.schedulePhaseTimer(10, () => this.nextRoundOrPodium());
    this.broadcastRoom();
  }
}

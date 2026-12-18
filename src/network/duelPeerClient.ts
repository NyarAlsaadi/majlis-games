import Peer, { DataConnection } from 'peerjs';
import {
  DuelProgressUpdate,
  SoloGameId,
  SudokuDifficulty
} from '../shared/soloTypes';
import { generateMatchSeed } from '../utils/seededRandom';
import { resolveDuelWinner } from '../engine/soloGamesLogic';

export type DuelConnectionPhase =
  | 'idle'
  | 'connecting'
  | 'waiting_opponent'
  | 'active'
  | 'finished'
  | 'error';

export interface StandaloneDuelState {
  phase: DuelConnectionPhase;
  duelCode: string;
  isHost: boolean;
  gameId: SoloGameId;
  difficulty: SudokuDifficulty;
  selectedCategories?: string[];
  totalRounds?: number | null;
  matchSeed: number;
  startedAt: number | null;
  myName: string;
  myAvatar: string;
  opponentName: string | null;
  opponentAvatar: string | null;
  opponentConnected: boolean;
  myProgress: DuelProgressUpdate;
  opponentProgress: DuelProgressUpdate;
  winner: 'me' | 'opponent' | 'draw' | null;
  winReason: 'normal' | 'forfeit' | 'draw' | null;
  errorMessage: string | null;
  rematchRequestedByMe: boolean;
  rematchRequestedByOpponent: boolean;
}

type DuelWireMessage =
  | { type: 'DUEL_HELLO'; name: string; avatar: string }
  | {
      type: 'DUEL_START';
      gameId: SoloGameId;
      difficulty: SudokuDifficulty;
      selectedCategories?: string[];
      totalRounds?: number | null;
      matchSeed: number;
      hostName: string;
      hostAvatar: string;
      startedAt: number;
    }
  | { type: 'DUEL_PROGRESS'; progress: DuelProgressUpdate }
  | { type: 'DUEL_REMATCH_REQ' }
  | { type: 'DUEL_PING'; ts: number }
  | { type: 'DUEL_PONG'; ts: number }
  | { type: 'DUEL_LEAVE' };

const PEER_OPTIONS = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  }
};

export function generateDuelRoomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export class DuelPeerClient {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private state: StandaloneDuelState;
  private listeners = new Set<(state: StandaloneDuelState) => void>();
  private heartbeatTimer?: ReturnType<typeof setInterval>;
  private disconnectForfeitTimer?: ReturnType<typeof setTimeout>;
  private lastPongAt = 0;
  private destroyed = false;
  private wakeHandler?: () => void;

  constructor(params: {
    gameId: SoloGameId;
    difficulty?: SudokuDifficulty;
    selectedCategories?: string[];
    totalRounds?: number | null;
    myName: string;
    myAvatar: string;
  }) {
    this.state = {
      phase: 'idle',
      duelCode: '',
      isHost: false,
      gameId: params.gameId,
      difficulty: params.difficulty || 'medium',
      selectedCategories: params.selectedCategories,
      totalRounds: params.totalRounds,
      matchSeed: generateMatchSeed(),
      startedAt: null,
      myName: params.myName,
      myAvatar: params.myAvatar,
      opponentName: null,
      opponentAvatar: null,
      opponentConnected: false,
      myProgress: { stageLabel: 'مستعد', score: 0, finished: false },
      opponentProgress: { stageLabel: 'بانتظار الخصم...', score: 0, finished: false },
      winner: null,
      winReason: null,
      errorMessage: null,
      rematchRequestedByMe: false,
      rematchRequestedByOpponent: false
    };
  }

  public subscribe(listener: (state: StandaloneDuelState) => void): () => void {
    this.listeners.add(listener);
    listener({ ...this.state });
    return () => this.listeners.delete(listener);
  }

  public getState(): StandaloneDuelState {
    return { ...this.state };
  }

  private emit(): void {
    const snap = { ...this.state };
    for (const cb of this.listeners) cb(snap);
  }

  public hostDuel(customCode?: string): string {
    this.cleanupTimers();
    this.peer?.destroy();
    const code = (customCode || generateDuelRoomCode()).trim();
    this.state = {
      ...this.state,
      phase: 'connecting',
      duelCode: code,
      isHost: true,
      matchSeed: generateMatchSeed(),
      startedAt: null,
      opponentName: null,
      opponentAvatar: null,
      opponentConnected: false,
      myProgress: { stageLabel: 'جاهز', score: 0, finished: false },
      opponentProgress: { stageLabel: 'في انتظار دخول المنافس...', score: 0, finished: false },
      winner: null,
      winReason: null,
      errorMessage: null,
      rematchRequestedByMe: false,
      rematchRequestedByOpponent: false
    };
    this.emit();

    const peer = new Peer(`majlis-duel-${code}`, PEER_OPTIONS);
    this.peer = peer;

    peer.on('open', () => {
      if (this.destroyed) return;
      this.state.phase = 'waiting_opponent';
      this.emit();
    });

    peer.on('connection', (incomingConn) => {
      if (this.destroyed) return;
      if (this.conn && this.conn.open && this.state.opponentConnected) {
        // Already in an active match; ignore third joiners politely
        incomingConn.on('open', () => incomingConn.close());
        return;
      }
      this.bindConnection(incomingConn);
    });

    peer.on('error', (err) => {
      if (this.destroyed) return;
      if ((err as { type?: string })?.type === 'unavailable-id') {
        const retryCode = generateDuelRoomCode();
        this.hostDuel(retryCode);
        return;
      }
      this.state.phase = 'error';
      this.state.errorMessage = 'تعذر إنشاء غرفة التحدي. تحقق من الاتصال وحاول مجدداً.';
      this.emit();
    });

    return code;
  }

  public joinDuel(codeInput: string): void {
    const code = codeInput.replace(/\s+/g, '');
    if (!/^\d{4}$/.test(code)) {
      this.state.phase = 'error';
      this.state.errorMessage = 'أدخل رمز تحدي مكوناً من ٤ أرقام.';
      this.emit();
      return;
    }

    this.cleanupTimers();
    this.peer?.destroy();

    this.state = {
      ...this.state,
      phase: 'connecting',
      duelCode: code,
      isHost: false,
      opponentConnected: false,
      opponentName: null,
      opponentAvatar: null,
      myProgress: { stageLabel: 'متصل', score: 0, finished: false },
      opponentProgress: { stageLabel: 'جاري المزامنة...', score: 0, finished: false },
      winner: null,
      winReason: null,
      errorMessage: null,
      rematchRequestedByMe: false,
      rematchRequestedByOpponent: false
    };
    this.emit();

    const peer = new Peer(PEER_OPTIONS);
    this.peer = peer;

    peer.on('open', () => {
      if (this.destroyed) return;
      const conn = peer.connect(`majlis-duel-${code}`, { reliable: true });
      this.bindConnection(conn);
    });

    peer.on('error', () => {
      if (this.destroyed) return;
      this.state.phase = 'error';
      this.state.errorMessage = 'تعذر العثور على غرفة التحدي أو انتهت الجلسة.';
      this.emit();
    });
  }

  private bindConnection(conn: DataConnection): void {
    this.conn = conn;

    conn.on('open', () => {
      if (this.destroyed) return;
      this.clearForfeitTimer();
      this.lastPongAt = Date.now();
      this.state.opponentConnected = true;
      this.send({
        type: 'DUEL_HELLO',
        name: this.state.myName,
        avatar: this.state.myAvatar
      });

      if (this.state.isHost) {
        const startedAt = Date.now();
        this.state.startedAt = startedAt;
        this.state.phase = 'active';
        this.send({
          type: 'DUEL_START',
          gameId: this.state.gameId,
          difficulty: this.state.difficulty,
          selectedCategories: this.state.selectedCategories,
          totalRounds: this.state.totalRounds,
          matchSeed: this.state.matchSeed,
          hostName: this.state.myName,
          hostAvatar: this.state.myAvatar,
          startedAt
        });
      }
      this.startHeartbeat();
      this.emit();
    });

    conn.on('data', (raw) => {
      if (this.destroyed || !raw || typeof raw !== 'object') return;
      const msg = raw as DuelWireMessage;
      this.lastPongAt = Date.now();

      if (msg.type === 'DUEL_HELLO') {
        this.state.opponentName = msg.name;
        this.state.opponentAvatar = msg.avatar;
        this.state.opponentConnected = true;
        this.clearForfeitTimer();
        this.emit();
        return;
      }

      if (msg.type === 'DUEL_START') {
        this.clearForfeitTimer();
        this.state = {
          ...this.state,
          phase: 'active',
          gameId: msg.gameId,
          difficulty: msg.difficulty,
          selectedCategories: msg.selectedCategories,
          totalRounds: msg.totalRounds,
          matchSeed: msg.matchSeed,
          startedAt: msg.startedAt,
          opponentName: msg.hostName,
          opponentAvatar: msg.hostAvatar,
          opponentConnected: true,
          myProgress: { stageLabel: 'جاري اللعب', score: 0, finished: false },
          opponentProgress: { stageLabel: 'جاري اللعب', score: 0, finished: false },
          winner: null,
          winReason: null,
          rematchRequestedByMe: false,
          rematchRequestedByOpponent: false
        };
        this.emit();
        return;
      }

      if (msg.type === 'DUEL_PROGRESS') {
        this.state.opponentProgress = msg.progress;
        this.evaluateFinishIfReady();
        this.emit();
        return;
      }

      if (msg.type === 'DUEL_REMATCH_REQ') {
        this.state.rematchRequestedByOpponent = true;
        if (this.state.isHost && this.state.rematchRequestedByMe) {
          this.triggerHostRematch();
        }
        this.emit();
        return;
      }

      if (msg.type === 'DUEL_PING') {
        this.send({ type: 'DUEL_PONG', ts: msg.ts });
        return;
      }

      if (msg.type === 'DUEL_PONG') {
        this.clearForfeitTimer();
        return;
      }

      if (msg.type === 'DUEL_LEAVE') {
        this.awardForfeitWin();
      }
    });

    conn.on('close', () => {
      if (this.destroyed) return;
      this.handleDisconnectDetected();
    });

    conn.on('error', () => {
      if (this.destroyed) return;
      this.handleDisconnectDetected();
    });
  }

  private handleDisconnectDetected(): void {
    this.state.opponentConnected = false;
    this.emit();
    if (this.state.phase === 'active' && !this.disconnectForfeitTimer) {
      this.disconnectForfeitTimer = setTimeout(() => {
        if (!this.destroyed && this.state.phase === 'active' && !this.state.opponentConnected) {
          this.awardForfeitWin();
        }
      }, 45000);
    }
  }

  private awardForfeitWin(): void {
    this.clearForfeitTimer();
    if (this.state.phase !== 'active') return;
    this.state.phase = 'finished';
    this.state.winner = 'me';
    this.state.winReason = 'forfeit';
    this.emit();
  }

  public reportProgress(progress: DuelProgressUpdate): void {
    this.state.myProgress = progress;
    this.send({ type: 'DUEL_PROGRESS', progress });
    this.evaluateFinishIfReady();
    this.emit();
  }

  private evaluateFinishIfReady(): void {
    if (this.state.phase !== 'active') return;
    if (!this.state.myProgress.finished || !this.state.opponentProgress.finished) return;

    const result = resolveDuelWinner(
      this.state.gameId,
      'me',
      this.state.myProgress,
      'opponent',
      this.state.opponentProgress
    );
    this.state.phase = 'finished';
    this.state.winner = result.winnerId === 'draw' ? 'draw' : result.winnerId === 'me' ? 'me' : 'opponent';
    this.state.winReason = result.reason;
  }

  public requestRematch(): void {
    this.state.rematchRequestedByMe = true;
    this.send({ type: 'DUEL_REMATCH_REQ' });
    if (this.state.isHost && this.state.rematchRequestedByOpponent) {
      this.triggerHostRematch();
    }
    this.emit();
  }

  private triggerHostRematch(): void {
    if (!this.state.isHost) return;
    const nextSeed = generateMatchSeed();
    const startedAt = Date.now();
    this.state = {
      ...this.state,
      phase: 'active',
      matchSeed: nextSeed,
      startedAt,
      myProgress: { stageLabel: 'جاري اللعب', score: 0, finished: false },
      opponentProgress: { stageLabel: 'جاري اللعب', score: 0, finished: false },
      winner: null,
      winReason: null,
      rematchRequestedByMe: false,
      rematchRequestedByOpponent: false
    };
    this.send({
      type: 'DUEL_START',
      gameId: this.state.gameId,
      difficulty: this.state.difficulty,
      selectedCategories: this.state.selectedCategories,
      totalRounds: this.state.totalRounds,
      matchSeed: nextSeed,
      hostName: this.state.myName,
      hostAvatar: this.state.myAvatar,
      startedAt
    });
    this.emit();
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (typeof window !== 'undefined') {
      if (this.wakeHandler) {
        window.removeEventListener('online', this.wakeHandler);
        window.removeEventListener('pageshow', this.wakeHandler);
        document.removeEventListener('visibilitychange', this.wakeHandler);
      }
      this.wakeHandler = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        if (!this.destroyed && this.conn?.open) {
          this.send({ type: 'DUEL_PING', ts: Date.now() });
        }
      };
      window.addEventListener('online', this.wakeHandler);
      window.addEventListener('pageshow', this.wakeHandler);
      document.addEventListener('visibilitychange', this.wakeHandler);
    }
    this.heartbeatTimer = setInterval(() => {
      if (this.destroyed || !this.conn?.open) return;
      this.send({ type: 'DUEL_PING', ts: Date.now() });
      const silentMs = Date.now() - this.lastPongAt;
      if (silentMs > 45000 && this.state.phase === 'active') {
        this.state.opponentConnected = false;
        this.awardForfeitWin();
      } else if (silentMs > 10500 && this.state.phase === 'active' && this.state.opponentConnected) {
        this.state.opponentConnected = false;
        this.emit();
      }
    }, 4000);
  }

  private send(msg: DuelWireMessage): void {
    if (!this.conn || !this.conn.open) return;
    try {
      this.conn.send(msg);
    } catch {
      // ignore send errors on closing socket
    }
  }

  private clearForfeitTimer(): void {
    if (this.disconnectForfeitTimer) {
      clearTimeout(this.disconnectForfeitTimer);
      this.disconnectForfeitTimer = undefined;
    }
  }

  private cleanupTimers(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = undefined;
    }
    if (this.wakeHandler && typeof window !== 'undefined') {
      window.removeEventListener('online', this.wakeHandler);
      window.removeEventListener('pageshow', this.wakeHandler);
      document.removeEventListener('visibilitychange', this.wakeHandler);
      this.wakeHandler = undefined;
    }
    this.clearForfeitTimer();
  }

  public destroy(): void {
    this.destroyed = true;
    this.send({ type: 'DUEL_LEAVE' });
    this.cleanupTimers();
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.listeners.clear();
  }
}

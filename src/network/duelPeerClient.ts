import Peer, { DataConnection } from 'peerjs';
import {
  DUEL_PACING_SUPPORTED_GAMES,
  DuelPacingMode,
  DuelProgressUpdate,
  DuelSubmissionPayload,
  DuelSyncSnapshot,
  SoloGameId,
  SudokuDifficulty
} from '../shared/soloTypes';
import { generateMatchSeed } from '../utils/seededRandom';
import { resolveDuelWinner } from '../engine/soloGamesLogic';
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
} from '../engine/duelSyncEngine';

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
  myPlayerId: 'host' | 'guest';
  gameId: SoloGameId;
  duelMode: DuelPacingMode;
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
  syncState: DuelSyncSnapshot | null;
  clockOffsetMs: number;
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
      duelMode: DuelPacingMode;
      difficulty: SudokuDifficulty;
      selectedCategories?: string[];
      totalRounds?: number | null;
      matchSeed: number;
      hostName: string;
      hostAvatar: string;
      startedAt: number;
      syncState: DuelSyncSnapshot;
    }
  | { type: 'DUEL_PROGRESS'; progress: DuelProgressUpdate }
  | { type: 'DUEL_SUBMIT'; payload: Omit<DuelSubmissionPayload, 'playerId'> }
  | { type: 'DUEL_ADVANCE_REQ'; roundSeq: number }
  | { type: 'DUEL_GRACE_FINISH_REQ' }
  | {
      type: 'DUEL_STATE_SYNC';
      syncState: DuelSyncSnapshot;
      hostProgress: DuelProgressUpdate;
      guestProgress: DuelProgressUpdate;
    }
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
  private roundTimeoutTimer?: ReturnType<typeof setTimeout>;
  private roundAdvanceTimer?: ReturnType<typeof setTimeout>;
  private graceTimer?: ReturnType<typeof setTimeout>;
  private hostSyncRuntime: DuelEngineRuntimeState | null = null;
  private lastPongAt = 0;
  private destroyed = false;
  private wakeHandler?: () => void;

  constructor(params: {
    gameId: SoloGameId;
    duelMode?: DuelPacingMode;
    difficulty?: SudokuDifficulty;
    selectedCategories?: string[];
    totalRounds?: number | null;
    myName: string;
    myAvatar: string;
  }) {
    const resolvedMode: DuelPacingMode =
      params.duelMode && DUEL_PACING_SUPPORTED_GAMES.includes(params.gameId)
        ? params.duelMode
        : 'INDEPENDENT';
    this.state = {
      phase: 'idle',
      duelCode: '',
      isHost: false,
      myPlayerId: 'guest',
      gameId: params.gameId,
      duelMode: resolvedMode,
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
      syncState: null,
      clockOffsetMs: 0,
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

  private clearSyncTimers(): void {
    if (this.roundTimeoutTimer) {
      clearTimeout(this.roundTimeoutTimer);
      this.roundTimeoutTimer = undefined;
    }
    if (this.roundAdvanceTimer) {
      clearTimeout(this.roundAdvanceTimer);
      this.roundAdvanceTimer = undefined;
    }
    if (this.graceTimer) {
      clearTimeout(this.graceTimer);
      this.graceTimer = undefined;
    }
  }

  private initHostSyncRuntime(matchSeed: number, startedAt: number): DuelSyncSnapshot {
    this.clearSyncTimers();
    this.hostSyncRuntime = createDuelEngineRuntimeState({
      gameId: this.state.gameId,
      duelMode: this.state.duelMode,
      matchSeed,
      playerIds: ['host', 'guest'],
      playerNames: {
        host: this.state.myName,
        guest: this.state.opponentName || 'المنافس'
      },
      selectedCategories: this.state.selectedCategories,
      totalRounds: this.state.totalRounds,
      startedAt
    });
    const snap = toDuelSyncSnapshot(this.hostSyncRuntime, startedAt);
    this.state.syncState = snap;
    this.state.clockOffsetMs = 0;
    this.scheduleHostRoundTimeout();
    return snap;
  }

  private scheduleHostRoundTimeout(): void {
    if (this.roundTimeoutTimer) {
      clearTimeout(this.roundTimeoutTimer);
      this.roundTimeoutTimer = undefined;
    }
    const rt = this.hostSyncRuntime;
    if (!rt || rt.duelMode === 'INDEPENDENT' || rt.phase !== 'active' || !rt.roundEndsAt) {
      return;
    }
    const waitMs = Math.max(50, rt.roundEndsAt - Date.now() + 30);
    this.roundTimeoutTimer = setTimeout(() => {
      if (this.destroyed || !this.hostSyncRuntime) return;
      const now = Date.now();
      const { nextState, didResolveRound } = checkDuelRoundTimeout(this.hostSyncRuntime, now);
      if (!didResolveRound) return;
      this.hostSyncRuntime = nextState;
      this.syncScoresToProgress(nextState);
      this.broadcastHostSync(now);
      this.scheduleHostRoundAdvance();
    }, waitMs);
  }

  private scheduleHostRoundAdvance(): void {
    if (this.roundAdvanceTimer) {
      clearTimeout(this.roundAdvanceTimer);
      this.roundAdvanceTimer = undefined;
    }
    const rt = this.hostSyncRuntime;
    if (!rt || rt.phase !== 'round_resolved' || !rt.resolved) return;
    const waitMs = Math.max(120, rt.resolved.nextAdvanceAt - Date.now());
    this.roundAdvanceTimer = setTimeout(() => {
      this.executeHostAdvanceRound();
    }, waitMs);
  }

  private executeHostAdvanceRound(): void {
    if (this.destroyed || !this.state.isHost || !this.hostSyncRuntime) return;
    if (this.hostSyncRuntime.phase !== 'round_resolved') return;
    if (this.roundAdvanceTimer) {
      clearTimeout(this.roundAdvanceTimer);
      this.roundAdvanceTimer = undefined;
    }
    const now = Date.now();
    const { nextState, didFinishMatch } = advanceToNextDuelRound(this.hostSyncRuntime, now);
    this.hostSyncRuntime = nextState;

    if (didFinishMatch) {
      this.finalizeSyncedDuel(nextState);
    } else {
      this.syncScoresToProgress(nextState);
      this.scheduleHostRoundTimeout();
    }
    this.broadcastHostSync(now);
  }

  private syncScoresToProgress(rt: DuelEngineRuntimeState): void {
    const hostScore = rt.scores.host ?? 0;
    const guestScore = rt.scores.guest ?? 0;
    const qLabel = `سؤال ${Math.min(rt.roundSeq + 1, rt.totalQuestions)}/${rt.totalQuestions}`;
    this.state.myProgress = {
      ...this.state.myProgress,
      stageLabel: qLabel,
      score: hostScore,
      tieValue: rt.correctCounts.host ?? 0,
      elapsedMs: rt.elapsedTotals.host ?? 0
    };
    this.state.opponentProgress = {
      ...this.state.opponentProgress,
      stageLabel: qLabel,
      score: guestScore,
      tieValue: rt.correctCounts.guest ?? 0,
      elapsedMs: rt.elapsedTotals.guest ?? 0
    };
  }

  private finalizeSyncedDuel(rt: DuelEngineRuntimeState): void {
    this.clearSyncTimers();
    const hostScore = rt.scores.host ?? 0;
    const guestScore = rt.scores.guest ?? 0;
    const hostElapsed = rt.elapsedTotals.host ?? 0;
    const guestElapsed = rt.elapsedTotals.guest ?? 0;
    const hostCorrect = rt.correctCounts.host ?? 0;
    const guestCorrect = rt.correctCounts.guest ?? 0;

    this.state.myProgress = {
      stageLabel: `أنهى (${hostCorrect}/${rt.totalQuestions})`,
      score: hostScore,
      finished: true,
      tieValue: hostCorrect,
      elapsedMs: hostElapsed,
      detailText: `${hostCorrect}/${rt.totalQuestions} صحيحة (${hostScore} نقطة)`
    };
    this.state.opponentProgress = {
      stageLabel: `أنهى (${guestCorrect}/${rt.totalQuestions})`,
      score: guestScore,
      finished: true,
      tieValue: guestCorrect,
      elapsedMs: guestElapsed,
      detailText: `${guestCorrect}/${rt.totalQuestions} صحيحة (${guestScore} نقطة)`
    };
    this.evaluateFinishIfReady();
  }

  private broadcastHostSync(now = Date.now()): void {
    if (!this.state.isHost || !this.hostSyncRuntime) return;
    const snap = toDuelSyncSnapshot(this.hostSyncRuntime, now);
    this.state.syncState = snap;
    this.send({
      type: 'DUEL_STATE_SYNC',
      syncState: snap,
      hostProgress: this.state.myProgress,
      guestProgress: this.state.opponentProgress
    });
    this.emit();
  }

  private maybeStartPuzzleGrace(triggeredById: 'host' | 'guest'): void {
    if (!this.state.isHost || !this.hostSyncRuntime) return;
    if (
      this.state.gameId !== 'wordle' &&
      this.state.gameId !== 'sudoku' &&
      this.state.gameId !== 'connections'
    ) {
      return;
    }
    if (this.state.myProgress.finished && this.state.opponentProgress.finished) return;
    const now = Date.now();
    const { nextState, triggered } = triggerPuzzleGraceCountdown(
      this.hostSyncRuntime,
      triggeredById,
      now
    );
    if (!triggered) return;
    this.hostSyncRuntime = nextState;
    this.broadcastHostSync(now);
    const graceMs =
      this.state.gameId === 'wordle'
        ? WORDLE_GRACE_MS
        : this.state.gameId === 'connections'
          ? CONNECTIONS_GRACE_MS
          : SUDOKU_GRACE_MS;
    if (this.graceTimer) clearTimeout(this.graceTimer);
    this.graceTimer = setTimeout(() => {
      this.forceFinishGraceNow();
    }, graceMs + 150);
  }

  public forceFinishGraceNow(): void {
    if (!this.state.isHost) {
      this.send({ type: 'DUEL_GRACE_FINISH_REQ' });
      return;
    }
    if (this.destroyed || this.state.phase !== 'active') return;
    if (this.graceTimer) {
      clearTimeout(this.graceTimer);
      this.graceTimer = undefined;
    }
    if (!this.state.myProgress.finished) {
      this.state.myProgress = {
        ...this.state.myProgress,
        finished: true,
        won: false,
        stageLabel: 'انتهى وقت الفرصة ⏱️',
        detailText: 'انتهى وقت الفرصة الإضافي'
      };
    }
    if (!this.state.opponentProgress.finished) {
      this.state.opponentProgress = {
        ...this.state.opponentProgress,
        finished: true,
        won: false,
        stageLabel: 'انتهى وقت الفرصة ⏱️',
        detailText: 'انتهى وقت الفرصة الإضافي'
      };
    }
    if (this.hostSyncRuntime) {
      this.hostSyncRuntime = { ...this.hostSyncRuntime, phase: 'finished' };
    }
    this.evaluateFinishIfReady();
    this.broadcastHostSync(Date.now());
  }

  public hostDuel(customCode?: string): string {
    this.cleanupTimers();
    this.clearSyncTimers();
    this.peer?.destroy();
    const code = (customCode || generateDuelRoomCode()).trim();
    this.state = {
      ...this.state,
      phase: 'connecting',
      duelCode: code,
      isHost: true,
      myPlayerId: 'host',
      matchSeed: generateMatchSeed(),
      startedAt: null,
      opponentName: null,
      opponentAvatar: null,
      opponentConnected: false,
      myProgress: { stageLabel: 'جاهز', score: 0, finished: false },
      opponentProgress: { stageLabel: 'في انتظار دخول المنافس...', score: 0, finished: false },
      syncState: null,
      clockOffsetMs: 0,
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
    this.clearSyncTimers();
    this.peer?.destroy();

    this.state = {
      ...this.state,
      phase: 'connecting',
      duelCode: code,
      isHost: false,
      myPlayerId: 'guest',
      opponentConnected: false,
      opponentName: null,
      opponentAvatar: null,
      myProgress: { stageLabel: 'متصل', score: 0, finished: false },
      opponentProgress: { stageLabel: 'جاري المزامنة...', score: 0, finished: false },
      syncState: null,
      clockOffsetMs: 0,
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
        if (this.state.phase === 'active' && this.hostSyncRuntime) {
          // Guest reconnected mid-match -> replay authoritative snapshot
          this.send({
            type: 'DUEL_START',
            gameId: this.state.gameId,
            duelMode: this.state.duelMode,
            difficulty: this.state.difficulty,
            selectedCategories: this.state.selectedCategories,
            totalRounds: this.state.totalRounds,
            matchSeed: this.state.matchSeed,
            hostName: this.state.myName,
            hostAvatar: this.state.myAvatar,
            startedAt: this.state.startedAt ?? Date.now(),
            syncState: toDuelSyncSnapshot(this.hostSyncRuntime, Date.now())
          });
          this.broadcastHostSync(Date.now());
        } else {
          const startedAt = Date.now();
          this.state.startedAt = startedAt;
          this.state.phase = 'active';
          const syncSnap = this.initHostSyncRuntime(this.state.matchSeed, startedAt);
          this.send({
            type: 'DUEL_START',
            gameId: this.state.gameId,
            duelMode: this.state.duelMode,
            difficulty: this.state.difficulty,
            selectedCategories: this.state.selectedCategories,
            totalRounds: this.state.totalRounds,
            matchSeed: this.state.matchSeed,
            hostName: this.state.myName,
            hostAvatar: this.state.myAvatar,
            startedAt,
            syncState: syncSnap
          });
        }
      } else if (this.state.phase === 'active') {
        // Guest reconnected mid-match -> restore current local progress snapshot to Host
        this.send({ type: 'DUEL_PROGRESS', progress: this.state.myProgress });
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
        if (this.hostSyncRuntime) {
          this.hostSyncRuntime.playerNames.guest = msg.name;
        }
        this.clearForfeitTimer();
        this.emit();
        return;
      }

      if (msg.type === 'DUEL_START') {
        this.clearForfeitTimer();
        const offset = msg.syncState ? msg.syncState.serverNow - Date.now() : 0;
        this.state = {
          ...this.state,
          phase: 'active',
          gameId: msg.gameId,
          duelMode: msg.duelMode || 'INDEPENDENT',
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
          syncState: msg.syncState ?? null,
          clockOffsetMs: offset,
          winner: null,
          winReason: null,
          rematchRequestedByMe: false,
          rematchRequestedByOpponent: false
        };
        this.emit();
        return;
      }

      if (msg.type === 'DUEL_SUBMIT') {
        if (!this.state.isHost || !this.hostSyncRuntime) return;
        const now = Date.now();
        const { nextState, didResolveRound, ignoredReason } = processDuelSubmission(
          this.hostSyncRuntime,
          { ...msg.payload, playerId: 'guest' },
          now
        );
        if (ignoredReason) return;
        this.hostSyncRuntime = nextState;
        this.syncScoresToProgress(nextState);
        if (didResolveRound) {
          if (this.roundTimeoutTimer) {
            clearTimeout(this.roundTimeoutTimer);
            this.roundTimeoutTimer = undefined;
          }
          this.scheduleHostRoundAdvance();
        }
        this.broadcastHostSync(now);
        return;
      }

      if (msg.type === 'DUEL_ADVANCE_REQ') {
        if (!this.state.isHost || !this.hostSyncRuntime) return;
        if (this.hostSyncRuntime.roundSeq === msg.roundSeq) {
          this.executeHostAdvanceRound();
        }
        return;
      }

      if (msg.type === 'DUEL_GRACE_FINISH_REQ') {
        if (this.state.isHost) {
          this.forceFinishGraceNow();
        }
        return;
      }

      if (msg.type === 'DUEL_STATE_SYNC') {
        if (this.state.isHost) return;
        const offset = msg.syncState.serverNow - Date.now();
        this.state.clockOffsetMs = offset;
        this.state.syncState = msg.syncState;
        this.state.myProgress = msg.guestProgress;
        this.state.opponentProgress = msg.hostProgress;
        this.evaluateFinishIfReady();
        this.emit();
        return;
      }

      if (msg.type === 'DUEL_PROGRESS') {
        this.state.opponentProgress = msg.progress;
        if (this.state.isHost && msg.progress.finished && msg.progress.won) {
          this.maybeStartPuzzleGrace('guest');
        }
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
    this.clearSyncTimers();
    if (this.state.phase !== 'active') return;
    this.state.phase = 'finished';
    this.state.winner = 'me';
    this.state.winReason = 'forfeit';
    this.emit();
  }

  public submitDuelAction(payload: Omit<DuelSubmissionPayload, 'playerId'>): void {
    if (this.state.phase !== 'active') return;
    if (this.state.isHost) {
      if (!this.hostSyncRuntime) return;
      const now = Date.now();
      const { nextState, didResolveRound, ignoredReason } = processDuelSubmission(
        this.hostSyncRuntime,
        { ...payload, playerId: 'host' },
        now
      );
      if (ignoredReason) return;
      this.hostSyncRuntime = nextState;
      this.syncScoresToProgress(nextState);
      if (didResolveRound) {
        if (this.roundTimeoutTimer) {
          clearTimeout(this.roundTimeoutTimer);
          this.roundTimeoutTimer = undefined;
        }
        this.scheduleHostRoundAdvance();
      }
      this.broadcastHostSync(now);
      return;
    }

    this.send({ type: 'DUEL_SUBMIT', payload });
  }

  public requestAdvanceRound(roundSeq: number): void {
    if (this.state.isHost) {
      if (this.hostSyncRuntime?.roundSeq === roundSeq) {
        this.executeHostAdvanceRound();
      }
      return;
    }
    this.send({ type: 'DUEL_ADVANCE_REQ', roundSeq });
  }

  public reportProgress(progress: DuelProgressUpdate): void {
    this.state.myProgress = progress;
    this.send({ type: 'DUEL_PROGRESS', progress });
    if (this.state.isHost && progress.finished && progress.won) {
      this.maybeStartPuzzleGrace('host');
    }
    this.evaluateFinishIfReady();
    this.emit();
  }

  private evaluateFinishIfReady(): void {
    if (this.state.phase !== 'active') return;
    if (!this.state.myProgress.finished || !this.state.opponentProgress.finished) return;

    this.clearSyncTimers();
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
    this.clearSyncTimers();
    this.state = {
      ...this.state,
      phase: 'active',
      matchSeed: nextSeed,
      startedAt,
      myProgress: { stageLabel: 'جاري اللعب', score: 0, finished: false },
      opponentProgress: { stageLabel: 'جاري اللعب', score: 0, finished: false },
      syncState: null,
      winner: null,
      winReason: null,
      rematchRequestedByMe: false,
      rematchRequestedByOpponent: false
    };
    const syncSnap = this.initHostSyncRuntime(nextSeed, startedAt);
    this.send({
      type: 'DUEL_START',
      gameId: this.state.gameId,
      duelMode: this.state.duelMode,
      difficulty: this.state.difficulty,
      selectedCategories: this.state.selectedCategories,
      totalRounds: this.state.totalRounds,
      matchSeed: nextSeed,
      hostName: this.state.myName,
      hostAvatar: this.state.myAvatar,
      startedAt,
      syncState: syncSnap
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
    this.clearSyncTimers();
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

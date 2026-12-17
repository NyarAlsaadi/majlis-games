import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import type { CourtObjectionBanner, PlayedHistory, RoomClientSnapshot } from '../shared/types';
import { HostGameEngine, type RoomInternal } from '../engine/hostEngine';
import {
  clearHostRoomState,
  clearSession,
  getOrCreatePlayerId,
  saveHostRoomState,
  saveSession,
  type StoredSession
} from '../utils/storage';
import { normalizeRoomCodeInput } from '../utils/arabicNormalize';
export { normalizeRoomCodeInput };

const ROOM_PREFIX = 'majlis-';
const CHUNK_SIZE = 16 * 1024; // 16KB safe WebRTC DataChannel frame size for iOS Safari
const HEARTBEAT_INTERVAL_MS = 3500;
const HEARTBEAT_WEAK_MS = 5000;
const HEARTBEAT_TIMEOUT_MS = 10500;

const PEER_OPTIONS: PeerOptions = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' }
    ]
  }
};

type ChunkEnvelope = {
  type: 'IMG_CHUNK';
  msgId: string;
  index: number;
  total: number;
  data: string;
};

type HeartbeatMsg = { type: 'PING'; ts: number } | { type: 'PONG'; ts: number };

type ClientToHostMsg =
  | { kind: 'join'; reqId: string; name: string; avatar: string; playerId?: string }
  | { type: 'REJOIN'; reqId: string; playerId: string; playerName: string; avatar: string }
  | { kind: 'action'; reqId?: string; event: string; payload?: Record<string, unknown> }
  | HeartbeatMsg
  | ChunkEnvelope;

type HostToClientMsg =
  | { kind: 'ack'; reqId: string; res: { ok: boolean; snapshot?: RoomClientSnapshot; error?: string } }
  | { kind: 'event'; event: string; payload: unknown }
  | { type: 'KICKED'; message?: string }
  | { type: 'HOST_TRANSFER'; room: RoomInternal }
  | { type: 'HOST_MIGRATING'; newHostName: string }
  | HeartbeatMsg
  | ChunkEnvelope;

export interface CourtExhibitBombPayload {
  id: string;
  authorId: string;
  authorName: string;
  side?: 'prosecution' | 'defense';
  text: string;
  thrownAt: number;
}

export interface PeerCallbacks {
  onState: (snapshot: RoomClientSnapshot) => void;
  onHistorySync: (history: PlayedHistory) => void;
  onEvidenceBomb: (bomb?: CourtExhibitBombPayload) => void;
  onCourtObjection?: (payload?: CourtObjectionBanner) => void;
  onCourtSpotlight?: (payload?: { judgeName: string; question: string }) => void;
  onCourtGavel?: (payload?: { judgeName: string }) => void;
  onTimerAdjusted?: (payload?: { deltaSeconds: number; newPhaseEndsAt: number | null }) => void;
  onConnectionStatusChange?: (status: 'connected' | 'reconnecting') => void;
  onSeatReclaimed?: (newPlayerId: string, snapshot: RoomClientSnapshot) => void;
  onKicked: (message: string) => void;
  onError?: (message: string) => void;
}

function randomRoomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function genReqId(): string {
  return `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class MajlisPeerClient {
  private peer: Peer | null = null;
  private engine: HostGameEngine | null = null;
  private hostConnections = new Map<string, DataConnection>(); // peerId -> DataConnection
  private lastPongByPeer = new Map<string, number>();
  private hostHeartbeatTimer?: ReturnType<typeof setInterval>;
  private clientConn: DataConnection | null = null;
  private clientHeartbeatWatchdog?: ReturnType<typeof setInterval>;
  private lastHostActivityAt = 0;
  private chunkBuffers = new Map<string, { parts: string[]; received: number; total: number; createdAt: number }>();
  private pendingAcks = new Map<
    string,
    { resolve: (res: { ok: boolean; snapshot?: RoomClientSnapshot; error?: string }) => void; timer: ReturnType<typeof setTimeout> }
  >();
  private callbacks: PeerCallbacks;
  private isHostMode = false;
  private myPlayerId = '';
  private myPlayerName = '';
  private myAvatar = '🦁';
  private activeRoomCode = '';
  private intentionalLeave = false;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private reconnectAttempts = 0;
  private unloadHandler?: () => void;
  private wakeHandler?: () => void;

  constructor(callbacks: PeerCallbacks) {
    this.callbacks = callbacks;
  }

  public isHost(): boolean {
    return this.isHostMode;
  }

  public async createRoom(
    name: string,
    avatar: string,
    playedHistory: PlayedHistory
  ): Promise<{ ok: boolean; snapshot?: RoomClientSnapshot; error?: string }> {
    this.cleanup(true);
    this.intentionalLeave = false;
    this.isHostMode = true;
    this.myPlayerName = name;
    this.myAvatar = avatar;

    let lastError = 'تعذر إنشاء الغرفة، تأكد من اتصال الإنترنت';
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = randomRoomCode();
      const result = await this.openHostPeer(code);
      if (result.ok && result.peer) {
        this.peer = result.peer;
        this.activeRoomCode = code;
        const hostPeerId = `${ROOM_PREFIX}${code}`;

        const persistentHostId = getOrCreatePlayerId();
        this.engine = new HostGameEngine(
          {
            roomCode: code,
            hostId: persistentHostId,
            hostPeerId,
            hostName: name,
            hostAvatar: avatar,
            playedHistory
          },
          {
            sendToPlayer: (playerId, event, payload) => this.hostSendToPlayer(playerId, event, payload),
            onHistorySync: (h) => this.callbacks.onHistorySync(h),
            onRoomPersist: (room) => saveHostRoomState(room),
            onKickPeer: (peerId) => this.closeHostConn(peerId)
          }
        );

        this.wireHostPeer(this.peer);
        const snapshot = this.engine.getHostSnapshot();
        this.myPlayerId = snapshot.myPlayerId;
        saveHostRoomState(this.engine.getRoom());
        this.callbacks.onState(snapshot);
        return { ok: true, snapshot };
      }
      if (result.retryable) continue;
      lastError = result.error || lastError;
      break;
    }

    this.cleanup(true);
    return { ok: false, error: lastError };
  }

  public async restoreHostRoom(
    savedSession: StoredSession,
    savedRoom: RoomInternal
  ): Promise<{ ok: boolean; snapshot?: RoomClientSnapshot; error?: string }> {
    this.cleanup(true);
    this.intentionalLeave = false;
    this.isHostMode = true;
    this.myPlayerName = savedSession.playerName;
    this.myAvatar = savedSession.avatar;

    const code = savedSession.roomCode.toUpperCase();
    let result: { ok: boolean; peer?: Peer; retryable?: boolean; error?: string } = {
      ok: false,
      error: 'تعذر استعادة الغرفة'
    };
    for (let attempt = 0; attempt < 4; attempt++) {
      result = await this.openHostPeer(code);
      if (result.ok && result.peer) break;
      if (!result.retryable) break;
      await new Promise((r) => setTimeout(r, 1200));
    }
    if (!result.ok || !result.peer) {
      this.cleanup(true);
      return { ok: false, error: result.error || 'تعذر استعادة الغرفة' };
    }

    this.peer = result.peer;
    this.activeRoomCode = code;
    const hostPeerId = `${ROOM_PREFIX}${code}`;

    this.engine = new HostGameEngine(
      {
        roomCode: code,
        hostPeerId,
        hostName: savedSession.playerName,
        hostAvatar: savedSession.avatar,
        existingRoom: savedRoom
      },
      {
        sendToPlayer: (playerId, event, payload) => this.hostSendToPlayer(playerId, event, payload),
        onHistorySync: (h) => this.callbacks.onHistorySync(h),
        onRoomPersist: (room) => saveHostRoomState(room),
        onKickPeer: (peerId) => this.closeHostConn(peerId)
      }
    );

    this.wireHostPeer(this.peer);
    const snapshot = this.engine.getHostSnapshot();
    this.myPlayerId = snapshot.myPlayerId;
    saveHostRoomState(this.engine.getRoom());
    this.callbacks.onState(snapshot);
    return { ok: true, snapshot };
  }

  public async joinRoom(
    roomCode: string,
    name: string,
    avatar: string
  ): Promise<{ ok: boolean; snapshot?: RoomClientSnapshot; error?: string }> {
    const cleanCode = normalizeRoomCodeInput(roomCode);
    if (cleanCode.length !== 4) {
      return { ok: false, error: 'كود الغرفة يجب أن يتكون من ٤ خانات' };
    }
    if (!name.trim()) {
      return { ok: false, error: 'الرجاء كتابة اسمك أولاً' };
    }

    this.cleanup(true);
    this.intentionalLeave = false;
    this.isHostMode = false;
    this.activeRoomCode = cleanCode;
    this.myPlayerName = name.trim();
    this.myAvatar = avatar;

    const connectRes = await this.connectToHostPeer(cleanCode);
    if (!connectRes.ok || !connectRes.conn) {
      this.cleanup(true);
      return { ok: false, error: connectRes.error || 'تعذر الاتصال بالغرفة' };
    }

    this.clientConn = connectRes.conn;
    this.wireClientConnection(this.clientConn);

    const persistentId = getOrCreatePlayerId();
    const res = await this.sendClientRequest({
      kind: 'join',
      reqId: genReqId(),
      name: name.trim(),
      avatar,
      playerId: persistentId
    });

    if (res.ok && res.snapshot) {
      this.myPlayerId = res.snapshot.myPlayerId;
      this.reconnectAttempts = 0;
      this.callbacks.onConnectionStatusChange?.('connected');
      this.callbacks.onState(res.snapshot);
      return res;
    }

    this.cleanup(true);
    return res;
  }

  public async reconnectClient(
    saved: StoredSession
  ): Promise<{ ok: boolean; snapshot?: RoomClientSnapshot; error?: string }> {
    const cleanCode = saved.roomCode.toUpperCase();
    this.cleanup(true);
    this.intentionalLeave = false;
    this.isHostMode = false;
    this.activeRoomCode = cleanCode;
    this.myPlayerId = saved.playerId;
    this.myPlayerName = saved.playerName;
    this.myAvatar = saved.avatar || '🦁';

    const connectRes = await this.connectToHostPeer(cleanCode);
    if (!connectRes.ok || !connectRes.conn) {
      this.cleanup(false);
      return { ok: false, error: connectRes.error || 'لم يتم العثور على الغرفة' };
    }

    this.clientConn = connectRes.conn;
    this.wireClientConnection(this.clientConn);

    const res = await this.sendClientRequest({
      type: 'REJOIN',
      reqId: genReqId(),
      playerId: saved.playerId,
      playerName: this.myPlayerName,
      avatar: this.myAvatar
    });

    if (res.ok && res.snapshot) {
      this.reconnectAttempts = 0;
      this.callbacks.onConnectionStatusChange?.('connected');
      this.callbacks.onState(res.snapshot);
      return res;
    }

    this.cleanup(true);
    return res;
  }

  public async transferHost(
    targetPlayerId: string
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.isHostMode || !this.engine) {
      return { ok: false, error: 'فقط الهوست الحالي يمكنه تسليم القيادة' };
    }
    const prep = this.engine.prepareHostTransfer(targetPlayerId);
    if (!prep.ok || !prep.room || !prep.targetPeerId) {
      return { ok: false, error: prep.error || 'تعذر تسليم الهوست' };
    }

    const newHost = prep.room.players.find((p) => p.id === targetPlayerId);
    const targetConn = this.hostConnections.get(prep.targetPeerId);
    if (!targetConn || !targetConn.open) {
      return { ok: false, error: 'اتصال اللاعب المختار غير متاح حالياً' };
    }

    // Notify target player with full authoritative room state
    this.sendWirePayload(targetConn, { type: 'HOST_TRANSFER', room: prep.room });

    // Notify all other connected peers to re-connect to the new host cleanly
    for (const [pid, conn] of this.hostConnections.entries()) {
      if (pid === prep.targetPeerId) continue;
      if (conn.open) {
        this.sendWirePayload(conn, {
          type: 'HOST_MIGRATING',
          newHostName: newHost?.name || 'المضيف الجديد'
        });
      }
    }

    const savedCode = this.activeRoomCode;
    const savedId = this.myPlayerId;
    const savedName = this.myPlayerName;
    const savedAvatar = this.myAvatar;

    // Give outgoing DataChannel packets a brief window to flush before stepping down
    await new Promise((r) => setTimeout(r, 320));
    clearHostRoomState();
    saveSession({
      roomCode: savedCode,
      playerId: savedId,
      playerName: savedName,
      avatar: savedAvatar,
      isHost: false
    });
    this.cleanup(false);
    this.isHostMode = false;
    this.activeRoomCode = savedCode;
    this.myPlayerId = savedId;
    this.myPlayerName = savedName;
    this.myAvatar = savedAvatar;
    this.callbacks.onConnectionStatusChange?.('reconnecting');

    setTimeout(() => {
      if (this.intentionalLeave) return;
      void this.reconnectClient({
        roomCode: savedCode,
        playerId: savedId,
        playerName: savedName,
        avatar: savedAvatar,
        isHost: false,
        timestamp: Date.now()
      });
    }, 1100);

    return { ok: true };
  }

  public emit(event: string, payload: Record<string, unknown> = {}): void {
    if (this.isHostMode && this.engine) {
      this.engine.handleAction(this.myPlayerId, event, payload);
      return;
    }
    if (this.clientConn && this.clientConn.open) {
      this.sendWirePayload(this.clientConn, { kind: 'action', event, payload } satisfies ClientToHostMsg);
    }
  }

  public emitPromise<T extends { ok: boolean; error?: string } = { ok: boolean; error?: string }>(
    event: string,
    payload: Record<string, unknown> = {}
  ): Promise<T> {
    if (this.isHostMode && this.engine) {
      return new Promise((resolve) => {
        this.engine!.handleAction(this.myPlayerId, event, payload, (res) => resolve(res as T));
      });
    }
    if (!this.clientConn || !this.clientConn.open) {
      return Promise.resolve({ ok: false, error: 'انقطع الاتصال بالمضيف' } as T);
    }
    return this.sendClientRequest({
      kind: 'action',
      reqId: genReqId(),
      event,
      payload
    }) as Promise<T>;
  }

  public leave(): void {
    this.intentionalLeave = true;
    if (!this.isHostMode && this.clientConn && this.clientConn.open) {
      try {
        this.sendWirePayload(this.clientConn, { kind: 'action', event: 'room:leave', payload: {} });
      } catch {
        // ignore
      }
    }
    this.cleanup(true);
  }

  private sendWirePayload(conn: DataConnection, payload: ClientToHostMsg | HostToClientMsg): void {
    if (!conn.open) return;
    try {
      const json = JSON.stringify(payload);
      if (json.length <= CHUNK_SIZE) {
        conn.send(payload);
        return;
      }
      const total = Math.ceil(json.length / CHUNK_SIZE);
      const msgId = genReqId();
      for (let i = 0; i < total; i++) {
        const chunk: ChunkEnvelope = {
          type: 'IMG_CHUNK',
          msgId,
          index: i,
          total,
          data: json.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE)
        };
        conn.send(chunk);
      }
    } catch {
      // ignore transient DataChannel errors
    }
  }

  private handleIncomingChunk(raw: unknown): unknown | null {
    if (!raw || typeof raw !== 'object') return null;
    const maybeChunk = raw as Partial<ChunkEnvelope>;
    if (maybeChunk.type !== 'IMG_CHUNK' || typeof maybeChunk.msgId !== 'string') {
      return raw;
    }
    const { msgId, index, total, data } = maybeChunk;
    if (
      typeof index !== 'number' ||
      typeof total !== 'number' ||
      typeof data !== 'string' ||
      total <= 0 ||
      index < 0 ||
      index >= total
    ) {
      return null;
    }

    // Prune expired partial buffers (> 30s)
    const now = Date.now();
    for (const [k, buf] of this.chunkBuffers.entries()) {
      if (now - buf.createdAt > 30_000) this.chunkBuffers.delete(k);
    }

    let entry = this.chunkBuffers.get(msgId);
    if (!entry) {
      entry = { parts: new Array<string>(total), received: 0, total, createdAt: now };
      this.chunkBuffers.set(msgId, entry);
    }
    if (entry.parts[index] === undefined) {
      entry.parts[index] = data;
      entry.received += 1;
    }
    if (entry.received < entry.total) {
      return null;
    }
    this.chunkBuffers.delete(msgId);
    try {
      return JSON.parse(entry.parts.join(''));
    } catch {
      return null;
    }
  }

  private openHostPeer(
    code: string
  ): Promise<{ ok: boolean; peer?: Peer; retryable?: boolean; error?: string }> {
    return new Promise((resolve) => {
      let settled = false;
      const peer = new Peer(`${ROOM_PREFIX}${code}`, PEER_OPTIONS);

      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          peer.destroy();
        } catch {
          // ignore
        }
        resolve({ ok: false, retryable: false, error: 'انتهت مهلة الاتصال بخادم الشبكة' });
      }, 12000);

      peer.once('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        resolve({ ok: true, peer });
      });

      peer.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        const errType = (err as { type?: string })?.type || '';
        try {
          peer.destroy();
        } catch {
          // ignore
        }
        if (errType === 'unavailable-id') {
          resolve({ ok: false, retryable: true, error: 'الكود محجوز' });
        } else {
          resolve({ ok: false, retryable: false, error: 'تعذر فتح الغرفة عبر الشبكة' });
        }
      });
    });
  }

  private wireHostPeer(peer: Peer): void {
    // 3.5-second Heartbeat Loop on Host: >5s = WEAK, >10.5s = AWAY (preserving seat)
    if (this.hostHeartbeatTimer) clearInterval(this.hostHeartbeatTimer);
    this.hostHeartbeatTimer = setInterval(() => {
      const now = Date.now();
      for (const [peerId, conn] of this.hostConnections.entries()) {
        const lastSeen = this.lastPongByPeer.get(peerId) ?? now;
        const delta = now - lastSeen;
        if (delta > HEARTBEAT_TIMEOUT_MS) {
          this.hostConnections.delete(peerId);
          this.lastPongByPeer.delete(peerId);
          try {
            conn.close();
          } catch {
            // ignore
          }
          this.engine?.handleDisconnect(peerId);
          continue;
        }
        if (delta > HEARTBEAT_WEAK_MS) {
          this.engine?.setPlayerConnectionState(peerId, 'WEAK');
        }
        if (conn.open) {
          this.sendWirePayload(conn, { type: 'PING', ts: now });
        }
      }
    }, HEARTBEAT_INTERVAL_MS);

    peer.on('connection', (conn) => {
      this.hostConnections.set(conn.peer, conn);
      this.lastPongByPeer.set(conn.peer, Date.now());

      conn.on('data', (raw) => {
        const msg = this.handleIncomingChunk(raw) as ClientToHostMsg | null;
        if (!this.engine || !msg || typeof msg !== 'object') return;
        this.lastPongByPeer.set(conn.peer, Date.now());
        this.engine.setPlayerConnectionState(conn.peer, 'ONLINE');

        if ('type' in msg) {
          if (msg.type === 'PONG') return;
          if (msg.type === 'PING') {
            this.sendWirePayload(conn, { type: 'PONG', ts: msg.ts });
            return;
          }
          if (msg.type === 'REJOIN') {
            const res = this.engine.handleReconnect(conn.peer, msg.playerId);
            this.sendAck(conn, msg.reqId, res);
            return;
          }
        }

        if ('kind' in msg && msg.kind === 'join') {
          const res = this.engine.handleJoin(conn.peer, msg.name, msg.avatar, msg.playerId);
          this.sendAck(conn, msg.reqId, res);
          return;
        }

        if ('kind' in msg && msg.kind === 'action') {
          const player = this.engine.getPlayerByPeerId(conn.peer);
          if (!player) {
            if (msg.reqId) {
              this.sendAck(conn, msg.reqId, { ok: false, error: 'لست مسجلاً في هذه الغرفة' });
            }
            return;
          }
          this.engine.handleAction(player.id, msg.event, msg.payload || {}, (res) => {
            if (msg.reqId) {
              this.sendAck(conn, msg.reqId, res);
            }
          });
        }
      });

      conn.on('close', () => {
        this.hostConnections.delete(conn.peer);
        this.lastPongByPeer.delete(conn.peer);
        this.engine?.handleDisconnect(conn.peer);
      });

      conn.on('error', () => {
        this.hostConnections.delete(conn.peer);
        this.lastPongByPeer.delete(conn.peer);
        this.engine?.handleDisconnect(conn.peer);
      });
    });

    peer.on('disconnected', () => {
      if (!this.intentionalLeave && !peer.destroyed) {
        try {
          peer.reconnect();
        } catch {
          // ignore
        }
      }
    });

    peer.on('error', () => {
      // Suppress uncaught PeerJS error throws after initial open
    });

    if (typeof window !== 'undefined') {
      if (this.unloadHandler) {
        window.removeEventListener('beforeunload', this.unloadHandler);
      }
      this.unloadHandler = () => {
        try {
          peer.destroy();
        } catch {
          // ignore
        }
      };
      window.addEventListener('beforeunload', this.unloadHandler, { once: true });
    }
  }

  private sendAck(
    conn: DataConnection,
    reqId: string,
    res: { ok: boolean; snapshot?: RoomClientSnapshot; error?: string }
  ): void {
    if (!conn.open) return;
    this.sendWirePayload(conn, { kind: 'ack', reqId, res });
  }

  private hostSendToPlayer(playerId: string, event: string, payload: unknown): void {
    if (!this.engine) return;
    if (playerId === this.myPlayerId) {
      if (event === 'room:state') {
        this.callbacks.onState(payload as RoomClientSnapshot);
      } else if (event === 'court:evidence_bomb') {
        this.callbacks.onEvidenceBomb(payload as CourtExhibitBombPayload | undefined);
      } else if (event === 'court:objection') {
        this.callbacks.onCourtObjection?.(payload as CourtObjectionBanner | undefined);
      } else if (event === 'court:spotlight') {
        this.callbacks.onCourtSpotlight?.(
          payload as { judgeName: string; question: string } | undefined
        );
      } else if (event === 'court:gavel') {
        this.callbacks.onCourtGavel?.(payload as { judgeName: string } | undefined);
      } else if (event === 'timer:adjusted') {
        this.callbacks.onTimerAdjusted?.(
          payload as { deltaSeconds: number; newPhaseEndsAt: number | null } | undefined
        );
      }
      return;
    }

    const player = this.engine.getRoom().players.find((p) => p.id === playerId);
    if (!player) return;
    const conn = this.hostConnections.get(player.peerId);
    if (conn && conn.open) {
      if (event === 'room:kicked') {
        const msg = (payload as { message?: string } | undefined)?.message;
        this.sendWirePayload(conn, { type: 'KICKED', message: msg });
      }
      this.sendWirePayload(conn, { kind: 'event', event, payload });
    }
  }

  private closeHostConn(peerId: string): void {
    const conn = this.hostConnections.get(peerId);
    this.lastPongByPeer.delete(peerId);
    if (conn) {
      setTimeout(() => {
        try {
          conn.close();
        } catch {
          // ignore
        }
        this.hostConnections.delete(peerId);
      }, 250);
    }
  }

  private connectToHostPeer(
    cleanCode: string
  ): Promise<{ ok: boolean; conn?: DataConnection; error?: string }> {
    return new Promise((resolve) => {
      let settled = false;
      const peer = new Peer(PEER_OPTIONS);
      this.peer = peer;

      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve({ ok: false, error: 'تعذر الوصول للغرفة! تأكد من الكود أو أن المضيف متصل' });
      }, 14000);

      peer.once('open', () => {
        const conn = peer.connect(`${ROOM_PREFIX}${cleanCode}`, { reliable: true });

        conn.once('open', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          resolve({ ok: true, conn });
        });

        conn.on('error', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          resolve({ ok: false, error: 'تعذر فتح الاتصال مع المضيف' });
        });
      });

      peer.on('error', (err) => {
        const errType = (err as { type?: string })?.type || '';
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          if (errType === 'peer-unavailable') {
            resolve({ ok: false, error: 'لم يتم العثور على الغرفة! تأكد من الكود أو أن المضيف متصل' });
          } else {
            resolve({ ok: false, error: 'تعذر الاتصال بالشبكة' });
          }
        }
      });
    });
  }

  private wireClientConnection(conn: DataConnection): void {
    this.lastHostActivityAt = Date.now();
    this.callbacks.onConnectionStatusChange?.('connected');

    if (this.clientHeartbeatWatchdog) clearInterval(this.clientHeartbeatWatchdog);
    this.clientHeartbeatWatchdog = setInterval(() => {
      if (this.intentionalLeave || !this.activeRoomCode || !this.myPlayerId) return;
      if (Date.now() - this.lastHostActivityAt > 14000) {
        try {
          conn.close();
        } catch {
          // ignore
        }
        this.scheduleClientReconnect();
      }
    }, HEARTBEAT_INTERVAL_MS);

    if (typeof window !== 'undefined') {
      if (this.wakeHandler) {
        window.removeEventListener('online', this.wakeHandler);
        window.removeEventListener('pageshow', this.wakeHandler);
        document.removeEventListener('visibilitychange', this.wakeHandler);
      }
      this.wakeHandler = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        if (this.intentionalLeave || this.isHostMode || !this.activeRoomCode || !this.myPlayerId) return;
        if (this.clientConn && this.clientConn.open) {
          this.sendWirePayload(this.clientConn, { type: 'PING', ts: Date.now() });
        } else {
          this.reconnectAttempts = 0;
          if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = undefined;
          }
          this.scheduleClientReconnect(50);
        }
      };
      window.addEventListener('online', this.wakeHandler);
      window.addEventListener('pageshow', this.wakeHandler);
      document.addEventListener('visibilitychange', this.wakeHandler);
    }

    conn.on('data', (raw) => {
      const msg = this.handleIncomingChunk(raw) as HostToClientMsg | null;
      if (!msg || typeof msg !== 'object') return;
      this.lastHostActivityAt = Date.now();
      this.callbacks.onConnectionStatusChange?.('connected');

      if ('type' in msg) {
        if (msg.type === 'PING') {
          this.sendWirePayload(conn, { type: 'PONG', ts: msg.ts });
          return;
        }
        if (msg.type === 'PONG') return;
        if (msg.type === 'KICKED') {
          this.intentionalLeave = true;
          clearSession();
          clearHostRoomState();
          this.callbacks.onKicked(msg.message || 'تم إخراجك من الغرفة من قبل الهوست');
          this.cleanup(true);
          return;
        }
        if (msg.type === 'HOST_TRANSFER' && msg.room) {
          const promotedSession: StoredSession = {
            roomCode: this.activeRoomCode,
            playerId: this.myPlayerId,
            playerName: this.myPlayerName,
            avatar: this.myAvatar,
            isHost: true,
            timestamp: Date.now()
          };
          saveSession(promotedSession);
          saveHostRoomState(msg.room);
          void this.restoreHostRoom(promotedSession, msg.room);
          return;
        }
        if (msg.type === 'HOST_MIGRATING') {
          this.callbacks.onConnectionStatusChange?.('reconnecting');
          try {
            conn.close();
          } catch {
            // ignore
          }
          this.reconnectAttempts = 0;
          if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = undefined;
          }
          this.scheduleClientReconnect(950);
          return;
        }
      }

      if ('kind' in msg && msg.kind === 'ack') {
        const pending = this.pendingAcks.get(msg.reqId);
        if (pending) {
          clearTimeout(pending.timer);
          this.pendingAcks.delete(msg.reqId);
          pending.resolve(msg.res);
        }
        return;
      }

      if ('kind' in msg && msg.kind === 'event') {
        if (msg.event === 'room:state') {
          this.callbacks.onState(msg.payload as RoomClientSnapshot);
        } else if (msg.event === 'host:seat_reclaimed') {
          const data = msg.payload as { newPlayerId: string; snapshot: RoomClientSnapshot } | undefined;
          if (data?.newPlayerId && data.snapshot) {
            this.myPlayerId = data.newPlayerId;
            saveSession({
              roomCode: data.snapshot.roomCode,
              playerId: data.newPlayerId,
              playerName: this.myPlayerName,
              avatar: this.myAvatar,
              isHost: false
            });
            this.callbacks.onSeatReclaimed?.(data.newPlayerId, data.snapshot);
            this.callbacks.onState(data.snapshot);
          }
        } else if (msg.event === 'court:evidence_bomb') {
          this.callbacks.onEvidenceBomb(msg.payload as CourtExhibitBombPayload | undefined);
        } else if (msg.event === 'court:objection') {
          this.callbacks.onCourtObjection?.(msg.payload as CourtObjectionBanner | undefined);
        } else if (msg.event === 'court:spotlight') {
          this.callbacks.onCourtSpotlight?.(
            msg.payload as { judgeName: string; question: string } | undefined
          );
        } else if (msg.event === 'court:gavel') {
          this.callbacks.onCourtGavel?.(msg.payload as { judgeName: string } | undefined);
        } else if (msg.event === 'timer:adjusted') {
          this.callbacks.onTimerAdjusted?.(
            msg.payload as { deltaSeconds: number; newPhaseEndsAt: number | null } | undefined
          );
        } else if (msg.event === 'room:kicked') {
          this.intentionalLeave = true;
          clearSession();
          clearHostRoomState();
          const p = msg.payload as { message?: string } | undefined;
          this.callbacks.onKicked(p?.message || 'تم إخراجك من الغرفة من قبل الهوست');
          this.cleanup(true);
        }
      }
    });

    conn.on('close', () => {
      if (this.intentionalLeave || !this.activeRoomCode || !this.myPlayerId) return;
      this.callbacks.onConnectionStatusChange?.('reconnecting');
      this.scheduleClientReconnect();
    });

    conn.on('error', () => {
      if (this.intentionalLeave || !this.activeRoomCode || !this.myPlayerId) return;
      this.callbacks.onConnectionStatusChange?.('reconnecting');
      this.scheduleClientReconnect();
    });
  }

  private scheduleClientReconnect(overrideDelayMs?: number): void {
    if (this.reconnectTimer || this.intentionalLeave) return;
    this.callbacks.onConnectionStatusChange?.('reconnecting');
    // Unlimited exponential backoff from 500ms capped at 30000ms
    const delayMs =
      typeof overrideDelayMs === 'number'
        ? overrideDelayMs
        : Math.min(30000, 500 * Math.pow(2, Math.min(6, this.reconnectAttempts)));
    this.reconnectAttempts += 1;
    const savedCode = this.activeRoomCode;
    const savedPlayerId = this.myPlayerId;
    const savedName = this.myPlayerName;
    const savedAvatar = this.myAvatar;

    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = undefined;
      if (this.intentionalLeave) return;
      const res = await this.reconnectClient({
        roomCode: savedCode,
        playerId: savedPlayerId,
        playerName: savedName,
        avatar: savedAvatar,
        isHost: false,
        timestamp: Date.now()
      });
      if (!res.ok && !this.intentionalLeave) {
        this.activeRoomCode = savedCode;
        this.myPlayerId = savedPlayerId;
        this.myPlayerName = savedName;
        this.myAvatar = savedAvatar;
        this.scheduleClientReconnect();
      }
    }, delayMs);
  }

  private sendClientRequest(
    msg:
      | Extract<ClientToHostMsg, { reqId: string }>
      | (Extract<ClientToHostMsg, { kind: 'action' }> & { reqId: string })
  ): Promise<{ ok: boolean; snapshot?: RoomClientSnapshot; error?: string }> {
    return new Promise((resolve) => {
      if (!this.clientConn || !this.clientConn.open) {
        resolve({ ok: false, error: 'غير متصل بالغرفة' });
        return;
      }
      const timer = setTimeout(() => {
        this.pendingAcks.delete(msg.reqId);
        resolve({ ok: false, error: 'انتهت مهلة الاستجابة من المضيف' });
      }, 15000);

      this.pendingAcks.set(msg.reqId, { resolve, timer });
      try {
        this.sendWirePayload(this.clientConn, msg);
      } catch {
        clearTimeout(timer);
        this.pendingAcks.delete(msg.reqId);
        resolve({ ok: false, error: 'فشل إرسال الطلب للمضيف' });
      }
    });
  }

  private cleanup(clearIdentity = false): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = undefined;
    }
    if (this.hostHeartbeatTimer) {
      clearInterval(this.hostHeartbeatTimer);
      this.hostHeartbeatTimer = undefined;
    }
    if (this.clientHeartbeatWatchdog) {
      clearInterval(this.clientHeartbeatWatchdog);
      this.clientHeartbeatWatchdog = undefined;
    }
    if (this.unloadHandler && typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this.unloadHandler);
      this.unloadHandler = undefined;
    }
    if (this.wakeHandler && typeof window !== 'undefined') {
      window.removeEventListener('online', this.wakeHandler);
      window.removeEventListener('pageshow', this.wakeHandler);
      document.removeEventListener('visibilitychange', this.wakeHandler);
      this.wakeHandler = undefined;
    }
    this.chunkBuffers.clear();
    this.lastPongByPeer.clear();

    for (const [reqId, p] of this.pendingAcks.entries()) {
      clearTimeout(p.timer);
      p.resolve({ ok: false, error: 'تم إغلاق الاتصال' });
      this.pendingAcks.delete(reqId);
    }
    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }
    for (const conn of this.hostConnections.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.hostConnections.clear();
    if (this.clientConn) {
      try {
        this.clientConn.close();
      } catch {
        // ignore
      }
      this.clientConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    if (clearIdentity) {
      this.isHostMode = false;
      this.myPlayerId = '';
      this.activeRoomCode = '';
    }
  }
}

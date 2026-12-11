import type { GameId, PlayedHistory } from '../shared/types';
import type { RoomInternal } from '../engine/hostEngine';

const HISTORY_KEY = 'majlis_played_history_v1';
const SESSION_KEY = 'majlis_session_v1';
const HOST_ROOM_KEY = 'majlis_host_room_v1';
const PLAYER_PROFILE_KEY = 'majlis_player_profile_v1';
const SESSION_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

export interface SavedPlayerProfile {
  name: string;
  avatar: string;
}

export interface StoredSession {
  roomCode: string;
  playerId: string;
  playerName: string;
  avatar: string;
  isHost?: boolean;
  timestamp: number;
}

export function createEmptyHistory(): PlayedHistory {
  return {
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
}

export function loadPlayedHistory(): PlayedHistory {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return createEmptyHistory();
    const parsed = JSON.parse(raw) as Partial<PlayedHistory>;
    const base = createEmptyHistory();
    for (const key of Object.keys(base) as GameId[]) {
      if (Array.isArray(parsed[key])) {
        base[key] = parsed[key]!.filter((x): x is string => typeof x === 'string');
      }
    }
    return base;
  } catch {
    return createEmptyHistory();
  }
}

export function savePlayedHistory(history: PlayedHistory): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    const ts = typeof parsed.timestamp === 'number' ? parsed.timestamp : 0;
    if (!ts || Date.now() - ts > SESSION_TTL_MS) {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(HOST_ROOM_KEY);
      return null;
    }
    if (parsed.roomCode && parsed.playerId && parsed.playerName) {
      return {
        roomCode: parsed.roomCode,
        playerId: parsed.playerId,
        playerName: parsed.playerName,
        avatar: parsed.avatar || '🦁',
        isHost: Boolean(parsed.isHost),
        timestamp: ts
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: Omit<StoredSession, 'timestamp'> & { timestamp?: number }): void {
  try {
    const payload: StoredSession = {
      ...session,
      timestamp: session.timestamp ?? Date.now()
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(HOST_ROOM_KEY);
  } catch {
    // ignore
  }
}

export function saveHostRoomState(room: RoomInternal): void {
  try {
    localStorage.setItem(HOST_ROOM_KEY, JSON.stringify({ room, timestamp: Date.now() }));
  } catch {
    // Quota fallback: strip heavy base64 images while preserving scores & metadata
    try {
      const safeRoom =
        room.gameState?.gameId === 'photographer'
          ? {
              ...room,
              gameState: {
                ...room.gameState,
                uploadedPhotos: {},
                itemQueue: []
              }
            }
          : room;
      localStorage.setItem(HOST_ROOM_KEY, JSON.stringify({ room: safeRoom, timestamp: Date.now() }));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function loadHostRoomState(): RoomInternal | null {
  try {
    const raw = localStorage.getItem(HOST_ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { room?: RoomInternal; timestamp?: number };
    const ts = typeof parsed.timestamp === 'number' ? parsed.timestamp : 0;
    if (!ts || Date.now() - ts > SESSION_TTL_MS) {
      localStorage.removeItem(HOST_ROOM_KEY);
      return null;
    }
    if (parsed.room && typeof parsed.room.code === 'string' && Array.isArray(parsed.room.players)) {
      return parsed.room;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearHostRoomState(): void {
  try {
    localStorage.removeItem(HOST_ROOM_KEY);
  } catch {
    // ignore
  }
}

export function loadPlayerProfile(): SavedPlayerProfile {
  try {
    const raw = localStorage.getItem(PLAYER_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedPlayerProfile>;
      if (typeof parsed.name === 'string' || typeof parsed.avatar === 'string') {
        return {
          name: (parsed.name || '').trim().slice(0, 20),
          avatar: parsed.avatar || '🦁'
        };
      }
    }
    const session = loadSession();
    if (session?.playerName) {
      return {
        name: session.playerName.trim().slice(0, 20),
        avatar: session.avatar || '🦁'
      };
    }
  } catch {
    // ignore storage errors
  }
  return { name: '', avatar: '🦁' };
}

export function savePlayerProfile(profile: SavedPlayerProfile): SavedPlayerProfile {
  const clean: SavedPlayerProfile = {
    name: profile.name.trim().slice(0, 20),
    avatar: profile.avatar || '🦁'
  };
  try {
    localStorage.setItem(PLAYER_PROFILE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
  return clean;
}


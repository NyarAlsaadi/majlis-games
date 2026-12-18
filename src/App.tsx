import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HelpCircle, Settings, X } from 'lucide-react';
import { GAMES_META, type GameId, type RoomClientSnapshot } from './shared/types';
import { getPartyStageTheme } from './shared/gameThemes';
import type { SoloGameId, SoloStatsMap } from './shared/soloTypes';
import { MajlisPeerClient } from './network/peerClient';
import { normalizeRoomCodeInput } from './utils/arabicNormalize';
import {
  clearHostRoomState,
  clearSession,
  loadHostRoomState,
  loadPlayedHistory,
  loadPlayerProfile,
  loadSession,
  savePlayedHistory,
  savePlayerProfile,
  saveSession,
  type SavedPlayerProfile,
  type StoredSession
} from './utils/storage';
import { loadSoloStats, recordSoloOutcome } from './utils/soloStorage';
import { preloadPartyGameData } from './shared/datasets/lazyLoaders';
import { applySwUpdate, getPwaSnapshot, promptInstallApp, subscribePwaState } from './utils/pwa';
import { soundFX } from './utils/sound';
import { useWakeLock } from './utils/useWakeLock';
import { TopBar } from './components/TopBar';
import { TimerBar } from './components/TimerBar';
import { SubmissionProgressPill } from './components/SubmissionProgressPill';
import { LandingScreen } from './components/LandingScreen';
import { LobbyView, type LobbyFilterTab } from './components/LobbyView';
import { HowToPlayView } from './components/HowToPlayView';
import { HostAdminModal } from './components/HostAdminModal';
import { RulesModal } from './components/RulesModal';
import { PodiumView } from './components/PodiumView';
import { SoloSuiteOverlay } from './components/solo/SoloSuiteOverlay';
import { DuelArenaShell } from './components/solo/DuelArenaShell';
import { GamePreviewModal } from './components/GamePreviewModal';
import { GameCatalogBrowser } from './components/GameCatalogBrowser';
import type { CatalogFilterTab, CatalogGameEntry, PlayerCountFilter } from './data/gamesCatalog';
import { loadRoundPreference, resolveTotalRounds } from './utils/roundConfig';
import { loadViewMemory, restoreScrollPosition, saveViewMemory } from './utils/viewScrollMemory';

const PhotographerGame = lazy(() =>
  import('./components/games/PhotographerGame').then((m) => ({ default: m.PhotographerGame }))
);
const NoseyGame = lazy(() =>
  import('./components/games/NoseyGame').then((m) => ({ default: m.NoseyGame }))
);
const ConvincingLieGame = lazy(() =>
  import('./components/games/ConvincingLieGame').then((m) => ({ default: m.ConvincingLieGame }))
);
const FrequencyGame = lazy(() =>
  import('./components/games/FrequencyGame').then((m) => ({ default: m.FrequencyGame }))
);
const CrimeSceneGame = lazy(() =>
  import('./components/games/CrimeSceneGame').then((m) => ({ default: m.CrimeSceneGame }))
);
const AlHadhbCourtGame = lazy(() =>
  import('./components/games/AlHadhbCourtGame').then((m) => ({ default: m.AlHadhbCourtGame }))
);
const TabooGame = lazy(() =>
  import('./components/games/TabooGame').then((m) => ({ default: m.TabooGame }))
);
const TimeBombGame = lazy(() =>
  import('./components/games/TimeBombGame').then((m) => ({ default: m.TimeBombGame }))
);
const CodenamesGame = lazy(() =>
  import('./components/games/CodenamesGame').then((m) => ({ default: m.CodenamesGame }))
);
const HerdMentalityGame = lazy(() =>
  import('./components/games/HerdMentalityGame').then((m) => ({ default: m.HerdMentalityGame }))
);
const MindReaderGame = lazy(() =>
  import('./components/games/MindReaderGame').then((m) => ({ default: m.MindReaderGame }))
);
const CategoriesStopGame = lazy(() =>
  import('./components/games/CategoriesStopGame').then((m) => ({ default: m.CategoriesStopGame }))
);
const ChessClockGame = lazy(() =>
  import('./components/games/ChessClockGame').then((m) => ({ default: m.ChessClockGame }))
);
const PoisonHoneyGame = lazy(() =>
  import('./components/games/PoisonHoneyGame').then((m) => ({ default: m.PoisonHoneyGame }))
);
const SafeCrackGame = lazy(() =>
  import('./components/games/SafeCrackGame').then((m) => ({ default: m.SafeCrackGame }))
);

export default function App() {
  const peerClientRef = useRef<MajlisPeerClient | null>(null);
  const [room, setRoom] = useState<RoomClientSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => soundFX.isMuted());
  const [adminOpen, setAdminOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [savedProfile, setSavedProfile] = useState<SavedPlayerProfile>(() => loadPlayerProfile());
  const [recentSession, setRecentSession] = useState<StoredSession | null>(() => loadSession());
  const [catalogCategory, setCatalogCategory] = useState<CatalogFilterTab>(() => {
    const mem = loadViewMemory('HOME_CATALOG');
    return (mem?.categoryFilter as CatalogFilterTab) || 'all';
  });
  const [catalogSearch, setCatalogSearch] = useState<string>(
    () => loadViewMemory('HOME_CATALOG')?.searchQuery ?? ''
  );
  const [catalogPlayerFilter, setCatalogPlayerFilter] = useState<PlayerCountFilter>(() => {
    const mem = loadViewMemory('HOME_CATALOG')?.playerFilter;
    return (mem as PlayerCountFilter) || 'any';
  });
  const [lobbyFilter, setLobbyFilter] = useState<LobbyFilterTab>(() => {
    const mem = loadViewMemory('LOBBY');
    return (mem?.categoryFilter as LobbyFilterTab) || 'all';
  });
  const [lobbyCatalogSearch, setLobbyCatalogSearch] = useState('');
  const [lobbyCatalogCategory, setLobbyCatalogCategory] = useState<CatalogFilterTab>('all');
  const [lobbyCatalogPlayerFilter, setLobbyCatalogPlayerFilter] = useState<PlayerCountFilter>('any');
  const [highlightedGameId, setHighlightedGameId] = useState<string | null>(null);
  const [previewGame, setPreviewGame] = useState<CatalogGameEntry | null>(null);
  const [lobbyCatalogOpen, setLobbyCatalogOpen] = useState(false);
  const [preselectedGameId, setPreselectedGameId] = useState<GameId | null>(null);
  const [bookmarkedGameId, setBookmarkedGameId] = useState<GameId | null>(null);
  const [joinFocusTick, setJoinFocusTick] = useState(0);
  const [courtObjectionBanner, setCourtObjectionBanner] = useState<string | null>(null);
  const [courtGavelNotice, setCourtGavelNotice] = useState<string | null>(null);
  const [timerAdjustedBanner, setTimerAdjustedBanner] = useState<string | null>(null);
  const [courtShake, setCourtShake] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'reconnecting'>('connected');
  const [pwaState, setPwaState] = useState(() => getPwaSnapshot());
  const [dismissedSwBanner, setDismissedSwBanner] = useState(false);

  const objectionTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gavelTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const timerNoticeRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lobbyCatalogModalRef = useRef<HTMLDivElement | null>(null);
  const prevViewRef = useRef<'home' | 'solo' | 'lobby' | 'party_stage' | 'podium'>('home');

  const triggerReturnHighlight = useCallback((gameId?: string | null) => {
    if (!gameId) return;
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    setHighlightedGameId(gameId);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedGameId(null);
    }, 1250);
  }, []);

  const triggerShake = useCallback(() => {
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    setCourtShake(true);
    shakeTimerRef.current = setTimeout(() => setCourtShake(false), 550);
  }, []);

  const initialRoomCode = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return normalizeRoomCodeInput(params.get('room') || '');
  }, []);

  const initialDuelCode = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('duel') || '').replace(/[^0-9]/g, '').slice(0, 4);
  }, []);

  const [soloStats, setSoloStats] = useState<SoloStatsMap>(() => loadSoloStats());
  const [soloOverlay, setSoloOverlay] = useState<{
    view: 'solo' | 'duel_create' | 'duel_join';
    gameId: SoloGameId;
    code?: string;
  } | null>(() =>
    initialDuelCode && !initialRoomCode
      ? { view: 'duel_join', gameId: 'wordle', code: initialDuelCode }
      : null
  );
  const recordedLobbyDuelRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const client = new MajlisPeerClient({
      onState: (snapshot) => {
        if (cancelled) return;
        setRoom(snapshot);
        setError(null);
      },
      onHistorySync: (history) => {
        savePlayedHistory(history);
      },
      onEvidenceBomb: (bomb) => {
        if (cancelled) return;
        soundFX.playGavel();
        triggerShake();
        if (objectionTimerRef.current) clearTimeout(objectionTimerRef.current);
        const sideLabel =
          bomb?.side === 'prosecution'
            ? 'فريق الادعاء 📑'
            : bomb?.side === 'defense'
              ? 'فريق الدفاع 🛡️'
              : 'المحكمة';
        setCourtObjectionBanner(
          bomb
            ? `بيّنة رسمية جديدة 📎 (${sideLabel} · ${bomb.authorName}): ${bomb.text}`
            : 'بيّنة رسمية جديدة طُرحت في القاعة! 📎'
        );
        objectionTimerRef.current = setTimeout(() => {
          if (!cancelled) setCourtObjectionBanner(null);
        }, 4200);
      },
      onCourtObjection: (payload) => {
        if (cancelled) return;
        soundFX.playGavel();
        triggerShake();
        if (objectionTimerRef.current) clearTimeout(objectionTimerRef.current);
        const sideLabel = payload?.side === 'prosecution' ? 'فريق الادعاء 📑' : 'فريق الدفاع 🛡️';
        setCourtObjectionBanner(
          payload
            ? `اعتراض نظامي! ✋ (${sideLabel} · ${payload.authorName})`
            : 'اعتراض نظامي في القاعة! ✋'
        );
        objectionTimerRef.current = setTimeout(() => {
          if (!cancelled) setCourtObjectionBanner(null);
        }, 3600);
      },
      onCourtSpotlight: (payload) => {
        if (cancelled) return;
        soundFX.playGavel();
        triggerShake();
        if (gavelTimerRef.current) clearTimeout(gavelTimerRef.current);
        setCourtGavelNotice(
          payload?.question
            ? `⚖️ سؤال منصة القضاء (${payload.judgeName}): "${payload.question}"`
            : '⚖️ القاضي يوجّه سؤالاً ملزماً للمحكمة!'
        );
        gavelTimerRef.current = setTimeout(() => {
          if (!cancelled) setCourtGavelNotice(null);
        }, 4800);
      },
      onCourtGavel: (payload) => {
        if (cancelled) return;
        soundFX.playGavel();
        triggerShake();
        if (gavelTimerRef.current) clearTimeout(gavelTimerRef.current);
        setCourtGavelNotice(
          payload?.judgeName
            ? `🔨 هدوء في القاعة! القاضي ${payload.judgeName} يدق المطرقة!`
            : '🔨 هدوء في القاعة! القاضي يدق المطرقة!'
        );
        gavelTimerRef.current = setTimeout(() => {
          if (!cancelled) setCourtGavelNotice(null);
        }, 3000);
      },
      onTimerAdjusted: (payload) => {
        if (cancelled) return;
        if (timerNoticeRef.current) clearTimeout(timerNoticeRef.current);
        const delta = payload?.deltaSeconds ?? 0;
        const deltaLabel = delta > 0 ? `+${delta} ث` : delta < 0 ? `${delta} ث` : '';
        setTimerAdjustedBanner(
          deltaLabel ? `⏱️ عدّل الهوست الوقت (${deltaLabel})` : '⏱️ عدّل الهوست الوقت'
        );
        timerNoticeRef.current = setTimeout(() => {
          if (!cancelled) setTimerAdjustedBanner(null);
        }, 3000);
      },
      onKicked: (message) => {
        if (cancelled) return;
        clearSession();
        clearHostRoomState();
        setRecentSession(null);
        setPreselectedGameId(null);
        setLobbyCatalogOpen(false);
        setPreviewGame(null);
        setRoom(null);
        setConnectionStatus('connected');
        setAdminOpen(false);
        setRulesOpen(false);
        setError(message || 'تم إخراجك من الغرفة من قبل الهوست');
      },
      onConnectionStatusChange: (status) => {
        if (cancelled) return;
        setConnectionStatus(status);
      },
      onSeatReclaimed: (newPlayerId, snapshot) => {
        if (cancelled) return;
        setRoom(snapshot);
        setConnectionStatus('connected');
        setError(null);
        const saved = loadSession();
        if (saved) {
          saveSession({
            ...saved,
            playerId: newPlayerId,
            isHost: snapshot.hostId === newPlayerId,
            timestamp: Date.now()
          });
        }
      },
      onError: (message) => {
        if (cancelled) return;
        setError(message);
      }
    });
    peerClientRef.current = client;

    const restoreSession = async () => {
      const saved = loadSession();
      if (saved) {
        setLoading(true);
        if (saved.isHost) {
          const savedRoom = loadHostRoomState();
          if (savedRoom && savedRoom.code === saved.roomCode) {
            const res = await client.restoreHostRoom(saved, savedRoom);
            if (!cancelled && res.ok) {
              soundFX.applyRoleDefault(true);
              setMuted(soundFX.isMuted());
              setRecentSession(null);
            } else if (!cancelled && !res.ok) {
              setRecentSession(saved);
            }
          } else {
            clearSession();
            clearHostRoomState();
            if (!cancelled) setRecentSession(null);
          }
        } else {
          const res = await client.reconnectClient(saved);
          if (!cancelled && res.ok) {
            soundFX.applyRoleDefault(false);
            setMuted(soundFX.isMuted());
            setRecentSession(null);
          } else if (!cancelled && !res.ok) {
            setRecentSession(saved);
          }
        }
        if (!cancelled) setLoading(false);
        return;
      }

      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        if (params.get('autostart') === '1' && !initialRoomCode) {
          setLoading(true);
          const res = await client.createRoom('مضيف سريع', '🦁', loadPlayedHistory());
          if (!cancelled) {
            if (res.ok && res.snapshot) {
              soundFX.applyRoleDefault(true);
              setMuted(soundFX.isMuted());
              const nextSession: StoredSession = {
                roomCode: res.snapshot.roomCode,
                playerId: res.snapshot.myPlayerId,
                playerName: 'مضيف سريع',
                avatar: '🦁',
                isHost: true,
                timestamp: Date.now()
              };
              saveSession(nextSession);
              setRecentSession(null);
            }
            setLoading(false);
          }
        }
      }
    };

    void restoreSession();

    return () => {
      cancelled = true;
      if (objectionTimerRef.current) clearTimeout(objectionTimerRef.current);
      if (gavelTimerRef.current) clearTimeout(gavelTimerRef.current);
      if (timerNoticeRef.current) clearTimeout(timerNoticeRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      client.leave();
    };
  }, [initialRoomCode, triggerShake]);

  // Subscribe to controlled PWA install & update state
  useEffect(() => {
    return subscribePwaState(() => setPwaState(getPwaSnapshot()));
  }, []);

  // Preload party dataset for any selected game on host & clients
  useEffect(() => {
    if (room?.selectedGameId) {
      void preloadPartyGameData(room.selectedGameId);
    }
  }, [room?.selectedGameId]);

  const wakeLockActive = Boolean(
    room &&
      (room.status === 'playing' ||
        room.status === 'how_to_play' ||
        (room.status === 'lobby' &&
          room.activeDuel &&
          (room.activeDuel.status === 'active' || room.activeDuel.status === 'finished') &&
          (room.activeDuel.challengerId === room.myPlayerId ||
            room.activeDuel.opponentId === room.myPlayerId)))
  );
  useWakeLock(wakeLockActive);

  // Cleanup return highlight timer on unmount
  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  // Smart view-transition scroll & filter restoration (Home Catalog & Lobby)
  const currentView: 'home' | 'solo' | 'lobby' | 'party_stage' | 'podium' = !room
    ? soloOverlay
      ? 'solo'
      : 'home'
    : room.status === 'lobby'
      ? 'lobby'
      : room.status === 'podium'
        ? 'podium'
        : 'party_stage';

  useEffect(() => {
    const prev = prevViewRef.current;
    prevViewRef.current = currentView;
    if (prev === currentView || typeof window === 'undefined') return;

    if (currentView === 'solo' || currentView === 'party_stage' || currentView === 'podium') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }

    if (currentView === 'home' && prev === 'solo') {
      const mem = loadViewMemory('HOME_CATALOG');
      if (mem) {
        if (typeof mem.searchQuery === 'string') setCatalogSearch(mem.searchQuery);
        if (mem.categoryFilter) setCatalogCategory(mem.categoryFilter as CatalogFilterTab);
        if (mem.playerFilter) setCatalogPlayerFilter(mem.playerFilter as PlayerCountFilter);
        triggerReturnHighlight(mem.lastGameId);
        return restoreScrollPosition(mem.scrollY);
      }
      return;
    }

    if (currentView === 'lobby' && (prev === 'party_stage' || prev === 'podium')) {
      const mem = loadViewMemory('LOBBY');
      if (mem) {
        if (mem.categoryFilter) setLobbyFilter(mem.categoryFilter as LobbyFilterTab);
        triggerReturnHighlight(mem.lastGameId);
        if (mem.lobbyCatalogOpen) {
          setLobbyCatalogOpen(true);
          const cancelWin = restoreScrollPosition(mem.scrollY);
          const modalScrollY = mem.lobbyCatalogScrollTop ?? 0;
          const modalTimer = window.setTimeout(() => {
            if (lobbyCatalogModalRef.current) {
              lobbyCatalogModalRef.current.scrollTo({
                top: modalScrollY,
                behavior: 'instant' as ScrollBehavior
              });
            }
          }, 80);
          return () => {
            cancelWin();
            window.clearTimeout(modalTimer);
          };
        }
        return restoreScrollPosition(mem.scrollY);
      }
      return;
    }

    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [currentView, triggerReturnHighlight]);

  // Clear game-specific modals/banners when returning to lobby
  useEffect(() => {
    if (!room || room.status !== 'playing') {
      setRulesOpen(false);
      setCourtObjectionBanner(null);
      setCourtGavelNotice(null);
      setTimerAdjustedBanner(null);
      setCourtShake(false);
    }
    if (room && room.status !== 'lobby') {
      setLobbyCatalogOpen(false);
    }
  }, [room?.status]);

  // Record finished in-lobby 1v1 duel outcome to soloStats once per matchSeed
  useEffect(() => {
    const duel = room?.activeDuel;
    if (!room || !duel || duel.status !== 'finished' || !duel.winnerId) return;
    const isParticipant =
      duel.challengerId === room.myPlayerId || duel.opponentId === room.myPlayerId;
    if (!isParticipant) return;
    const key = `${duel.duelId}-${duel.matchSeed}-${duel.winnerId}`;
    if (recordedLobbyDuelRef.current === key) return;
    recordedLobbyDuelRef.current = key;
    const myProg =
      duel.challengerId === room.myPlayerId ? duel.challengerProgress : duel.opponentProgress;
    const duelResult =
      duel.winnerId === 'draw'
        ? 'draw'
        : duel.winnerId === room.myPlayerId
          ? 'win'
          : 'loss';
    setSoloStats(
      recordSoloOutcome(duel.gameId, {
        score: myProg.score,
        streak: myProg.tieValue,
        duelResult
      })
    );
  }, [room]);

  // Warn before accidental tab close or back-swipe while inside an active room
  useEffect(() => {
    if (!room || typeof window === 'undefined') return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [room !== null]);

  const handleToggleMute = () => {
    const next = !muted;
    soundFX.setMuted(next);
    setMuted(next);
  };

  const handleSaveProfile = useCallback((profile: SavedPlayerProfile) => {
    const saved = savePlayerProfile(profile);
    setSavedProfile(saved);
  }, []);

  const handleCreateRoom = useCallback(async (name: string, avatar: string) => {
    const client = peerClientRef.current;
    if (!client) return;
    setLoading(true);
    setError(null);
    const saved = savePlayerProfile({ name, avatar });
    setSavedProfile(saved);
    const res = await client.createRoom(name, avatar, loadPlayedHistory());
    setLoading(false);
    if (res.ok && res.snapshot) {
      soundFX.applyRoleDefault(true);
      setMuted(soundFX.isMuted());
      saveSession({
        roomCode: res.snapshot.roomCode,
        playerId: res.snapshot.myPlayerId,
        playerName: name,
        avatar,
        isHost: true
      });
      setRecentSession(null);
      setRoom(res.snapshot);
      soundFX.playSuccess();
    } else {
      setError(res.error || 'تعذر إنشاء الغرفة');
      soundFX.playAlert();
    }
  }, []);

  const handleCreateRoomForGame = useCallback(
    async (gameId: GameId, name: string, avatar: string) => {
      setPreselectedGameId(gameId);
      setPreviewGame(null);
      await handleCreateRoom(name, avatar);
    },
    [handleCreateRoom]
  );

  const handleJoinRoom = useCallback(async (roomCode: string, name: string, avatar: string) => {
    const client = peerClientRef.current;
    if (!client) return;
    setLoading(true);
    setError(null);
    const saved = savePlayerProfile({ name, avatar });
    setSavedProfile(saved);
    const res = await client.joinRoom(roomCode, name, avatar);
    setLoading(false);
    if (res.ok && res.snapshot) {
      soundFX.applyRoleDefault(false);
      setMuted(soundFX.isMuted());
      saveSession({
        roomCode: res.snapshot.roomCode,
        playerId: res.snapshot.myPlayerId,
        playerName: name,
        avatar,
        isHost: false
      });
      setRecentSession(null);
      setBookmarkedGameId(null);
      setRoom(res.snapshot);
      soundFX.playSuccess();
    } else {
      setError(res.error || 'تعذر الانضمام للغرفة');
      soundFX.playAlert();
    }
  }, []);

  const handleReconnectSession = useCallback(async () => {
    const client = peerClientRef.current;
    const target = recentSession || loadSession();
    if (!client || !target) return;
    setLoading(true);
    setError(null);

    if (target.isHost) {
      const savedRoom = loadHostRoomState();
      if (!savedRoom || savedRoom.code !== target.roomCode) {
        clearSession();
        clearHostRoomState();
        setRecentSession(null);
        setLoading(false);
        setError('انتهت صلاحية بيانات الغرفة السابقة على هذا الجهاز.');
        return;
      }
      const res = await client.restoreHostRoom(target, savedRoom);
      setLoading(false);
      if (res.ok && res.snapshot) {
        soundFX.applyRoleDefault(true);
        setMuted(soundFX.isMuted());
        saveSession({ ...target, timestamp: Date.now() });
        setRecentSession(null);
        setRoom(res.snapshot);
        soundFX.playSuccess();
      } else {
        setError(res.error || 'تعذر استعادة الغرفة السابقة حالياً.');
        soundFX.playAlert();
      }
      return;
    }

    const res = await client.reconnectClient(target);
    setLoading(false);
    if (res.ok && res.snapshot) {
      soundFX.applyRoleDefault(false);
      setMuted(soundFX.isMuted());
      saveSession({ ...target, timestamp: Date.now() });
      setRecentSession(null);
      setRoom(res.snapshot);
      soundFX.playSuccess();
    } else {
      setError(res.error || 'تعذر الوصول للغرفة السابقة — قد يكون المضيف قد أغلقها.');
      soundFX.playAlert();
    }
  }, [recentSession]);

  const handleDismissSession = useCallback(() => {
    clearSession();
    clearHostRoomState();
    setRecentSession(null);
  }, []);

  const handleLeaveRoom = () => {
    peerClientRef.current?.leave();
    clearSession();
    clearHostRoomState();
    setRecentSession(null);
    setPreselectedGameId(null);
    setLobbyCatalogOpen(false);
    setPreviewGame(null);
    setRoom(null);
    setAdminOpen(false);
    setRulesOpen(false);
    setError(null);
  };

  const captureHomeMemory = useCallback(
    (lastGameId?: string) => {
      saveViewMemory('HOME_CATALOG', {
        scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
        searchQuery: catalogSearch,
        categoryFilter: catalogCategory,
        playerFilter: catalogPlayerFilter,
        lastGameId
      });
    },
    [catalogCategory, catalogPlayerFilter, catalogSearch]
  );

  const captureLobbyMemory = useCallback(
    (lastGameId?: string) => {
      saveViewMemory('LOBBY', {
        scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
        categoryFilter: lobbyFilter,
        lobbyCatalogOpen,
        lobbyCatalogScrollTop: lobbyCatalogModalRef.current?.scrollTop ?? 0,
        lastGameId
      });
    },
    [lobbyCatalogOpen, lobbyFilter]
  );

  const handleStartGame = async (gameId: GameId) => {
    const client = peerClientRef.current;
    if (!client) return;
    setError(null);
    captureLobbyMemory(gameId);
    try {
      await preloadPartyGameData(gameId);
    } catch {
      setError('تعذر تحميل بيانات اللعبة، تحقق من الاتصال');
      soundFX.playAlert();
      return;
    }
    const connectedCount =
      room?.players.filter((p) => p.connected).length || room?.players.length || 4;
    const savedPref = loadRoundPreference(gameId, connectedCount, 'party');
    const resolvedRounds = resolveTotalRounds(gameId, savedPref, connectedCount, 'party');
    const res = await client.emitPromise('game:start', {
      gameId,
      playedHistory: loadPlayedHistory(),
      roundMode: savedPref.mode,
      totalRounds: resolvedRounds
    });
    if (!res?.ok) {
      setError(res?.error || 'تعذر بدء اللعبة');
      soundFX.playAlert();
    } else {
      setPreselectedGameId(null);
      setLobbyCatalogOpen(false);
      setPreviewGame(null);
      soundFX.playReveal();
    }
  };

  const scrollToCatalog = useCallback((filterCategory?: CatalogFilterTab) => {
    if (filterCategory) setCatalogCategory(filterCategory);
    setTimeout(() => {
      document.getElementById('games-catalog-section')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }, 60);
  }, []);

  const emitPromise = <T extends { ok: boolean; error?: string } = { ok: boolean; error?: string }>(
    event: string,
    payload: Record<string, unknown>
  ): Promise<T> => {
    if (!peerClientRef.current) {
      return Promise.resolve({ ok: false, error: 'غير متصل بالشبكة' } as T);
    }
    return peerClientRef.current.emitPromise<T>(event, payload);
  };

  const activeMeta = room?.selectedGameId
    ? GAMES_META.find((g) => g.id === room.selectedGameId)
    : null;

  const phaseTitle = (() => {
    const gs = room?.gameState;
    if (!gs) return '';
    if (gs.gameId === 'photographer') {
      if (gs.phase === 'upload') {
        return gs.mode === 'stories'
          ? 'كتابة السواليف'
          : gs.mode === 'cocktail'
            ? 'تجهيز بطاقات الكوكتيل'
            : 'رفع الصور';
      }
      if (gs.phase === 'reveal_discuss') {
        return gs.currentItemKind === 'story' ? 'قراءة السالفة والنقاش' : 'تأمل الصورة والنقاش';
      }
      if (gs.phase === 'vote') {
        return gs.currentItemKind === 'story' ? 'التصويت على راعي السالفة' : 'التصويت على المصوّر';
      }
      return 'نتيجة الجولة';
    }
    if (gs.gameId === 'nosey') {
      return gs.phase === 'input'
        ? 'إدخال الرقم السري'
        : gs.phase === 'interrogate'
          ? 'التحقيق والمناقشة'
          : gs.phase === 'vote'
            ? 'التصويت على الملاقيف'
            : 'نتيجة الجولة';
    }
    if (gs.gameId === 'convincing_lie') {
      return gs.phase === 'bluff'
        ? 'تأليف الكذبة المقنعة'
        : gs.phase === 'vote'
          ? 'اختر الإجابة الصحيحة'
          : 'كشف الأكاذيب والحقيقة';
    }
    if (gs.gameId === 'frequency') {
      return gs.phase === 'clue'
        ? 'كتابة التلميح'
        : gs.phase === 'guess'
          ? 'تخمين النسبة'
          : 'كشف التردد';
    }
    if (gs.gameId === 'crime_scene') {
      return gs.phase === 'night'
        ? 'مرحلة الليل'
        : gs.phase === 'clue_1'
          ? 'الأدلة الأولى'
          : gs.phase === 'interrogate_1'
            ? 'الاستجواب والنقاش'
            : gs.phase === 'clue_2'
              ? 'الدليل الأخير'
              : gs.phase === 'dual_vote'
                ? 'الاتهام المزدوج'
                : 'نتيجة التحقيق';
    }
    if (gs.gameId === 'al_hadhb_court') {
      return gs.phase === 'indictment'
        ? 'انكشاف القضية وتحضير المذكرات'
        : gs.phase === 'pleading'
          ? 'جلسة المرافعة والبينات'
          : gs.phase === 'verdict'
            ? 'مداولة الحكم والتقييم'
            : 'منطوق الحكم والنتائج';
    }
    if (gs.gameId === 'taboo') {
      return gs.phase === 'setup'
        ? 'تشكيل الفرق'
        : gs.phase === 'turn'
          ? 'شرح الكلمات الممنوعة'
          : gs.phase === 'turn_result'
            ? 'ملخص الدور'
            : 'نتيجة الجولة';
    }
    if (gs.gameId === 'time_bomb') {
      return gs.phase === 'active' ? 'عداد القنبلة المتزامن 💣' : 'انفجار القنبلة!';
    }
    if (gs.gameId === 'codenames') {
      return gs.phase === 'setup'
        ? 'تشكيل الفرق والقادة'
        : gs.phase === 'clue'
          ? 'تلميح القائد'
          : gs.phase === 'guess'
            ? 'كشف البطاقات'
            : 'نتيجة الجولة';
    }
    if (gs.gameId === 'herd_mentality') {
      return gs.phase === 'answer'
        ? 'كتابة جواب الأغلبية'
        : gs.phase === 'cluster_review'
          ? 'تجميع ومراجعة الإجابات'
          : 'نتيجة الأغلبية';
    }
    if (gs.gameId === 'mind_reader') {
      return gs.phase === 'star_pick'
        ? 'اختيار نجم الجولة ⭐'
        : gs.phase === 'guess'
          ? 'قراءة أفكار النجم'
          : 'كشف اختيار النجم';
    }
    if (gs.gameId === 'categories_stop') {
      return gs.phase === 'setup'
        ? 'اختيار الفئات الأربع'
        : gs.phase === 'play'
          ? 'تعبئة الكلمات والسباق'
          : gs.phase === 'review'
            ? 'مراجعة الإجابات والاعتراض'
            : 'نتائج الجولة';
    }
    if (gs.gameId === 'chess_clock') {
      return gs.phase === 'setup'
        ? 'توزيع الفرق'
        : gs.phase === 'duel'
          ? 'مواجهة ساعة الشطرنج ⏱️'
          : 'نتيجة المواجهة';
    }
    if (gs.gameId === 'poison_honey') {
      return gs.phase === 'setup'
        ? 'توزيع الفرق'
        : gs.phase === 'plant'
          ? 'زرع السمّ سراً ☠️'
          : gs.phase === 'taste'
            ? 'تذوق العسل 🍯'
            : gs.phase === 'turn_result'
              ? 'نتيجة الشوط'
              : 'نتيجة الجولة';
    }
    if (gs.gameId === 'safe_crack') {
      return gs.phase === 'setup'
        ? 'توزيع الفرق'
        : gs.phase === 'race'
          ? 'سباق كسر الخزنة 🔐'
          : 'نتيجة السباق';
    }
    return '';
  })();

  const isLobbyDuelParticipant = Boolean(
    room &&
      room.status === 'lobby' &&
      room.activeDuel &&
      (room.activeDuel.status === 'active' || room.activeDuel.status === 'finished') &&
      (room.activeDuel.challengerId === room.myPlayerId ||
        room.activeDuel.opponentId === room.myPlayerId)
  );
  const isPartyActiveStage = Boolean(
    room && (room.status === 'how_to_play' || room.status === 'playing')
  );
  const isRoundEndPhase = Boolean(
    room &&
      room.status === 'playing' &&
      room.gameState &&
      'phase' in room.gameState &&
      (room.gameState.phase === 'round_result' ||
        room.gameState.phase === 'reveal' ||
        room.gameState.phase === 'exploded')
  );
  const isDedicatedStage = Boolean((!room && soloOverlay) || isLobbyDuelParticipant || isPartyActiveStage);
  const partyTheme = getPartyStageTheme(room?.selectedGameId ?? null);
  const myScore = room?.players.find((p) => p.id === room.myPlayerId)?.score ?? 0;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0f172a] text-slate-100">
      {!isDedicatedStage && (
        <TopBar
          room={room}
          muted={muted}
          savedProfile={savedProfile}
          onSaveProfile={handleSaveProfile}
          onToggleMute={handleToggleMute}
          onOpenAdmin={() => setAdminOpen(true)}
          onLeaveRoom={handleLeaveRoom}
          onQuickBrowse={
            !room
              ? () => {
                  setSoloOverlay(null);
                  scrollToCatalog();
                }
              : room.status === 'lobby'
                ? () => setLobbyCatalogOpen(true)
                : undefined
          }
        />
      )}

      {room && connectionStatus === 'reconnecting' && (
        <div className="mx-auto mt-3 w-full max-w-5xl px-4 sm:px-6">
          <div
            role="status"
            className="animate-pop-in rounded-2xl border border-sky-500/45 bg-sky-500/15 px-4 py-2.5 text-center text-xs font-extrabold text-sky-200"
          >
            🔄 جاري إعادة الاتصال بالغرفة تلقائياً... لا تغلق الشاشة
          </div>
        </div>
      )}

      {room && room.status === 'lobby' && pwaState.swUpdateReady && !dismissedSwBanner && (
        <div className="mx-auto mt-3 w-full max-w-5xl px-4 sm:px-6">
          <div className="animate-pop-in flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/45 bg-amber-500/12 px-4 py-2.5 text-xs">
            <span className="font-extrabold text-amber-200">
              تحديث جديد متوفر — حدّث بعد انتهاء الجولة 🔄
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={applySwUpdate}
                className="min-h-[32px] rounded-lg bg-amber-500 px-3 font-extrabold text-slate-950 hover:bg-amber-400"
              >
                تحديث الآن
              </button>
              <button
                type="button"
                onClick={() => setDismissedSwBanner(true)}
                className="min-h-[32px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 font-bold text-slate-300"
              >
                لاحقاً
              </button>
            </div>
          </div>
        </div>
      )}

      {room?.systemNotice && !isPartyActiveStage && (
        <div className="mx-auto mt-3 w-full max-w-5xl px-4 sm:px-6">
          <div
            role="status"
            className="animate-pop-in rounded-2xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-center text-sm font-extrabold text-amber-200"
          >
            {room.systemNotice}
          </div>
        </div>
      )}

      {!room && soloOverlay && (
        <SoloSuiteOverlay
          initialView={soloOverlay.view}
          initialGameId={soloOverlay.gameId}
          initialDuelCode={soloOverlay.code}
          initialName={savedProfile.name}
          initialAvatar={savedProfile.avatar}
          stats={soloStats}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStatsUpdated={setSoloStats}
          onExit={() => setSoloOverlay(null)}
        />
      )}

      {!room && !soloOverlay && (
        <LandingScreen
          initialRoomCode={initialRoomCode}
          loading={loading}
          error={error}
          soloStats={soloStats}
          savedProfile={savedProfile}
          recentSession={recentSession}
          catalogCategory={catalogCategory}
          catalogSearch={catalogSearch}
          catalogPlayerFilter={catalogPlayerFilter}
          highlightedGameId={highlightedGameId}
          joinInputFocusTick={joinFocusTick}
          bookmarkedGameId={bookmarkedGameId}
          onSaveProfile={handleSaveProfile}
          onCatalogCategoryChange={setCatalogCategory}
          onCatalogSearchChange={setCatalogSearch}
          onCatalogPlayerFilterChange={setCatalogPlayerFilter}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onReconnectSession={handleReconnectSession}
          onDismissSession={handleDismissSession}
          onSelectCatalogGame={(game) => setPreviewGame(game)}
          onOpenSolo={(gameId) => {
            captureHomeMemory(gameId);
            setSoloOverlay({ view: 'solo', gameId });
          }}
          onOpenDuelCreate={(gameId) => {
            captureHomeMemory(gameId);
            setSoloOverlay({ view: 'duel_create', gameId });
          }}
          onOpenDuelJoin={() => {
            captureHomeMemory();
            setSoloOverlay({ view: 'duel_join', gameId: 'wordle' });
          }}
          onExploreSolo={() => scrollToCatalog('solo_1v1')}
          canInstallApp={pwaState.canInstallApp}
          onInstallApp={() => {
            void promptInstallApp();
          }}
          swUpdateReady={pwaState.swUpdateReady}
          onApplySwUpdate={applySwUpdate}
        />
      )}

      {room &&
        room.status === 'lobby' &&
        room.activeDuel &&
        (room.activeDuel.status === 'active' || room.activeDuel.status === 'finished') &&
        (room.activeDuel.challengerId === room.myPlayerId ||
          room.activeDuel.opponentId === room.myPlayerId) && (() => {
          const duel = room.activeDuel!;
          const iAmChallenger = duel.challengerId === room.myPlayerId;
          const myProg = iAmChallenger ? duel.challengerProgress : duel.opponentProgress;
          const oppProg = iAmChallenger ? duel.opponentProgress : duel.challengerProgress;
          const oppId = iAmChallenger ? duel.opponentId : duel.challengerId;
          const oppPlayer = room.players.find((p) => p.id === oppId);
          const winner =
            duel.winnerId === 'draw'
              ? 'draw'
              : duel.winnerId === room.myPlayerId
                ? 'me'
                : duel.winnerId
                  ? 'opponent'
                  : null;

          return (
            <DuelArenaShell
              gameId={duel.gameId}
              duelMode={duel.duelMode ?? 'INDEPENDENT'}
              matchSeed={duel.matchSeed}
              difficulty={duel.difficulty || 'medium'}
              selectedCategories={duel.selectedCategories}
              totalRounds={duel.totalRounds}
              startedAt={duel.startedAt ?? null}
              status={duel.status === 'finished' ? 'finished' : 'active'}
              myPlayerId={room.myPlayerId}
              myName={iAmChallenger ? duel.challengerName : duel.opponentName}
              myAvatar={iAmChallenger ? duel.challengerAvatar : duel.opponentAvatar}
              myProgress={myProg}
              opponentName={iAmChallenger ? duel.opponentName : duel.challengerName}
              opponentAvatar={iAmChallenger ? duel.opponentAvatar : duel.challengerAvatar}
              opponentConnected={oppPlayer?.connected ?? false}
              opponentProgress={oppProg}
              syncState={duel.syncState ?? null}
              clockOffsetMs={
                duel.syncState ? duel.syncState.serverNow - Date.now() : 0
              }
              winner={winner}
              winReason={duel.winReason ?? null}
              muted={muted}
              onToggleMute={handleToggleMute}
              onProgress={(progress) =>
                peerClientRef.current?.emit('duel:progress', { progress })
              }
              onDuelSubmit={(payload) =>
                peerClientRef.current?.emit('duel:submit', payload)
              }
              onDuelAdvanceRound={(roundSeq) =>
                peerClientRef.current?.emit('duel:advance', { roundSeq })
              }
              onFinishGraceNow={() =>
                peerClientRef.current?.emit('duel:grace_finish')
              }
              onRequestRematch={() => peerClientRef.current?.emit('duel:rematch')}
              onExit={() => peerClientRef.current?.emit('duel:close')}
            />
          );
        })()}

      {room &&
        room.status === 'lobby' &&
        !(
          room.activeDuel &&
          (room.activeDuel.status === 'active' || room.activeDuel.status === 'finished') &&
          (room.activeDuel.challengerId === room.myPlayerId ||
            room.activeDuel.opponentId === room.myPlayerId)
        ) && (
          <LobbyView
            room={room}
            error={error}
            preselectedGameId={preselectedGameId}
            activeFilter={lobbyFilter}
            onActiveFilterChange={setLobbyFilter}
            highlightedGameId={highlightedGameId}
            onClearPreselectedGame={() => setPreselectedGameId(null)}
            onPreviewGame={(entry) => setPreviewGame(entry)}
            onOpenCatalogBrowser={() => setLobbyCatalogOpen(true)}
            onSetPhotographerMode={(mode) =>
              peerClientRef.current?.emit('room:set_photographer_mode', { mode })
            }
            onStartGame={handleStartGame}
            onCreateDuel={(
              gameId,
              opponentId,
              difficulty,
              selectedCategories,
              totalRounds,
              duelMode
            ) => {
              void emitPromise('duel:create', {
                gameId,
                opponentId,
                difficulty,
                selectedCategories,
                totalRounds,
                duelMode
              }).then((res) => {
                if (!res?.ok && res?.error) setError(res.error);
              });
            }}
            onAcceptDuel={() => peerClientRef.current?.emit('duel:accept')}
            onDeclineDuel={() => peerClientRef.current?.emit('duel:decline')}
            onCloseDuel={() => peerClientRef.current?.emit('duel:close')}
            onToggleSessionCup={(enabled) =>
              peerClientRef.current?.emit('session:toggle_cup', { enabled })
            }
            onResetSessionCup={() => peerClientRef.current?.emit('session:reset_cup')}
          />
        )}

      {room && isPartyActiveStage && (
        <div
          data-testid="dedicated-game-stage"
          className={`flex min-h-[100dvh] flex-col ${partyTheme.stageBgClass} pb-safe`}
        >
          {/* Ultra-Slim Party Stage Header (h-12) */}
          <header className={`sticky top-0 z-30 h-12 shrink-0 border-b ${partyTheme.headerClass}`}>
            <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-2 px-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-2">
                <span className={`truncate text-sm font-extrabold sm:text-base ${partyTheme.accentTextClass}`}>
                  {activeMeta?.title || 'مجلس الألعاب'}
                </span>
                {room.status === 'playing' && (
                  <span className="whitespace-nowrap text-xs font-bold text-slate-400 tabular-nums">
                    · ج {room.currentRound}/{room.totalRounds === null ? '♾️' : room.totalRounds} ·{' '}
                    <strong className="text-amber-400">{myScore}</strong>
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {room.selectedGameId && (
                  <button
                    type="button"
                    onClick={() => setRulesOpen(true)}
                    data-testid="rules-btn"
                    aria-label="ملخص قوانين اللعبة"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/85 text-amber-300 transition-colors hover:border-amber-400 hover:bg-slate-700"
                  >
                    <HelpCircle className="h-4 w-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleToggleMute}
                  data-testid="mute-toggle-btn"
                  aria-label={muted ? 'تشغيل الصوت 🔇' : 'كتم الصوت 🔊'}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/85 text-sm transition-colors hover:bg-slate-700"
                >
                  <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
                </button>

                {room.hostId === room.myPlayerId && (
                  <button
                    type="button"
                    onClick={() => setAdminOpen(true)}
                    data-testid="host-drawer-btn"
                    aria-label="تحكم الهوست"
                    className="flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-amber-500/45 bg-amber-500/15 px-2.5 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500/25"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">تحكم الهوست</span>
                  </button>
                )}
              </div>
            </div>
          </header>

          {room.systemNotice && (
            <div className="mx-auto mt-3 w-full max-w-5xl px-4 sm:px-6">
              <div
                role="status"
                className="animate-pop-in rounded-2xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-center text-sm font-extrabold text-amber-200"
              >
                {room.systemNotice}
              </div>
            </div>
          )}

          {room.status === 'how_to_play' && (
            <HowToPlayView
              room={room}
              onReady={() => peerClientRef.current?.emit('how_to_play:ready')}
              onSkip={() => peerClientRef.current?.emit('how_to_play:skip')}
              onSetGameCategories={(gameId, categories) =>
                peerClientRef.current?.emit('room:set_game_categories', { gameId, categories })
              }
              onSetRounds={(mode, totalRounds) =>
                peerClientRef.current?.emit('room:set_rounds', { mode, totalRounds })
              }
              onSkipAwayPlayer={(targetPlayerId) =>
                peerClientRef.current?.emit('host:skip_away_step', { targetPlayerId })
              }
            />
          )}

          {room.status === 'playing' && room.gameState && (
            <main
              className={`mx-auto w-full max-w-5xl flex-1 space-y-4 px-3 py-3 sm:px-6 sm:py-4 ${
                courtShake ? 'animate-shake' : ''
              }`}
            >

          {timerAdjustedBanner && (
            <div
              role="status"
              className="animate-pop-in rounded-2xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-center text-xs font-extrabold text-amber-200"
            >
              {timerAdjustedBanner}
            </div>
          )}

          {courtGavelNotice && (
            <div
              role="status"
              className="animate-pop-in rounded-2xl border-2 border-amber-400 bg-amber-500/20 px-4 py-3 text-center text-sm font-extrabold text-amber-200 shadow-lg"
            >
              {courtGavelNotice}
            </div>
          )}

          {courtObjectionBanner && (
            <div
              role="status"
              className="animate-pop-in rounded-2xl border-2 border-rose-400 bg-rose-500/25 px-4 py-3 text-center text-sm font-extrabold text-white shadow-lg"
            >
              {courtObjectionBanner}
            </div>
          )}

          {'phase' in room.gameState && room.gameState.phase !== 'setup' && (
            <TimerBar
              endsAt={room.phaseEndsAt}
              totalSeconds={room.phaseTotalSeconds}
              label={phaseTitle}
              timerPaused={room.timerPaused}
              pausedRemainingSeconds={room.pausedRemainingSeconds}
            />
          )}

          <SubmissionProgressPill
            room={room}
            isHost={room.hostId === room.myPlayerId}
            onSkipWaiting={() => peerClientRef.current?.emit('host:skip_phase')}
            onSkipAwayPlayer={(targetPlayerId) =>
              peerClientRef.current?.emit('host:skip_away_step', { targetPlayerId })
            }
          />

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-bold text-rose-200"
            >
              {error}
            </div>
          )}

          <Suspense
            fallback={
              <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center text-sm font-bold text-slate-300">
                جاري تحميل اللعبة...
              </div>
            }
          >
            {room.gameState.gameId === 'photographer' && (
              <PhotographerGame
                room={room}
                state={room.gameState}
                onUploadPhoto={(dataUrl) => emitPromise('photographer:upload', { dataUrl })}
                onSubmitStory={(text) => emitPromise('photographer:submit_story', { text })}
                onVote={(targetId) => peerClientRef.current?.emit('photographer:vote', { targetId })}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'nosey' && (
              <NoseyGame
                room={room}
                state={room.gameState}
                onSubmitNumber={(value) => peerClientRef.current?.emit('nosey:submit_number', { value })}
                onVote={(targetIds) => peerClientRef.current?.emit('nosey:vote', { targetIds })}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'convincing_lie' && (
              <ConvincingLieGame
                room={room}
                state={room.gameState}
                onSubmitLie={(text) => emitPromise('lie:submit', { text })}
                onVote={(choiceId) => peerClientRef.current?.emit('lie:vote', { choiceId })}
                onFunnyVote={(choiceId) => peerClientRef.current?.emit('lie:funny_vote', { choiceId })}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'frequency' && (
              <FrequencyGame
                room={room}
                state={room.gameState}
                onSubmitClue={(clue) => peerClientRef.current?.emit('frequency:submit_clue', { clue })}
                onSubmitGuess={(value) =>
                  peerClientRef.current?.emit('frequency:submit_guess', { value })
                }
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'crime_scene' && (
              <CrimeSceneGame
                room={room}
                state={room.gameState}
                onMurdererChoose={(tool, evidence) =>
                  emitPromise('crime:murderer_choose', { tool, evidence })
                }
                onReadyNight={() => peerClientRef.current?.emit('crime:ready_night')}
                onEyewitnessClue={(tile) => peerClientRef.current?.emit('crime:eyewitness_clue', { tile })}
                onDualVote={(suspectId, tool) =>
                  peerClientRef.current?.emit('crime:dual_vote', { suspectId, tool })
                }
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'al_hadhb_court' && (
              <AlHadhbCourtGame
                room={room}
                state={room.gameState}
                onSubmitBrief={(text) => emitPromise('court:submit_brief', { text })}
                onPresentExhibit={(exhibitId) =>
                  peerClientRef.current?.emit('court:present_exhibit', { exhibitId })
                }
                onObjection={() => emitPromise('court:objection', {})}
                onGavel={() => peerClientRef.current?.emit('court:gavel')}
                onSpotlightQuestion={() =>
                  peerClientRef.current?.emit('court:spotlight_question')
                }
                onCastVerdict={(judgment, bestAdvocateId) =>
                  emitPromise('court:cast_verdict', { judgment, bestAdvocateId })
                }
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'taboo' && (
              <TabooGame
                room={room}
                state={room.gameState}
                onShuffleTeams={() => peerClientRef.current?.emit('taboo:shuffle_teams')}
                onSwapTeam={(targetPlayerId) => emitPromise('taboo:swap_team', { targetPlayerId })}
                onStartRound={() => peerClientRef.current?.emit('taboo:start_round')}
                onCorrect={() => peerClientRef.current?.emit('taboo:correct')}
                onSkip={() => peerClientRef.current?.emit('taboo:skip')}
                onBuzz={() => emitPromise('taboo:buzz', {})}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'time_bomb' && (
              <TimeBombGame
                room={room}
                state={room.gameState}
                onSubmitAnswer={(answer, targetId) =>
                  emitPromise('bomb:submit_answer', { answer, targetId })
                }
                onVeto={() => peerClientRef.current?.emit('bomb:veto')}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'codenames' && (
              <CodenamesGame
                room={room}
                state={room.gameState}
                onSetConfig={(config) =>
                  peerClientRef.current?.emit('codenames:set_config', config)
                }
                onResetDifficultyCounter={() =>
                  peerClientRef.current?.emit('codenames:reset_difficulty_counter')
                }
                onShuffleTeams={() => peerClientRef.current?.emit('codenames:shuffle_teams')}
                onSwapSpymasters={() => peerClientRef.current?.emit('codenames:swap_spymasters')}
                onStartRound={() => peerClientRef.current?.emit('codenames:start_round')}
                onSubmitClue={(word, number) =>
                  emitPromise('codenames:submit_clue', { word, number })
                }
                onToggleSelect={(index) =>
                  peerClientRef.current?.emit('codenames:toggle_select', { index })
                }
                onConfirmReveal={(index) =>
                  peerClientRef.current?.emit('codenames:confirm_reveal', { index })
                }
                onEndTurn={() => emitPromise('codenames:end_turn', {})}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'herd_mentality' && (
              <HerdMentalityGame
                room={room}
                state={room.gameState}
                onSubmitAnswer={(text) => emitPromise('herd:submit_answer', { text })}
                onMergeGroups={(sourceClusterId, targetClusterId) =>
                  peerClientRef.current?.emit('herd:merge_groups', {
                    sourceClusterId,
                    targetClusterId
                  })
                }
                onConfirmResults={() => peerClientRef.current?.emit('herd:confirm_results')}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'mind_reader' && (
              <MindReaderGame
                room={room}
                state={room.gameState}
                onStarPick={(pickIndex) =>
                  peerClientRef.current?.emit('mind:star_pick', { pickIndex })
                }
                onGuess={(pickIndex) =>
                  peerClientRef.current?.emit('mind:guess', { pickIndex })
                }
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'categories_stop' && (
              <CategoriesStopGame
                room={room}
                state={room.gameState}
                onToggleCategory={(categoryId) =>
                  emitPromise('categories:toggle_category', { categoryId })
                }
                onStartRound={() => emitPromise('categories:start_round', {})}
                onUpdateDraft={(drafts) =>
                  peerClientRef.current?.emit('categories:update_draft', { drafts })
                }
                onStopRound={(drafts) => emitPromise('categories:stop_round', { drafts })}
                onToggleVeto={(targetPlayerId, categoryId) =>
                  peerClientRef.current?.emit('categories:toggle_veto', {
                    targetPlayerId,
                    categoryId
                  })
                }
                onConfirmResults={() => peerClientRef.current?.emit('categories:confirm_results')}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'chess_clock' && (
              <ChessClockGame
                room={room}
                state={room.gameState}
                onShuffleTeams={() => peerClientRef.current?.emit('chess:shuffle_teams')}
                onSwapTeam={(targetPlayerId) => emitPromise('chess:swap_team', { targetPlayerId })}
                onStartRound={() => peerClientRef.current?.emit('chess:start_round')}
                onPassTurn={() => emitPromise('chess:pass_turn', {})}
                onRejectPass={() => peerClientRef.current?.emit('chess:reject_pass')}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'poison_honey' && (
              <PoisonHoneyGame
                room={room}
                state={room.gameState}
                onShuffleTeams={() => peerClientRef.current?.emit('poison:shuffle_teams')}
                onSwapTeam={(targetPlayerId) => emitPromise('poison:swap_team', { targetPlayerId })}
                onStartRound={() => peerClientRef.current?.emit('poison:start_round')}
                onToggleCard={(index) =>
                  peerClientRef.current?.emit('poison:toggle_card', { index })
                }
                onLockTrap={() => emitPromise('poison:lock_trap', {})}
                onTasteCard={(index) =>
                  peerClientRef.current?.emit('poison:taste_card', { index })
                }
                onBankPoints={() => emitPromise('poison:bank_points', {})}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}

            {room.gameState.gameId === 'safe_crack' && (
              <SafeCrackGame
                room={room}
                state={room.gameState}
                onShuffleTeams={() => peerClientRef.current?.emit('safe:shuffle_teams')}
                onSwapTeam={(targetPlayerId) => emitPromise('safe:swap_team', { targetPlayerId })}
                onStartRound={() => peerClientRef.current?.emit('safe:start_round')}
                onSubmitGuess={(code) => emitPromise('safe:submit_guess', { code })}
                onNextPhase={() => peerClientRef.current?.emit('host:skip_phase')}
              />
            )}
          </Suspense>

          {isRoundEndPhase && room.hostId === room.myPlayerId && (
            <div className="mx-auto flex max-w-md justify-center pt-1">
              <button
                type="button"
                onClick={() => peerClientRef.current?.emit('host:finish_to_podium')}
                data-testid="round-end-finish-podium-btn"
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/45 bg-emerald-500/15 px-5 text-sm font-extrabold text-emerald-200 transition-colors hover:bg-emerald-500 hover:text-slate-950"
              >
                <span>إنهاء اللعبة وإعلان النتائج 🏁</span>
              </button>
            </div>
          )}
        </main>
          )}
        </div>
      )}

      {room && room.status === 'podium' && (
        <PodiumView
          room={room}
          onReturnToLobby={() => peerClientRef.current?.emit('podium:return_lobby')}
        />
      )}

      {room && (
        <HostAdminModal
          room={room}
          open={adminOpen}
          onClose={() => setAdminOpen(false)}
          onSkipPhase={() => peerClientRef.current?.emit('host:skip_phase')}
          onAdjustTimer={(deltaSeconds) =>
            peerClientRef.current?.emit('host:adjust_timer', { deltaSeconds })
          }
          onTogglePauseTimer={() =>
            peerClientRef.current?.emit('host:toggle_pause_timer')
          }
          onStartPhotosNow={() => peerClientRef.current?.emit('host:start_photos_now')}
          onKickPlayer={(targetPlayerId) =>
            peerClientRef.current?.emit('host:kick_player', { targetPlayerId })
          }
          onTransferHost={(targetPlayerId) => {
            void peerClientRef.current?.transferHost(targetPlayerId).then((res) => {
              if (!res.ok && res.error) setError(res.error);
            });
          }}
          onConfirmSeatReclaim={(tempPlayerId, accept) =>
            peerClientRef.current?.emit('host:confirm_reclaim_seat', { tempPlayerId, accept })
          }
          onShareSafeClues={(targetPlayerId) =>
            peerClientRef.current?.emit('host:share_safe_clues', { targetPlayerId })
          }
          onReassignActiveRole={(targetPlayerId) =>
            peerClientRef.current?.emit('host:reassign_active_role', { targetPlayerId })
          }
          onToggleSessionCup={(enabled) =>
            peerClientRef.current?.emit('session:toggle_cup', { enabled })
          }
          onResetSessionCup={() => peerClientRef.current?.emit('session:reset_cup')}
          onFinishToPodium={() => peerClientRef.current?.emit('host:finish_to_podium')}
          onResetRoleRotation={() => peerClientRef.current?.emit('host:reset_role_rotation')}
          onEndGame={() => peerClientRef.current?.emit('host:end_game')}
        />
      )}

      {room && (
        <RulesModal
          gameId={room.selectedGameId}
          open={rulesOpen}
          onClose={() => setRulesOpen(false)}
        />
      )}

      {/* Full In-Lobby Catalog Browser Modal */}
      {room && room.status === 'lobby' && lobbyCatalogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="دليل وتصفح الألعاب"
          data-testid="lobby-catalog-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-3 sm:p-5"
          onClick={() => setLobbyCatalogOpen(false)}
        >
          <div
            ref={lobbyCatalogModalRef}
            className="animate-pop-in relative max-h-[90dvh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-slate-800 bg-[#0f172a]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLobbyCatalogOpen(false)}
              aria-label="إغلاق الدليل"
              data-testid="close-lobby-catalog-btn"
              className="sticky left-4 top-4 z-10 float-left ml-4 mt-4 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <GameCatalogBrowser
              context="lobby"
              soloStats={soloStats}
              searchQuery={lobbyCatalogSearch}
              onSearchQueryChange={setLobbyCatalogSearch}
              categoryFilter={lobbyCatalogCategory}
              onCategoryFilterChange={setLobbyCatalogCategory}
              playerFilter={lobbyCatalogPlayerFilter}
              onPlayerFilterChange={setLobbyCatalogPlayerFilter}
              highlightGameId={highlightedGameId}
              isHost={room.hostId === room.myPlayerId}
              roomPlayerCount={room.players.length}
              onSelectGame={(entry) => setPreviewGame(entry)}
              onQuickStartInLobby={(gameId) => {
                void handleStartGame(gameId);
              }}
            />
          </div>
        </div>
      )}

      {/* Rich Game Preview & Rules Modal (Landing + Lobby) */}
      <GamePreviewModal
        game={previewGame}
        open={Boolean(previewGame)}
        context={room ? 'lobby' : 'landing'}
        soloStats={soloStats}
        savedProfile={savedProfile}
        loading={loading}
        isHost={room ? room.hostId === room.myPlayerId : false}
        roomPlayerCount={room ? room.players.length : 0}
        onClose={() => setPreviewGame(null)}
        onSaveProfile={handleSaveProfile}
        onPlaySolo={
          !room
            ? (gameId) => {
                captureHomeMemory(gameId);
                setPreviewGame(null);
                setSoloOverlay({ view: 'solo', gameId });
              }
            : undefined
        }
        onChallengeDuel={
          !room
            ? (gameId) => {
                captureHomeMemory(gameId);
                setPreviewGame(null);
                setSoloOverlay({ view: 'duel_create', gameId });
              }
            : undefined
        }
        onCreateRoomForGame={(gameId, name, avatar) => {
          void handleCreateRoomForGame(gameId, name, avatar);
        }}
        onFocusJoinWithGame={(gameId) => {
          setBookmarkedGameId(gameId);
          setJoinFocusTick((t) => t + 1);
        }}
        onSelectGameInLobby={(gameId) => {
          void handleStartGame(gameId);
        }}
      />
    </div>
  );
}

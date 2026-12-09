import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GAMES_META, type GameId, type RoomClientSnapshot } from './shared/types';
import { MajlisPeerClient } from './network/peerClient';
import {
  clearHostRoomState,
  clearSession,
  loadHostRoomState,
  loadPlayedHistory,
  loadSession,
  savePlayedHistory,
  saveSession
} from './utils/storage';
import { soundFX } from './utils/sound';
import { TopBar } from './components/TopBar';
import { TimerBar } from './components/TimerBar';
import { SubmissionProgressPill } from './components/SubmissionProgressPill';
import { HomeView } from './components/HomeView';
import { LobbyView } from './components/LobbyView';
import { HowToPlayView } from './components/HowToPlayView';
import { HostAdminModal } from './components/HostAdminModal';
import { PodiumView } from './components/PodiumView';
import { PhotographerGame } from './components/games/PhotographerGame';
import { NoseyGame } from './components/games/NoseyGame';
import { ConvincingLieGame } from './components/games/ConvincingLieGame';
import { FrequencyGame } from './components/games/FrequencyGame';
import { CrimeSceneGame } from './components/games/CrimeSceneGame';
import { TradingMarketGame } from './components/games/TradingMarketGame';
import { AlHadhbCourtGame } from './components/games/AlHadhbCourtGame';

export default function App() {
  const peerClientRef = useRef<MajlisPeerClient | null>(null);
  const [room, setRoom] = useState<RoomClientSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => soundFX.isMuted());
  const [adminOpen, setAdminOpen] = useState(false);

  const initialRoomCode = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  }, []);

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
      onEvidenceBomb: () => {
        soundFX.playGavel();
      },
      onKicked: (message) => {
        if (cancelled) return;
        clearSession();
        clearHostRoomState();
        setRoom(null);
        setAdminOpen(false);
        setError(message || 'تم إخراجك من الغرفة');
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
            if (!cancelled && !res.ok) {
              clearSession();
              clearHostRoomState();
            }
          } else {
            clearSession();
            clearHostRoomState();
          }
        } else {
          const res = await client.reconnectClient(saved);
          if (!cancelled && !res.ok) {
            clearSession();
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
              saveSession({
                roomCode: res.snapshot.roomCode,
                playerId: res.snapshot.myPlayerId,
                playerName: 'مضيف سريع',
                avatar: '🦁',
                isHost: true
              });
            }
            setLoading(false);
          }
        }
      }
    };

    void restoreSession();

    return () => {
      cancelled = true;
      client.leave();
    };
  }, [initialRoomCode]);

  // Screen Wake Lock during active game sessions so mobile devices don't sleep mid-round
  useEffect(() => {
    const active = Boolean(room && (room.status === 'playing' || room.status === 'how_to_play'));
    if (!active || typeof navigator === 'undefined') return;

    const nav = navigator as Navigator & {
      wakeLock?: {
        request: (type: 'screen') => Promise<{ release: () => Promise<void> }>;
      };
    };
    if (!nav.wakeLock) return;

    let sentinel: { release: () => Promise<void> } | null = null;
    let released = false;

    const acquire = async () => {
      if (released) return;
      try {
        sentinel = await nav.wakeLock!.request('screen');
      } catch {
        // Ignore on unsupported browsers / low battery mode
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      released = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [room?.status]);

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

  const handleCreateRoom = useCallback(async (name: string, avatar: string) => {
    const client = peerClientRef.current;
    if (!client) return;
    setLoading(true);
    setError(null);
    const res = await client.createRoom(name, avatar, loadPlayedHistory());
    setLoading(false);
    if (res.ok && res.snapshot) {
      saveSession({
        roomCode: res.snapshot.roomCode,
        playerId: res.snapshot.myPlayerId,
        playerName: name,
        avatar,
        isHost: true
      });
      setRoom(res.snapshot);
      soundFX.playSuccess();
    } else {
      setError(res.error || 'تعذر إنشاء الغرفة');
      soundFX.playAlert();
    }
  }, []);

  const handleJoinRoom = useCallback(async (roomCode: string, name: string, avatar: string) => {
    const client = peerClientRef.current;
    if (!client) return;
    setLoading(true);
    setError(null);
    const res = await client.joinRoom(roomCode, name, avatar);
    setLoading(false);
    if (res.ok && res.snapshot) {
      saveSession({
        roomCode: res.snapshot.roomCode,
        playerId: res.snapshot.myPlayerId,
        playerName: name,
        avatar,
        isHost: false
      });
      setRoom(res.snapshot);
      soundFX.playSuccess();
    } else {
      setError(res.error || 'تعذر الانضمام للغرفة');
      soundFX.playAlert();
    }
  }, []);

  const handleLeaveRoom = () => {
    peerClientRef.current?.leave();
    clearSession();
    clearHostRoomState();
    setRoom(null);
    setAdminOpen(false);
    setError(null);
  };

  const handleStartGame = async (gameId: GameId) => {
    const client = peerClientRef.current;
    if (!client) return;
    setError(null);
    const res = await client.emitPromise('game:start', {
      gameId,
      playedHistory: loadPlayedHistory()
    });
    if (!res?.ok) {
      setError(res?.error || 'تعذر بدء اللعبة');
      soundFX.playAlert();
    } else {
      soundFX.playReveal();
    }
  };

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
      return gs.phase === 'upload'
        ? 'رفع الصور'
        : gs.phase === 'reveal_discuss'
          ? 'تأمل الصورة والنقاش'
          : gs.phase === 'vote'
            ? 'التصويت على المصوّر'
            : 'نتيجة الجولة';
    }
    if (gs.gameId === 'nosey') {
      return gs.phase === 'input'
        ? 'إدخال الرقم السري'
        : gs.phase === 'interrogate'
          ? 'التحقيق والمناقشة'
          : gs.phase === 'vote'
            ? 'التصويت على الملقوف'
            : gs.phase === 'turnaround'
              ? 'فرصة إنقاذ الملقوف'
              : 'نتيجة الجولة';
    }
    if (gs.gameId === 'convincing_lie') {
      return gs.phase === 'bluff'
        ? 'تأليف الكذبة المقنعة'
        : gs.phase === 'vote'
          ? 'اختر الإجابة الصحيحة'
          : 'كشف الأكاذيب';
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
            ? 'الاستجواب الأول'
            : gs.phase === 'clue_2_sabotage'
              ? 'الدليل الأخير والتضليل'
              : gs.phase === 'dual_vote'
                ? 'الاتهام المزدوج'
                : gs.phase === 'last_bullet'
                  ? 'رصاصة الرحمة'
                  : 'نتيجة التحقيق';
    }
    if (gs.gameId === 'trading_market') {
      return gs.phase === 'leaks'
        ? 'التسريبات السرية'
        : gs.phase === 'trading'
          ? 'السوق المفتوح للتداول'
          : 'إغلاق السوق';
    }
    if (gs.gameId === 'al_hadhb_court') {
      return gs.phase === 'indictment'
        ? 'قراءة القضية'
        : gs.phase === 'pleading'
          ? 'المرافعة المفتوحة'
          : gs.phase === 'evidence'
            ? 'الأدلة المفاجئة'
            : gs.phase === 'verdict'
              ? 'النطق بالحكم والتقييم'
              : 'نتائج المحكمة';
    }
    return '';
  })();

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0f172a] text-slate-100">
      <TopBar
        room={room}
        muted={muted}
        onToggleMute={handleToggleMute}
        onOpenAdmin={() => setAdminOpen(true)}
        onLeaveRoom={handleLeaveRoom}
      />

      {room?.systemNotice && (
        <div className="mx-auto mt-3 w-full max-w-5xl px-4 sm:px-6">
          <div
            role="status"
            className="animate-pop-in rounded-2xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-center text-sm font-extrabold text-amber-200"
          >
            {room.systemNotice}
          </div>
        </div>
      )}

      {!room && (
        <HomeView
          initialRoomCode={initialRoomCode}
          loading={loading}
          error={error}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
        />
      )}

      {room && room.status === 'lobby' && (
        <LobbyView
          room={room}
          error={error}
          onSetRounds={(rounds) => peerClientRef.current?.emit('room:set_rounds', { totalRounds: rounds })}
          onStartGame={handleStartGame}
        />
      )}

      {room && room.status === 'how_to_play' && (
        <HowToPlayView
          room={room}
          onSkip={() => peerClientRef.current?.emit('how_to_play:skip')}
        />
      )}

      {room && room.status === 'playing' && room.gameState && (
        <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-4 py-5 sm:px-6">
          {/* Compact Game HUD + Timer */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-400">
            <span className="text-sm font-extrabold text-white">{activeMeta?.title}</span>
            <span className="tabular-nums">
              الجولة {room.currentRound} من {room.totalRounds} · نقاطك:{' '}
              <strong className="text-amber-400">
                {room.players.find((p) => p.id === room.myPlayerId)?.score ?? 0}
              </strong>
            </span>
          </div>

          <TimerBar
            endsAt={room.phaseEndsAt}
            totalSeconds={room.phaseTotalSeconds}
            label={phaseTitle}
          />

          <SubmissionProgressPill room={room} />

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-bold text-rose-200"
            >
              {error}
            </div>
          )}

          {room.gameState.gameId === 'photographer' && (
            <PhotographerGame
              room={room}
              state={room.gameState}
              onUploadPhoto={(dataUrl) => emitPromise('photographer:upload', { dataUrl })}
              onVote={(targetId) => peerClientRef.current?.emit('photographer:vote', { targetId })}
              onSetRequiredPhotos={(requiredPhotos) =>
                peerClientRef.current?.emit('photographer:set_required_photos', { requiredPhotos })
              }
              onStartPhotosNow={() => peerClientRef.current?.emit('host:start_photos_now')}
            />
          )}

          {room.gameState.gameId === 'nosey' && (
            <NoseyGame
              room={room}
              state={room.gameState}
              onSubmitNumber={(value) => peerClientRef.current?.emit('nosey:submit_number', { value })}
              onVote={(targetId) => peerClientRef.current?.emit('nosey:vote', { targetId })}
              onTurnaroundGuess={(questionText) =>
                peerClientRef.current?.emit('nosey:turnaround_guess', { questionText })
              }
            />
          )}

          {room.gameState.gameId === 'convincing_lie' && (
            <ConvincingLieGame
              room={room}
              state={room.gameState}
              onSubmitLie={(text) => emitPromise('lie:submit', { text })}
              onVote={(choiceId) => peerClientRef.current?.emit('lie:vote', { choiceId })}
            />
          )}

          {room.gameState.gameId === 'frequency' && (
            <FrequencyGame
              room={room}
              state={room.gameState}
              onSubmitClue={(clue) => peerClientRef.current?.emit('frequency:submit_clue', { clue })}
              onSubmitGuess={(value) => peerClientRef.current?.emit('frequency:submit_guess', { value })}
            />
          )}

          {room.gameState.gameId === 'crime_scene' && (
            <CrimeSceneGame
              room={room}
              state={room.gameState}
              onEyewitnessClue={(tile) => peerClientRef.current?.emit('crime:eyewitness_clue', { tile })}
              onMurdererSabotage={(replaceTile, withTile) =>
                peerClientRef.current?.emit('crime:murderer_sabotage', { replaceTile, withTile })
              }
              onDualVote={(suspectId, tool) =>
                peerClientRef.current?.emit('crime:dual_vote', { suspectId, tool })
              }
              onLastBullet={(targetId) =>
                peerClientRef.current?.emit('crime:last_bullet', { targetId })
              }
            />
          )}

          {room.gameState.gameId === 'trading_market' && (
            <TradingMarketGame
              room={room}
              state={room.gameState}
              onProposeTrade={(payload) => emitPromise('market:propose_trade', payload)}
              onRespondTrade={(offerId, accept) =>
                emitPromise('market:respond_trade', { offerId, accept })
              }
              onCancelTrade={(offerId) =>
                peerClientRef.current?.emit('market:cancel_trade', { offerId })
              }
            />
          )}

          {room.gameState.gameId === 'al_hadhb_court' && (
            <AlHadhbCourtGame
              room={room}
              state={room.gameState}
              onThrowEvidence={(cardId) =>
                peerClientRef.current?.emit('court:throw_evidence', { cardId })
              }
              onJudgeVerdict={(verdict) =>
                peerClientRef.current?.emit('court:judge_verdict', { verdict })
              }
              onRateStar={(targetId, stars) =>
                peerClientRef.current?.emit('court:rate_star', { targetId, stars })
              }
            />
          )}
        </main>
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
          onStartPhotosNow={() => peerClientRef.current?.emit('host:start_photos_now')}
          onKickPlayer={(targetPlayerId) =>
            peerClientRef.current?.emit('host:kick_player', { targetPlayerId })
          }
          onEndGame={() => peerClientRef.current?.emit('host:end_game')}
          onSetRounds={(totalRounds) =>
            peerClientRef.current?.emit('room:set_rounds', { totalRounds })
          }
        />
      )}
    </div>
  );
}

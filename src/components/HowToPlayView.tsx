import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, HelpCircle, ThumbsUp } from 'lucide-react';
import { GAMES_META, type GameId, type RoomClientSnapshot } from '../shared/types';
import {
  CHESS_CLOCK_PACKS,
  CONVINCING_LIE_PACKS,
  TABOO_PACKS,
  TIME_BOMB_PACKS,
  type CategoryPackOption
} from '../shared/categoryPacks';
import { GAMES_CATALOG } from '../data/gamesCatalog';
import { soundFX } from '../utils/sound';
import { triggerHaptic } from '../utils/haptics';
import {
  loadRoundPreference,
  resolveTotalRounds,
  saveRoundPreference,
  type RoundConfigMode,
  type StoredRoundPreference
} from '../utils/roundConfig';
import { CategorySelectorChips } from './ui/CategorySelectorChips';
import { RoundConfigControl } from './RoundConfigControl';

const PARTY_GAME_PACKS: Partial<
  Record<
    GameId,
    {
      title: string;
      packs: CategoryPackOption[];
      accent: 'cyan' | 'rose' | 'amber' | 'emerald';
    }
  >
> = {
  taboo: { title: 'فئات الكلمات الممنوعة:', packs: TABOO_PACKS, accent: 'cyan' },
  time_bomb: { title: 'فئات أسئلة القنبلة:', packs: TIME_BOMB_PACKS, accent: 'rose' },
  chess_clock: { title: 'فئات تحديات الساعة:', packs: CHESS_CLOCK_PACKS, accent: 'amber' },
  convincing_lie: { title: 'فئات الأكاذيب والمعلومات:', packs: CONVINCING_LIE_PACKS, accent: 'emerald' }
};

interface HowToPlayViewProps {
  room: RoomClientSnapshot;
  onReady: () => void;
  onSkip: () => void;
  onSetGameCategories?: (gameId: GameId, categories: string[]) => void;
  onSetRounds?: (mode: RoundConfigMode, totalRounds: number | null) => void;
  onSkipAwayPlayer?: (playerId: string) => void;
}

export function HowToPlayView({
  room,
  onReady,
  onSkip,
  onSetGameCategories,
  onSetRounds,
  onSkipAwayPlayer
}: HowToPlayViewProps) {
  const [showQuickGuide, setShowQuickGuide] = useState(false);
  const meta = GAMES_META.find((g) => g.id === room.selectedGameId);
  const catalogEntry = GAMES_CATALOG.find((g) => g.id === room.selectedGameId);
  const isHost = room.hostId === room.myPlayerId;
  const connectedPlayers = room.players.filter((p) => p.connected);
  const connectedCount = connectedPlayers.length || room.players.length;

  const [roundPref, setRoundPref] = useState<StoredRoundPreference>(() => {
    const saved = room.selectedGameId
      ? loadRoundPreference(room.selectedGameId, connectedCount, 'party')
      : { mode: 'AUTO' as RoundConfigMode, customRounds: 3 };
    if (room.roundConfigMode === 'UNLIMITED') {
      return { mode: 'UNLIMITED', customRounds: saved.customRounds };
    }
    if (room.roundConfigMode === 'CUSTOM' && typeof room.totalRounds === 'number') {
      return { mode: 'CUSTOM', customRounds: room.totalRounds };
    }
    if (room.roundConfigMode === 'AUTO') {
      return { mode: 'AUTO', customRounds: saved.customRounds };
    }
    return saved;
  });

  useEffect(() => {
    if (!room.selectedGameId) return;
    const saved = loadRoundPreference(room.selectedGameId, connectedCount, 'party');
    if (room.roundConfigMode === 'UNLIMITED' || room.totalRounds === null) {
      setRoundPref({ mode: 'UNLIMITED', customRounds: saved.customRounds });
    } else if (room.roundConfigMode === 'CUSTOM') {
      setRoundPref({
        mode: 'CUSTOM',
        customRounds: typeof room.totalRounds === 'number' ? room.totalRounds : saved.customRounds
      });
    } else {
      setRoundPref({ mode: 'AUTO', customRounds: saved.customRounds });
    }
  }, [room.selectedGameId, room.roundConfigMode, room.totalRounds, connectedCount]);

  if (!meta) return null;

  const readySet = new Set(room.readyPlayerIds ?? []);
  const readyCount = connectedPlayers.filter((p) => readySet.has(p.id)).length;
  const totalConnected = connectedPlayers.length;
  const amIReady = readySet.has(room.myPlayerId);
  const categoryConfig = room.selectedGameId ? PARTY_GAME_PACKS[room.selectedGameId] : undefined;
  const activeSelectedIds =
    categoryConfig && room.selectedGameCategories && room.selectedGameCategories.length > 0
      ? room.selectedGameCategories
      : categoryConfig
        ? categoryConfig.packs.map((p) => p.id)
        : [];

  const resolvedSetupRounds =
    roundPref.mode === 'AUTO'
      ? resolveTotalRounds(meta.id, { mode: 'AUTO', customRounds: roundPref.customRounds }, connectedCount, 'party')
      : roundPref.mode === 'UNLIMITED'
        ? null
        : roundPref.customRounds;

  const handleRoundChange = (nextPref: StoredRoundPreference, resolved: number | null) => {
    setRoundPref(nextPref);
    saveRoundPreference(meta.id, nextPref);
    onSetRounds?.(nextPref.mode, resolved);
  };

  return (
    <main
      data-testid="party-setup-screen"
      className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-6"
    >
      <div className="animate-pop-in space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        {/* Game Icon, Title & 1-line Description */}
        <div className="flex items-start gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-3xl">
            {catalogEntry?.icon || '🎮'}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-black text-white sm:text-2xl">{meta.title}</h1>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">{meta.subtitle}</p>
          </div>
        </div>

        {/* Unboxed Metadata + Quick Guide Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-800/80 py-3 text-xs font-bold text-slate-400">
          <span data-testid="ready-progress" className="tabular-nums">
            {meta.competitionBadge} · الجاهزون:{' '}
            <strong className="text-emerald-400">
              {readyCount} / {totalConnected}
            </strong>
          </span>

          <button
            type="button"
            onClick={() => setShowQuickGuide((v) => !v)}
            data-testid="quick-guide-toggle"
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/80 px-3 text-xs font-extrabold text-amber-300 hover:border-amber-400"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>؟ شرح سريع</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showQuickGuide ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {/* Expandable Concise Rules (Hidden by default to keep Setup Screen clean) */}
        {showQuickGuide && (
          <div className="animate-pop-in space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-sm leading-relaxed text-slate-200">
            <ul className="space-y-1.5">
              {meta.guideBullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="font-extrabold text-amber-400">•</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            <p className="border-t border-slate-800/80 pt-2 text-xs font-semibold text-emerald-300">
              🏆 {meta.scoring}
            </p>
          </div>
        )}

        {/* Per-Game Flexible Rounds Configuration (Auto / Custom 1..30 / Unlimited) */}
        <RoundConfigControl
          gameId={meta.id}
          playerCount={connectedCount}
          mode="party"
          preference={roundPref}
          resolvedRounds={resolvedSetupRounds}
          disabled={!isHost || !onSetRounds}
          allowUnlimited
          onChange={handleRoundChange}
        />

        {/* Host-Configurable Category Picker (Only where applicable) */}
        {categoryConfig && room.selectedGameId && (
          <CategorySelectorChips
            title={
              isHost
                ? `${categoryConfig.title} (تحكم الهوست)`
                : `${categoryConfig.title} (اختيار الهوست)`
            }
            packs={categoryConfig.packs}
            selectedIds={activeSelectedIds}
            onChange={(nextIds) => onSetGameCategories?.(room.selectedGameId!, nextIds)}
            disabled={!isHost || !onSetGameCategories}
            accent={categoryConfig.accent}
          />
        )}

        {/* Compact Player Readiness Strip (no cluttered boxes) */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-bold">
          {room.players.map((p) => {
            const isReady = readySet.has(p.id);
            const connState = p.connectionState ?? (p.connected ? 'ONLINE' : 'AWAY');
            return (
              <span
                key={p.id}
                className={`inline-flex items-center gap-1 ${
                  connState === 'AWAY'
                    ? 'text-slate-500'
                    : connState === 'WEAK'
                      ? 'text-amber-300'
                      : isReady
                        ? 'text-emerald-300'
                        : 'text-slate-400'
                }`}
              >
                <span>{p.avatar}</span>
                <span>{p.name}</span>
                {connState === 'AWAY' ? (
                  <span title="منقطع مؤقتاً">⚪</span>
                ) : connState === 'WEAK' ? (
                  <span title="اتصال ضعيف">🟡</span>
                ) : isReady ? (
                  <span className="font-extrabold text-emerald-400">✓</span>
                ) : (
                  <span className="text-amber-400" aria-label="بانتظار التأكيد">
                    ⏳
                  </span>
                )}
              </span>
            );
          })}
        </div>

        {isHost && onSkipAwayPlayer && (room.awayEligibleWaiting?.length ?? 0) > 0 && (
          <div className="space-y-1.5 rounded-xl border border-slate-700 bg-slate-950/90 p-3 text-xs">
            {room.awayEligibleWaiting!.map((ap) => (
              <div key={ap.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-300">
                  ⚪ {ap.avatar} {ap.name} منقطع — يمكن انتظاره أو
                </span>
                <button
                  type="button"
                  onClick={() => onSkipAwayPlayer(ap.id)}
                  className="min-h-[32px] rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 text-xs font-extrabold text-amber-300 hover:bg-amber-500 hover:text-slate-950"
                >
                  تجاوز جاهزيته ⏭️
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Single Clear Primary CTA */}
        <div className="space-y-2.5 pt-1">
          {isHost ? (
            <>
              <button
                type="button"
                onClick={() => {
                  soundFX.playReveal();
                  onSkip();
                }}
                data-testid="start-game-btn"
                className="flex min-h-[52px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99]"
              >
                <span>ابدأ اللعب الآن 🚀</span>
              </button>
              {!amIReady && (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playSuccess();
                    triggerHaptic(35);
                    onReady();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-700/80 bg-slate-950 px-4 text-xs font-extrabold text-emerald-300 transition-colors hover:border-emerald-400/60"
                >
                  <ThumbsUp className="h-4 w-4" />
                  <span>تأكيد جاهزيتي وانتظار البقية 👍</span>
                </button>
              )}
            </>
          ) : amIReady ? (
            <div className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-6 text-sm font-extrabold text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
              <span>تم تأكيد جاهزيتك — بانتظار بدء الهوست...</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundFX.playSuccess();
                triggerHaptic(35);
                onReady();
              }}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              <ThumbsUp className="h-5 w-5" />
              <span>فهمت، جاهز! 👍</span>
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

import { CheckCircle2, HelpCircle, Lightbulb, Target, ThumbsUp, Trophy, Zap } from 'lucide-react';
import { GAMES_META, type GameId, type RoomClientSnapshot } from '../shared/types';
import {
  CHESS_CLOCK_PACKS,
  CONVINCING_LIE_PACKS,
  TABOO_PACKS,
  TIME_BOMB_PACKS,
  type CategoryPackOption
} from '../shared/categoryPacks';
import { soundFX } from '../utils/sound';
import { triggerHaptic } from '../utils/haptics';
import { CategorySelectorChips } from './ui/CategorySelectorChips';

const PARTY_GAME_PACKS: Partial<Record<GameId, { title: string; packs: CategoryPackOption[]; accent: 'cyan' | 'rose' | 'amber' | 'emerald' }>> = {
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
}

export function HowToPlayView({ room, onReady, onSkip, onSetGameCategories }: HowToPlayViewProps) {
  const meta = GAMES_META.find((g) => g.id === room.selectedGameId);
  const isHost = room.hostId === room.myPlayerId;
  if (!meta) return null;

  const connectedPlayers = room.players.filter((p) => p.connected);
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

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-5 sm:py-7">
      <div className="animate-pop-in space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-7">
        {/* Title & Ready Counter Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
              <HelpCircle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-amber-400">
                {meta.competitionBadge} · {meta.interactionBadge}
              </p>
              <h1 className="text-xl font-extrabold text-white sm:text-2xl">{meta.title}</h1>
            </div>
          </div>

          <div
            data-testid="ready-progress"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-extrabold text-emerald-300 tabular-nums"
          >
            الجاهزون: {readyCount} / {totalConnected}
          </div>
        </div>

        {/* Structured Rules: Session Guide, Goal, How to Play, Scoring */}
        <div className="space-y-3 text-sm leading-relaxed">
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
              <Lightbulb className="h-4 w-4" />
              <span>💡 كيف تمشي الجلسة؟</span>
            </p>
            <p className="font-semibold text-amber-100">{meta.sessionGuide}</p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/80 p-4">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-amber-400">
              <Target className="h-4 w-4" />
              <span>🎯 الهدف</span>
            </p>
            <p className="font-semibold text-slate-200">{meta.goal}</p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/80 p-4">
            <p className="mb-1 text-xs font-extrabold text-sky-400">🕹️ طريقة اللعب</p>
            <p className="font-semibold text-slate-200">{meta.howToPlay}</p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/80 p-4">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
              <Trophy className="h-4 w-4" />
              <span>🏆 النقاط</span>
            </p>
            <p className="font-semibold text-slate-200">{meta.scoring}</p>
          </div>
        </div>

        {/* Category Pack Filter (Host configurable, synced live to players) */}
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

        {/* Live Ready-Check Player Bar */}
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
          <p className="mb-2.5 text-xs font-bold text-slate-400">حالة جاهزية المجلس</p>
          <div className="flex flex-wrap gap-2">
            {room.players.map((p) => {
              const isReady = readySet.has(p.id);
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                    !p.connected
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                      : isReady
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 bg-slate-900 text-slate-300'
                  }`}
                >
                  <span>{p.avatar}</span>
                  <span>{p.name}</span>
                  {!p.connected ? (
                    <span>⚠️</span>
                  ) : isReady ? (
                    <span className="font-extrabold text-emerald-400">✓</span>
                  ) : (
                    <span className="text-[11px] font-bold text-amber-400" aria-label="يقرأ الشرح">⏳</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Confirm Ready + Host Override */}
        <div className="space-y-2.5">
          {amIReady ? (
            <div className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-6 text-sm font-extrabold text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
              <span>تم تأكيد جاهزيتك! بانتظار البقية...</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundFX.playSuccess();
                triggerHaptic(35);
                onReady();
              }}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 text-base font-extrabold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              <ThumbsUp className="h-5 w-5" />
              <span>فهمت، جاهز! 👍</span>
            </button>
          )}

          {isHost && (
            <button
              type="button"
              onClick={() => {
                soundFX.playReveal();
                onSkip();
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/15 px-6 text-sm font-extrabold text-amber-300 transition-colors hover:bg-amber-500/25"
            >
              <Zap className="h-4 w-4" />
              <span>ابدأ اللعب الآن ⚡</span>
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

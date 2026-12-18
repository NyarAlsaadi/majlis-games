import { Check, Sparkles, Star } from 'lucide-react';
import type { MindReaderClientState, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: MindReaderClientState;
  onStarPick: (pickIndex: number) => void;
  onGuess: (pickIndex: number) => void;
  onNextPhase: () => void;
}

export function MindReaderGame({ room, state, onStarPick, onGuess, onNextPhase }: Props) {
  const isHost = room.hostId === room.myPlayerId;

  if (state.phase === 'reveal' && state.roundResult) {
    const r = state.roundResult;
    return (
      <div className="animate-pop-in mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-400">
            <Sparkles className="h-6 w-6" />
          </div>
          <p className="text-xs font-extrabold text-fuchsia-400">
            اختيار نجم الجولة {state.starAvatar} {state.starName}
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-white">{r.starPickText}</h2>
          <p className="mt-1.5 text-sm font-bold text-slate-300 tabular-nums">
            مكافأة النجم: <strong className="text-amber-300">+{r.starPoints} نقطة</strong>
          </p>
        </div>

        <div className="space-y-2">
          {r.guesses.map((g) => (
            <div
              key={g.playerId}
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
                g.correct
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-slate-800 bg-slate-950/60'
              }`}
            >
              <div className="flex items-center gap-2">
                <span>{g.avatar}</span>
                <span className="font-extrabold text-white">{g.playerName}</span>
                <span className="text-xs text-slate-400">
                  ({state.options[g.pickIndex]})
                </span>
              </div>
              <span
                className={`text-xs font-extrabold tabular-nums ${
                  g.correct ? 'text-emerald-300' : 'text-slate-500'
                }`}
              >
                {g.correct ? `+${g.points} نقطة ✓` : '٠ نقاط'}
              </span>
            </div>
          ))}
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            {room.totalRounds !== null && room.currentRound >= room.totalRounds
              ? 'عرض النتائج النهائية 🏆'
              : 'النجم التالي ➡️'}
          </button>
        )}
      </div>
    );
  }

  const starChoosing = state.phase === 'star_pick';

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
      <div className="rounded-xl bg-slate-950/60 p-5 text-center">
        <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-extrabold text-fuchsia-400">
          <Star className="h-4 w-4 fill-current" />
          <span>
            نجم الجولة ⭐: {state.starAvatar} {state.starName}
          </span>
        </div>
        <h2 className="text-xl font-extrabold leading-snug text-white sm:text-2xl">
          {state.prompt}
        </h2>
      </div>

      {starChoosing && !state.isStar ? (
        <div className="rounded-xl bg-slate-950/60 p-6 text-center text-base font-bold text-slate-300">
          يفكّر <strong className="text-fuchsia-300">{state.starName}</strong> في اختياره بصمت... استعدوا لتخمين عقليته!
        </div>
      ) : !starChoosing && state.isStar ? (
        <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 p-6 text-center">
          <p className="text-base font-extrabold text-fuchsia-200">
            ثبّتّ اختيارك: "{state.options[state.myPickIndex ?? 0]}" ✓
          </p>
          <p className="mt-1 text-sm text-slate-300">
            ينشغل البقية الآن بمحاولة قراءة أفكارك! (+٢٠ نقطة لك عن كل إجابة صحيحة)
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-center text-sm font-bold text-slate-400">
            {starChoosing
              ? 'اختر الخيار الذي يعبر عنك فعلاً بدون تردد:'
              : `ماذا تتوقع أن يختار ${state.starName}؟`}
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {state.options.map((opt, idx) => {
              const selected = state.myPickIndex === idx;
              return (
                <button
                  key={`${idx}_${opt}`}
                  type="button"
                  disabled={state.myPickIndex !== undefined}
                  onClick={() => {
                    if (state.myPickIndex !== undefined) return;
                    soundFX.playSuccess();
                    triggerHaptic(30);
                    if (starChoosing) onStarPick(idx);
                    else onGuess(idx);
                  }}
                  className={`flex min-h-[54px] items-center justify-between gap-2 rounded-xl border p-4 text-right text-sm font-extrabold transition-colors sm:text-base ${
                    selected
                      ? 'border-fuchsia-400 bg-fuchsia-500/20 text-white'
                      : 'border-slate-800 bg-slate-950/70 text-slate-200 hover:border-fuchsia-400/70 disabled:opacity-60'
                  }`}
                >
                  <span>{opt}</span>
                  {selected && <Check className="h-4 w-4 shrink-0 text-fuchsia-300" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

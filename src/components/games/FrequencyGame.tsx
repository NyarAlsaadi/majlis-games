import { useEffect, useState } from 'react';
import { Radio, Send } from 'lucide-react';
import type { FrequencyClientState, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { SecretRoleReveal } from '../SecretRoleReveal';

interface Props {
  room: RoomClientSnapshot;
  state: FrequencyClientState;
  onSubmitClue: (clue: string) => void;
  onSubmitGuess: (val: number) => void;
  onNextPhase: () => void;
}

const DIFFICULTY_LABEL: Record<1 | 2 | 3, string> = {
  1: 'سهل',
  2: 'متوسط',
  3: 'عميق'
};

export function FrequencyGame({
  room,
  state,
  onSubmitClue,
  onSubmitGuess,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [clueInput, setClueInput] = useState('');
  const [sliderVal, setSliderVal] = useState(50);
  const [guessed, setGuessed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setIsSubmitting(false);
    if (state.phase === 'clue') {
      setClueInput('');
      setSliderVal(50);
      setGuessed(false);
    } else if (state.phase === 'guess') {
      setGuessed(typeof state.myGuess === 'number');
    }
  }, [state.phase, room.currentRound, state.myGuess]);

  const renderSpectrumHeader = () => (
    <div className="rounded-2xl bg-slate-950 p-4">
      <div className="flex items-center justify-between gap-2 text-sm font-extrabold sm:text-base">
        <span className="text-sky-400">0% · {state.leftLabel}</span>
        <span className="text-rose-400">{state.rightLabel} · 100%</span>
      </div>
    </div>
  );

  if (state.phase === 'clue') {
    return (
      <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="h-6 w-6 text-violet-400" />
            <h2 className="text-xl font-extrabold text-white">مقياس التردد</h2>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="rounded-lg bg-slate-950 px-2.5 py-1 text-violet-300">
              المستوى: {DIFFICULTY_LABEL[state.difficulty]}
            </span>
            <span className="text-slate-400">المرسل: {state.transmitterName}</span>
          </div>
        </div>

        {renderSpectrumHeader()}

        {state.isTransmitter ? (
          <div className="space-y-4">
            <SecretRoleReveal
              title="الهدف السري المطلوب"
              hideLabel="إخفاء الهدف 👁️"
              showLabel="إظهار الهدف 👁️"
              className="text-center"
            >
              <p className="mt-1 text-4xl font-extrabold text-amber-400 tabular-nums">
                {state.secretTarget}%
              </p>
              <div className="relative mt-4 h-4 w-full rounded-full bg-gradient-to-l from-rose-500 via-amber-400 to-sky-500">
                <div
                  className="absolute top-1/2 h-7 w-2.5 -translate-y-1/2 rounded-full border-2 border-slate-950 bg-white shadow"
                  style={{ left: `calc(${state.secretTarget ?? 50}% - 5px)` }}
                />
              </div>
            </SecretRoleReveal>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = clueInput.trim();
                if (isSubmitting || !trimmed) return;
                setIsSubmitting(true);
                soundFX.playSuccess();
                triggerHaptic(35);
                onSubmitClue(trimmed);
              }}
              className="space-y-3"
            >
              <label htmlFor="freq-clue" className="block text-sm font-bold text-slate-200">
                اكتب تلميحاً (كلمة أو عبارة قصيرة) يصف هذه الدرجة بدقة:
              </label>
              <input
                id="freq-clue"
                type="text"
                enterKeyHint="send"
                maxLength={60}
                value={clueInput}
                onChange={(e) => setClueInput(e.target.value)}
                placeholder="مثال: قهوة فاترة، تصرف شبه متهور..."
                className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-base font-bold text-white focus:border-violet-400 focus:outline-none"
                required
              />
              <button
                type="submit"
                disabled={isSubmitting || !clueInput.trim()}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-violet-500 px-6 text-base font-extrabold text-white hover:bg-violet-400 disabled:opacity-50"
              >
                <Send className="h-5 w-5" />
                <span>{isSubmitting ? 'جاري الإرسال...' : 'إرسال التلميح للمجلس'}</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-950 p-6 text-center">
            <p className="text-base font-bold text-slate-300">
              يقوم <strong className="text-amber-400">{state.transmitterName}</strong> الآن بكتابة تلميح يطابق النسبة السرية...
            </p>
          </div>
        )}
      </div>
    );
  }

  if (state.phase === 'guess') {
    return (
      <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        {renderSpectrumHeader()}

        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-violet-300">
            <span>تلميح {state.transmitterName}</span>
            <span>·</span>
            <span>المستوى: {DIFFICULTY_LABEL[state.difficulty]}</span>
          </div>
          <h2 className="mt-1 text-2xl font-extrabold text-white">&quot;{state.clue}&quot;</h2>
        </div>

        {state.isTransmitter ? (
          <div className="rounded-2xl bg-slate-950 p-5 text-center font-bold text-slate-300">
            ينشغل اللاعبون الآن بضبط مؤشراتهم بناءً على تلميحك...
          </div>
        ) : guessed ? (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-center font-bold text-emerald-300 tabular-nums">
            تم تثبيت توقعك عند {state.myGuess ?? sliderVal}% — بانتظار البقية...
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center">
              <span className="text-4xl font-extrabold text-amber-400 tabular-nums">
                {sliderVal}%
              </span>
            </div>
            <div dir="ltr" className="px-1">
              <input
                type="range"
                min={0}
                max={100}
                value={sliderVal}
                aria-label="نسبة التردد من 0 إلى 100"
                onChange={(e) => setSliderVal(Number(e.target.value))}
                className="majlis-slider w-full rounded-full bg-gradient-to-r from-sky-500 via-amber-400 to-rose-500"
              />
              <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-slate-400 tabular-nums">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-slate-400">
                <span className="text-sky-400">← نحو {state.leftLabel}</span>
                <span className="text-rose-400">نحو {state.rightLabel} →</span>
              </div>
            </div>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                if (isSubmitting) return;
                setIsSubmitting(true);
                soundFX.playSuccess();
                triggerHaptic(35);
                setGuessed(true);
                onSubmitGuess(sliderVal);
              }}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              تثبيت المؤشر ({sliderVal}%)
            </button>
          </div>
        )}
      </div>
    );
  }

  if (state.phase === 'reveal' && state.roundResult) {
    const r = state.roundResult;
    return (
      <div className="animate-pop-in space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        {renderSpectrumHeader()}

        <div className="rounded-2xl bg-slate-950 p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-300">الهدف السري:</span>
            <span className="text-2xl font-extrabold text-amber-400 tabular-nums">
              {r.secretTarget}%
            </span>
          </div>

          <div dir="ltr" className="relative h-8 w-full rounded-full bg-gradient-to-r from-sky-500/60 via-amber-400/60 to-rose-500/60">
            <div
              className="absolute top-0 h-8 w-2 rounded-full bg-white shadow-lg"
              style={{ left: `calc(${r.secretTarget}% - 4px)` }}
              title={`الهدف ${r.secretTarget}%`}
            />
            {r.guesses.map((g) => (
              <div
                key={g.playerId}
                className="absolute -top-1 flex flex-col items-center"
                style={{ left: `calc(${g.value}% - 10px)` }}
                title={`${g.playerName}: ${g.value}%`}
              >
                <span className="text-sm leading-none">{g.avatar}</span>
                <span className="mt-1 h-4 w-1 rounded-full bg-slate-950" />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-xl bg-violet-500/15 px-4 py-2.5 text-sm font-bold text-violet-200">
            <span>المرسل: {state.transmitterName}</span>
            <span className="tabular-nums">+{r.transmitterPoints} نقطة</span>
          </div>
          {r.guesses.map((g) => (
            <div
              key={g.playerId}
              className="flex items-center justify-between rounded-xl bg-slate-950 px-4 py-2.5 text-sm"
            >
              <span className="flex items-center gap-2 font-bold text-white">
                <span>
                  {g.avatar} {g.playerName}
                </span>
              </span>
              <span className="text-slate-300 tabular-nums">
                {g.value}% · <strong className="text-amber-400">+{g.points} نقطة</strong>
              </span>
            </div>
          ))}
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            {room.currentRound >= room.totalRounds
              ? 'عرض النتائج النهائية 🏆'
              : 'الجولة التالية ➡️'}
          </button>
        )}
      </div>
    );
  }

  return null;
}

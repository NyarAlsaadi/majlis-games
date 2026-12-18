import { useEffect, useState } from 'react';
import { CheckCircle2, Laugh, Lock, PenLine, Sparkles, Unlock } from 'lucide-react';
import type { ConvincingLieClientState, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: ConvincingLieClientState;
  onSubmitLie: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onVote: (choiceId: string) => void;
  onFunnyVote: (choiceId: string) => void;
  onNextPhase: () => void;
}

export function ConvincingLieGame({
  room,
  state,
  onSubmitLie,
  onVote,
  onFunnyVote,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hideMyLie, setHideMyLie] = useState(false);

  useEffect(() => {
    setSubmitting(false);
    setErr(null);
    setHideMyLie(false);
    if (state.phase === 'bluff' && !state.myLie) {
      setText('');
    }
  }, [state.phase, room.currentRound, state.myVoteChoiceId]);

  const handleBluff = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (submitting || !trimmed) return;
    setErr(null);
    setSubmitting(true);
    const res = await onSubmitLie(trimmed);
    setSubmitting(false);
    if (!res.ok) {
      setErr(res.error || 'حاول كتابة كذبة أخرى');
      soundFX.playAlert();
    } else {
      soundFX.playSuccess();
      triggerHaptic(35);
    }
  };

  if (state.phase === 'bluff') {
    const alreadySubmitted = Boolean(state.myLie);
    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="rounded-xl bg-slate-950/60 p-5">
          <span className="text-xs font-bold text-emerald-400">{state.category}</span>
          <h2 className="mt-2 text-xl font-extrabold leading-relaxed text-white sm:text-2xl">
            {state.prompt}
          </h2>
        </div>

        {alreadySubmitted ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-sm font-bold text-emerald-300 sm:text-base">
            <span>
              {hideMyLie
                ? '🔒 تم إرسال كذبتك وإخفاؤها عن المحيطين — بانتظار البقية...'
                : `تم إرسال كذبتك: "${state.myLie}" — بانتظار البقية...`}
            </span>
            <button
              type="button"
              onClick={() => setHideMyLie((prev) => !prev)}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-slate-950/70 px-3 text-xs font-extrabold text-emerald-200 hover:border-amber-400"
            >
              {hideMyLie ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>{hideMyLie ? 'إظهار كذبتي' : '🔒 إخفاء'}</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleBluff} className="space-y-4">
            <label htmlFor="lie-input" className="block text-sm font-bold text-slate-200 sm:text-base">
              اكتب كذبة ذكية تكمل الفراغ وتقنع الجميع:
            </label>
            <input
              id="lie-input"
              type="text"
              enterKeyHint="send"
              maxLength={80}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (err) setErr(null);
              }}
              placeholder="اكتب إجابة مخادعة..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-base font-bold text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              required
            />
            {err && (
              <div role="alert" className="rounded-xl border border-amber-500/50 bg-amber-500/15 px-4 py-3 text-sm font-bold text-amber-200">
                {err}
              </div>
            )}
            <button
              type="submit"
              disabled={submitting || !text.trim()}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-6 py-3.5 text-base font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <PenLine className="h-5 w-5" />
              <span>{submitting ? 'جاري الإرسال...' : 'إرسال الكذبة'}</span>
            </button>
          </form>
        )}
      </div>
    );
  }

  if (state.phase === 'vote') {
    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="rounded-xl bg-slate-950/60 p-4">
          <p className="text-xs font-bold text-emerald-400">ابحث عن الإجابة الصحيحة</p>
          <h2 className="mt-1 text-lg font-extrabold text-white sm:text-xl">{state.prompt}</h2>
        </div>

        <div className="space-y-2.5">
          {(state.choices ?? []).map((choice) => {
            const selected = state.myVoteChoiceId === choice.id;
            return (
              <button
                key={choice.id}
                type="button"
                disabled={choice.isMine || submitting || selected}
                onClick={() => {
                  if (choice.isMine || submitting || selected) return;
                  setSubmitting(true);
                  soundFX.playTick();
                  triggerHaptic(35);
                  onVote(choice.id);
                }}
                className={`flex min-h-[52px] w-full items-center justify-between rounded-xl border px-4 py-3 text-right text-base font-bold transition-colors ${
                  choice.isMine
                    ? 'cursor-not-allowed border-slate-800 bg-slate-950/50 text-slate-500'
                    : selected
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : 'border-slate-800 bg-slate-950/70 text-slate-100 hover:border-emerald-400/50'
                }`}
              >
                <span>{choice.text}</span>
                {choice.isMine && <span className="text-xs text-slate-500">(كذبتك)</span>}
                {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    return (
      <div className="animate-pop-in mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="text-center">
          <Sparkles className="mx-auto mb-2 h-7 w-7 text-emerald-400" />
          <h2 className="text-2xl font-extrabold text-white">كشف الأكاذيب والحقيقة</h2>
          <p className="mt-1 text-sm font-bold text-amber-300">
            صوّت لأكثر كذبة ذكية لتمنح صاحبها +١٥ نقطة بونص 🤣
          </p>
        </div>

        <div className="space-y-3">
          {state.roundResult.entries.map((e) => {
            const votedFunny = state.myFunnyChoiceId === e.id;
            const canReactFunny = !e.isTruth && !e.isMine;

            return (
              <div
                key={e.id}
                className={`animate-pop-in rounded-xl border p-4 ${
                  e.isTruth
                    ? 'border-emerald-400 bg-emerald-500/15'
                    : e.isFunniest
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base font-extrabold text-white">{e.text}</span>
                  <span
                    className={`text-xs font-extrabold ${
                      e.isTruth ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {e.isFunniest ? 'أذكى كذبة 🤣 (+١٥) · ' : ''}
                    {e.isTruth ? 'الحقيقة ✓' : `كذبة ${e.authorName ?? ''}`}
                  </span>
                </div>

                {e.voterNames.length > 0 && (
                  <p className="mt-2 text-xs text-slate-300 sm:text-sm">
                    صدّقها: {e.voterNames.join('، ')}
                  </p>
                )}

                {canReactFunny && (
                  <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5">
                    <span className="text-xs font-bold text-slate-400 tabular-nums">
                      أصوات أذكى كذبة: {e.funnyVotes}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playTick();
                        triggerHaptic(25);
                        onFunnyVote(e.id);
                      }}
                      className={`flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                        votedFunny
                          ? 'border-amber-400 bg-amber-500 text-slate-950'
                          : 'border-slate-700 bg-slate-900 text-amber-300 hover:border-amber-400'
                      }`}
                    >
                      <Laugh className="h-3.5 w-3.5" />
                      <span>{votedFunny ? 'أذكى كذبة 🤣 ✓' : 'أذكى كذبة 🤣'}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="mt-2 flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            {room.totalRounds !== null && room.currentRound >= room.totalRounds
              ? 'عرض النتائج النهائية 🏆'
              : 'الجولة التالية ➡️'}
          </button>
        )}
      </div>
    );
  }

  return null;
}

import { useEffect, useState } from 'react';
import { HelpCircle, Send, ShieldAlert } from 'lucide-react';
import type { NoseyClientState, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { parseNormalizedNumber } from '../../utils/digits';
import { SecretRoleReveal } from '../SecretRoleReveal';

interface Props {
  room: RoomClientSnapshot;
  state: NoseyClientState;
  onSubmitNumber: (val: number) => void;
  onVote: (targetId: string) => void;
  onTurnaroundGuess: (questionText: string) => void;
}

export function NoseyGame({
  room,
  state,
  onSubmitNumber,
  onVote,
  onTurnaroundGuess
}: Props) {
  const [valInput, setValInput] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [numError, setNumError] = useState<string | null>(null);

  useEffect(() => {
    setIsSubmitting(false);
    setNumError(null);
    if (state.phase === 'input') {
      setSubmitted(Boolean(room.players.find((p) => p.id === room.myPlayerId)?.hasSubmitted));
      setValInput('');
    }
  }, [state.phase, room.currentRound]);

  if (state.phase === 'input') {
    const parsedPreview = parseNormalizedNumber(valInput);

    const handleSend = (e: React.FormEvent) => {
      e.preventDefault();
      if (isSubmitting || submitted) return;
      const num = parseNormalizedNumber(valInput);
      if (num === null) {
        setNumError('الرجاء إدخال رقم صحيح (بالعربية أو الإنجليزية)');
        soundFX.playAlert();
        return;
      }
      setNumError(null);
      setIsSubmitting(true);
      soundFX.playSuccess();
      triggerHaptic(35);
      setSubmitted(true);
      onSubmitNumber(num);
    };

    return (
      <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <SecretRoleReveal
          title="سؤالك السري"
          hideLabel="إخفاء الدور 👁️"
          showLabel="إظهار الدور 👁️"
          className="text-center"
        >
          <h2 className="mt-1 text-2xl font-extrabold leading-snug text-white">
            {state.myQuestion}
          </h2>
        </SecretRoleReveal>

        {submitted ? (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-center font-bold text-emerald-300">
            تم إرسال رقمك! بانتظار باقي اللاعبين...
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-4">
            <label htmlFor="nosey-number" className="block text-sm font-bold text-slate-200">
              أدخل إجابتك بالرقم فقط:
            </label>
            <input
              id="nosey-number"
              type="text"
              inputMode="numeric"
              enterKeyHint="done"
              value={valInput}
              onChange={(e) => {
                const filtered = e.target.value.replace(/[^0-9٠-٩۰-۹.,٫-]/g, '');
                setValInput(filtered);
                if (numError) setNumError(null);
              }}
              placeholder="اكتب الرقم..."
              dir="ltr"
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-center text-3xl font-extrabold text-amber-400 placeholder:text-base placeholder:font-semibold placeholder:text-slate-600 focus:border-amber-400 focus:outline-none tabular-nums"
              required
            />
            {numError && (
              <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-center text-xs font-bold text-rose-200">
                {numError}
              </div>
            )}
            <button
              type="submit"
              disabled={isSubmitting || parsedPreview === null}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              <Send className="h-5 w-5" />
              <span>تثبيت الإجابة</span>
            </button>
          </form>
        )}
      </div>
    );
  }

  if (state.phase === 'interrogate' || state.phase === 'vote') {
    return (
      <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="rounded-2xl bg-slate-950 p-5 text-center">
          <p className="text-xs font-bold text-amber-400">السؤال الحقيقي</p>
          <h2 className="mt-1.5 text-xl font-extrabold text-white sm:text-2xl">
            {state.realQuestion}
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(state.submissions ?? []).map((sub) => {
            const canVote =
              state.phase === 'vote' && !state.isNosey && sub.playerId !== room.myPlayerId;
            const votedForThis = state.myVoteTargetId === sub.playerId;

            if (canVote) {
              return (
                <button
                  key={sub.playerId}
                  type="button"
                  disabled={isSubmitting || votedForThis}
                  onClick={() => {
                    if (isSubmitting || votedForThis) return;
                    setIsSubmitting(true);
                    soundFX.playTick();
                    triggerHaptic(35);
                    onVote(sub.playerId);
                  }}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 text-right transition-colors disabled:cursor-default ${
                    votedForThis
                      ? 'border-rose-400 bg-rose-500/20'
                      : 'border-slate-800 bg-slate-950 hover:border-amber-400/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{sub.avatar}</span>
                    <span className="font-bold text-white">{sub.playerName}</span>
                  </div>
                  <span className="text-2xl font-extrabold text-amber-400 tabular-nums">
                    {sub.value}
                  </span>
                </button>
              );
            }

            return (
              <div
                key={sub.playerId}
                className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">{sub.avatar}</span>
                  <span className="font-bold text-white">{sub.playerName}</span>
                </div>
                <span className="text-2xl font-extrabold text-amber-400 tabular-nums">
                  {sub.value}
                </span>
              </div>
            );
          })}
        </div>

        {state.phase === 'vote' && state.isNosey && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/15 p-4 text-center text-sm font-bold text-amber-200">
            أنت الملقوف! حاول إقناعهم أن رقمك منطقي وأنت صامت الآن أثناء تصويتهم.
          </div>
        )}
      </div>
    );
  }

  if (state.phase === 'turnaround') {
    return (
      <div className="space-y-5 rounded-3xl border border-rose-500/50 bg-slate-900 p-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-extrabold text-white">انكشف الملقوف! فرصة سرقة النقاط</h2>
        </div>

        {state.isNosey && state.turnaroundOptions ? (
          <div className="space-y-3">
            <p className="text-center text-sm font-bold text-amber-300">
              خمّن ما كان السؤال الحقيقي لبقية اللاعبين واسرق نصف نقاط الجولة!
            </p>
            {state.turnaroundOptions.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  if (isSubmitting) return;
                  setIsSubmitting(true);
                  soundFX.playAlert();
                  triggerHaptic(35);
                  onTurnaroundGuess(opt);
                }}
                className="flex min-h-[54px] w-full items-center justify-between rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-right font-bold text-white hover:border-amber-400 hover:bg-slate-800 disabled:opacity-50"
              >
                <span>{opt}</span>
                <HelpCircle className="h-5 w-5 shrink-0 text-amber-400" />
              </button>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl bg-slate-950 p-5 text-center text-sm font-bold text-slate-300">
            الملقوف يحاول الآن تخمين سؤالكم الحقيقي خلال ١٠ ثوانٍ...
          </p>
        )}
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    return (
      <div className="animate-pop-in space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="text-center">
          <p className="text-xs font-bold text-amber-400">الملقوف كان</p>
          <h2 className="mt-1 text-3xl font-extrabold text-white">{r.noseyName}</h2>
          <p className="mt-2 text-sm font-bold text-slate-300">
            {r.wasCaught
              ? r.guessedRealQuestion
                ? 'تم كشفه لكنه خمن السؤال الحقيقي وسرق نصف النقاط!'
                : 'تم كشفه بنجاح وفشل في تخمين السؤال!'
              : 'نجا الملقوف ولم يكشفه أحد (+٢٠٠ نقطة)!'}
          </p>
        </div>

        <div className="space-y-2 rounded-2xl bg-slate-950 p-4 text-sm">
          <p className="text-slate-300">
            <strong className="text-emerald-400">السؤال الحقيقي:</strong> {r.realQuestion}
          </p>
          <p className="text-slate-300">
            <strong className="text-rose-400">سؤال الملقوف:</strong> {r.decoyQuestion}
          </p>
        </div>
      </div>
    );
  }

  return null;
}

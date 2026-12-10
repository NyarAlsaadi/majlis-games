import { useEffect, useState } from 'react';
import { Check, Search, Send } from 'lucide-react';
import type { NoseyClientState, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { parseNormalizedNumber } from '../../utils/digits';
import { SecretRoleReveal } from '../SecretRoleReveal';

interface Props {
  room: RoomClientSnapshot;
  state: NoseyClientState;
  onSubmitNumber: (val: number) => void;
  onVote: (targetIds: string[]) => void;
  onNextPhase: () => void;
}

export function NoseyGame({ room, state, onSubmitNumber, onVote, onNextPhase }: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [valInput, setValInput] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [numError, setNumError] = useState<string | null>(null);

  useEffect(() => {
    setIsSubmitting(false);
    setNumError(null);
    if (state.phase === 'input') {
      setSubmitted(Boolean(room.players.find((p) => p.id === room.myPlayerId)?.hasSubmitted));
      setValInput('');
      setSelectedIds([]);
    } else if (state.phase === 'vote') {
      setSelectedIds(state.myVoteTargetIds ?? []);
    }
  }, [state.phase, room.currentRound, state.myVoteTargetIds]);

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
          {state.isNosey && state.fellowNoseyNames && state.fellowNoseyNames.length > 0 && (
            <p className="mt-3 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-bold text-amber-300">
              شركاؤك في السؤال المختلف: {state.fellowNoseyNames.join('، ')}
            </p>
          )}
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
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-center text-xs font-bold text-rose-200"
              >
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
    const requiredVotes = Math.max(1, state.outsiderCount);
    const hasVoted = Boolean(state.myVoteTargetIds && state.myVoteTargetIds.length === requiredVotes);

    const toggleSuspect = (playerId: string) => {
      if (hasVoted || isSubmitting) return;
      soundFX.playTick();
      triggerHaptic(20);
      setSelectedIds((prev) => {
        if (prev.includes(playerId)) {
          return prev.filter((id) => id !== playerId);
        }
        if (requiredVotes === 1) {
          return [playerId];
        }
        if (prev.length >= requiredVotes) {
          return prev;
        }
        return [...prev, playerId];
      });
    };

    const confirmVote = () => {
      if (hasVoted || isSubmitting || selectedIds.length !== requiredVotes) return;
      setIsSubmitting(true);
      soundFX.playSuccess();
      triggerHaptic(35);
      onVote(selectedIds);
    };

    return (
      <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="rounded-2xl bg-slate-950 p-5 text-center">
          <div className="mb-1.5 flex items-center justify-center gap-2 text-xs font-bold text-amber-400">
            <span>السؤال الحقيقي</span>
            <span>·</span>
            <span className="tabular-nums">عدد الملاقيف: {requiredVotes}</span>
          </div>
          <h2 className="text-xl font-extrabold text-white sm:text-2xl">{state.realQuestion}</h2>
        </div>

        {/* Investigator Indicator (Average & Median) */}
        {state.stats && (
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
              <Search className="h-4 w-4" />
              <span>مؤشر المحققين 🔍</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-center sm:grid-cols-4">
              <div className="rounded-xl bg-slate-900 px-3 py-2">
                <p className="text-[11px] font-bold text-slate-400">المتوسط</p>
                <p className="text-lg font-extrabold text-amber-300 tabular-nums">{state.stats.average}</p>
              </div>
              <div className="rounded-xl bg-slate-900 px-3 py-2">
                <p className="text-[11px] font-bold text-slate-400">الوسيط</p>
                <p className="text-lg font-extrabold text-sky-300 tabular-nums">{state.stats.median}</p>
              </div>
              <div className="rounded-xl bg-slate-900 px-3 py-2">
                <p className="text-[11px] font-bold text-slate-400">أقل رقم</p>
                <p className="text-base font-extrabold text-slate-200 tabular-nums">{state.stats.min}</p>
              </div>
              <div className="rounded-xl bg-slate-900 px-3 py-2">
                <p className="text-[11px] font-bold text-slate-400">أعلى رقم</p>
                <p className="text-base font-extrabold text-slate-200 tabular-nums">{state.stats.max}</p>
              </div>
            </div>
          </div>
        )}

        {state.phase === 'vote' && !state.isNosey && (
          <div className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-center text-xs font-extrabold text-amber-300 tabular-nums">
            {hasVoted
              ? 'تم تثبيت تصويتك ✓ بانتظار باقي المحققين...'
              : requiredVotes > 1
                ? `يوجد ${requiredVotes} ملاقيف في هذه الجولة — اختر ${requiredVotes} مشتبهين (${selectedIds.length} / ${requiredVotes})`
                : `اختر المشتبه به (${selectedIds.length} / 1)`}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {(state.submissions ?? []).map((sub) => {
            const canVote =
              state.phase === 'vote' && !state.isNosey && sub.playerId !== room.myPlayerId;
            const isPicked = selectedIds.includes(sub.playerId);

            if (canVote) {
              return (
                <button
                  key={sub.playerId}
                  type="button"
                  disabled={hasVoted || isSubmitting}
                  onClick={() => toggleSuspect(sub.playerId)}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 text-right transition-colors disabled:cursor-default ${
                    isPicked
                      ? 'border-amber-400 bg-amber-500/20'
                      : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{sub.avatar}</span>
                    <span className="font-bold text-white">{sub.playerName}</span>
                    {isPicked && <Check className="h-4 w-4 text-amber-400" />}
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

        {state.phase === 'vote' && !state.isNosey && !hasVoted && (
          <button
            type="button"
            disabled={isSubmitting || selectedIds.length !== requiredVotes}
            onClick={confirmVote}
            className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
          >
            <Check className="h-5 w-5" />
            <span>تأكيد التصويت ✅</span>
          </button>
        )}

        {state.phase === 'vote' && state.isNosey && (
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-center text-sm font-bold text-slate-300">
            حافظ على هدوئك! باقي اللاعبين يصوّتون الآن لتحديد أصحاب السؤال المختلف.
          </div>
        )}

        {state.phase === 'interrogate' && isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-emerald-500 px-6 text-base font-extrabold text-slate-950 transition-colors hover:bg-emerald-400"
          >
            إنهاء النقاش والانتقال للتصويت 🗳️
          </button>
        )}
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    const allCaught = r.caughtOutsiderIds.length === r.outsiderIds.length;
    const noneCaught = r.caughtOutsiderIds.length === 0;

    return (
      <div className="animate-pop-in space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="text-center">
          <p className="text-xs font-bold text-amber-400">
            {r.outsiderNames.length > 1 ? 'الملاقيف كانوا' : 'الملقوف كان'}
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
            {r.outsiderNames.join(' · ')}
          </h2>
          <p className="mt-2 text-sm font-bold text-slate-300">
            {allCaught
              ? 'كشف المحققون جميع الملاقيف بنجاح بالاستنتاج!'
              : noneCaught
                ? r.escapedByTie
                  ? 'تعادلت الأصوات وهرب الملاقيف بنقاط النجاة (+٧٥)!'
                  : 'أفلت الملاقيف من الكشف (+٧٥ نقطة)!'
                : `انكشف ${r.caughtOutsiderIds.length} وهرب ${r.escapedOutsiderIds.length} (+٧٥ لمن أفلت)!`}
          </p>
        </div>

        <div className="space-y-2 rounded-2xl bg-slate-950 p-4 text-sm">
          <p className="text-slate-300">
            <strong className="text-emerald-400">السؤال الحقيقي:</strong> {r.realQuestion}
          </p>
          <p className="text-slate-300">
            <strong className="text-rose-400">سؤال الملاقيف:</strong> {r.decoyQuestion}
          </p>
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

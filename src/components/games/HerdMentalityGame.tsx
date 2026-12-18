import { useEffect, useState } from 'react';
import { Check, Combine, Send, Trophy, Users } from 'lucide-react';
import type { HerdMentalityClientState, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: HerdMentalityClientState;
  onSubmitAnswer: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onMergeGroups: (sourceClusterId: string, targetClusterId: string) => void;
  onConfirmResults: () => void;
  onNextPhase: () => void;
}

export function HerdMentalityGame({
  room,
  state,
  onSubmitAnswer,
  onMergeGroups,
  onConfirmResults,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [answer, setAnswer] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);

  useEffect(() => {
    setAnswer('');
    setErrorMsg(null);
    setSubmitting(false);
    setMergeSourceId(null);
  }, [state.phase, room.currentRound]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || state.myAnswer !== undefined) return;
    const trimmed = answer.trim();
    if (!trimmed) {
      setErrorMsg('اكتب إجابتك أولاً');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const res = await onSubmitAnswer(trimmed);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'تعذر الإرسال');
      soundFX.playAlert();
    } else {
      soundFX.playSuccess();
      triggerHaptic(30);
    }
  };

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    const myEarned = r.pointsEarned[room.myPlayerId] ?? 0;

    return (
      <div className="animate-pop-in mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-lime-500/15 text-lime-400">
            <Trophy className="h-6 w-6" />
          </div>
          <p className="text-xs font-extrabold text-lime-400">{state.category}</p>
          <h2 className="mt-1 text-2xl font-extrabold text-white">
            {r.awardedPointsEach > 0
              ? r.isTieTop
                ? `تعادل على القمة! (+${r.awardedPointsEach} لكل طرف)`
                : `الأغلبية الفائزة (+${r.awardedPointsEach} نقطة!)`
              : 'تشتت المجلس! لا توجد مجموعة أغلبية بهذه الجولة'}
          </h2>
          <p className="mt-1.5 text-sm font-bold text-slate-300 tabular-nums">
            رصيدك بهذه الجولة: <strong className="text-amber-300">+{myEarned}</strong>
          </p>
        </div>

        <div className="space-y-3">
          {r.clusters.map((cluster) => (
            <div
              key={cluster.clusterId}
              className={`rounded-xl border p-4 ${
                cluster.isTopGroup
                  ? 'border-lime-500/50 bg-lime-500/10'
                  : 'border-slate-800 bg-slate-950/60'
              }`}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-base font-extrabold text-white">
                  {cluster.canonicalText}
                </span>
                <span
                  className={`text-xs font-extrabold tabular-nums ${
                    cluster.isTopGroup ? 'text-lime-300' : 'text-slate-400'
                  }`}
                >
                  {cluster.count} {cluster.count === 2 ? 'لاعبان' : 'لاعبين'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cluster.members.map((m) => (
                  <span
                    key={m.playerId}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900/90 px-2.5 py-1 text-xs font-bold text-slate-200"
                  >
                    <span>{m.avatar}</span>
                    <span>{m.playerName}</span>
                    {m.rawText !== cluster.canonicalText && (
                      <span className="text-slate-400">({m.rawText})</span>
                    )}
                  </span>
                ))}
              </div>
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
              : 'الجولة التالية ➡️'}
          </button>
        )}
      </div>
    );
  }

  if (state.phase === 'cluster_review') {
    const clusters = state.clusters ?? [];
    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-lime-500/15 text-lime-400">
            <Users className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-extrabold text-white">مراجعة تجميع الإجابات</h2>
          <p className="mt-1 text-sm text-slate-400">
            {isHost
              ? 'يمكنك دمج أي مجموعتين تعبران عن نفس الفكرة بالنقر على الأولى ثم الثانية، ثم اعتماد النتيجة.'
              : 'يراجع المضيف الإجابات المتقاربة قبل اعتماد نقاط الأغلبية...'}
          </p>
        </div>

        <div className="space-y-2.5">
          {clusters.map((cluster) => {
            const isSelected = mergeSourceId === cluster.clusterId;
            return (
              <div
                key={cluster.clusterId}
                className={`rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500/15'
                    : cluster.isTopGroup
                      ? 'border-lime-500/40 bg-slate-950/60'
                      : 'border-slate-800 bg-slate-950/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-base font-extrabold text-white">{cluster.canonicalText}</p>
                    <p className="text-xs font-bold text-slate-400 tabular-nums">
                      عدد المتفقين: {cluster.count}
                    </p>
                  </div>

                  {isHost && clusters.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!mergeSourceId) {
                          setMergeSourceId(cluster.clusterId);
                        } else if (mergeSourceId === cluster.clusterId) {
                          setMergeSourceId(null);
                        } else {
                          soundFX.playTick();
                          onMergeGroups(mergeSourceId, cluster.clusterId);
                          setMergeSourceId(null);
                        }
                      }}
                      className={`flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                        isSelected
                          ? 'border-amber-400 bg-amber-500 text-slate-950'
                          : mergeSourceId
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                            : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400'
                      }`}
                    >
                      <Combine className="h-3.5 w-3.5" />
                      <span>
                        {isSelected
                          ? 'اخترت هذه للدمج (إلغاء)'
                          : mergeSourceId
                            ? 'ادمج داخل هذه المجموعة ✓'
                            : 'دمج مع مجموعة أخرى'}
                      </span>
                    </button>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {cluster.members.map((m) => (
                    <span
                      key={m.playerId}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900/90 px-2.5 py-1 text-xs font-bold text-slate-200"
                    >
                      <span>{m.avatar}</span>
                      <span>{m.playerName}:</span>
                      <span className="text-amber-300">{m.rawText}</span>
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onConfirmResults}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-lime-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-lime-400"
          >
            <Check className="h-5 w-5" />
            <span>اعتماد النقاط وإعلان النتيجة</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
      <div className="rounded-xl bg-slate-950/60 p-5 text-center">
        <p className="text-xs font-extrabold text-lime-400">{state.category}</p>
        <h2 className="mt-1.5 text-2xl font-extrabold leading-snug text-white">
          {state.prompt}
        </h2>
      </div>

      {state.myAnswer !== undefined ? (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-5 text-center">
          <p className="text-base font-extrabold text-emerald-300">
            تم تثبيت إجابتك: "{state.myAnswer}" ✓
          </p>
          <p className="mt-1 text-sm text-slate-300">بانتظار بقية لاعبي المجلس...</p>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <label htmlFor="herd-answer-input" className="block text-sm font-bold text-slate-300">
            اكتب الجواب الذي تتوقع أن يكتبه معظم المجلس:
          </label>
          <input
            id="herd-answer-input"
            type="text"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="اكتب إجابتك القصيرة هنا..."
            maxLength={60}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-base font-bold text-white placeholder:text-slate-500 focus:border-lime-400 focus:outline-none"
          />
          {errorMsg && (
            <p role="alert" className="text-sm font-bold text-rose-300">
              {errorMsg}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting || !answer.trim()}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-lime-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-lime-400 disabled:opacity-50"
          >
            <Send className="h-5 w-5" />
            <span>إرسال الإجابة</span>
          </button>
        </form>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Gavel, Scale, Star, Zap } from 'lucide-react';
import type { AlHadhbCourtClientState, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: AlHadhbCourtClientState;
  onThrowEvidence: (cardId: string) => void;
  onJudgeVerdict: (verdict: 'guilty' | 'innocent') => void;
  onRateStar: (targetId: string, stars: number) => void;
}

export function AlHadhbCourtGame({
  room,
  state,
  onThrowEvidence,
  onJudgeVerdict,
  onRateStar
}: Props) {
  const otherPlayers = room.players.filter((p) => p.id !== room.myPlayerId);
  const [selectedStarTarget, setSelectedStarTarget] = useState<string>(otherPlayers[0]?.id ?? '');
  const [stars, setStars] = useState<number>(5);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!otherPlayers.some((p) => p.id === selectedStarTarget)) {
      setSelectedStarTarget(otherPlayers[0]?.id ?? '');
    }
  }, [otherPlayers, selectedStarTarget]);

  useEffect(() => {
    setIsSubmitting(false);
    if (state.phase === 'indictment') {
      setStars(5);
    }
  }, [state.phase, room.currentRound, state.verdict, state.myRatingTargetId]);

  const roleArabic =
    state.myRole === 'judge'
      ? 'القاضي ⚖️'
      : state.myRole === 'plaintiff'
        ? 'المدعي 🗣️'
        : state.myRole === 'defendant'
          ? 'المدعى عليه 🛡️'
          : 'محامي / شاهد ⚡';

  return (
    <div className="space-y-5">
      {/* Court Roles & Case Indictment */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Scale className="h-6 w-6 text-teal-400" />
            <h2 className="text-xl font-extrabold text-white">محكمة الهضب</h2>
          </div>
          <span className="text-sm font-extrabold text-amber-400">دورك: {roleArabic}</span>
        </div>

        <div className="mb-4 flex flex-wrap gap-3 text-xs font-bold text-slate-300">
          <span>القاضي: <strong className="text-white">{state.judgeName}</strong></span>
          <span>·</span>
          <span>المدعي: <strong className="text-emerald-400">{state.plaintiffName}</strong></span>
          <span>·</span>
          <span>المدعى عليه: <strong className="text-rose-400">{state.defendantName}</strong></span>
        </div>

        <div className="space-y-3 rounded-2xl bg-slate-950 p-5">
          <div>
            <p className="text-xs font-bold text-teal-400">لائحة الاتهام</p>
            <p className="mt-1 text-base font-extrabold leading-relaxed text-white sm:text-lg">
              {state.chargeText}
            </p>
          </div>
          <div className="border-t border-slate-800 pt-3">
            <p className="text-xs font-bold text-amber-400">التعويض المطلوب</p>
            <p className="mt-1 text-sm font-bold text-slate-200">{state.compensationText}</p>
          </div>
        </div>
      </div>

      {/* Surprise Evidence Cards for Lawyers & Witnesses */}
      {(state.phase === 'pleading' || state.phase === 'evidence') &&
        state.myEvidenceCards.length > 0 && (
          <div className="rounded-3xl border border-amber-500/40 bg-slate-900 p-5">
            <h3 className="mb-3 text-base font-extrabold text-amber-300">
              أوراق الأدلة المفاجئة الخاصة بك
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {state.myEvidenceCards.map((card) => (
                <div
                  key={card.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950 p-4"
                >
                  <p className="text-sm font-bold leading-relaxed text-slate-100">{card.text}</p>
                  <button
                    type="button"
                    disabled={card.thrown}
                    onClick={() => {
                      if (card.thrown) return;
                      soundFX.playGavel();
                      triggerHaptic(35);
                      onThrowEvidence(card.id);
                    }}
                    className={`mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold ${
                      card.thrown
                        ? 'bg-slate-800 text-slate-500'
                        : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    }`}
                  >
                    <Zap className="h-4 w-4" />
                    <span>{card.thrown ? 'تم رمي الدليل ✓' : 'ارمِ الدليل ⚡'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Live Broadcasted Evidence Bombs */}
      {state.thrownEvidence.length > 0 && (
        <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="mb-3 text-sm font-extrabold text-rose-400">
            أدلة مفاجئة طُرحت في القاعة!
          </h3>
          <div className="space-y-2.5">
            {state.thrownEvidence.map((bomb) => (
              <div
                key={bomb.id}
                className="animate-pop-in rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm font-bold text-white"
              >
                <span className="text-xs font-extrabold text-amber-300">
                  [{bomb.authorName}]:{' '}
                </span>
                {bomb.text}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Verdict & Star Rating */}
      {state.phase === 'verdict' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Judge Verdict Box */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-3 flex items-center gap-2">
              <Gavel className="h-5 w-5 text-amber-400" />
              <h3 className="text-base font-extrabold text-white">حكم القاضي</h3>
            </div>
            {state.myRole === 'judge' ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isSubmitting || state.verdict === 'guilty'}
                  onClick={() => {
                    if (isSubmitting || state.verdict === 'guilty') return;
                    setIsSubmitting(true);
                    soundFX.playGavel();
                    triggerHaptic(35);
                    onJudgeVerdict('guilty');
                  }}
                  className={`min-h-[56px] rounded-2xl border text-base font-extrabold disabled:cursor-default ${
                    state.verdict === 'guilty'
                      ? 'border-rose-400 bg-rose-500 text-white'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                  }`}
                >
                  مذنب 🔨
                </button>
                <button
                  type="button"
                  disabled={isSubmitting || state.verdict === 'innocent'}
                  onClick={() => {
                    if (isSubmitting || state.verdict === 'innocent') return;
                    setIsSubmitting(true);
                    soundFX.playGavel();
                    triggerHaptic(35);
                    onJudgeVerdict('innocent');
                  }}
                  className={`min-h-[56px] rounded-2xl border text-base font-extrabold disabled:cursor-default ${
                    state.verdict === 'innocent'
                      ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  }`}
                >
                  براءة ⚖️
                </button>
              </div>
            ) : (
              <p className="rounded-2xl bg-slate-950 p-4 text-center text-sm font-bold text-slate-300">
                {state.verdict
                  ? `أصدر القاضي حكمه: ${state.verdict === 'guilty' ? 'مذنب 🔨' : 'براءة ⚖️'}`
                  : `ينظر القاضي ${state.judgeName} الآن في إصدار الحكم النهائي...`}
              </p>
            )}
          </div>

          {/* Star Rating for Best Actor */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-3 flex items-center gap-2">
              <Star className="h-5 w-5 text-amber-400" />
              <h3 className="text-base font-extrabold text-white">تقييم أظرف/أفضل ممثل</h3>
            </div>

            {state.myRatingTargetId ? (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-center text-sm font-bold text-emerald-300 tabular-nums">
                تم إرسال تقييمك ({state.myRatingStars} نجوم) ✓
              </div>
            ) : (
              <div className="space-y-3">
                <select
                  aria-label="اختر أفضل ممثل في المحكمة"
                  value={selectedStarTarget}
                  onChange={(e) => setSelectedStarTarget(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm font-bold text-white"
                >
                  {otherPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.avatar} {p.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setStars(n)}
                      aria-label={`${n} نجوم`}
                      className={`flex h-11 w-11 items-center justify-center rounded-xl border text-lg ${
                        n <= stars
                          ? 'border-amber-400 bg-amber-500/20 text-amber-400'
                          : 'border-slate-800 bg-slate-950 text-slate-600'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={isSubmitting || !selectedStarTarget}
                  onClick={() => {
                    if (isSubmitting || !selectedStarTarget) return;
                    setIsSubmitting(true);
                    soundFX.playSuccess();
                    triggerHaptic(35);
                    onRateStar(selectedStarTarget, stars);
                  }}
                  className="min-h-[48px] w-full rounded-2xl bg-amber-500 text-sm font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {isSubmitting ? 'جاري الإرسال...' : 'إرسال التقييم'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Round Result */}
      {state.phase === 'round_result' && state.roundResult && (
        <div className="animate-pop-in space-y-3 rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
          <h3 className="text-3xl font-extrabold text-white">
            الحكم: {state.roundResult.verdict === 'guilty' ? 'مذنب 🔨' : 'براءة ⚖️'}
          </h3>
          <p className="text-base font-bold text-emerald-400">
            الفائز بالقضية: {state.roundResult.winnerName} (+١٥٠ نقطة)
          </p>
          {state.roundResult.starOfCourtName && (
            <p className="text-sm font-bold text-amber-400 tabular-nums">
              نجم المحكمة: {state.roundResult.starOfCourtName} (متوسط {state.roundResult.starAverage} ★ · +١٥٠ نقطة)
            </p>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Copy,
  FileText,
  Gavel,
  Hand,
  HelpCircle,
  History,
  Lock,
  Paperclip,
  Scale,
  Shield,
  Users,
  X
} from 'lucide-react';
import type { AlHadhbCourtClientState, CourtSide, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { feedbackGavel } from '../../utils/soundHaptics';
import { copyToClipboard, formatCourtVerdictShare } from '../../utils/whatsappShare';
import { OfficialStamp } from '../OfficialStamp';

interface Props {
  room: RoomClientSnapshot;
  state: AlHadhbCourtClientState;
  onSubmitBrief: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onPresentExhibit: (exhibitId: string) => void;
  onObjection: () => Promise<{ ok: boolean; error?: string }>;
  onGavel: () => void;
  onSpotlightQuestion: () => void;
  onCastVerdict: (judgment: CourtSide, bestAdvocateId: string) => Promise<{ ok: boolean; error?: string }>;
  onNextPhase: () => void;
}

export function AlHadhbCourtGame({
  room,
  state,
  onSubmitBrief,
  onPresentExhibit,
  onObjection,
  onGavel,
  onSpotlightQuestion,
  onCastVerdict,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const advocates = [...state.prosecutionTeam, ...state.defenseTeam];

  const [briefText, setBriefText] = useState(state.myBriefText ?? '');
  const [briefError, setBriefError] = useState<string | null>(null);
  const [isSubmittingBrief, setIsSubmittingBrief] = useState(false);

  const [gavelCooldown, setGavelCooldown] = useState(false);
  const [objectionCooldown, setObjectionCooldown] = useState(false);
  const [pleadNotice, setPleadNotice] = useState<string | null>(null);

  const [selectedJudgment, setSelectedJudgment] = useState<CourtSide | undefined>(
    state.myVerdictChoice
  );
  const [selectedAdvocateId, setSelectedAdvocateId] = useState<string>(
    state.myBestAdvocateId ?? advocates[0]?.id ?? ''
  );
  const [verdictError, setVerdictError] = useState<string | null>(null);
  const [isSubmittingVerdict, setIsSubmittingVerdict] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [copiedVerdict, setCopiedVerdict] = useState(false);

  useEffect(() => {
    setBriefText(state.myBriefText ?? '');
    setBriefError(null);
    setIsSubmittingBrief(false);
    setPleadNotice(null);
  }, [state.phase, room.currentRound, state.caseId, state.myBriefText]);

  useEffect(() => {
    setSelectedJudgment(state.myVerdictChoice);
    setSelectedAdvocateId((prev) => {
      if (state.myBestAdvocateId) return state.myBestAdvocateId;
      if (advocates.some((a) => a.id === prev)) return prev;
      return advocates[0]?.id ?? '';
    });
    setVerdictError(null);
    setIsSubmittingVerdict(false);
  }, [
    state.phase,
    room.currentRound,
    state.myVerdictChoice,
    state.myBestAdvocateId,
    state.prosecutionTeam.length,
    state.defenseTeam.length
  ]);

  const roleArabic =
    state.myRole === 'judge'
      ? 'القاضي ⚖️ (صوتان + كاسر التعادل)'
      : state.myRole === 'prosecution'
        ? 'محامي فريق الادعاء 📑'
        : state.myRole === 'defense'
          ? 'محامي فريق الدفاع 🛡️'
          : 'عضو هيئة المحلفين 🏛️ (صوت واحد)';

  const handleSendBrief = async () => {
    if (isSubmittingBrief) return;
    const trimmed = briefText.trim();
    if (trimmed.length < 4) {
      setBriefError('اكتب نصاً واضحاً من ٤ أحرف على الأقل');
      return;
    }
    setIsSubmittingBrief(true);
    setBriefError(null);
    const res = await onSubmitBrief(trimmed);
    setIsSubmittingBrief(false);
    if (!res.ok) {
      setBriefError(res.error ?? 'تعذر إرسال المذكرة');
      soundFX.playAlert();
    } else {
      soundFX.playSuccess();
      triggerHaptic(35);
    }
  };

  const handleObjection = async () => {
    if (objectionCooldown) return;
    setObjectionCooldown(true);
    setPleadNotice(null);
    const res = await onObjection();
    if (!res.ok) {
      setPleadNotice(res.error ?? 'انتظر ٤ ثوانٍ قبل الاعتراض التالي');
    } else {
      feedbackGavel();
    }
    setTimeout(() => setObjectionCooldown(false), 4000);
  };

  const handleSubmitVerdict = async () => {
    if (isSubmittingVerdict) return;
    if (!selectedJudgment) {
      setVerdictError('اختر جهة الحكم أولاً (الادعاء أو الدفاع)');
      return;
    }
    if (!selectedAdvocateId) {
      setVerdictError('اختر المترافع المستحق لوسام أفضل مرافعة');
      return;
    }
    setIsSubmittingVerdict(true);
    setVerdictError(null);
    const res = await onCastVerdict(selectedJudgment, selectedAdvocateId);
    setIsSubmittingVerdict(false);
    if (!res.ok) {
      setVerdictError(res.error ?? 'تعذر تسجيل الحكم');
      soundFX.playAlert();
    } else {
      feedbackGavel();
    }
  };

  const briefPromptTitle =
    state.myRole === 'judge'
      ? 'سؤال القاضي المُلزِم للفريقين ⚖️'
      : state.myRole === 'prosecution'
        ? 'مذكرة الادعاء الافتتاحية 📑'
        : state.myRole === 'defense'
          ? 'مذكرة الدفاع الافتتاحية 🛡️'
          : 'نقطة التدقيق والملاحظة الأولى (هيئة المحلفين) 🏛️';

  const briefPlaceholder =
    state.myRole === 'judge'
      ? 'اكتب سؤالاً جوهرياً يُلزم الطرفين بالإجابة عليه في المرافعة...'
      : state.myRole === 'juror'
        ? 'ما أبرز ثغرة أو نقطة ستراقبها في مرافعة الطرفين؟'
        : 'لخّص دفوع فريقك وموقفكم القانوني من القضية...';

  return (
    <div className="space-y-5">
      {/* Formal Gold/Burgundy Docket Header (Uniform Roster Cards Preserve Stealth) */}
      <div className="overflow-hidden rounded-3xl border border-[#D4A359]/40 bg-[#0E1117]/95 shadow-[inset_0_1px_0_rgba(212,163,89,0.25),inset_0_0_0_1px_rgba(184,74,82,0.18)]">
        <div className="flex items-center justify-between border-b border-[#D4A359]/25 bg-gradient-to-l from-[#B84A52]/20 via-[#D4A359]/12 to-transparent px-5 py-2 text-[11px] font-extrabold tracking-wide text-[#F3D79B]">
          <span>الديوان القضائي — ملف قضية رسمي</span>
          <span className="tabular-nums text-[#E9C686]">ملف #{state.caseNumber}</span>
        </div>
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#D4A359]/35 bg-[#07080B] text-[#E9C686]">
                <Scale className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-white">محكمة الهضب</h2>
                <p className="text-xs font-bold text-slate-400 tabular-nums">
                  ملف رقم {state.caseNumber} · {state.caseCategory}
                </p>
              </div>
            </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-amber-300 sm:text-sm">
              دورك: {roleArabic}
            </span>
            <button
              type="button"
              onClick={() => setGlossaryOpen(true)}
              data-testid="court-glossary-btn"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-950/80 px-2.5 text-xs font-extrabold text-teal-300 hover:border-teal-400"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>قاموس المحكمة</span>
            </button>
          </div>
        </div>

        {/* Court Roster (Uniform neutral dark cards to preserve stealth) */}
        <div className="mb-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-slate-950/60 p-3 text-xs">
            <p className="font-bold text-slate-400">القاضي ⚖️</p>
            <p className="mt-1 text-sm font-extrabold text-white">{state.judgeName}</p>
          </div>
          <div className="rounded-xl bg-slate-950/60 p-3 text-xs">
            <p className="font-bold text-slate-400">فريق الادعاء 📑</p>
            <p className="mt-1 text-sm font-extrabold text-white">
              {state.prosecutionTeam.map((p) => p.name).join('، ')}
            </p>
          </div>
          <div className="rounded-xl bg-slate-950/60 p-3 text-xs">
            <p className="font-bold text-slate-400">فريق الدفاع 🛡️</p>
            <p className="mt-1 text-sm font-extrabold text-white">
              {state.defenseTeam.map((p) => p.name).join('، ')}
            </p>
          </div>
          <div className="rounded-xl bg-slate-950/60 p-3 text-xs">
            <p className="font-bold text-slate-400">هيئة المحلفين 🏛️</p>
            <p className="mt-1 text-sm font-extrabold text-white">
              {state.jurors.length > 0 ? state.jurors.map((p) => p.name).join('، ') : 'القاضي منفرداً'}
            </p>
          </div>
        </div>

        {/* Public Case Facts */}
        <div className="space-y-2 rounded-xl bg-slate-950/60 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-teal-400">
            <FileText className="h-4 w-4" />
            <span>ملف الدعوى: {state.caseTitle}</span>
          </div>
          <p className="text-base font-bold leading-relaxed text-slate-100">
            {state.caseFacts}
          </p>
        </div>

        {/* Collapsible Court Timeline Log */}
        {state.timelineEvents && state.timelineEvents.length > 0 && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setTimelineOpen((prev) => !prev)}
              data-testid="court-timeline-btn"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/75 px-3 text-xs font-extrabold text-slate-200 hover:border-amber-400"
            >
              <History className="h-3.5 w-3.5 text-amber-400" />
              <span>سجل الأدلة والاعتراضات ({state.timelineEvents.length})</span>
            </button>
            {timelineOpen && (
              <ul className="mt-2.5 max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs">
                {state.timelineEvents.map((ev) => (
                  <li key={ev.id} className="flex items-start justify-between gap-2 border-b border-slate-800/70 pb-1.5 last:border-b-0 last:pb-0">
                    <span className="font-bold text-slate-200">
                      <strong className="text-amber-300">{ev.actorName}:</strong> {ev.text}
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-500">
                      {ev.kind === 'exhibit' ? '📎' : ev.kind === 'objection' ? '✋' : ev.kind === 'gavel' ? '🔨' : '⚖️'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Judge Gavel + Spotlight Controls */}
        {state.myRole === 'judge' && state.phase !== 'round_result' && (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={gavelCooldown}
              onClick={() => {
                if (gavelCooldown) return;
                setGavelCooldown(true);
                feedbackGavel();
                onGavel();
                setTimeout(() => setGavelCooldown(false), 1500);
              }}
              className="flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-amber-400/50 bg-slate-950/70 px-4 text-sm font-extrabold text-amber-300 transition-colors hover:bg-slate-800 disabled:opacity-50"
            >
              <Gavel className="h-4 w-4" />
              <span>مطرقة القاضي 🔨 (هدوء في القاعة)</span>
            </button>

            {state.phase === 'pleading' && (
              <button
                type="button"
                onClick={() => {
                  soundFX.playSuccess();
                  triggerHaptic(35);
                  onSpotlightQuestion();
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-teal-400/50 bg-slate-950/70 px-4 text-sm font-extrabold text-teal-300 transition-colors hover:bg-slate-800"
              >
                <HelpCircle className="h-4 w-4" />
                <span>توجيه سؤال المحكمة ⚖️</span>
              </button>
            )}
          </div>
        )}
        </div>
      </div>

      {/* STAGE 1: INDICTMENT & CONFIDENTIAL PREPARATION (NO TIMER) */}
      {state.phase === 'indictment' && (
        <div className="space-y-5">
          {state.mySideExhibits.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <div className="mb-3 flex items-center gap-2">
                <Lock className="h-4 w-4 text-amber-400" />
                <h3 className="text-base font-extrabold text-white">
                  ملف المستندات السرية الخاصة بفريقك (تُطرح في المرافعة)
                </h3>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {state.mySideExhibits.map((ex, idx) => (
                  <div
                    key={ex.id}
                    className="rounded-xl bg-slate-950/60 p-4 text-sm font-bold leading-relaxed text-slate-200"
                  >
                    <p className="mb-1.5 text-xs font-extrabold text-amber-400 tabular-nums">
                      مستند سري #{idx + 1}
                    </p>
                    <p>{ex.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
            <h3 className="mb-3 text-base font-extrabold text-white">{briefPromptTitle}</h3>

            {state.myBriefSubmitted ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-sm font-extrabold text-emerald-200">
                  تم اعتماد نصك في سجل الجلسة ✓ بانتظار إكمال باقي أعضاء المحكمة...
                </div>
                {state.myBriefText && (
                  <p className="rounded-xl bg-slate-950/60 p-4 text-sm font-bold text-slate-300">
                    {state.myBriefText}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <textarea
                  value={briefText}
                  onChange={(e) => setBriefText(e.target.value)}
                  rows={3}
                  maxLength={260}
                  placeholder={briefPlaceholder}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-4 text-base font-bold text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
                />
                {briefError && <p className="text-sm font-bold text-rose-400">{briefError}</p>}
                <button
                  type="button"
                  disabled={isSubmittingBrief}
                  onClick={handleSendBrief}
                  className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-teal-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-teal-400 disabled:opacity-50"
                >
                  {isSubmittingBrief ? 'جاري الاعتماد...' : 'اعتماد في محضر الجلسة ⚖️'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STAGE 2: PLEADING & LIVE EXHIBITS (150s DEBATE) */}
      {state.phase === 'pleading' && (
        <div className="space-y-5">
          {/* Highlighted Judge Question */}
          {state.judgeQuestion && (
            <div
              className={`rounded-2xl border bg-slate-900/90 p-5 transition-all ${
                state.judgeQuestionSpotlighted
                  ? 'border-amber-400 shadow-lg'
                  : 'border-slate-800'
              }`}
            >
              <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold text-amber-400">
                <Scale className="h-4 w-4" />
                <span>سؤال منصة القضاء المُلزِم للفريقين</span>
              </div>
              <p className="text-base font-extrabold leading-relaxed text-white">
                {state.judgeQuestion}
              </p>
            </div>
          )}

          {/* Opening Briefs & Juror Notes */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <h3 className="mb-3 text-sm font-extrabold text-teal-400">مذكرات الادعاء 📑</h3>
              {state.prosecutionBriefs.length === 0 ? (
                <p className="text-sm text-slate-500">لم تُدرج مذكرة افتتاحية.</p>
              ) : (
                <div className="space-y-2.5">
                  {state.prosecutionBriefs.map((b) => (
                    <div
                      key={b.playerId}
                      className="rounded-xl bg-slate-950/60 p-3.5 text-sm"
                    >
                      <p className="mb-1 text-xs font-extrabold text-slate-400">{b.playerName}</p>
                      <p className="font-bold leading-relaxed text-slate-100">{b.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <h3 className="mb-3 text-sm font-extrabold text-amber-400">مذكرات الدفاع 🛡️</h3>
              {state.defenseBriefs.length === 0 ? (
                <p className="text-sm text-slate-500">لم تُدرج مذكرة افتتاحية.</p>
              ) : (
                <div className="space-y-2.5">
                  {state.defenseBriefs.map((b) => (
                    <div
                      key={b.playerId}
                      className="rounded-xl bg-slate-950/60 p-3.5 text-sm"
                    >
                      <p className="mb-1 text-xs font-extrabold text-slate-400">{b.playerName}</p>
                      <p className="font-bold leading-relaxed text-slate-100">{b.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {state.jurorNotes.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-300">
                <Users className="h-4 w-4 text-amber-400" />
                <span>نقاط تدقيق هيئة المحلفين 🏛️</span>
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {state.jurorNotes.map((n) => (
                  <div
                    key={n.playerId}
                    className="rounded-xl bg-slate-950/60 p-3 text-sm font-bold text-slate-200"
                  >
                    <span className="ml-1.5 font-extrabold text-amber-400">{n.playerName}:</span>
                    <span>{n.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Confidential Exhibit Vault for Advocates */}
          {(state.myRole === 'prosecution' || state.myRole === 'defense') && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-white">
                  أدلة ومستندات فريقك السرية ({state.mySideExhibits.filter((e) => !e.presentedAt).length} متبقية)
                </h3>
                <button
                  type="button"
                  disabled={objectionCooldown}
                  onClick={handleObjection}
                  className="flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-500/50 bg-rose-500/15 px-4 text-xs font-extrabold text-rose-200 transition-colors hover:bg-rose-500/25 disabled:opacity-50"
                >
                  <Hand className="h-4 w-4" />
                  <span>{objectionCooldown ? 'تم إرسال الاعتراض' : 'اعتراض نظامي! ✋'}</span>
                </button>
              </div>
              {pleadNotice && (
                <p className="mb-3 text-sm font-bold text-amber-300">{pleadNotice}</p>
              )}
              <div className="grid gap-3 md:grid-cols-3">
                {state.mySideExhibits.map((ex, idx) => {
                  const used = Boolean(ex.presentedAt);
                  return (
                    <div
                      key={ex.id}
                      className="flex flex-col justify-between rounded-xl bg-slate-950/60 p-4"
                    >
                      <div>
                        <p className="mb-1 text-xs font-extrabold text-slate-400 tabular-nums">
                          بيّنة #{idx + 1}
                        </p>
                        <p className="text-sm font-bold leading-relaxed text-slate-100">{ex.text}</p>
                      </div>
                      <button
                        type="button"
                        disabled={used}
                        onClick={() => {
                          if (used) return;
                          soundFX.playGavel();
                          triggerHaptic(35);
                          onPresentExhibit(ex.id);
                        }}
                        className={`mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-extrabold transition-colors ${
                          used
                            ? 'bg-slate-800 text-slate-500'
                            : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        }`}
                      >
                        <Paperclip className="h-4 w-4 shrink-0" />
                        <span>
                          {used
                            ? `طُرحت بواسطة ${ex.presentedByName} ✓`
                            : 'تقديم مستند / بيّنة رسمية 📎'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Presented Exhibits Record */}
          {state.presentedExhibits.length > 0 && (
            <div className="rounded-2xl border border-[#D4A359]/30 bg-[#0E1117]/95 p-5 shadow-[inset_0_1px_0_rgba(212,163,89,0.16)]">
              <h3 className="mb-3 text-sm font-extrabold text-[#E9C686]">
                سجل البينات والمستندات المقدمة أمام المحكمة ({state.presentedExhibits.length})
              </h3>
              <div className="space-y-2.5">
                {state.presentedExhibits.map((ex) => (
                  <div
                    key={ex.id}
                    className="animate-pop-in rounded-xl border border-white/10 bg-[#07080B]/85 p-4 text-sm"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-white">
                          {ex.side === 'prosecution' ? 'فريق الادعاء 📑' : 'فريق الدفاع 🛡️'}
                        </span>
                        {ex.presentedByName && (
                          <span className="font-bold text-slate-400">· قدّمها {ex.presentedByName}</span>
                        )}
                      </div>
                      <OfficialStamp
                        label="بيّنة معتمدة"
                        variant="gold"
                        className="origin-left scale-[0.72]"
                      />
                    </div>
                    <p className="font-bold leading-relaxed text-slate-100">{ex.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isHost && (
            <button
              type="button"
              onClick={onNextPhase}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              <Gavel className="h-5 w-5" />
              <span>إقفال باب المرافعة والانتقال للمداولة ⚖️</span>
            </button>
          )}
        </div>
      )}

      {/* STAGE 3: IMPARTIAL VERDICT & BEST ADVOCACY AWARD (NO TIMER) */}
      {state.phase === 'verdict' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
          {state.myRole === 'judge' || state.myRole === 'juror' ? (
            state.myVerdictChoice ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-5 text-center">
                <p className="text-base font-extrabold text-emerald-200">
                  تم اعتماد حكمك في محضر المداولة ✓
                </p>
                <p className="mt-1 text-sm font-bold text-slate-200">
                  الحكم:{' '}
                  {state.myVerdictChoice === 'prosecution'
                    ? 'لصالح فريق الادعاء 📑'
                    : 'لصالح فريق الدفاع 🛡️'}
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    {state.myRole === 'judge'
                      ? 'حكم القاضي (وزن: صوتان ⚖️)'
                      : 'تصويت عضو هيئة المحلفين (وزن: صوت واحد 🏛️)'}
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    اختر الجهة التي قدّمت حججاً وبينات أقوى، ثم امنح وسام أفضل مرافعة.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSelectedJudgment('prosecution')}
                    className={`flex min-h-[56px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border text-base font-extrabold transition-colors ${
                      selectedJudgment === 'prosecution'
                        ? 'border-teal-400 bg-teal-500 text-slate-950'
                        : 'border-slate-800 bg-slate-950/70 text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <Scale className="h-5 w-5" />
                    <span>الحكم لصالح الادعاء ⚖️</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedJudgment('defense')}
                    className={`flex min-h-[56px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border text-base font-extrabold transition-colors ${
                      selectedJudgment === 'defense'
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-800 bg-slate-950/70 text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <Shield className="h-5 w-5" />
                    <span>الحكم لصالح الدفاع 🛡️</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="best-advocate-select"
                    className="flex items-center gap-1.5 text-sm font-extrabold text-amber-300"
                  >
                    <Award className="h-4 w-4" />
                    <span>وسام أفضل مرافعة 🏅 (+٣٠ نقطة)</span>
                  </label>
                  <select
                    id="best-advocate-select"
                    value={selectedAdvocateId}
                    onChange={(e) => setSelectedAdvocateId(e.target.value)}
                    className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-slate-950 px-4 text-sm font-extrabold text-white"
                  >
                    {advocates.map((a) => {
                      const sideLabel = state.prosecutionTeam.some((p) => p.id === a.id)
                        ? 'الادعاء'
                        : 'الدفاع';
                      return (
                        <option key={a.id} value={a.id}>
                          {a.avatar} {a.name} ({sideLabel})
                        </option>
                      );
                    })}
                  </select>
                </div>

                {verdictError && <p className="text-sm font-bold text-rose-400">{verdictError}</p>}

                <button
                  type="button"
                  disabled={isSubmittingVerdict}
                  onClick={handleSubmitVerdict}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
                >
                  <Gavel className="h-5 w-5" />
                  <span>{isSubmittingVerdict ? 'جاري تسجيل الحكم...' : 'اعتماد الحكم النهائي ⚖️'}</span>
                </button>
              </div>
            )
          ) : (
            <div className="space-y-2 py-4 text-center">
              <Scale className="mx-auto h-10 w-10 text-amber-400" />
              <h3 className="text-lg font-extrabold text-white">
                بانتظار مداولة القاضي وهيئة المحلفين ⚖️
              </h3>
              <p className="text-sm font-bold text-slate-400">
                أنت طرف مترافع في القضية؛ تُحجب عنك بطاقة التصويت حفاظاً على حياد الحكم.
              </p>
            </div>
          )}
        </div>
      )}

      {/* STAGE 4: FORMAL VERDICT RESULT & UNSEALED EXHIBITS (NO TIMER) */}
      {state.phase === 'round_result' && state.roundResult && (
        <div className="animate-pop-in space-y-5 rounded-3xl border border-[#D4A359]/45 bg-[#0E1117]/95 p-5 shadow-[inset_0_1px_0_rgba(212,163,89,0.25),inset_0_0_0_1px_rgba(184,74,82,0.18)] sm:p-6">
          <div className="text-center">
            <div className="mb-3 flex justify-center">
              <OfficialStamp
                label={
                  state.roundResult.winningSide === 'prosecution'
                    ? 'حكم للادعاء'
                    : 'براءة ورد الدعوى'
                }
                variant={state.roundResult.winningSide === 'prosecution' ? 'crimson' : 'emerald'}
              />
            </div>
            <p className="text-xs font-extrabold text-[#E9C686]">منطوق الحكم النهائي ⚖️</p>
            <h3 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
              {state.roundResult.winningSide === 'prosecution'
                ? 'كسب فريق الادعاء القضية! 📑 (+٨٠ نقطة)'
                : 'كسب فريق الدفاع البراءة ورد الدعوى! 🛡️ (+٨٠ نقطة)'}
            </h3>
            <p className="mt-2 text-sm font-bold text-slate-300 tabular-nums">
              أصوات الادعاء: {state.roundResult.prosecutionWeightedVotes} · أصوات الدفاع:{' '}
              {state.roundResult.defenseWeightedVotes}
            </p>
            {state.roundResult.bestAdvocateName && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-extrabold text-amber-300">
                <Award className="h-4 w-4" />
                <span>وسام أفضل مرافعة 🏅: {state.roundResult.bestAdvocateName} (+٣٠ نقطة)</span>
              </p>
            )}
          </div>

          {/* Vote Breakdown */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-950/60 p-4 text-xs">
              <p className="font-bold text-slate-400">تصويت القاضي (٢×)</p>
              <p className="mt-1 text-sm font-extrabold text-white">
                {state.judgeName}:{' '}
                {state.roundResult.judgeVote === 'prosecution' ? 'الادعاء 📑' : 'الدفاع 🛡️'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-950/60 p-4 text-xs">
              <p className="font-bold text-slate-400">أصوات المحلفين (١×)</p>
              {state.roundResult.jurorVotes.length === 0 ? (
                <p className="mt-1 font-bold text-slate-500">لا يوجد محلفون في هذه الجولة.</p>
              ) : (
                <ul className="mt-1 space-y-1 text-sm">
                  {state.roundResult.jurorVotes.map((jv) => (
                    <li key={jv.voterId} className="font-bold text-slate-200">
                      {jv.voterName}: {jv.choice === 'prosecution' ? 'الادعاء 📑' : 'الدفاع 🛡️'}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Unsealed Exhibits for Both Sides */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl bg-slate-950/60 p-4">
              <h4 className="mb-2 text-xs font-extrabold text-teal-400">مستندات الادعاء الكاملة</h4>
              <ul className="space-y-1.5 text-sm font-bold leading-relaxed text-slate-200">
                {state.roundResult.allProsecutionExhibits.map((txt, i) => (
                  <li key={i}>• {txt}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-slate-950/60 p-4">
              <h4 className="mb-2 text-xs font-extrabold text-amber-400">مستندات الدفاع الكاملة</h4>
              <ul className="space-y-1.5 text-sm font-bold leading-relaxed text-slate-200">
                {state.roundResult.allDefenseExhibits.map((txt, i) => (
                  <li key={i}>• {txt}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={async () => {
                const text = formatCourtVerdictShare({
                  caseNumber: state.caseNumber,
                  caseTitle: state.caseTitle,
                  winningSide: state.roundResult!.winningSide,
                  prosecutionVotes: state.roundResult!.prosecutionWeightedVotes,
                  defenseVotes: state.roundResult!.defenseWeightedVotes,
                  judgeName: state.judgeName,
                  bestAdvocateName: state.roundResult!.bestAdvocateName
                });
                const ok = await copyToClipboard(text);
                if (ok) {
                  setCopiedVerdict(true);
                  setTimeout(() => setCopiedVerdict(false), 2200);
                }
              }}
              data-testid="copy-verdict-btn"
              className="flex min-h-[50px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950 px-5 py-3.5 text-sm font-extrabold text-slate-200 transition-colors hover:border-teal-400"
            >
              {copiedVerdict ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4 text-teal-400" />}
              <span>{copiedVerdict ? 'تم نسخ منطوق الحكم! ✅' : '📋 نسخ النتيجة للواتساب'}</span>
            </button>

            {isHost && (
              <button
                type="button"
                onClick={onNextPhase}
                className="flex min-h-[50px] flex-1 items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
              >
                {room.totalRounds !== null && room.currentRound >= room.totalRounds
                  ? 'عرض النتائج النهائية 🏆'
                  : 'الجولة التالية ➡️'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quick Legal Glossary Drawer */}
      {glossaryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="قاموس المحكمة السريع"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-3 sm:items-center"
        >
          <div className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-base font-extrabold text-teal-300">
                <BookOpen className="h-5 w-5" />
                <span>قاموس المصطلحات القانونية السريع</span>
              </div>
              <button
                type="button"
                onClick={() => setGlossaryOpen(false)}
                aria-label="إغلاق القاموس"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="space-y-2.5 text-xs sm:text-sm">
              <div className="rounded-xl bg-slate-950/70 p-3">
                <dt className="font-extrabold text-teal-300">الادعاء 📑</dt>
                <dd className="mt-0.5 text-slate-300">الفريق المكلف بإثبات التهمة أو المخالفة بالأدلة والمستندات.</dd>
              </div>
              <div className="rounded-xl bg-slate-950/70 p-3">
                <dt className="font-extrabold text-amber-300">الدفاع 🛡️</dt>
                <dd className="mt-0.5 text-slate-300">الفريق الذي يفنّد التهمة ويكشف الثغرات لإثبات البراءة.</dd>
              </div>
              <div className="rounded-xl bg-slate-950/70 p-3">
                <dt className="font-extrabold text-sky-300">البيّنة / المستند 📎</dt>
                <dd className="mt-0.5 text-slate-300">دليل سري يُطرح أثناء المرافعة لدعم موقف فريقك أمام المحكمة.</dd>
              </div>
              <div className="rounded-xl bg-slate-950/70 p-3">
                <dt className="font-extrabold text-rose-300">الاعتراض النظامي ✋</dt>
                <dd className="mt-0.5 text-slate-300">تنبيه فوري للقاضي عند مخالفة الخصم لوقائع القضية أو مقاطعته.</dd>
              </div>
              <div className="rounded-xl bg-slate-950/70 p-3">
                <dt className="font-extrabold text-white">القاضي ⚖️ والمحلفون 🏛️</dt>
                <dd className="mt-0.5 text-slate-300">جهة محايدة تحكم في النزاع؛ القاضي له صوتان وكاسر التعادل، ولكل محلف صوت واحد.</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, EyeOff, Lightbulb, PenLine, Quote, Send, Upload } from 'lucide-react';
import type { PhotographerClientState, RoomClientSnapshot } from '../../shared/types';
import { compressImageForUpload } from '../../utils/imageCompress';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { SecretRoleReveal } from '../SecretRoleReveal';

interface Props {
  room: RoomClientSnapshot;
  state: PhotographerClientState;
  onUploadPhoto: (dataUrl: string) => Promise<{ ok: boolean; error?: string }>;
  onSubmitStory: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onVote: (targetId: string) => void;
  onNextPhase: () => void;
}

const STORY_PROMPTS: string[] = [
  'أغرب موقف صار لك في السفر أو المطار ومحد يصدّقك فيه...',
  'مقلب سويته أو انلعب عليك وأنت صغير وللحين تذكره...',
  'أكبر إحراج صار لك في عزيمة أو جمعة رسمية...',
  'أكثر مرة تسرعت فيها ودفعت الثمن غالي بس طلعت بموقف يضحك...',
  'رسالة أرسلتها بالخطأ للشخص الغلط وصار بعدها رعب...',
  'كذبة بيضاء اضطريت تكملها لنهاية اليوم عشان ما تنكشف...'
];

export function PhotographerGame({
  room,
  state,
  onUploadPhoto,
  onSubmitStory,
  onVote,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [storyText, setStoryText] = useState('');
  const [promptIdx, setPromptIdx] = useState(0);
  const [storyError, setStoryError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setIsSubmitting(false);
    setUploadError(null);
    setStoryError(null);
  }, [state.phase, state.currentPhotoIndex, state.myVoteTargetId, state.uploadedStoryCount]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || compressing || isSubmitting) return;
    setUploadError(null);
    setCompressing(true);
    setIsSubmitting(true);
    try {
      const dataUrl = await compressImageForUpload(file);
      const res = await onUploadPhoto(dataUrl);
      if (!res.ok) {
        setUploadError(res.error || 'فشل رفع الصورة');
      } else {
        soundFX.playSuccess();
        triggerHaptic(35);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'تعذر ضغط الصورة');
    } finally {
      setCompressing(false);
      setIsSubmitting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleStorySend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = storyText.trim();
    if (isSubmitting || trimmed.length < 4) {
      setStoryError('اكتب سالفة واضحة من ٤ أحرف على الأقل');
      return;
    }
    setStoryError(null);
    setIsSubmitting(true);
    const res = await onSubmitStory(trimmed);
    setIsSubmitting(false);
    if (!res.ok) {
      setStoryError(res.error || 'تعذر إرسال السالفة');
      soundFX.playAlert();
    } else {
      setStoryText('');
      soundFX.playSuccess();
      triggerHaptic(35);
    }
  };

  if (state.phase === 'upload') {
    const photoQuota = state.mode === 'cocktail' ? 1 : state.mode === 'photos' ? state.requiredPhotos : 0;
    const storyQuota = state.mode === 'cocktail' ? 1 : state.mode === 'stories' ? state.requiredPhotos : 0;
    const needsPhoto = state.uploadedPhotoCount < photoQuota;
    const needsStory = state.uploadedStoryCount < storyQuota;
    const done = !needsPhoto && !needsStory;

    const headerTitle =
      state.mode === 'stories'
        ? 'اكتب سالفتك السرية'
        : state.mode === 'cocktail'
          ? 'وضع الكوكتيل: صورة + سالفة'
          : 'ارفع صورك للمسابقة';

    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
            {state.mode === 'stories' ? <PenLine className="h-6 w-6" /> : <Camera className="h-6 w-6" />}
          </div>
          <h2 className="text-2xl font-extrabold text-white">{headerTitle}</h2>
          <p className="mt-1.5 text-sm text-slate-300">
            {state.mode === 'photos' && (
              <>
                المطلوب: <span className="font-bold text-amber-400 tabular-nums">{photoQuota}</span> صورة من جوالك (تُضغط وتُحذف بعد اللعبة تلقائياً)
              </>
            )}
            {state.mode === 'stories' && (
              <>
                المطلوب: <span className="font-bold text-amber-400 tabular-nums">{storyQuota}</span> سالفة أو موقف غريب دون كشف اسمك
              </>
            )}
            {state.mode === 'cocktail' && (
              <>ارفع صورة واحدة واكتب سالفة واحدة — وستُخلط بطاقات الجميع عشوائياً!</>
            )}
          </p>
        </div>

        {/* Unboxed Progress Summary */}
        <p className="text-center text-sm font-bold text-slate-300 tabular-nums">
          {photoQuota > 0 && (
            <span>
              الصور: <strong className="text-sky-400">{state.uploadedPhotoCount}</strong>/{photoQuota}
            </span>
          )}
          {photoQuota > 0 && storyQuota > 0 && <span className="mx-2 text-slate-600">·</span>}
          {storyQuota > 0 && (
            <span>
              السواليف: <strong className="text-amber-400">{state.uploadedStoryCount}</strong>/{storyQuota}
            </span>
          )}
        </p>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {done ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 py-4 text-sm font-bold text-emerald-300 sm:text-base">
            <CheckCircle2 className="h-5 w-5" />
            <span>تم استلام مشاركتك بنجاح! بانتظار البقية...</span>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Photo Upload Box */}
            {photoQuota > 0 && (
              <div className="space-y-2.5 rounded-xl bg-slate-950/60 p-4">
                <div className="flex items-center justify-between text-xs font-bold text-sky-400">
                  <span>📸 رفع صورة</span>
                  <span className="tabular-nums">
                    {state.uploadedPhotoCount} / {photoQuota}
                  </span>
                </div>
                {uploadError && (
                  <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-sm font-bold text-rose-200">
                    {uploadError}
                  </div>
                )}
                {!needsPhoto ? (
                  <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 py-3 text-sm font-extrabold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>تم رفع الصورة المطلوبة ✓</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={compressing || isSubmitting}
                    onClick={() => fileRef.current?.click()}
                    className="flex min-h-[52px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-sky-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50"
                  >
                    <Upload className="h-5 w-5" />
                    <span>{compressing ? 'جاري ضغط الصورة...' : 'اختر صورة من الجوال أو الكاميرا'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Written Story Box */}
            {storyQuota > 0 && (
              <form
                onSubmit={handleStorySend}
                className="space-y-3 rounded-xl bg-slate-950/60 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-amber-400">
                    ✍️ اكتب سالفتك ({state.uploadedStoryCount} / {storyQuota})
                  </span>
                  {needsStory && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextPrompt = STORY_PROMPTS[promptIdx % STORY_PROMPTS.length];
                        setPromptIdx((i) => (i + 1) % STORY_PROMPTS.length);
                        setStoryText(nextPrompt);
                        if (storyError) setStoryError(null);
                      }}
                      className="flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500/25"
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      <span>💡 عطني فكرة</span>
                    </button>
                  )}
                </div>

                {!needsStory ? (
                  <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 py-3 text-sm font-extrabold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>تم إرسال السالفة بنجاح ✓</span>
                  </div>
                ) : (
                  <>
                    <textarea
                      rows={3}
                      maxLength={240}
                      value={storyText}
                      onChange={(e) => {
                        setStoryText(e.target.value);
                        if (storyError) setStoryError(null);
                      }}
                      placeholder="اكتب سالفة غريبة أو موقف صار لك دون ذكر اسمك..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3.5 text-base font-bold leading-relaxed text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                      <span>لا تذكر اسمك داخل النص!</span>
                      <span>{storyText.length} / 240</span>
                    </div>
                    {storyError && (
                      <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-sm font-bold text-rose-200">
                        {storyError}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={isSubmitting || storyText.trim().length < 4}
                      className="flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
                    >
                      <Send className="h-5 w-5" />
                      <span>{isSubmitting ? 'جاري الإرسال...' : 'إرسال السالفة'}</span>
                    </button>
                  </>
                )}
              </form>
            )}
          </div>
        )}

        <div className="border-t border-slate-800 pt-4">
          <p className="mb-2 text-xs font-bold text-slate-400">حالة تجهيز اللاعبين</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {room.players.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3 py-2 text-xs font-bold sm:text-sm"
              >
                <span className="text-slate-200">
                  {p.avatar} {p.name}
                </span>
                {!p.connected ? (
                  <span className="text-rose-400">⚠️ منقطع</span>
                ) : p.hasSubmitted ? (
                  <span className="text-emerald-400">✅ جاهز</span>
                ) : (
                  <span className="text-amber-300">⏳ يجهز البطاقة...</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const isStory = state.currentItemKind === 'story';

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
      <div className="flex items-center justify-between text-xs font-extrabold text-sky-300 sm:text-sm">
        <span className="tabular-nums">
          بطاقة {state.currentPhotoIndex + 1} من {state.totalPhotos}
        </span>
        <span className="text-slate-300">
          {isStory ? '✍️ سالفة' : '📸 صورة'}
        </span>
      </div>

      {!isStory && state.currentPhotoDataUrl && (
        <div className="overflow-hidden rounded-xl bg-black/50 p-1">
          <img
            src={state.currentPhotoDataUrl}
            alt="صورة الجولة"
            referrerPolicy="no-referrer"
            className="max-h-[58dvh] w-full rounded-xl bg-black/50 object-contain"
          />
        </div>
      )}

      {isStory && state.currentStoryText && (
        <div className="animate-pop-in relative overflow-hidden rounded-2xl border border-amber-500/40 bg-slate-950/80 p-6 sm:p-7">
          <Quote className="mb-3 h-6 w-6 text-amber-400/70" />
          <p className="text-xl font-extrabold leading-relaxed text-white sm:text-2xl">
            &quot;{state.currentStoryText}&quot;
          </p>
          <p className="mt-4 text-xs font-bold text-amber-400/80">
            من صاحب هذه السالفة بينكم؟ 🕵️
          </p>
        </div>
      )}

      {state.phase === 'reveal_discuss' && (
        <div className="space-y-3 rounded-xl bg-slate-950/60 p-5 text-center">
          <h2 className="text-xl font-extrabold text-white">
            {isStory ? 'اقرؤوا السالفة وناقشوا!' : 'تأملوا الصورة وناقشوا!'}
          </h2>
          <p className="mt-1 text-sm text-slate-300 sm:text-base">
            {isStory
              ? 'من في المجلس يملك هذا الموقف؟ استجوبوا بعضكم قبل بدء التصويت.'
              : 'من في المجلس التقط هذه الصورة؟ استجوبوا بعضكم قبل بدء التصويت.'}
          </p>
          {state.isActualPhotographer && (
            <SecretRoleReveal
              title={isStory ? 'حالتك السرية في هذه السالفة' : 'حالتك السرية في هذه الصورة'}
              hideLabel="إخفاء الدور 👁️"
              showLabel="إظهار الدور 👁️"
              className="text-right"
            >
              <p className="text-sm font-bold text-amber-400">
                {isStory
                  ? 'تذكير سري: هذه سالفتك! تظاهر بالاندهاش والاستغراب ولا تكشف نفسك.'
                  : 'تذكير سري: هذه صورتك! تظاهر أنك تفكر مثلهم ولا تكشف نفسك.'}
              </p>
            </SecretRoleReveal>
          )}
          {isHost && (
            <button
              type="button"
              onClick={onNextPhase}
              className="mt-2 flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-sky-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-sky-400"
            >
              بدء التصويت 🗳️
            </button>
          )}
        </div>
      )}

      {state.phase === 'vote' && (
        <div className="space-y-4">
          <div className="text-center">
            <h2 className="text-xl font-extrabold text-white">
              {state.isActualPhotographer
                ? 'تصويت تمويه 🎭'
                : isStory
                  ? 'من راعي السالفة؟'
                  : 'من هو المصوّر؟'}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {state.isActualPhotographer
                ? 'أنت صاحب البطاقة الحقيقي! اختر أي لاعب آخر للتمويه حتى لا يلاحظ أحد خمولك.'
                : isStory
                  ? 'اختر اللاعب الذي تعتقد أنه صاحب السالفة.'
                  : 'اختر اللاعب الذي تعتقد أنه صاحب الصورة.'}
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {room.players
              .filter((p) => p.id !== room.myPlayerId)
              .map((p) => {
                const selected = state.myVoteTargetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isSubmitting || selected}
                    onClick={() => {
                      if (isSubmitting || selected) return;
                      setIsSubmitting(true);
                      soundFX.playTick();
                      triggerHaptic(35);
                      onVote(p.id);
                    }}
                    className={`flex min-h-[52px] items-center justify-between rounded-xl border px-4 py-3 text-right transition-colors disabled:cursor-default ${
                      selected
                        ? 'border-amber-400 bg-amber-500/20 text-white'
                        : 'border-slate-800 bg-slate-950/70 text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 font-bold">
                      <span className="text-xl">{p.avatar}</span>
                      <span>{p.name}</span>
                    </span>
                    {state.isActualPhotographer && (
                      <span className="flex items-center gap-1 text-xs font-bold text-amber-400">
                        <EyeOff className="h-3.5 w-3.5" />
                        تمويه
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {state.phase === 'round_result' && state.roundResult && (
        <div className="animate-pop-in space-y-4 rounded-xl bg-slate-950/60 p-5">
          <div className="text-center">
            <p className="text-xs font-bold text-sky-400">
              {state.roundResult.itemKind === 'story' ? 'راعي السالفة الحقيقي' : 'المصوّر الحقيقي'}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-white">
              {state.roundResult.photographerName}
            </h2>
            {state.roundResult.stealthBonus && (
              <p className="mt-2 text-sm font-extrabold text-amber-400">
                خداع مثالي! لم يكشفه أحد (+١٥٠ نقطة بونص)
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-3">
            {state.roundResult.votes.map((v, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between text-sm text-slate-300"
              >
                <span>
                  <strong className="text-white">{v.voterName}</strong> صوّت لـ{' '}
                  <strong className="text-amber-300">{v.targetName}</strong>
                </span>
                <span className="text-xs font-bold text-slate-400">
                  {v.isDecoy
                    ? 'تمويه 🎭'
                    : v.targetId === state.roundResult?.photographerId
                      ? 'إجابة صحيحة ✓'
                      : 'انخدع'}
                </span>
              </div>
            ))}
          </div>

          {isHost && (
            <button
              type="button"
              onClick={onNextPhase}
              className="mt-2 flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
            >
              {room.totalRounds !== null && room.currentRound >= room.totalRounds &&
              state.currentPhotoIndex + 1 >= state.totalPhotos
                ? 'عرض النتائج النهائية 🏆'
                : 'التالي ➡️'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

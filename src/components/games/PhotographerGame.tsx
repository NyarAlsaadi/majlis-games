import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, EyeOff, Play, Upload } from 'lucide-react';
import type { PhotographerClientState, RoomClientSnapshot } from '../../shared/types';
import { compressImageForUpload } from '../../utils/imageCompress';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { SecretRoleReveal } from '../SecretRoleReveal';

interface Props {
  room: RoomClientSnapshot;
  state: PhotographerClientState;
  onUploadPhoto: (dataUrl: string) => Promise<{ ok: boolean; error?: string }>;
  onVote: (targetId: string) => void;
  onSetRequiredPhotos: (requiredPhotos: number) => void;
  onStartPhotosNow: () => void;
}

export function PhotographerGame({
  room,
  state,
  onUploadPhoto,
  onVote,
  onSetRequiredPhotos,
  onStartPhotosNow
}: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isHost = room.hostId === room.myPlayerId;

  useEffect(() => {
    setIsSubmitting(false);
  }, [state.phase, state.currentPhotoIndex, state.myVoteTargetId]);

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

  if (state.phase === 'upload') {
    const done = state.uploadedCount >= state.requiredPhotos;
    return (
      <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
            <Camera className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-extrabold text-white">ارفع صورك للمسابقة</h2>
          <p className="mt-1 text-sm text-slate-300">
            المطلوب: <span className="font-bold text-amber-400 tabular-nums">{state.requiredPhotos}</span> صورة من جوالك (تُضغط وتُحذف بعد اللعبة تلقائياً)
          </p>
        </div>

        {isHost && (
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-300">
                عدد الصور لكل لاعب (تلقائي حسب العدد — يمكنك التعديل):
              </span>
              <div className="flex gap-1.5">
                {[1, 2].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onSetRequiredPhotos(count)}
                    className={`min-h-[36px] rounded-xl px-3 text-xs font-extrabold tabular-nums transition-colors ${
                      state.requiredPhotos === count
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {count === 1 ? 'صورة واحدة' : 'صورتان'}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={state.totalUploadedPhotos === 0}
              onClick={onStartPhotosNow}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>بدء بالصور الجاهزة ({state.totalUploadedPhotos} صورة مرفوعة)</span>
            </button>
          </div>
        )}

        <div className="rounded-2xl bg-slate-950 p-4 text-center">
          <p className="text-sm font-bold text-slate-300 tabular-nums">
            تم رفع {state.uploadedCount} من {state.requiredPhotos}
          </p>
        </div>

        {uploadError && (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-bold text-rose-200">
            {uploadError}
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {done ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 py-4 font-bold text-emerald-300">
            <CheckCircle2 className="h-5 w-5" />
            <span>تم رفع صورك بنجاح! بانتظار البقية...</span>
          </div>
        ) : (
          <button
            type="button"
            disabled={compressing || isSubmitting}
            onClick={() => fileRef.current?.click()}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-6 text-base font-extrabold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50"
          >
            <Upload className="h-5 w-5" />
            <span>{compressing ? 'جاري ضغط الصورة...' : 'اختر صورة من الجوال أو الكاميرا'}</span>
          </button>
        )}

        <div className="border-t border-slate-800 pt-4">
          <p className="mb-2 text-xs font-bold text-slate-400">حالة رفع اللاعبين</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {room.players.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl bg-slate-950 px-3 py-2 text-xs font-bold"
              >
                <span className="text-slate-200">
                  {p.avatar} {p.name}
                </span>
                {!p.connected ? (
                  <span className="text-rose-400">⚠️ منقطع</span>
                ) : p.hasSubmitted ? (
                  <span className="text-emerald-400">✅ تم رفع الصورة</span>
                ) : (
                  <span className="text-amber-300">⏳ جاري الرفع...</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
      <div className="flex items-center justify-between text-xs font-extrabold text-sky-300">
        <span className="tabular-nums">
          الصورة {state.currentPhotoIndex + 1} من {state.totalPhotos}
        </span>
      </div>

      {state.currentPhotoDataUrl && (
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-black/50 p-1">
          <img
            src={state.currentPhotoDataUrl}
            alt="صورة الجولة"
            referrerPolicy="no-referrer"
            className="w-full max-h-[58dvh] object-contain rounded-2xl bg-black/50"
          />
        </div>
      )}

      {state.phase === 'reveal_discuss' && (
        <div className="space-y-3 rounded-2xl bg-slate-950 p-5 text-center">
          <h2 className="text-xl font-extrabold text-white">تأملوا الصورة وناقشوا!</h2>
          <p className="mt-1 text-sm text-slate-300">
            من في المجلس التقط هذه الصورة؟ استجوبوا بعضكم قبل بدء التصويت.
          </p>
          {state.isActualPhotographer && (
            <SecretRoleReveal
              title="حالتك السرية في هذه الصورة"
              hideLabel="إخفاء الدور 👁️"
              showLabel="إظهار الدور 👁️"
              className="text-right"
            >
              <p className="text-sm font-bold text-amber-400">
                تذكير سري: هذه صورتك! تظاهر أنك تفكر مثلهم ولا تكشف نفسك.
              </p>
            </SecretRoleReveal>
          )}
        </div>
      )}

      {state.phase === 'vote' && (
        <div className="space-y-4">
          <div className="text-center">
            <h2 className="text-xl font-extrabold text-white">
              {state.isActualPhotographer ? 'تصويت تمويه 🎭' : 'من هو المصوّر؟'}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {state.isActualPhotographer
                ? 'أنت المصوّر الحقيقي! اختر أي لاعب آخر للتمويه حتى لا يلاحظ أحد خمولك.'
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
                    className={`flex min-h-[52px] items-center justify-between rounded-2xl border px-4 py-3 text-right transition-colors disabled:cursor-default ${
                      selected
                        ? 'border-amber-400 bg-amber-500/20 text-white'
                        : 'border-slate-800 bg-slate-950 text-slate-200 hover:border-slate-700'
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
        <div className="animate-pop-in space-y-4 rounded-2xl bg-slate-950 p-5">
          <div className="text-center">
            <p className="text-xs font-bold text-sky-400">المصوّر الحقيقي</p>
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
                  {v.isDecoy ? 'تمويه 🎭' : v.targetId === state.roundResult?.photographerId ? 'إجابة صحيحة ✓' : 'انخدع'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

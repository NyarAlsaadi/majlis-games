import { useEffect, useState } from 'react';
import { Award, Brain, Eye, Lightbulb, MessageSquareQuote, Send, SkipForward } from 'lucide-react';
import { WHISPER_STARTERS } from '../../shared/datasets/whisperStarters';
import type { RoomClientSnapshot, WhisperChainClientState } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: WhisperChainClientState;
  onSubmitRumor: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onOpenFlash: () => void;
  onCloseFlash: () => void;
  onSubmitRewrite: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onNextChain: () => void;
  onVoteAwards: (distortedChainId?: string, memoryPlayerId?: string) => void;
  onNextPhase: () => void;
}

export function WhisperChainGame({
  room,
  state,
  onSubmitRumor,
  onOpenFlash,
  onCloseFlash,
  onSubmitRewrite,
  onNextChain,
  onVoteAwards,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [rumorInput, setRumorInput] = useState('');
  const [rewriteInput, setRewriteInput] = useState('');
  const [starterIdx, setStarterIdx] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [flashSecLeft, setFlashSecLeft] = useState(0);
  const [distortedPick, setDistortedPick] = useState('');
  const [memoryPick, setMemoryPick] = useState('');

  useEffect(() => {
    setErr(null);
    setSubmitting(false);
    if (state.phase === 'write_rumor') {
      setRumorInput('');
    } else if (state.phase === 'relay_step') {
      setRewriteInput('');
    } else if (state.phase === 'vote_awards') {
      setDistortedPick(state.myDistortedVoteChainId ?? '');
      setMemoryPick(state.myMemoryVotePlayerId ?? '');
    }
  }, [state.phase, state.currentStep, room.currentRound]);

  // 7-second memory flash timer
  useEffect(() => {
    if (state.phase !== 'relay_step' || !state.flashExpiresAt) {
      setFlashSecLeft(0);
      return;
    }
    const tick = () => {
      const ms = Math.max(0, (state.flashExpiresAt ?? 0) - Date.now());
      setFlashSecLeft(Math.ceil(ms / 1000));
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [state.phase, state.flashExpiresAt]);

  if (state.phase === 'write_rumor') {
    const alreadyWrote = Boolean(state.myRumor);

    const handleSendRumor = async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = rumorInput.trim();
      if (submitting || alreadyWrote || trimmed.length < 4) {
        setErr('اكتب إشاعة واضحة من ٤ أحرف على الأقل');
        return;
      }
      setErr(null);
      setSubmitting(true);
      const res = await onSubmitRumor(trimmed);
      setSubmitting(false);
      if (!res.ok) {
        setErr(res.error || 'تعذر إرسال الإشاعة');
        soundFX.playAlert();
      } else {
        soundFX.playSuccess();
        triggerHaptic(35);
      }
    };

    return (
      <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="text-center">
          <MessageSquareQuote className="mx-auto mb-2 h-8 w-8 text-indigo-400" />
          <h2 className="text-2xl font-extrabold text-white">أطلق إشاعة المجلس الأولى 🗣️</h2>
          <p className="mt-1 text-sm text-slate-300">
            اكتب جملة مفصلة ومضحكة — ستنتقل بين اللاعبين بلمحة ١٤ ثانية لنرى كيف ستتحرّف!
          </p>
        </div>

        {alreadyWrote ? (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-center font-bold text-emerald-300">
            تم حفظ إشاعتك! بانتظار باقي المجلس...
          </div>
        ) : (
          <form onSubmit={handleSendRumor} className="space-y-4">
            <div className="flex items-center justify-between">
              <label htmlFor="whisper-rumor" className="text-sm font-bold text-slate-200">
                نص الإشاعة:
              </label>
              <button
                type="button"
                onClick={() => {
                  const s = WHISPER_STARTERS[(starterIdx + Math.floor(Math.random() * 5)) % WHISPER_STARTERS.length];
                  setStarterIdx((i) => i + 1);
                  setRumorInput(s);
                  if (err) setErr(null);
                }}
                className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3 text-xs font-extrabold text-indigo-200 hover:bg-indigo-500/25"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>💡 عطني بداية شاطحة</span>
              </button>
            </div>

            <textarea
              id="whisper-rumor"
              rows={3}
              maxLength={160}
              value={rumorInput}
              onChange={(e) => {
                setRumorInput(e.target.value);
                if (err) setErr(null);
              }}
              placeholder="مثال: سمعت إن أبو فهد باع سيارته واشترى جمل أبيض..."
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 p-3.5 text-base font-bold text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              required
            />
            {err && (
              <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200">
                {err}
              </div>
            )}
            <button
              type="submit"
              disabled={submitting || rumorInput.trim().length < 4}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-indigo-500 px-6 text-base font-extrabold text-white hover:bg-indigo-400 disabled:opacity-50"
            >
              <Send className="h-5 w-5" />
              <span>{submitting ? 'جاري الإرسال...' : 'إرسال الإشاعة'}</span>
            </button>
          </form>
        )}
      </div>
    );
  }

  if (state.phase === 'relay_step') {
    const hasOpenedFlash = Boolean(state.flashOpenedAt);
    const flashActive = hasOpenedFlash && flashSecLeft > 0 && Boolean(state.incomingText);

    const handleSendRewrite = async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = rewriteInput.trim();
      if (submitting || state.myStepSubmitted || trimmed.length < 2) {
        setErr('اكتب ما تذكرته من الإشاعة أولاً');
        return;
      }
      setErr(null);
      setSubmitting(true);
      const res = await onSubmitRewrite(trimmed);
      setSubmitting(false);
      if (!res.ok) {
        setErr(res.error || 'تعذر حفظ الإشاعة');
        soundFX.playAlert();
      } else {
        soundFX.playSuccess();
        triggerHaptic(35);
      }
    };

    return (
      <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 text-xs font-bold text-indigo-300 tabular-nums">
          <span>
            محطة النقل {state.currentStep} من {Math.max(1, state.totalSteps - 1)}
          </span>
          <span>ذاكرة ١٤ ثانية ⚡</span>
        </div>

        {state.myStepSubmitted ? (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-5 text-center font-bold text-emerald-300">
            تم إرسال صياغتك! بانتظار باقي اللاعبين...
          </div>
        ) : !hasOpenedFlash ? (
          <div className="space-y-4 py-4 text-center">
            <p className="text-sm font-bold text-slate-300">
              عند الضغط ستظهر لك الإشاعة لمدة <strong className="text-amber-300">١٤ ثانية فقط</strong> ثم تختفي لتكتبها من ذاكرتك براحتك!
            </p>
            <button
              type="button"
              onClick={() => {
                soundFX.playReveal();
                triggerHaptic(30);
                onOpenFlash();
              }}
              className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-indigo-500 px-6 text-base font-extrabold text-white hover:bg-indigo-400"
            >
              <Eye className="h-5 w-5" />
              <span>جاهز أشوف الإشاعة 👀</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {flashActive ? (
              <div className="animate-pop-in space-y-3 rounded-2xl border border-indigo-400/50 bg-slate-950 p-5 text-center">
                <div className="flex items-center justify-between text-xs font-extrabold text-amber-400 tabular-nums">
                  <span>احفظها بسرعة!</span>
                  <span>{flashSecLeft} ث</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-amber-400 transition-all duration-200"
                    style={{ width: `${Math.min(100, (flashSecLeft / 14) * 100)}%` }}
                  />
                </div>
                <p className="pt-1 text-lg font-extrabold leading-relaxed text-white sm:text-xl">
                  &quot;{state.incomingText}&quot;
                </p>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playTick();
                    onCloseFlash();
                  }}
                  className="mt-2 inline-flex min-h-[40px] items-center justify-center rounded-xl border border-indigo-400/50 bg-indigo-500/20 px-4 text-xs font-extrabold text-indigo-200 hover:bg-indigo-500/30"
                >
                  قرأتها، ابدأ الكتابة ✍️
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-center text-xs font-extrabold text-rose-300">
                انتهى العرض الخاطف واختفت الإشاعة! اكتب ما تتذكره بهدوء الآن ✍️
              </div>
            )}

            <form onSubmit={handleSendRewrite} className="space-y-3">
              <label htmlFor="whisper-rewrite" className="block text-sm font-bold text-slate-200">
                أعد كتابة الإشاعة من ذاكرتك:
              </label>
              <textarea
                id="whisper-rewrite"
                rows={3}
                maxLength={160}
                value={rewriteInput}
                onChange={(e) => {
                  setRewriteInput(e.target.value);
                  if (err) setErr(null);
                }}
                placeholder="اكتب كل ما تذكرته من النص..."
                className="w-full rounded-2xl border border-slate-700 bg-slate-950 p-3.5 text-base font-bold text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                required
              />
              {err && (
                <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200">
                  {err}
                </div>
              )}
              <button
                type="submit"
                disabled={submitting || rewriteInput.trim().length < 2}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                <Send className="h-5 w-5" />
                <span>{submitting ? 'جاري الإرسال...' : 'تثبيت الصياغة'}</span>
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  if (state.phase === 'reveal_chains' && state.revealedChains) {
    const chain = state.revealedChains[state.revealChainIndex] ?? state.revealedChains[0];
    if (!chain) return null;
    const hasMoreChains = state.revealChainIndex + 1 < state.revealedChains.length;

    return (
      <div className="animate-pop-in space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-indigo-400 tabular-nums">
              سلسلة {state.revealChainIndex + 1} من {state.revealedChains.length}
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold text-white">
              إشاعة: {chain.originPlayerName}
            </h2>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={() => {
                soundFX.playTick();
                onNextChain();
              }}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
            >
              <SkipForward className="h-4 w-4" />
              <span>{hasMoreChains ? 'السلسلة التالية ⏭️' : 'الانتقال للتصويت 🗳️'}</span>
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {chain.steps.map((step, i) => (
            <div
              key={i}
              className="rounded-2xl border border-slate-800 bg-slate-950 p-4"
            >
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                <span className="text-amber-300">
                  {step.authorAvatar} {step.authorName}
                </span>
                <span className="text-slate-500">
                  {i === 0 ? 'البداية الأصلية' : `المحطة ${i}`}
                </span>
              </div>
              <p className="text-sm font-bold leading-relaxed text-white sm:text-base">
                &quot;{step.text}&quot;
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (state.phase === 'vote_awards' && state.revealedChains) {
    const alreadyVoted = Boolean(state.myDistortedVoteChainId && state.myMemoryVotePlayerId);
    const memoryCandidates = room.players.filter((p) => p.id !== room.myPlayerId);

    return (
      <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="text-center">
          <Award className="mx-auto mb-2 h-8 w-8 text-amber-400" />
          <h2 className="text-2xl font-extrabold text-white">جوائز حرب الإشاعات</h2>
          <p className="mt-1 text-xs font-bold text-slate-400">
            اختر أكثر سلسلة تحرّفت 🤣 وصاحب أقوى ذاكرة 🧠 (+٤٠ نقطة لكل فائز)
          </p>
        </div>

        {alreadyVoted ? (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-center font-bold text-emerald-300">
            تم تسجيل تصويتك للجوائز ✓ بانتظار البقية...
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-sm font-extrabold text-amber-300">١. أكثر إشاعة تحرّفت 🤣:</p>
              <div className="grid gap-2">
                {state.revealedChains.map((c) => {
                  const first = c.steps[0]?.text ?? '';
                  const last = c.steps[c.steps.length - 1]?.text ?? '';
                  const selected = distortedPick === c.chainId;
                  return (
                    <button
                      key={c.chainId}
                      type="button"
                      onClick={() => {
                        soundFX.playTick();
                        setDistortedPick(c.chainId);
                      }}
                      className={`rounded-2xl border p-3.5 text-right text-xs transition-colors ${
                        selected
                          ? 'border-amber-400 bg-amber-500/20 text-white'
                          : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <p className="font-extrabold text-amber-300">سلسلة {c.originPlayerName}</p>
                      <p className="mt-1 truncate text-slate-300">الأصل: &quot;{first}&quot;</p>
                      <p className="mt-0.5 truncate text-slate-400">النهاية: &quot;{last}&quot;</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-sm font-extrabold text-indigo-300">
                <Brain className="h-4 w-4" />
                <span>٢. صاحب أقوى ذاكرة 🧠:</span>
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {memoryCandidates.map((p) => {
                  const selected = memoryPick === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        soundFX.playTick();
                        setMemoryPick(p.id);
                      }}
                      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold ${
                        selected
                          ? 'border-indigo-400 bg-indigo-500/25 text-white'
                          : 'border-slate-800 bg-slate-950 text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <span>{p.avatar}</span>
                      <span className="truncate">{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={!distortedPick || !memoryPick}
              onClick={() => {
                soundFX.playSuccess();
                triggerHaptic(35);
                onVoteAwards(distortedPick, memoryPick);
              }}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              تثبيت التصويت ✅
            </button>
          </div>
        )}
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    return (
      <div className="animate-pop-in space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
        <h2 className="text-2xl font-extrabold text-white">نتائج حرب الإشاعات</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-950 p-4">
            <p className="text-xs font-bold text-amber-400">أكثر إشاعة تحرّفت 🤣</p>
            <p className="mt-1 text-lg font-extrabold text-white">
              {r.bestDistortedOwnerName || '—'}
            </p>
            {r.bestDistortedOwnerName && (
              <p className="mt-1 text-xs font-bold text-emerald-400">+٤٠ نقطة</p>
            )}
          </div>
          <div className="rounded-2xl bg-slate-950 p-4">
            <p className="text-xs font-bold text-indigo-400">أقوى ذاكرة 🧠</p>
            <p className="mt-1 text-lg font-extrabold text-white">
              {r.bestMemoryPlayerName || '—'}
            </p>
            {r.bestMemoryPlayerName && (
              <p className="mt-1 text-xs font-bold text-emerald-400">+٤٠ نقطة</p>
            )}
          </div>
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

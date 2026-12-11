import { useEffect, useState } from 'react';
import { Bomb, Flame, Send, ShieldAlert } from 'lucide-react';
import type { RoomClientSnapshot, TimeBombClientState } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: TimeBombClientState;
  onSubmitAnswer: (answer: string, targetId?: string) => Promise<{ ok: boolean; error?: string }>;
  onVeto: () => void;
  onNextPhase: () => void;
}

export function TimeBombGame({ room, state, onSubmitAnswer, onVeto, onNextPhase }: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [answer, setAnswer] = useState('');
  const [selectedTarget, setSelectedTarget] = useState<string | undefined>(undefined);
  const [vetoVisible, setVetoVisible] = useState(state.vetoActive);
  const [passError, setPassError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const explodedRoundRef = useRefCheck(room.currentRound, state.phase);

  // Host-only ticking audio so other players cannot identify bomb holder by sound
  useEffect(() => {
    if (!isHost || state.phase !== 'active') return;
    const id = setInterval(() => {
      soundFX.playTick();
    }, 850);
    return () => clearInterval(id);
  }, [isHost, state.phase]);

  // Reset input cleanly when bomb moves to someone else or a new round starts
  useEffect(() => {
    setSubmitting(false);
    setPassError(null);
    if (state.amIHolder && state.phase === 'active') {
      setAnswer('');
      setSelectedTarget(undefined);
    }
  }, [state.amIHolder, state.passCount, state.bombHolderId, state.phase, state.vetoAlert]);

  // Auto-hide 2.5s veto bar cleanly without extra broadcast
  useEffect(() => {
    if (!state.vetoActive || state.phase !== 'active') {
      setVetoVisible(false);
      return;
    }
    setVetoVisible(true);
    const t = setTimeout(() => setVetoVisible(false), 2600);
    return () => clearTimeout(t);
  }, [state.vetoActive, state.passCount, state.phase]);

  const otherPlayers = room.players.filter((p) => p.connected && p.id !== room.myPlayerId);

  const handleSubmit = async (e?: React.FormEvent, explicitTargetId?: string) => {
    e?.preventDefault();
    if (!state.amIHolder || submitting) return;
    const trimmed = answer.trim();
    if (trimmed.length < 2) {
      setPassError('اكتب إجابة واضحة من حرفين على الأقل!');
      soundFX.playAlert();
      return;
    }
    setSubmitting(true);
    setPassError(null);
    const res = await onSubmitAnswer(trimmed, explicitTargetId ?? selectedTarget);
    setSubmitting(false);
    if (!res.ok) {
      setPassError(res.error || 'إجابة مكررة أو غير صالحة');
      soundFX.playAlert();
    } else {
      setAnswer('');
      triggerHaptic(30);
    }
  };

  if (state.phase === 'exploded' && state.roundResult) {
    const r = state.roundResult;
    const iLost = r.loserId === room.myPlayerId;
    return (
      <div className="animate-pop-in space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400">
          <Flame className="h-9 w-9" />
        </div>
        <div>
          <p className="text-xs font-extrabold text-rose-400">بوووم! 💥 انفجرت القنبلة</p>
          <h2 className="mt-1 text-3xl font-extrabold text-white">
            انفجرت في يد {r.loserName}!
          </h2>
          <p className="mt-2 text-sm font-bold text-slate-300">
            {iLost
              ? 'حظ أوفر! خُصم منك ٢٠ نقطة — استعد للجولة التالية!'
              : 'نجوت من الانفجار! (+٢٥ نقطة لكل ناجٍ)'}
          </p>
        </div>
        <div className="rounded-2xl bg-slate-950 p-4 text-sm text-slate-300">
          التحدي كان: <strong className="text-amber-300">{r.prompt}</strong>
        </div>

        {r.answerHistory.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-right">
            <p className="mb-2.5 text-xs font-extrabold text-slate-400">
              سجل الإجابات الصحيحة ({r.answerHistory.length}):
            </p>
            <div className="flex flex-wrap gap-2">
              {r.answerHistory.map((item, idx) => (
                <span
                  key={`${item.playerName}_${idx}`}
                  className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200"
                >
                  <strong className="text-amber-300">{item.answer}</strong> · {item.playerName}
                </span>
              ))}
            </div>
          </div>
        )}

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

  return (
    <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
      {/* Uniform Stealth Prompt Box */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-center">
        <p className="text-xs font-bold text-amber-400">التحدي السريع · عداد متزامن على الجميع</p>
        <h2 className="mt-1.5 text-2xl font-extrabold leading-snug text-white sm:text-3xl">
          {state.prompt}
        </h2>
      </div>

      {/* Bomb Holder Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm">
        <span className="flex items-center gap-2 font-bold text-slate-200">
          <Bomb className="h-5 w-5 text-rose-400" />
          <span>
            القنبلة عند: <strong className="text-amber-300">{state.bombHolderName}</strong>
          </span>
        </span>
        <span className="text-xs font-bold text-slate-400 tabular-nums">
          التمريرات: {state.passCount}
        </span>
      </div>

      {state.vetoAlert && (
        <div
          role="alert"
          className="animate-pop-in rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-center text-sm font-extrabold text-rose-200"
        >
          {state.vetoAlert}
        </div>
      )}

      {state.amIHolder ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950 p-5">
          <p className="text-center text-base font-extrabold text-amber-300">
            القنبلة بيدك الآن! اكتب إجابة عربية جديدة ومررها بسرعة 💣
          </p>

          <div>
            <label htmlFor="time-bomb-answer" className="sr-only">
              إجابتك للتحدي
            </label>
            <input
              id="time-bomb-answer"
              type="text"
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                if (passError) setPassError(null);
              }}
              placeholder="اكتب إجابتك غير المكررة هنا..."
              maxLength={60}
              autoFocus
              className="w-full rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-base font-bold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {passError && (
            <p role="alert" className="text-center text-xs font-extrabold text-rose-300">
              {passError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || answer.trim().length < 2}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-lg font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
          >
            <Send className="h-5 w-5" />
            <span>{submitting ? 'جاري التحقق والتمرير...' : 'اعتماد الإجابة وتمرير القنبلة ⚡'}</span>
          </button>

          {otherPlayers.length > 1 && (
            <div>
              <p className="mb-2 text-center text-xs font-bold text-slate-400">
                أو اختر هدف التمرير مباشرة بعد كتابة الإجابة 🎯:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {otherPlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={submitting || answer.trim().length < 2}
                    onClick={() => {
                      setSelectedTarget(p.id);
                      void handleSubmit(undefined, p.id);
                    }}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-extrabold text-slate-200 hover:border-amber-400 disabled:opacity-45"
                  >
                    <span>{p.avatar}</span>
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-center text-sm font-bold text-slate-300">
          يكتب <strong className="text-white">{state.bombHolderName}</strong> إجابته الآن — ممنوع التكرار!
        </div>
      )}

      {/* Previous answers strip */}
      {state.previousAnswers.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
          <p className="mb-2 text-xs font-bold text-slate-400">
            الإجابات السابقة (ممنوع تكرارها):
          </p>
          <div className="flex flex-wrap gap-2">
            {state.previousAnswers.slice(-12).map((entry, idx) => (
              <span
                key={`${entry.playerId}_${idx}`}
                className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200"
              >
                {entry.answer}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 2.5s Veto Action for non-passer council members */}
      {vetoVisible && state.canVeto && state.lastPasserName && (
        <button
          type="button"
          disabled={state.alreadyVetoed}
          onClick={() => {
            if (state.alreadyVetoed) return;
            soundFX.playAlert();
            triggerHaptic(30);
            onVeto();
          }}
          className={`flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-extrabold transition-colors tabular-nums ${
            state.alreadyVetoed
              ? 'border-slate-700 bg-slate-950 text-slate-400'
              : 'border-rose-500/40 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          <span>
            {state.alreadyVetoed
              ? `تم الاعتراض على "${state.lastAnswerText ?? state.lastPasserName}" (${state.vetoCount}/${state.vetoThreshold})`
              : `رفض إجابة "${state.lastAnswerText ?? ''}" على ${state.lastPasserName}! 🚫 (${state.vetoCount}/${state.vetoThreshold})`}
          </span>
        </button>
      )}
    </div>
  );
}

function useRefCheck(currentRound: number, phase: TimeBombClientState['phase']) {
  const [playedRound, setPlayedRound] = useState<number | null>(null);
  useEffect(() => {
    if (phase === 'exploded' && playedRound !== currentRound) {
      setPlayedRound(currentRound);
      soundFX.playExplosion();
      triggerHaptic(50);
    }
  }, [phase, currentRound, playedRound]);
  return playedRound;
}

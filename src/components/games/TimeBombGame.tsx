import { useEffect, useRef, useState } from 'react';
import { Bomb, Flame, Send, ShieldAlert } from 'lucide-react';
import type { RoomClientSnapshot, TimeBombClientState } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: TimeBombClientState;
  onPassBomb: (targetId?: string) => Promise<{ ok: boolean; error?: string }>;
  onVeto: () => void;
  onNextPhase: () => void;
}

export function TimeBombGame({ room, state, onPassBomb, onVeto, onNextPhase }: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [passReady, setPassReady] = useState(state.canPassNow);
  const [vetoVisible, setVetoVisible] = useState(state.vetoActive);
  const [passError, setPassError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const explodedRoundRef = useRef<number | null>(null);

  // Host-only ticking audio so other players cannot identify bomb holder by sound
  useEffect(() => {
    if (!isHost || state.phase !== 'active') return;
    const id = setInterval(() => {
      soundFX.playTick();
    }, 850);
    return () => clearInterval(id);
  }, [isHost, state.phase]);

  // Explosion sound once when fuse blows
  useEffect(() => {
    if (state.phase === 'exploded' && explodedRoundRef.current !== room.currentRound) {
      explodedRoundRef.current = room.currentRound;
      soundFX.playExplosion();
      triggerHaptic(50);
    }
  }, [state.phase, room.currentRound]);

  // Unlock pass button smoothly after 850ms receive lock
  useEffect(() => {
    setSubmitting(false);
    setPassError(null);
    if (!state.amIHolder || state.phase !== 'active') {
      setPassReady(false);
      return;
    }
    if (state.canPassNow) {
      setPassReady(true);
      return;
    }
    setPassReady(false);
    const t = setTimeout(() => setPassReady(true), 850);
    return () => clearTimeout(t);
  }, [state.amIHolder, state.canPassNow, state.passCount, state.bombHolderId, state.phase, state.vetoAlert]);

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

  const handlePass = async (targetId?: string) => {
    if (!state.amIHolder || !passReady || submitting) return;
    setSubmitting(true);
    setPassError(null);
    const res = await onPassBomb(targetId);
    setSubmitting(false);
    if (!res.ok) {
      setPassError(res.error || 'انتظر لحظة قبل التمرير');
      soundFX.playAlert();
    } else {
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
      {/* Uniform Stealth Prompt Box (same dark slate across all phones) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-center">
        <p className="text-xs font-bold text-amber-400">التحدي السريع</p>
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
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950 p-5">
          <p className="text-center text-base font-extrabold text-amber-300">
            القنبلة بيدك الآن! أجب بصوتك ومررها بسرعة 💣
          </p>

          {passError && (
            <p className="text-center text-xs font-bold text-rose-300">{passError}</p>
          )}

          <button
            type="button"
            disabled={!passReady || submitting}
            onClick={() => void handlePass()}
            className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-lg font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
          >
            <Send className="h-5 w-5" />
            <span>{passReady ? 'مرّر للي بعدك ⚡' : 'قل إجابتك أولاً...'}</span>
          </button>

          {otherPlayers.length > 1 && (
            <div>
              <p className="mb-2 text-center text-xs font-bold text-slate-400">
                أو ارمها على لاعب محدد 🎯:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {otherPlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!passReady || submitting}
                    onClick={() => void handlePass(p.id)}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-extrabold text-slate-200 hover:border-amber-400 disabled:opacity-45"
                  >
                    <span>{p.avatar}</span>
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-center text-sm font-bold text-slate-300">
          استمع لإجابة <strong className="text-white">{state.bombHolderName}</strong> وتأكد أنها غير مكررة!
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
              ? `تم الاعتراض على ${state.lastPasserName} (${state.vetoCount}/${state.vetoThreshold})`
              : `مرفوضة / مكررة على ${state.lastPasserName}! 🚫 (${state.vetoCount}/${state.vetoThreshold})`}
          </span>
        </button>
      )}
    </div>
  );
}

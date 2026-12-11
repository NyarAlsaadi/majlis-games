import { useEffect, useState } from 'react';
import { ArrowLeftRight, Play, ShieldAlert, Shuffle, Timer, Trophy } from 'lucide-react';
import type { ChessClockClientState, ChessClockTeam, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: ChessClockClientState;
  onShuffleTeams: () => void;
  onSwapTeam: (targetPlayerId: string) => Promise<{ ok: boolean; error?: string }>;
  onStartRound: () => void;
  onPassTurn: () => Promise<{ ok: boolean; error?: string }>;
  onRejectPass: () => void;
  onNextPhase: () => void;
}

function formatClock(ms: number): string {
  const safe = Math.max(0, ms);
  const totalTenths = Math.floor(safe / 100);
  const secs = Math.floor(totalTenths / 10);
  const tenths = totalTenths % 10;
  return `${secs}.${tenths}ث`;
}

export function ChessClockGame({
  room,
  state,
  onShuffleTeams,
  onSwapTeam,
  onStartRound,
  onPassTurn,
  onRejectPass,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [now, setNow] = useState(() => Date.now());
  const [swapError, setSwapError] = useState<string | null>(null);
  const [submittingPass, setSubmittingPass] = useState(false);

  useEffect(() => {
    setSubmittingPass(false);
    setSwapError(null);
  }, [state.phase, state.activeTeam, state.passCount, room.currentRound]);

  useEffect(() => {
    if (state.phase !== 'duel') return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [state.phase, state.turnStartedAt]);

  const goldClockMs =
    state.phase === 'duel' && state.activeTeam === 'gold'
      ? Math.max(0, state.clocksMs.gold - Math.max(0, now - state.turnStartedAt))
      : state.clocksMs.gold;

  const purpleClockMs =
    state.phase === 'duel' && state.activeTeam === 'purple'
      ? Math.max(0, state.clocksMs.purple - Math.max(0, now - state.turnStartedAt))
      : state.clocksMs.purple;

  const goldPlayers = room.players.filter((p) => state.teams[p.id] === 'gold');
  const purplePlayers = room.players.filter((p) => state.teams[p.id] === 'purple');

  const canPass = state.phase === 'duel' && state.myTeam === state.activeTeam;
  const canReject =
    state.phase === 'duel' &&
    Boolean(state.lastPasserTeam) &&
    state.myTeam !== state.lastPasserTeam &&
    now <= state.rejectCooldownUntil;

  if (state.phase === 'setup') {
    const renderTeamCard = (team: ChessClockTeam, title: string, accent: string, list: typeof goldPlayers) => (
      <div className={`rounded-2xl border bg-slate-950 p-4 ${accent}`}>
        <h3 className="mb-3 text-base font-extrabold text-white">{title}</h3>
        <div className="space-y-2">
          {list.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-xl bg-slate-900 px-3 py-2 text-sm">
              <div className="flex items-center gap-2">
                <span>{p.avatar}</span>
                <span className="font-bold text-slate-100">{p.name}</span>
              </div>
              {isHost && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onSwapTeam(p.id);
                    if (!res.ok) setSwapError(res.error || 'لا يمكن النقل الآن');
                    else setSwapError(null);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:border-amber-400"
                >
                  نقل ⇄
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );

    return (
      <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="text-center">
          <h2 className="text-xl font-extrabold text-white">توزيع فريقَي ساعة الشطرنج</h2>
          <p className="mt-1 text-xs text-slate-400">
            لكل فريق ٩٠ ثانية مستقلة — من تصفر ساعته أولاً يخسر الجولة!
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {renderTeamCard('gold', 'الفريق الذهبي 🟡', 'border-amber-500/40', goldPlayers)}
          {renderTeamCard('purple', 'الفريق البنفسجي 🟣', 'border-violet-500/40', purplePlayers)}
        </div>

        {swapError && (
          <p role="alert" className="text-center text-xs font-bold text-rose-300">
            {swapError}
          </p>
        )}

        {isHost && (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onShuffleTeams}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-950 px-5 text-sm font-extrabold text-slate-200 hover:border-amber-400"
            >
              <Shuffle className="h-4 w-4" />
              <span>خلط عشوائي 🎲</span>
            </button>
            <button
              type="button"
              onClick={onStartRound}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>تشغيل الساعات! ⚡</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    const winnerLabel = r.winnerTeam === 'gold' ? 'الفريق الذهبي 🟡' : 'الفريق البنفسجي 🟣';
    return (
      <div className="animate-pop-in space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
          <Trophy className="h-8 w-8" />
        </div>
        <div>
          <p className="text-xs font-extrabold text-amber-400">انتهى وقت الخصم! ⏱️</p>
          <h2 className="mt-1 text-3xl font-extrabold text-white">فاز {winnerLabel}!</h2>
          <p className="mt-1.5 text-sm font-bold text-slate-300">
            +٨٠ نقطة لكل لاعب في {winnerLabel}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl border border-amber-500/30 bg-slate-950 p-4">
            <p className="text-xs font-bold text-amber-300">الساعة الذهبية 🟡</p>
            <p className="mt-1 text-xl font-extrabold text-white tabular-nums">
              {formatClock(r.finalClocksMs.gold)}
            </p>
          </div>
          <div className="rounded-2xl border border-violet-500/30 bg-slate-950 p-4">
            <p className="text-xs font-bold text-violet-300">الساعة البنفسجية 🟣</p>
            <p className="mt-1 text-xl font-extrabold text-white tabular-nums">
              {formatClock(r.finalClocksMs.purple)}
            </p>
          </div>
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 hover:bg-amber-400"
          >
            {room.currentRound >= room.totalRounds
              ? 'عرض النتائج النهائية 🏆'
              : 'المواجهة التالية ➡️'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
      {/* Dual Live Clocks */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className={`rounded-2xl border p-4 text-center transition-colors ${
            state.activeTeam === 'gold'
              ? 'border-amber-400 bg-amber-500/15'
              : 'border-slate-800 bg-slate-950 opacity-75'
          }`}
        >
          <p className="text-xs font-extrabold text-amber-300">الفريق الذهبي 🟡</p>
          <p className="mt-1 text-3xl font-extrabold text-white tabular-nums">
            {formatClock(goldClockMs)}
          </p>
          {state.activeTeam === 'gold' && (
            <span className="mt-1 inline-block text-[11px] font-bold text-amber-300">⏳ ساعته شغالة</span>
          )}
        </div>

        <div
          className={`rounded-2xl border p-4 text-center transition-colors ${
            state.activeTeam === 'purple'
              ? 'border-violet-400 bg-violet-500/15'
              : 'border-slate-800 bg-slate-950 opacity-75'
          }`}
        >
          <p className="text-xs font-extrabold text-violet-300">الفريق البنفسجي 🟣</p>
          <p className="mt-1 text-3xl font-extrabold text-white tabular-nums">
            {formatClock(purpleClockMs)}
          </p>
          {state.activeTeam === 'purple' && (
            <span className="mt-1 inline-block text-[11px] font-bold text-violet-300">⏳ ساعته شغالة</span>
          )}
        </div>
      </div>

      {/* Prompt Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-center">
        <p className="text-xs font-extrabold text-slate-400">
          دور: <strong className="text-amber-300">{state.activeSpeakerName}</strong> (
          {state.activeTeam === 'gold' ? 'الذهبي 🟡' : 'البنفسجي 🟣'})
        </p>
        <h2 className="mt-2 text-2xl font-extrabold leading-snug text-white sm:text-3xl">
          {state.prompt}
        </h2>
      </div>

      {state.lastActionNotice && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-center text-xs font-extrabold text-amber-200">
          {state.lastActionNotice}
        </div>
      )}

      {canPass ? (
        <button
          type="button"
          disabled={submittingPass}
          onClick={async () => {
            if (submittingPass) return;
            setSubmittingPass(true);
            soundFX.playTick();
            triggerHaptic(35);
            await onPassTurn();
            setSubmittingPass(false);
          }}
          className="flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-lg font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
        >
          <Timer className="h-6 w-6" />
          <span>حوّل الدور! ⏱️</span>
          <ArrowLeftRight className="h-5 w-5" />
        </button>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-center text-sm font-bold text-slate-300">
          ساعة الخصم تنقص الآن! راقب إجابة <strong>{state.activeSpeakerName}</strong>
        </div>
      )}

      {canReject && (
        <button
          type="button"
          onClick={() => {
            soundFX.playAlert();
            triggerHaptic(40);
            onRejectPass();
          }}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/50 bg-rose-500/20 px-4 text-sm font-extrabold text-rose-200 hover:bg-rose-500/30"
        >
          <ShieldAlert className="h-4 w-4" />
          <span>مرفوض! رجّع الدور 🚨</span>
        </button>
      )}
    </div>
  );
}

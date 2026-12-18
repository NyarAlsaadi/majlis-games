import { useEffect, useState } from 'react';
import { ArrowLeftRight, Play, ShieldAlert, Shuffle, Timer, Trophy } from 'lucide-react';
import type { ChessClockClientState, ChessClockTeam, RoomClientSnapshot } from '../../shared/types';
import { feedbackBuzzer, feedbackClockSwitch } from '../../utils/soundHaptics';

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
      <div className={`rounded-xl border bg-slate-950/60 p-4 ${accent}`}>
        <h3 className="mb-3 text-base font-extrabold text-white">{title}</h3>
        <div className="space-y-2">
          {list.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-xl bg-slate-900/90 px-3 py-2 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span>{p.avatar}</span>
                <span className="truncate font-bold text-slate-100">{p.name}</span>
              </div>
              {isHost && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onSwapTeam(p.id);
                    if (!res.ok) setSwapError(res.error || 'لا يمكن النقل الآن');
                    else setSwapError(null);
                  }}
                  className="min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-bold text-slate-200 hover:border-amber-400"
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
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="text-center">
          <h2 className="text-xl font-extrabold text-white">توزيع فريقَي ساعة الشطرنج</h2>
          <p className="mt-1.5 text-sm text-slate-400">
            لكل فريق ٩٠ ثانية مستقلة — من تصفر ساعته أولاً يخسر الجولة!
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {renderTeamCard('gold', 'الفريق الذهبي 🟡', 'border-amber-500/35', goldPlayers)}
          {renderTeamCard('purple', 'الفريق البنفسجي 🟣', 'border-violet-500/35', purplePlayers)}
        </div>

        {swapError && (
          <p role="alert" className="text-center text-sm font-bold text-rose-300">
            {swapError}
          </p>
        )}

        {isHost ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onShuffleTeams}
              className="flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950/70 px-5 py-3 text-sm font-extrabold text-slate-200 hover:border-amber-400"
            >
              <Shuffle className="h-4 w-4" />
              <span>خلط عشوائي 🎲</span>
            </button>
            <button
              type="button"
              onClick={onStartRound}
              className="flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-5 py-3.5 text-base font-extrabold text-slate-950 hover:bg-amber-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>ابدأ اللعب الآن 🚀</span>
            </button>
          </div>
        ) : (
          <p className="text-center text-sm font-bold text-slate-400">
            يرتب الهوست الفريقين الآن قبل تشغيل الساعات...
          </p>
        )}
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    const winnerLabel = r.winnerTeam === 'gold' ? 'الفريق الذهبي 🟡' : 'الفريق البنفسجي 🟣';
    return (
      <div className="animate-pop-in mx-auto max-w-xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
          <Trophy className="h-7 w-7" />
        </div>
        <div>
          <p className="text-xs font-extrabold text-amber-400">انتهى وقت الخصم! ⏱️</p>
          <h2 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">فاز {winnerLabel}!</h2>
          <p className="mt-1.5 text-sm font-bold text-slate-300">
            +٨٠ نقطة لكل لاعب في {winnerLabel}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-slate-950/70 p-4">
            <p className="text-xs font-bold text-amber-300">الساعة الذهبية 🟡</p>
            <p className="mt-1 text-xl font-extrabold text-white tabular-nums">
              {formatClock(r.finalClocksMs.gold)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-950/70 p-4">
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
            className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 hover:bg-amber-400"
          >
            {room.totalRounds !== null && room.currentRound >= room.totalRounds
              ? 'عرض النتائج النهائية 🏆'
              : 'المواجهة التالية ➡️'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-white/10 bg-[#0E1117]/95 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-6">
      {/* High-Contrast OLED Dual Digital Clocks */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className={`rounded-2xl border-2 bg-[#07080B] p-4 text-center transition-colors ${
            state.activeTeam === 'gold'
              ? 'border-[#D4A359] shadow-[inset_0_1px_0_rgba(212,163,89,0.3)]'
              : 'border-white/10 opacity-70'
          }`}
        >
          <p className="text-xs font-extrabold text-[#E9C686]">الفريق الذهبي 🟡</p>
          <p className="timer-digits mt-1.5 text-4xl font-black tracking-tight text-white tabular-nums sm:text-5xl">
            {formatClock(goldClockMs)}
          </p>
          {state.activeTeam === 'gold' && (
            <p className="mt-1.5 text-xs font-bold text-[#E9C686]">ساعته شغالة</p>
          )}
        </div>

        <div
          className={`rounded-2xl border-2 bg-[#07080B] p-4 text-center transition-colors ${
            state.activeTeam === 'purple'
              ? 'border-[#7B74D4] shadow-[inset_0_1px_0_rgba(123,116,212,0.35)]'
              : 'border-white/10 opacity-70'
          }`}
        >
          <p className="text-xs font-extrabold text-violet-300">الفريق البنفسجي 🟣</p>
          <p className="timer-digits mt-1.5 text-4xl font-black tracking-tight text-white tabular-nums sm:text-5xl">
            {formatClock(purpleClockMs)}
          </p>
          {state.activeTeam === 'purple' && (
            <p className="mt-1.5 text-xs font-bold text-violet-300">ساعته شغالة</p>
          )}
        </div>
      </div>

      {/* Prompt Card */}
      <div className="rounded-xl bg-slate-950/60 p-5 text-center">
        <p className="text-xs font-extrabold text-slate-400 sm:text-sm">
          دور: <strong className="text-amber-300">{state.activeSpeakerName}</strong> (
          {state.activeTeam === 'gold' ? 'الذهبي 🟡' : 'البنفسجي 🟣'})
        </p>
        <h2 className="mt-2 text-2xl font-extrabold leading-snug text-white sm:text-3xl">
          {state.prompt}
        </h2>
      </div>

      {state.lastActionNotice && (
        <div className="rounded-xl bg-slate-950/60 px-4 py-2.5 text-center text-sm font-extrabold text-amber-200">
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
            feedbackClockSwitch();
            await onPassTurn();
            setSubmittingPass(false);
          }}
          className="flex min-h-[104px] w-full items-center justify-center gap-3 whitespace-nowrap rounded-2xl border border-[#F3D79B]/50 bg-gradient-to-b from-[#E9C686] to-[#C88E38] px-6 py-5 text-2xl font-black text-[#07080B] shadow-[0_6px_0_#7E5419,inset_0_1px_0_rgba(255,255,255,0.45)] transition-transform active:translate-y-[3px] active:shadow-[0_2px_0_#7E5419] disabled:opacity-50"
        >
          <Timer className="h-7 w-7" />
          <span>حوّل الدور! ⏱️</span>
          <ArrowLeftRight className="h-6 w-6" />
        </button>
      ) : (
        <p className="rounded-xl bg-slate-950/60 p-4 text-center text-sm font-bold text-slate-300">
          ساعة الخصم تنقص الآن! راقب إجابة <strong>{state.activeSpeakerName}</strong>
        </p>
      )}

      {canReject && (
        <button
          type="button"
          onClick={() => {
            feedbackBuzzer();
            onRejectPass();
          }}
          className="flex min-h-[54px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-rose-500/50 bg-rose-500/20 px-4 text-base font-extrabold text-rose-200 hover:bg-rose-500/30"
        >
          <ShieldAlert className="h-5 w-5" />
          <span>مرفوض! رجّع الدور 🚨</span>
        </button>
      )}
    </div>
  );
}

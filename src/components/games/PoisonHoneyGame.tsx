import { Check, Coins, Flame, Lock, Play, Shuffle, Skull, Sparkles, Trophy, Unlock } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PoisonHoneyClientState, PoisonHoneyTeam, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  room: RoomClientSnapshot;
  state: PoisonHoneyClientState;
  onShuffleTeams: () => void;
  onSwapTeam: (targetPlayerId: string) => Promise<{ ok: boolean; error?: string }>;
  onStartRound: () => void;
  onToggleCard: (index: number) => void;
  onLockTrap: () => Promise<{ ok: boolean; error?: string }>;
  onTasteCard: (index: number) => void;
  onBankPoints: () => Promise<{ ok: boolean; error?: string }>;
  onNextPhase: () => void;
}

export function PoisonHoneyGame({
  room,
  state,
  onShuffleTeams,
  onSwapTeam,
  onStartRound,
  onToggleCard,
  onLockTrap,
  onTasteCard,
  onBankPoints,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shieldTraps, setShieldTraps] = useState(false);

  useEffect(() => {
    setErrorMsg(null);
    setBusy(false);
    setShieldTraps(false);
  }, [state.phase, state.eatenSafeCount, room.currentRound]);

  const honeyPlayers = room.players.filter((p) => state.teams[p.id] === 'honey');
  const waspPlayers = room.players.filter((p) => state.teams[p.id] === 'wasp');
  const teamLabel = (t: PoisonHoneyTeam) => (t === 'honey' ? 'فريق العسل 🍯' : 'فريق الدبور 🐝');

  if (state.phase === 'setup') {
    const renderTeam = (team: PoisonHoneyTeam, title: string, accent: string, list: typeof honeyPlayers) => (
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
                    if (!res.ok) setErrorMsg(res.error || 'لا يمكن النقل');
                    else setErrorMsg(null);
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
          <h2 className="text-xl font-extrabold text-white">تشكيل فرق دسّ السمّ في العسل</h2>
          <p className="mt-1.5 text-sm text-slate-400">
            ٦ خيارات حقيقية مضمونة! يزرع فريق السمّ سراً، ويحاول الفريق الآخر تذوق العسل وحفظ نقاطه قبل الفخ.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {renderTeam('honey', 'فريق العسل 🍯', 'border-amber-500/35', honeyPlayers)}
          {renderTeam('wasp', 'فريق الدبور 🐝', 'border-rose-500/35', waspPlayers)}
        </div>
        {errorMsg && (
          <p role="alert" className="text-center text-sm font-bold text-rose-300">
            {errorMsg}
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
            يرتب الهوست الفريقين الآن قبل بدء الجولة...
          </p>
        )}
      </div>
    );
  }

  if (state.phase === 'turn_result' && state.turnSummary) {
    const s = state.turnSummary;
    return (
      <div className="animate-pop-in mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center">
        <div
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl ${
            s.hitPoison ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-300'
          }`}
        >
          {s.hitPoison ? <Skull className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
        </div>
        <div>
          <h2 className="text-2xl font-extrabold text-white">
            {s.hitPoison ? '☠️ وقعوا في فخ السمّ!' : '🍯 نجا المتذوقون وحفظوا نقاطهم!'}
          </h2>
          <p className="mt-1.5 text-sm font-bold text-slate-300">
            {s.hitPoison
              ? `${teamLabel(s.placingTeam)} كسب +${s.placingPointsEarned} نقطة!`
              : `${teamLabel(s.tastingTeam)} حفظ +${s.tastingPointsEarned} نقطة!`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {state.cards.map((card) => (
            <div
              key={card.index}
              className={`rounded-xl border p-3 text-sm font-extrabold ${
                card.isPoison
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              {card.isPoison ? '☠️ ' : '🍯 '}
              {card.text}
            </div>
          ))}
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 hover:bg-amber-400"
          >
            متابعة الجولة ➡️
          </button>
        )}
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    const winText =
      r.winnerTeam === 'tie'
        ? 'تعادل الفريقين 🤝'
        : `تفوّق ${teamLabel(r.winnerTeam)}! 🏆`;
    return (
      <div className="animate-pop-in mx-auto max-w-xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
          <Trophy className="h-7 w-7" />
        </div>
        <h2 className="text-2xl font-extrabold text-white sm:text-3xl">{winText}</h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-950/70 p-4">
            <p className="text-xs font-bold text-amber-300">فريق العسل 🍯</p>
            <p className="mt-1 text-2xl font-extrabold text-white tabular-nums">{r.teamScores.honey}</p>
          </div>
          <div className="rounded-xl bg-slate-950/70 p-4">
            <p className="text-xs font-bold text-rose-300">فريق الدبور 🐝</p>
            <p className="mt-1 text-2xl font-extrabold text-white tabular-nums">{r.teamScores.wasp}</p>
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
              : 'الجولة التالية ➡️'}
          </button>
        )}
      </div>
    );
  }

  const placingCountSelected = state.cards.filter((c) => c.selectedPoison).length;

  return (
    <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3 text-xs font-extrabold sm:text-sm">
        <span className="text-amber-300 tabular-nums">🍯 العسل: {state.teamScores.honey}</span>
        <span className="text-slate-300">
          {state.phase === 'plant'
            ? `يزرع السمّ: ${teamLabel(state.placingTeam)}`
            : `يتذوق العسل: ${teamLabel(state.tastingTeam)}`}
        </span>
        <span className="text-rose-300 tabular-nums">🐝 الدبور: {state.teamScores.wasp}</span>
      </div>

      <div className="rounded-xl bg-slate-950/60 p-4 text-center">
        <p className="text-xs font-extrabold text-amber-400">{state.category}</p>
        <h2 className="mt-1 text-xl font-extrabold text-white sm:text-2xl">{state.prompt}</h2>
        <p className="mt-2 text-sm text-slate-300">
          {state.phase === 'plant'
            ? state.isPlacingTeam
              ? `اختر ${state.poisonCountRequired === 2 ? 'بطاقتين لتسميمهما' : 'بطاقة واحدة لتسميمها'} سراً ثم اضغط اعتماد:`
              : `ينتظر فريقكم قيام ${teamLabel(state.placingTeam)} بدسّ السمّ في الخيارات...`
            : state.isTastingTeam
              ? `الرصيد غير المحفوظ: +${state.bankedTurnPoints} نقطة · اختر بطاقة آمنة أو احفظ نقاطك الآن!`
              : `يتذوق ${teamLabel(state.tastingTeam)} الآن — راقبوا هل سيقعون في السمّ!`}
        </p>
      </div>

      {state.lastActionNotice && (
        <div className="rounded-xl bg-slate-950/60 px-4 py-2.5 text-center text-sm font-extrabold text-amber-200">
          {state.lastActionNotice}
        </div>
      )}

      {state.phase === 'plant' && state.isPlacingTeam && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShieldTraps((prev) => !prev)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-xs font-extrabold text-slate-200 hover:border-amber-400"
          >
            {shieldTraps ? <Unlock className="h-3.5 w-3.5 text-amber-400" /> : <Lock className="h-3.5 w-3.5 text-slate-400" />}
            <span>{shieldTraps ? 'إظهار اختيار السمّ' : '🔒 إخفاء اختيار السمّ'}</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {state.cards.map((card) => {
          const canPlantClick = state.phase === 'plant' && state.isPlacingTeam;
          const canTasteClick = state.phase === 'taste' && state.isTastingTeam && !card.revealed;
          const showSelectedPoison = card.selectedPoison && !card.revealed && !shieldTraps;

          return (
            <button
              key={card.index}
              type="button"
              disabled={!canPlantClick && !canTasteClick}
              onClick={() => {
                soundFX.playTick();
                triggerHaptic(25);
                if (canPlantClick) onToggleCard(card.index);
                else if (canTasteClick) onTasteCard(card.index);
              }}
              className={`flex min-h-[72px] flex-col items-center justify-center rounded-xl border p-3.5 text-center text-sm font-extrabold transition-colors disabled:cursor-default ${
                card.revealed
                  ? card.isPoison
                    ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                    : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                  : showSelectedPoison
                    ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                    : canPlantClick || canTasteClick
                      ? 'border-slate-700 bg-slate-950/70 text-white hover:border-amber-400'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 opacity-75'
              }`}
            >
              <span>{card.text}</span>
              {showSelectedPoison && (
                <span className="mt-1 text-xs text-rose-300">☠️ مسموم</span>
              )}
              {card.revealed && (
                <span className="mt-1 text-xs">
                  {card.isPoison ? '☠️ سمّ!' : '🍯 عسل (+٣٠)'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <p role="alert" className="text-center text-sm font-bold text-rose-300">
          {errorMsg}
        </p>
      )}

      {state.phase === 'plant' && state.isPlacingTeam && (
        <button
          type="button"
          disabled={busy || placingCountSelected !== state.poisonCountRequired}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            const res = await onLockTrap();
            setBusy(false);
            if (!res.ok) setErrorMsg(res.error || 'اختر عدد السموم المطلوب');
            else soundFX.playSuccess();
          }}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-rose-500 px-6 py-3.5 text-base font-extrabold text-white hover:bg-rose-400 disabled:opacity-50"
        >
          <Flame className="h-5 w-5" />
          <span>تثبيت الفخ وبدء التذوق ☠️</span>
        </button>
      )}

      {state.phase === 'taste' && state.isTastingTeam && (
        <button
          type="button"
          disabled={busy || state.eatenSafeCount < 1}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            const res = await onBankPoints();
            setBusy(false);
            if (!res.ok) setErrorMsg(res.error || 'تذوق بطاقة واحدة على الأقل أولاً');
            else {
              soundFX.playSuccess();
              triggerHaptic(35);
            }
          }}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-45"
        >
          <Coins className="h-5 w-5" />
          <span>
            {state.eatenSafeCount < 1
              ? 'تذوق بطاقة واحدة على الأقل...'
              : `اكتفينا واحفظوا النقاط (+${state.bankedTurnPoints}) 🏦`}
          </span>
          <Check className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

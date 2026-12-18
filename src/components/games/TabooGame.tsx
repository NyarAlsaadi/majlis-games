import { useEffect, useState } from 'react';
import { ArrowLeftRight, Bell, Check, Lock, Play, Shuffle, SkipForward, Unlock, Users } from 'lucide-react';
import type { RoomClientSnapshot, TabooClientState } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { feedbackBuzzer, feedbackSuccess } from '../../utils/soundHaptics';

interface Props {
  room: RoomClientSnapshot;
  state: TabooClientState;
  onShuffleTeams: () => void;
  onSwapTeam: (targetPlayerId: string) => Promise<{ ok: boolean; error?: string }>;
  onStartRound: () => void;
  onCorrect: () => void;
  onSkip: () => void;
  onBuzz: () => Promise<{ ok: boolean; error?: string }>;
  onNextPhase: () => void;
}

export function TabooGame({
  room,
  state,
  onShuffleTeams,
  onSwapTeam,
  onStartRound,
  onCorrect,
  onSkip,
  onBuzz,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [swapError, setSwapError] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const [cardHidden, setCardHidden] = useState(false);

  useEffect(() => {
    setSwapError(null);
    setCardHidden(false);
  }, [state.phase, room.currentRound]);

  useEffect(() => {
    if (state.phase !== 'turn') return;
    if (state.buzzerLockedUntil <= Date.now()) return;
    setNow(Date.now());
    const id = setInterval(() => {
      const cur = Date.now();
      setNow(cur);
      if (cur >= state.buzzerLockedUntil) clearInterval(id);
    }, 150);
    return () => clearInterval(id);
  }, [state.phase, state.buzzerLockedUntil]);

  const falconsPlayers = room.players.filter((p) => state.teams[p.id] === 'falcons');
  const wolvesPlayers = room.players.filter((p) => state.teams[p.id] === 'wolves');

  if (state.phase === 'setup') {
    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-white">تشكيل فريقَي الكلمات الممنوعة</h2>
            <p className="mt-1 text-sm text-slate-400">
              يحتاج كل فريق لاعبين اثنين على الأقل للتناوب على الشرح والتخمين.
            </p>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={() => {
                soundFX.playTick();
                setSwapError(null);
                onShuffleTeams();
              }}
              className="flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-xs font-extrabold text-amber-300 hover:border-amber-400"
            >
              <Shuffle className="h-4 w-4" />
              <span>تبديل عشوائي 🔀</span>
            </button>
          )}
        </div>

        {swapError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-center text-sm font-bold text-rose-200"
          >
            {swapError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { key: 'falcons' as const, title: 'فريق الصقور 🦅', list: falconsPlayers, accent: 'text-amber-300' },
            { key: 'wolves' as const, title: 'فريق الذيابة 🐺', list: wolvesPlayers, accent: 'text-cyan-300' }
          ].map((team) => (
            <div key={team.key} className="rounded-xl bg-slate-950/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className={`flex items-center gap-1.5 text-base font-extrabold ${team.accent}`}>
                  <Users className="h-4 w-4" />
                  <span>{team.title}</span>
                </h3>
                <span className="text-xs font-bold text-slate-400 tabular-nums">
                  {team.list.length} لاعبين
                </span>
              </div>
              <ul className="space-y-2">
                {team.list.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/90 px-3 py-2 text-sm font-bold text-white"
                  >
                    <span className="truncate">
                      {p.avatar} {p.name}
                    </span>
                    {isHost && (
                      <button
                        type="button"
                        onClick={async () => {
                          setSwapError(null);
                          const res = await onSwapTeam(p.id);
                          if (!res.ok) {
                            setSwapError(res.error || 'تعذر نقل اللاعب');
                            soundFX.playAlert();
                          } else {
                            soundFX.playTick();
                          }
                        }}
                        aria-label={`نقل ${p.name} للفريق الآخر`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:text-amber-300"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {isHost ? (
          <button
            type="button"
            onClick={() => {
              soundFX.playReveal();
              triggerHaptic(35);
              onStartRound();
            }}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-cyan-500 px-6 py-3.5 text-base font-extrabold text-slate-950 hover:bg-cyan-400"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>ابدأ اللعب الآن 🚀</span>
          </button>
        ) : (
          <p className="text-center text-sm font-bold text-slate-400">
            يرتب الهوست الفريقين الآن قبل بدء التحدي...
          </p>
        )}
      </div>
    );
  }

  if (state.phase === 'turn') {
    const activeTeamLabel = state.activeTeam === 'falcons' ? 'الصقور 🦅' : 'الذيابة 🐺';
    const buzzerCooldown = now < state.buzzerLockedUntil;
    const skipsLeft = Math.max(0, state.maxSkips - state.skipsUsed);

    return (
      <div className="mx-auto max-w-2xl space-y-4">
        {/* Live Team Scoreboard */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className={`rounded-2xl border p-3.5 text-center ${
              state.activeTeam === 'falcons'
                ? 'border-amber-400/60 bg-slate-900/90'
                : 'border-slate-800 bg-slate-900/60'
            }`}
          >
            <p className="text-xs font-extrabold text-amber-300">فريق الصقور 🦅</p>
            <p className="mt-1 text-3xl font-extrabold text-white tabular-nums">
              {state.teamScores.falcons}
            </p>
          </div>
          <div
            className={`rounded-2xl border p-3.5 text-center ${
              state.activeTeam === 'wolves'
                ? 'border-cyan-400/60 bg-slate-900/90'
                : 'border-slate-800 bg-slate-900/60'
            }`}
          >
            <p className="text-xs font-extrabold text-cyan-300">فريق الذيابة 🐺</p>
            <p className="mt-1 text-3xl font-extrabold text-white tabular-nums">
              {state.teamScores.wolves}
            </p>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3 text-sm font-bold">
            <span className="text-slate-300">
              الدور: <strong className="text-white">{activeTeamLabel}</strong> · الشارح:{' '}
              <strong className="text-amber-300">{state.describerName}</strong>
            </span>
            <span className="font-extrabold text-amber-300 tabular-nums">
              حصيلة الدور: {state.turnPoints}
            </span>
          </div>

          {state.lastActionNotice && (
            <div
              role="status"
              className="animate-pop-in rounded-xl bg-slate-950/70 px-3 py-2 text-center text-sm font-extrabold text-amber-300"
            >
              {state.lastActionNotice}
            </div>
          )}

          {(state.isDescriber || state.isOpponent) && state.card ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-950/60 p-5 text-center">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-400">
                    {state.isDescriber ? 'الكلمة المطلوب شرحها' : 'راقب نطق الشارح بدقة!'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setCardHidden((prev) => !prev)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-slate-200 hover:border-amber-400"
                  >
                    {cardHidden ? <Unlock className="h-3.5 w-3.5 text-amber-400" /> : <Lock className="h-3.5 w-3.5 text-slate-400" />}
                    <span>{cardHidden ? 'إظهار البطاقة' : '🔒 إخفاء'}</span>
                  </button>
                </div>

                {cardHidden ? (
                  <div className="mt-4 rounded-xl border border-dashed border-slate-800 bg-slate-900/60 py-8 text-xs font-bold text-slate-400">
                    🔒 تم إخفاء البطاقة عن الموجودين حولك
                  </div>
                ) : (
                  <>
                    <h2 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
                      {state.card.word}
                    </h2>

                    <div className="mt-5 border-t border-slate-800 pt-4">
                      <p className="mb-2.5 text-xs font-extrabold text-rose-400">
                        الكلمات الممنوعة 🚫
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {state.card.forbidden.map((word, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl bg-slate-900/90 px-3 py-2.5 text-sm font-extrabold text-rose-200"
                          >
                            {word}
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {state.isDescriber ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => {
                      feedbackSuccess();
                      onCorrect();
                    }}
                    className="flex min-h-[92px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-emerald-500 px-5 py-4 text-xl font-black text-slate-950 transition-transform active:scale-[0.98] hover:bg-emerald-400 sm:col-span-2"
                  >
                    <Check className="h-6 w-6" />
                    <span>كلمة صح ✅</span>
                  </button>
                  <button
                    type="button"
                    disabled={skipsLeft <= 0}
                    onClick={() => {
                      if (skipsLeft <= 0) return;
                      soundFX.playTick();
                      triggerHaptic(20);
                      onSkip();
                    }}
                    className="flex min-h-[60px] items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-slate-700 bg-slate-950/70 px-4 text-sm font-extrabold text-slate-200 hover:border-amber-400 disabled:opacity-45 tabular-nums sm:min-h-[92px]"
                  >
                    <SkipForward className="h-4 w-4" />
                    <span>تخطي ({state.skipsUsed}/{state.maxSkips})</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={buzzerCooldown}
                  onClick={async () => {
                    if (buzzerCooldown) return;
                    feedbackBuzzer();
                    await onBuzz();
                  }}
                  className="flex min-h-[88px] w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl bg-rose-500 px-6 py-4 text-xl font-black text-white transition-transform active:scale-[0.98] hover:bg-rose-400 disabled:opacity-50"
                >
                  <Bell className="h-6 w-6" />
                  <span>{buzzerCooldown ? 'تم تسجيل المخالفة...' : 'زمارة المخالفة! 🚨'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-slate-950/60 p-6 text-center">
              <p className="text-lg font-extrabold text-white">
                زميلك <span className="text-amber-300">{state.describerName}</span> يشرح الكلمة الآن!
              </p>
              <p className="mt-2 text-sm text-slate-300">
                اسمع وصفه وخمّن الإجابة بصوتك بأسرع ما يمكن 🗣️
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (state.phase === 'turn_result' && state.turnSummary) {
    const t = state.turnSummary;
    const teamLabel = t.team === 'falcons' ? 'فريق الصقور 🦅' : 'فريق الذيابة 🐺';
    return (
      <div className="animate-pop-in mx-auto max-w-xl space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center">
        <p className="text-xs font-bold text-cyan-400">انتهى دور {teamLabel}</p>
        <h2 className="text-2xl font-extrabold text-white">الشارح: {t.describerName}</h2>
        <div className="grid grid-cols-3 gap-2.5 rounded-xl bg-slate-950/70 p-4 tabular-nums">
          <div>
            <p className="text-xs font-bold text-slate-400">الصحيحة</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-400">{t.correctCount}</p>
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400">المخالفات</p>
            <p className="mt-1 text-2xl font-extrabold text-rose-400">{t.buzzCount}</p>
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400">الصافي</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-400">{t.pointsEarned}</p>
          </div>
        </div>
        {isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-cyan-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            التالي ➡️
          </button>
        )}
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    return (
      <div className="animate-pop-in mx-auto max-w-xl space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center">
        <h2 className="text-2xl font-extrabold text-white">
          {r.winnerTeam === 'tie'
            ? 'تعادل مثير بين الصقور والذيابة!'
            : r.winnerTeam === 'falcons'
              ? 'فاز فريق الصقور 🦅 بالجولة!'
              : 'فاز فريق الذيابة 🐺 بالجولة!'}
        </h2>
        <div className="grid grid-cols-2 gap-3 tabular-nums">
          <div className="rounded-xl bg-slate-950/70 p-4">
            <p className="text-xs font-bold text-amber-300">الصقور 🦅</p>
            <p className="mt-1 text-3xl font-extrabold text-white">{r.teamScores.falcons}</p>
          </div>
          <div className="rounded-xl bg-slate-950/70 p-4">
            <p className="text-xs font-bold text-cyan-300">الذيابة 🐺</p>
            <p className="mt-1 text-3xl font-extrabold text-white">{r.teamScores.wolves}</p>
          </div>
        </div>
        {isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            {room.totalRounds !== null && room.currentRound >= room.totalRounds
              ? 'عرض النتائج النهائية 🏆'
              : 'الجولة التالية ➡️'}
          </button>
        )}
      </div>
    );
  }

  return null;
}

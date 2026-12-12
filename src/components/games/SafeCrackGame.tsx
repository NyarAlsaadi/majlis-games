import { useEffect, useState } from 'react';
import { Check, KeyRound, Lock, Play, Send, Shuffle, Trophy } from 'lucide-react';
import type { RoomClientSnapshot, SafeCrackClientState, SafeCrackTeam } from '../../shared/types';
import { normalizeDigits } from '../../utils/digits';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { NumericKeypad } from '../ui/NumericKeypad';

interface Props {
  room: RoomClientSnapshot;
  state: SafeCrackClientState;
  onShuffleTeams: () => void;
  onSwapTeam: (targetPlayerId: string) => Promise<{ ok: boolean; error?: string }>;
  onStartRound: () => void;
  onSubmitGuess: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onNextPhase: () => void;
}

export function SafeCrackGame({
  room,
  state,
  onShuffleTeams,
  onSwapTeam,
  onStartRound,
  onSubmitGuess,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [guessInput, setGuessInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setGuessInput('');
    setErrorMsg(null);
    setSubmitting(false);
  }, [state.phase, room.currentRound]);

  const redPlayers = room.players.filter((p) => state.teams[p.id] === 'red');
  const bluePlayers = room.players.filter((p) => state.teams[p.id] === 'blue');
  const myAttempts = state.myTeam === 'red' ? state.redAttempts : state.blueAttempts;

  const submitCode = async (rawCode: string) => {
    if (submitting) return;
    const normalized = normalizeDigits(rawCode).replace(/\D/g, '').slice(0, 4);
    if (normalized.length !== 4 || new Set(normalized.split('')).size !== 4) {
      setErrorMsg('أدخل ٤ أرقام مختلفة (بدون تكرار رقم)');
      soundFX.playAlert();
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const res = await onSubmitGuess(normalized);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'تخمين غير صالح');
      soundFX.playAlert();
    } else {
      setGuessInput('');
      soundFX.playTick();
      triggerHaptic(30);
    }
  };

  useEffect(() => {
    if (state.phase !== 'race') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const norm = normalizeDigits(e.key);
      if (/^[0-9]$/.test(norm)) {
        e.preventDefault();
        setGuessInput((prev) => {
          if (prev.length >= 4 || prev.includes(norm)) return prev;
          return `${prev}${norm}`.slice(0, 4);
        });
        setErrorMsg(null);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setGuessInput((prev) => prev.slice(0, -1));
        setErrorMsg(null);
      } else if (e.key === 'Enter' && guessInput.length === 4) {
        e.preventDefault();
        void submitCode(guessInput);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guessInput, state.phase, submitting]);

  const handleGuessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCode(guessInput);
  };

  if (state.phase === 'setup') {
    const renderTeam = (team: SafeCrackTeam, title: string, accent: string, list: typeof redPlayers) => (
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
                    if (!res.ok) setErrorMsg(res.error || 'لا يمكن النقل');
                    else setErrorMsg(null);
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
          <h2 className="text-xl font-extrabold text-white">توزيع فرق كسر الخزنة</h2>
          <p className="mt-1 text-xs text-slate-400">
            لكل فريق خزنة خاصة من ٤ أرقام مختلفة وحل وحيد — تتوزع الأدلة بين زملائك بالتساوي!
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {renderTeam('red', 'الفريق الأحمر 🔴', 'border-rose-500/40', redPlayers)}
          {renderTeam('blue', 'الفريق الأزرق 🔵', 'border-sky-500/40', bluePlayers)}
        </div>

        {errorMsg && (
          <p role="alert" className="text-center text-xs font-bold text-rose-300">
            {errorMsg}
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
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-indigo-500 px-5 text-sm font-extrabold text-white hover:bg-indigo-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>ابدأ سباق الـ ١٠٠ ثانية ⚡</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    return (
      <div className="animate-pop-in space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400">
          <Trophy className="h-8 w-8" />
        </div>
        <div>
          <h2 className="text-3xl font-extrabold text-white">
            {r.winnerTeam === 'red'
              ? 'كسر الفريق الأحمر الخزنة أولاً! 🔴'
              : r.winnerTeam === 'blue'
                ? 'كسر الفريق الأزرق الخزنة أولاً! 🔵'
                : 'انتهت الـ ١٠٠ ثانية ولم تُكسر الخزنة ⏱️'}
          </h2>
          <p className="mt-2 text-sm font-bold text-slate-300">
            {r.winnerTeam === 'none'
              ? 'لم يحصل أي فريق على النقاط هذه الجولة'
              : '+١٠٠ نقطة لكل عضو في الفريق الفائز!'}
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-500/30 bg-slate-950 p-4">
          <p className="text-xs font-bold text-slate-400">الرمز السري للخزنة:</p>
          <p dir="ltr" className="mt-1 text-3xl font-extrabold tracking-[0.3em] text-amber-300 tabular-nums">
            {r.secretCode}
          </p>
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 hover:bg-amber-400"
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
      {/* Race Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-xs font-extrabold">
        <span className="text-rose-300 tabular-nums">🔴 محاولات الأحمر: {state.redAttempts.length}</span>
        <span className="text-amber-300">
          أنت في: {state.myTeam === 'red' ? 'الفريق الأحمر 🔴' : 'الفريق الأزرق 🔵'}
        </span>
        <span className="text-sky-300 tabular-nums">🔵 محاولات الأزرق: {state.blueAttempts.length}</span>
      </div>

      {state.turnNotice && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-center text-xs font-extrabold text-amber-200">
          {state.turnNotice}
        </div>
      )}

      {/* Private Team Clues Assigned to This Player */}
      <div className="rounded-2xl border border-indigo-500/30 bg-slate-950 p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-extrabold text-indigo-300">
          <KeyRound className="h-4 w-4" />
          <span>أدلتك الخاصة على جوالك (شاركها مع زملائك فقط!):</span>
        </div>
        {state.myClues.length === 0 ? (
          <p className="text-xs text-slate-400">كل الأدلة موزعة على بقية أعضاء فريقك — تواصل معهم!</p>
        ) : (
          <ul className="space-y-2">
            {state.myClues.map((clue) => (
              <li
                key={clue.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-slate-100 sm:text-sm"
              >
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-indigo-400" />
                  <span>{clue.text}</span>
                </span>
                {clue.redistributedFromName && (
                  <span className="text-[11px] font-bold text-amber-300">
                    (منقول من {clue.redistributedFromName})
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 4-Digit Guess Form */}
      <form onSubmit={(e) => void handleGuessSubmit(e)} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950 p-5">
        <label htmlFor="safe-crack-code" className="flex items-center gap-2 text-xs font-extrabold text-slate-300">
          <Lock className="h-4 w-4 text-amber-400" />
          <span>جرّب فتح الخزنة (٤ أرقام مختلفة — مثل ٣٨١٤):</span>
        </label>
        <div className="flex gap-2">
          <input
            id="safe-crack-code"
            type="text"
            dir="ltr"
            readOnly
            inputMode="none"
            value={guessInput}
            placeholder="0000"
            className="w-full rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-center text-2xl font-extrabold tracking-[0.4em] text-white tabular-nums placeholder:text-slate-600 focus:border-indigo-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting || guessInput.length !== 4}
            className="flex min-h-[52px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-indigo-500 px-5 text-sm font-extrabold text-white hover:bg-indigo-400 disabled:opacity-45"
          >
            <Send className="h-4 w-4" />
            <span>فحص</span>
          </button>
        </div>
        {errorMsg && (
          <p role="alert" className="text-center text-xs font-bold text-rose-300">
            {errorMsg}
          </p>
        )}

        <div data-testid="safecrack-numpad" className="mx-auto max-w-xs pt-1">
          <NumericKeypad
            onDigit={(digit) => {
              if (guessInput.length >= 4 || guessInput.includes(String(digit))) return;
              setGuessInput((prev) => `${prev}${digit}`.slice(0, 4));
              if (errorMsg) setErrorMsg(null);
            }}
            onBackspace={() => {
              setGuessInput((prev) => prev.slice(0, -1));
              if (errorMsg) setErrorMsg(null);
            }}
            onSubmit={() => {
              void submitCode(guessInput);
            }}
            disabled={submitting}
            submitDisabled={submitting || guessInput.length !== 4}
            submitLabel="فحص ✅"
            disabledDigits={guessInput.split('').map(Number)}
          />
        </div>
      </form>

      {/* Team Attempt History */}
      {myAttempts.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
          <p className="mb-2.5 text-xs font-bold text-slate-400">
            محاولات فريقك السابقة ({myAttempts.length}):
          </p>
          <div className="space-y-2">
            {myAttempts.slice(0, 8).map((att, idx) => (
              <div
                key={`${att.code}_${idx}`}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-extrabold"
              >
                <span dir="ltr" className="text-base tracking-[0.25em] text-amber-300 tabular-nums">
                  {att.code}
                </span>
                <span className="text-slate-300 tabular-nums">
                  <strong className="text-emerald-300">{att.bulls} بمكانه</strong> ·{' '}
                  <strong className="text-sky-300">{att.cows} بمكان آخر</strong> · {att.byName}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

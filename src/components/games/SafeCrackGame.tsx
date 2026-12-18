import { useEffect, useState } from 'react';
import { Check, ClipboardList, KeyRound, Lock, Play, Shuffle, Trophy, Unlock } from 'lucide-react';
import type { RoomClientSnapshot, SafeCrackClientState, SafeCrackTeam } from '../../shared/types';
import { normalizeDigits } from '../../utils/digits';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { feedbackLockClick } from '../../utils/soundHaptics';
import {
  loadSafeCrackNotes,
  saveSafeCrackNotes,
  type SafeCrackLocalNotes,
  type SafeDigitMark
} from '../../utils/storage';
import { NumericKeypad } from '../ui/NumericKeypad';
import { OfficialStamp } from '../OfficialStamp';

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
  const [cluesHidden, setCluesHidden] = useState(false);
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [scratchpad, setScratchpad] = useState<SafeCrackLocalNotes>(() =>
    loadSafeCrackNotes(room.roomCode, room.currentRound)
  );

  useEffect(() => {
    setGuessInput('');
    setErrorMsg(null);
    setSubmitting(false);
    setCluesHidden(false);
    setScratchpad(loadSafeCrackNotes(room.roomCode, room.currentRound));
  }, [state.phase, room.currentRound, room.roomCode]);

  const cycleDigitMark = (digit: string) => {
    const order: SafeDigitMark[] = ['neutral', 'eliminated', 'confirmed'];
    const curr: SafeDigitMark = scratchpad.marks[digit] ?? 'neutral';
    const nextMark = order[(order.indexOf(curr) + 1) % order.length];
    const next: SafeCrackLocalNotes = {
      ...scratchpad,
      marks: { ...scratchpad.marks, [digit]: nextMark }
    };
    setScratchpad(next);
    saveSafeCrackNotes(room.roomCode, room.currentRound, next);
  };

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
      feedbackLockClick();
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
          <h2 className="text-xl font-extrabold text-white">توزيع فرق كسر الخزنة</h2>
          <p className="mt-1.5 text-sm text-slate-400">
            لكل فريق خزنة خاصة من ٤ أرقام مختلفة — تتوزع الأدلة بين زملائك بالتساوي.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {renderTeam('red', 'الفريق الأحمر 🔴', 'border-rose-500/35', redPlayers)}
          {renderTeam('blue', 'الفريق الأزرق 🔵', 'border-sky-500/35', bluePlayers)}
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
              className="flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-indigo-500 px-5 py-3.5 text-base font-extrabold text-white hover:bg-indigo-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>ابدأ اللعب الآن 🚀</span>
            </button>
          </div>
        ) : (
          <p className="text-center text-sm font-bold text-slate-400">
            يرتب الهوست الفريقين الآن قبل بدء السباق...
          </p>
        )}
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    const unlocked = r.winnerTeam !== 'none';
    return (
      <div className="animate-pop-in mx-auto max-w-2xl space-y-5 rounded-3xl border border-white/10 bg-[#0E1117]/95 p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        {unlocked ? (
          <div className="flex justify-center">
            <OfficialStamp label="مفتوحة!" variant="emerald" />
          </div>
        ) : (
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400">
            <Trophy className="h-7 w-7" />
          </div>
        )}
        <div>
          <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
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

        <div className="rounded-xl bg-slate-950/70 p-4">
          <p className="text-xs font-bold text-slate-400">الرمز السري للخزنة</p>
          <p dir="ltr" className="mt-1 text-3xl font-extrabold tracking-[0.3em] text-amber-300 tabular-nums">
            {r.secretCode}
          </p>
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

  return (
    <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
      {/* Unboxed Team Race Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3 text-xs font-extrabold sm:text-sm">
        <span className="text-rose-300 tabular-nums">🔴 الأحمر: {state.redAttempts.length}</span>
        <span className="text-amber-300">
          فريقك: {state.myTeam === 'red' ? 'الأحمر 🔴' : 'الأزرق 🔵'}
        </span>
        <span className="text-sky-300 tabular-nums">🔵 الأزرق: {state.blueAttempts.length}</span>
      </div>

      {state.turnNotice && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-center text-sm font-extrabold text-amber-200">
          {state.turnNotice}
        </div>
      )}

      {/* Private Team Clues Assigned to This Player */}
      <div className="rounded-xl bg-slate-950/60 p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-300">
            <KeyRound className="h-4 w-4 shrink-0" />
            <span>أدلتك الخاصة على جوالك (شاركها مع زملائك فقط)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScratchpadOpen((prev) => !prev)}
              data-testid="safecrack-scratchpad-btn"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-extrabold text-slate-200 hover:border-amber-400"
            >
              <ClipboardList className="h-3.5 w-3.5 text-amber-400" />
              <span>مسودة أرقام</span>
            </button>
            <button
              type="button"
              onClick={() => setCluesHidden((prev) => !prev)}
              data-testid="safecrack-shield-btn"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-extrabold text-slate-200 hover:border-amber-400"
            >
              {cluesHidden ? <Unlock className="h-3.5 w-3.5 text-amber-400" /> : <Lock className="h-3.5 w-3.5 text-slate-400" />}
              <span>{cluesHidden ? 'إظهار' : '🔒 إخفاء'}</span>
            </button>
          </div>
        </div>

        {cluesHidden ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/60 py-4 text-center text-xs font-bold text-slate-400">
            🔒 أدلتك السرية مخفية عن الجالسين بجانبك
          </div>
        ) : state.myClues.length === 0 ? (
          <p className="text-sm text-slate-400">كل الأدلة موزعة على بقية أعضاء فريقك — تواصل معهم!</p>
        ) : (
          <ul className="space-y-1.5">
            {state.myClues.map((clue) => (
              <li
                key={clue.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900/80 px-3 py-2 text-sm font-bold text-slate-100"
              >
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-indigo-400" />
                  <span>{clue.text}</span>
                </span>
                {clue.redistributedFromName && (
                  <span className="text-xs font-bold text-amber-300">
                    منقول من {clue.redistributedFromName}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}

        {scratchpadOpen && (
          <div className="mt-3 space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-amber-300">مسودة استبعاد الأرقام (٠–٩)</span>
              <span className="text-slate-400">اضغط للتبديل: عادي ← مستبعد ✕ ← مؤكد ✓</span>
            </div>
            <div dir="ltr" className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => {
                const mark = scratchpad.marks[digit] ?? 'neutral';
                return (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => cycleDigitMark(digit)}
                    className={`flex min-h-[40px] flex-col items-center justify-center rounded-lg border text-sm font-extrabold tabular-nums transition-colors ${
                      mark === 'confirmed'
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : mark === 'eliminated'
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-300 line-through'
                          : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    <span>{digit}</span>
                    {mark !== 'neutral' && (
                      <span className="text-[10px] leading-none">
                        {mark === 'confirmed' ? '✓' : '✕'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              maxLength={120}
              value={scratchpad.memo}
              onChange={(e) => {
                const next: SafeCrackLocalNotes = { ...scratchpad, memo: e.target.value };
                setScratchpad(next);
                saveSafeCrackNotes(room.roomCode, room.currentRound, next);
              }}
              placeholder="ملاحظة سريعة (مثلاً: الخانة الأولى زوجية)..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* 4-Digit Guess Display & iOS Numeric Keypad */}
      <form onSubmit={(e) => void handleGuessSubmit(e)} className="space-y-3">
        <label htmlFor="safe-crack-code" className="flex items-center gap-2 text-sm font-extrabold text-slate-200">
          <Lock className="h-4 w-4 text-[#E9C686]" />
          <span>أدخل رمز الخزنة (٤ أرقام مختلفة):</span>
        </label>
        <input
          id="safe-crack-code"
          type="text"
          dir="ltr"
          readOnly
          inputMode="none"
          value={guessInput}
          className="sr-only"
        />
        <div
          dir="ltr"
          aria-hidden="true"
          className="mx-auto grid max-w-xs grid-cols-4 gap-2.5 rounded-2xl border border-white/15 bg-gradient-to-b from-[#1A202E] to-[#0B0E14] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_rgba(0,0,0,0.6)]"
        >
          {[0, 1, 2, 3].map((slotIdx) => {
            const digit = guessInput[slotIdx];
            const isFilled = Boolean(digit);
            const isCurrent = slotIdx === guessInput.length;
            return (
              <div
                key={slotIdx}
                className={`flex h-14 items-center justify-center rounded-xl border-2 bg-[#07080B] text-3xl font-black tabular-nums transition-colors ${
                  isFilled
                    ? 'border-emerald-400 text-emerald-300 shadow-[inset_0_1px_0_rgba(47,168,122,0.35)]'
                    : isCurrent
                      ? 'border-[#D4A359]/65 text-slate-500'
                      : 'border-white/10 text-slate-600'
                }`}
              >
                {digit ?? '•'}
              </div>
            );
          })}
        </div>
        {errorMsg && (
          <p role="alert" className="text-center text-sm font-bold text-rose-300">
            {errorMsg}
          </p>
        )}

        <div data-testid="safecrack-numpad" className="mx-auto max-w-xs pt-1">
          <NumericKeypad
            onDigit={(digit) => {
              if (guessInput.length >= 4 || guessInput.includes(String(digit))) return;
              feedbackLockClick();
              setGuessInput((prev) => `${prev}${digit}`.slice(0, 4));
              if (errorMsg) setErrorMsg(null);
            }}
            onBackspace={() => {
              setGuessInput((prev) => prev.slice(0, -1));
              if (errorMsg) setErrorMsg(null);
            }}
            onClear={() => {
              setGuessInput('');
              if (errorMsg) setErrorMsg(null);
            }}
            onSubmit={() => {
              void submitCode(guessInput);
            }}
            disabled={submitting}
            submitDisabled={submitting || guessInput.length !== 4}
            submitLabel="فحص الرمز ✅"
            disabledDigits={guessInput.split('').map(Number)}
          />
        </div>
      </form>

      {/* Team Attempt History */}
      {myAttempts.length > 0 && (
        <div className="border-t border-slate-800 pt-3">
          <p className="mb-2 text-xs font-bold text-slate-400">
            محاولات فريقك ({myAttempts.length}):
          </p>
          <div className="space-y-1.5">
            {myAttempts.slice(0, 8).map((att, idx) => (
              <div
                key={`${att.code}_${idx}`}
                className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3.5 py-2 text-xs font-extrabold sm:text-sm"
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

import { useEffect, useState } from 'react';
import { RefreshCw, RotateCcw, Shuffle } from 'lucide-react';
import {
  BS_SIZE,
  createEmptyShotsGrid,
  fireBattleshipShot,
  generateRandomFleet,
  isShipSunk,
  type PlacedShip,
  type ShotsGrid
} from '../../engine/familyGamesLogic';
import {
  BOT_DIFFICULTY_META,
  pickBattleshipAIMoveByDifficulty,
  type BotDifficulty
} from '../../engine/botSystem';
import { BotDifficultySelector } from './BotDifficultySelector';
import { feedbackBuzzer, feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';

export function BattleshipGame() {
  const [mode, setMode] = useState<'ai' | 'pvp'>('ai');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [phase, setPhase] = useState<'setup' | 'curtain' | 'play' | 'over'>('setup');
  const [turn, setTurn] = useState<1 | 2>(1);
  const [fleet1, setFleet1] = useState<PlacedShip[]>(() => generateRandomFleet());
  const [fleet2, setFleet2] = useState<PlacedShip[]>(() => generateRandomFleet());
  const [shotsBy1, setShotsBy1] = useState<ShotsGrid>(() => createEmptyShotsGrid());
  const [shotsBy2, setShotsBy2] = useState<ShotsGrid>(() => createEmptyShotsGrid());
  const [winner, setWinner] = useState<1 | 2 | null>(null);
  const [message, setMessage] = useState('رتّب أسطولك ثم ابدأ المعركة!');
  const [locked, setLocked] = useState(false);
  const botPersona = BOT_DIFFICULTY_META[difficulty];

  const resetAll = (nextMode: 'ai' | 'pvp' = mode, nextDifficulty: BotDifficulty = difficulty) => {
    setMode(nextMode);
    setDifficulty(nextDifficulty);
    setFleet1(generateRandomFleet());
    setFleet2(generateRandomFleet());
    setShotsBy1(createEmptyShotsGrid());
    setShotsBy2(createEmptyShotsGrid());
    setTurn(1);
    setWinner(null);
    setLocked(false);
    setMessage('أسطول جاهز — يمكنك إعادة التوزيع قبل البدء');
    setPhase('setup');
    feedbackLockClick();
  };

  const hasShipCell = (fleet: PlacedShip[], r: number, c: number) =>
    fleet.some((s) => s.cells.some(([sr, sc]) => sr === r && sc === c));

  const fire = (r: number, c: number) => {
    if (phase !== 'play' || locked || winner !== null) return;
    const isP1 = turn === 1;
    const targetFleet = isP1 ? fleet2 : fleet1;
    const currentShots = isP1 ? shotsBy1 : shotsBy2;

    const outcome = fireBattleshipShot(targetFleet, currentShots, r, c);
    if (!outcome) return;

    if (isP1) setShotsBy1(outcome.nextShots);
    else setShotsBy2(outcome.nextShots);

    if (outcome.allSunk) {
      feedbackSuccess();
      setWinner(turn);
      setPhase('over');
      setMessage(
        turn === 1
          ? mode === 'ai'
            ? `انتصرت وأغرقت أسطول ${botPersona.shortName}! 🎉`
            : 'انتصرت وأغرقت كل سفن الخصم!'
          : mode === 'ai'
            ? `أغرق ${botPersona.name} ${botPersona.emoji} أسطولك!`
            : 'انتصر اللاعب ٢!'
      );
      return;
    }

    if (outcome.sunkShip) {
      feedbackSuccess();
      setMessage(`إغراق! دمّرت «${outcome.sunkShip.name}» — رمية إضافية!`);
    } else if (outcome.result === 'hit') {
      feedbackSuccess();
      setMessage('إصابة مباشرة! لك رمية إضافية!');
    } else {
      feedbackBuzzer();
      if (mode === 'pvp') {
        setLocked(true);
        setMessage('ماء! انتقل الدور للخصم…');
        window.setTimeout(() => {
          setLocked(false);
          setTurn((t) => (t === 1 ? 2 : 1));
          setPhase('curtain');
        }, 700);
      } else {
        setMessage(`ماء! دور ${botPersona.emoji} ${botPersona.shortName}…`);
        setTurn(2);
      }
    }
  };

  // Difficulty-aware AI turn (Easy / Medium Hunt-Target / Hard Axis + Parity)
  useEffect(() => {
    if (mode === 'ai' && phase === 'play' && turn === 2 && winner === null) {
      const t = window.setTimeout(() => {
        const move = pickBattleshipAIMoveByDifficulty(shotsBy2, fleet1, difficulty);
        if (!move) return;
        const outcome = fireBattleshipShot(fleet1, shotsBy2, move[0], move[1]);
        if (!outcome) return;
        setShotsBy2(outcome.nextShots);
        if (outcome.allSunk) {
          feedbackBuzzer();
          setWinner(2);
          setPhase('over');
          setMessage(`أغرق ${botPersona.name} ${botPersona.emoji} أسطولك بالكامل!`);
        } else if (outcome.result === 'hit') {
          setMessage(
            outcome.sunkShip
              ? `${botPersona.emoji} ${botPersona.shortName} أغرق «${outcome.sunkShip.name}»!`
              : `أصاب ${botPersona.shortName} سفينتك! يطلق مرة أخرى…`
          );
        } else {
          setTurn(1);
          setMessage(`أخطأ ${botPersona.shortName} — دورك للهجوم!`);
        }
      }, 620);
      return () => window.clearTimeout(t);
    }
  }, [mode, phase, turn, winner, shotsBy2, fleet1, difficulty, botPersona.emoji, botPersona.name, botPersona.shortName]);

  const activeEnemyFleet = turn === 1 ? fleet2 : fleet1;
  const activeShots = turn === 1 ? shotsBy1 : shotsBy2;
  const activeOwnFleet = turn === 1 ? fleet1 : fleet2;
  const enemyShotsOnMe = turn === 1 ? shotsBy2 : shotsBy1;

  return (
    <div className="space-y-4">
      {/* Mode Toggle & Bot Difficulty */}
      <div className="flex flex-col items-center gap-2.5">
        <div className="flex rounded-xl border border-white/[0.08] bg-[#10141C] p-1 w-fit mx-auto">
          <button
            type="button"
            onClick={() => resetAll('ai')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-extrabold cursor-pointer ${
              mode === 'ai' ? 'bg-[#0EA5E9] text-[#07080B]' : 'text-[#9AA4B2]'
            }`}
          >
            ضد البوت
          </button>
          <button
            type="button"
            onClick={() => resetAll('pvp')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-extrabold cursor-pointer ${
              mode === 'pvp' ? 'bg-[#0EA5E9] text-[#07080B]' : 'text-[#9AA4B2]'
            }`}
          >
            لاعبين (ستارة خصوصية)
          </button>
        </div>

        {mode === 'ai' && (
          <div className="text-center">
            <BotDifficultySelector
              value={difficulty}
              onChange={(next) => resetAll('ai', next)}
              showPersona
            />
          </div>
        )}
      </div>

      {phase === 'setup' && (
        <div className="rounded-3xl border border-white/[0.08] bg-[#10141C] p-5 space-y-4">
          <div className="text-center space-y-1">
            <h2 className="text-base font-black text-white">تشكيل أسطول اللاعب ١ (٧×٧)</h2>
            <p className="text-xs text-[#9AA4B2]">٤ سفن: حاملة (٤) · مدمرة (٣) · غواصة (٢) · زورق (٢)</p>
          </div>

          <div dir="ltr" className="mx-auto grid max-w-[308px] grid-cols-7 gap-1 rounded-2xl border border-[#0EA5E9]/30 bg-[#070B12] p-2">
            {Array.from({ length: BS_SIZE }).map((_, r) =>
              Array.from({ length: BS_SIZE }).map((__, c) => {
                const ship = hasShipCell(fleet1, r, c);
                return (
                  <div
                    key={`${r}_${c}`}
                    className={`aspect-square rounded-md border ${
                      ship
                        ? 'bg-[#E9C686]/80 border-[#E9C686]'
                        : 'bg-[#0F172A]/70 border-white/[0.05]'
                    }`}
                  />
                );
              })
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setFleet1(generateRandomFleet());
                feedbackLockClick();
              }}
              className="min-h-[46px] rounded-xl border border-white/[0.12] bg-white/[0.04] text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-4 h-4 text-[#E9C686]" />
              <span>إعادة التوزيع</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPhase('play');
                setMessage('دور اللاعب ١ — اختر خانة لضرب الخصم!');
                feedbackSuccess();
              }}
              className="min-h-[46px] rounded-xl bg-gradient-to-l from-[#0EA5E9] to-[#38BDF8] text-[#07080B] text-xs font-black cursor-pointer"
            >
              ابدأ المعركة
            </button>
          </div>
        </div>
      )}

      {phase === 'curtain' && (
        <div className="rounded-3xl border border-[#0EA5E9]/40 bg-[#10141C] p-6 text-center space-y-5">
          <p className="text-2xl font-black text-white">مرّر الجوال إلى اللاعب {turn}</p>
          <p className="text-xs text-[#9AA4B2]">ستظهر شبكتك السرية بعد الضغط فقط</p>
          <button
            type="button"
            onClick={() => {
              setPhase('play');
              setMessage(`دور اللاعب ${turn} — أطلق ضربة!`);
              feedbackLockClick();
            }}
            className="w-full min-h-[50px] rounded-2xl bg-[#0EA5E9] text-[#07080B] text-base font-black cursor-pointer"
          >
            أنا اللاعب {turn} — جاهز
          </button>
        </div>
      )}

      {(phase === 'play' || phase === 'over') && (
        <div className="space-y-4">
          <p className="rounded-xl border border-white/[0.08] bg-[#10141C] px-3 py-2 text-center text-xs font-extrabold text-[#E9C686]">
            {message}
          </p>

          {/* Enemy Target Grid */}
          <div className="rounded-2xl border border-[#0EA5E9]/30 bg-[#10141C] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#38BDF8]">شبكة الخصم — اضغط للإطلاق</span>
              <span className="text-[#9AA4B2] tabular-nums">
                متبقٍ: {activeEnemyFleet.filter((s) => !isShipSunk(s, activeShots)).length} سفن
              </span>
            </div>

            <div dir="ltr" className="mx-auto grid max-w-[336px] grid-cols-7 gap-1.5">
              {Array.from({ length: BS_SIZE }).map((_, r) =>
                Array.from({ length: BS_SIZE }).map((__, c) => {
                  const shot = activeShots[r][c];
                  const revealMissedShip = phase === 'over' && hasShipCell(activeEnemyFleet, r, c);
                  const disabled = shot !== null || phase === 'over' || locked || (mode === 'ai' && turn === 2);
                  return (
                    <button
                      key={`t_${r}_${c}`}
                      type="button"
                      disabled={disabled}
                      onClick={() => fire(r, c)}
                      aria-label={`خانة ${r + 1},${c + 1}`}
                      className={`aspect-square rounded-lg border text-sm font-black flex items-center justify-center transition-colors ${
                        shot === 'hit'
                          ? 'bg-rose-500/85 border-rose-300 text-white'
                          : shot === 'miss'
                            ? 'bg-white/[0.06] border-white/[0.08] text-[#64748B]'
                            : revealMissedShip
                              ? 'bg-[#E9C686]/35 border-[#E9C686]/60'
                              : 'bg-[#0A1320] border-[#0EA5E9]/25 hover:border-[#38BDF8] cursor-pointer active:scale-95'
                      }`}
                    >
                      {shot === 'hit' ? '💥' : shot === 'miss' ? '•' : ''}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Own Mini Fleet Grid */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#10141C] p-3 flex items-center justify-between gap-3">
            <div className="space-y-1 text-right">
              <p className="text-xs font-extrabold text-white">أسطولك ({mode === 'ai' ? 'أنت' : `اللاعب ${turn}`})</p>
              <div className="space-y-0.5 text-[11px]">
                {activeOwnFleet.map((s) => {
                  const sunk = isShipSunk(s, enemyShotsOnMe);
                  return (
                    <p key={s.id} className={sunk ? 'text-rose-400 line-through' : 'text-[#9AA4B2]'}>
                      {s.name} ({s.cells.length})
                    </p>
                  );
                })}
              </div>
            </div>

            <div dir="ltr" className="grid grid-cols-7 gap-0.5 w-[140px] shrink-0">
              {Array.from({ length: BS_SIZE }).map((_, r) =>
                Array.from({ length: BS_SIZE }).map((__, c) => {
                  const hasShip = hasShipCell(activeOwnFleet, r, c);
                  const shot = enemyShotsOnMe[r][c];
                  return (
                    <div
                      key={`o_${r}_${c}`}
                      className={`aspect-square rounded-[3px] ${
                        shot === 'hit'
                          ? 'bg-rose-500'
                          : shot === 'miss'
                            ? 'bg-white/[0.15]'
                            : hasShip
                              ? 'bg-[#E9C686]/80'
                              : 'bg-[#070B12]'
                      }`}
                    />
                  );
                })
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => resetAll(mode)}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            {phase === 'over' ? <RefreshCw className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
            <span>{phase === 'over' ? 'معركة جديدة' : 'إعادة البدء'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

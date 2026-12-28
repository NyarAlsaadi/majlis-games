import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Play, RotateCcw, SkipForward } from 'lucide-react';
import { CHARADES_CARDS, CHARADES_PACKS } from '../../data/family/charadesData';
import { shuffleArray } from '../../engine/familyGamesLogic';
import { feedbackBuzzer, feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';
import { FamilyCardSurface } from './FamilyGameShell';

type Phase = 'setup' | 'playing' | 'turn_end';

export function CharadesGame() {
  const [phase, setPhase] = useState<Phase>('setup');
  const [pack, setPack] = useState<string>('all');
  const [duration, setDuration] = useState<number>(60);
  const [teamAName, setTeamAName] = useState('الفريق الأول');
  const [teamBName, setTeamBName] = useState('الفريق الثاني');
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [activeTeam, setActiveTeam] = useState<0 | 1>(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [deck, setDeck] = useState(() => shuffleArray(CHARADES_CARDS));
  const [cursor, setCursor] = useState(0);
  const [turnCorrect, setTurnCorrect] = useState(0);
  const [turnSkipped, setTurnSkipped] = useState(0);
  const timerRef = useRef<number | null>(null);

  const filteredCount = useMemo(
    () => (pack === 'all' ? CHARADES_CARDS.length : CHARADES_CARDS.filter((c) => c.pack === pack).length),
    [pack]
  );

  useEffect(() => {
    if (phase !== 'playing') return;
    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          feedbackBuzzer();
          setPhase('turn_end');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [phase]);

  const startNewGame = () => {
    const pool = pack === 'all' ? CHARADES_CARDS : CHARADES_CARDS.filter((c) => c.pack === pack);
    setDeck(shuffleArray(pool));
    setCursor(0);
    setScores([0, 0]);
    setActiveTeam(0);
    setTurnCorrect(0);
    setTurnSkipped(0);
    setTimeLeft(duration);
    setPhase('playing');
  };

  const nextCard = () => {
    setCursor((prev) => {
      if (prev + 1 >= deck.length) {
        setDeck((old) => shuffleArray(old));
        return 0;
      }
      return prev + 1;
    });
  };

  const handleCorrect = () => {
    feedbackSuccess();
    setScores((s) => (activeTeam === 0 ? [s[0] + 1, s[1]] : [s[0], s[1] + 1]));
    setTurnCorrect((n) => n + 1);
    nextCard();
  };

  const handleSkip = () => {
    feedbackLockClick();
    setTurnSkipped((n) => n + 1);
    nextCard();
  };

  const startNextTeamTurn = () => {
    setActiveTeam((t) => (t === 0 ? 1 : 0));
    setTurnCorrect(0);
    setTurnSkipped(0);
    setTimeLeft(duration);
    nextCard();
    setPhase('playing');
  };

  const currentCard = deck[cursor] ?? deck[0];
  const progressPct = Math.max(0, Math.min(100, (timeLeft / duration) * 100));

  if (phase === 'setup') {
    return (
      <div className="space-y-5">
        <div className="text-center space-y-1.5 pt-1">
          <p className="text-sm font-bold text-[#E9C686]">تمثيل صامت · {filteredCount} بطاقة جاهزة</p>
          <p className="text-sm text-[#9AA4B2]">اختر الفئة ومدة الدور وابدأ الحماس بدون أي إعدادات معقدة.</p>
        </div>

        <FamilyCardSurface className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="text-xs font-bold text-[#9AA4B2]">اسم الفريق الأول</span>
              <input
                value={teamAName}
                onChange={(e) => setTeamAName(e.target.value.slice(0, 18))}
                className="w-full min-h-[44px] rounded-xl bg-[#07080B] border border-white/10 px-3 text-sm font-bold text-[#F5EFE6] focus:outline-none focus:border-[#D4A359]"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-bold text-[#9AA4B2]">اسم الفريق الثاني</span>
              <input
                value={teamBName}
                onChange={(e) => setTeamBName(e.target.value.slice(0, 18))}
                className="w-full min-h-[44px] rounded-xl bg-[#07080B] border border-white/10 px-3 text-sm font-bold text-[#F5EFE6] focus:outline-none focus:border-[#D4A359]"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold text-[#9AA4B2]">الفئة</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CHARADES_PACKS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPack(p.id)}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    pack === p.id
                      ? 'bg-[#D4A359]/15 border-[#D4A359] text-[#E9C686]'
                      : 'bg-white/[0.02] border-white/[0.08] text-[#CBD5E1] hover:bg-white/[0.05]'
                  }`}
                >
                  <span>{p.emoji}</span>
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold text-[#9AA4B2]">مدة الدور</span>
            <div className="grid grid-cols-3 gap-2">
              {[45, 60, 90].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setDuration(sec)}
                  className={`min-h-[44px] rounded-xl border text-sm font-black tabular-nums cursor-pointer ${
                    duration === sec
                      ? 'bg-[#D4A359]/15 border-[#D4A359] text-[#E9C686]'
                      : 'bg-white/[0.02] border-white/[0.08] text-[#CBD5E1]'
                  }`}
                >
                  {sec} ثانية
                </button>
              ))}
            </div>
          </div>
        </FamilyCardSurface>

        <button
          type="button"
          onClick={startNewGame}
          className="w-full min-h-[54px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#0B0D12] font-black text-base flex items-center justify-center gap-2 shadow-lg cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>ابدأ التمثيل الآن</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Compact Score Strip */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { idx: 0, name: teamAName, score: scores[0] },
          { idx: 1, name: teamBName, score: scores[1] }
        ].map((t) => (
          <div
            key={t.idx}
            className={`rounded-2xl border p-3.5 flex items-center justify-between transition-colors ${
              activeTeam === t.idx
                ? 'border-[#D4A359] bg-[#D4A359]/10'
                : 'border-white/[0.07] bg-[#0F131B]'
            }`}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#9AA4B2] truncate">{t.name}</div>
              {activeTeam === t.idx && (
                <div className="text-[10px] font-black text-[#E9C686] mt-0.5">دورهم الآن</div>
              )}
            </div>
            <div className="text-2xl font-black text-[#F5EFE6] tabular-nums">{t.score}</div>
          </div>
        ))}
      </div>

      {phase === 'playing' && (
        <>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#9AA4B2]">الوقت المتبقي</span>
              <span
                className={`text-lg font-black tabular-nums ${
                  timeLeft <= 10 ? 'text-red-400 animate-pulse' : 'text-[#E9C686]'
                }`}
              >
                {timeLeft} ث
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
              <div
                className={`h-full transition-all duration-700 ${
                  timeLeft <= 10 ? 'bg-red-500' : 'bg-gradient-to-l from-[#D4A359] to-[#E9C686]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <FamilyCardSurface className="min-h-[230px] flex flex-col items-center justify-center text-center gap-3 border-[#D4A359]/30 bg-gradient-to-b from-[#141923] to-[#0E1117]">
            <span className="text-xs font-bold text-[#D4A359]">
              {CHARADES_PACKS.find((p) => p.id === currentCard.pack)?.emoji}{' '}
              {CHARADES_PACKS.find((p) => p.id === currentCard.pack)?.label}
            </span>
            <p className="text-3xl sm:text-4xl font-black leading-snug text-[#F5EFE6] px-2">
              {currentCard.text}
            </p>
            <p className="text-xs text-[#9AA4B2]">مثّل بالحركات فقط — ممنوع الكلام!</p>
          </FamilyCardSurface>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleSkip}
              className="min-h-[60px] rounded-2xl border border-white/[0.12] bg-[#141923] hover:bg-white/[0.06] text-[#CBD5E1] font-black text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <SkipForward className="w-5 h-5" />
              <span>تخطي</span>
            </button>
            <button
              type="button"
              onClick={handleCorrect}
              className="min-h-[60px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#07110C] font-black text-base flex items-center justify-center gap-2 shadow-lg cursor-pointer"
            >
              <Check className="w-5 h-5 stroke-[3]" />
              <span>صح (+١)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPhase('turn_end')}
            className="w-full min-h-[42px] text-xs font-bold text-[#9AA4B2] hover:text-[#F5EFE6] cursor-pointer"
          >
            إنهاء الدور مبكراً
          </button>
        </>
      )}

      {phase === 'turn_end' && (
        <FamilyCardSurface className="text-center space-y-5 py-8">
          <div className="text-4xl">⏰</div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-[#F5EFE6]">
              انتهى دور {activeTeam === 0 ? teamAName : teamBName}!
            </h2>
            <p className="text-sm text-[#9AA4B2] tabular-nums">
              أصابوا <strong className="text-emerald-400">{turnCorrect}</strong> بطاقات · تخطّوا{' '}
              <strong className="text-[#E9C686]">{turnSkipped}</strong>
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={startNextTeamTurn}
              className="w-full min-h-[52px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#0B0D12] font-black text-base cursor-pointer"
            >
              دور {activeTeam === 0 ? teamBName : teamAName}
            </button>
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="w-full min-h-[46px] rounded-2xl border border-white/10 text-sm font-bold text-[#CBD5E1] flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>تغيير الفئة أو إعادة النتيجة</span>
            </button>
          </div>
        </FamilyCardSurface>
      )}
    </div>
  );
}

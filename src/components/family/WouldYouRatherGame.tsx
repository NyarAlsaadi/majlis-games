import { useMemo, useState } from 'react';
import { ChevronLeft, RotateCcw, Sparkles } from 'lucide-react';
import { WYR_CARDS, WYR_PACKS, type WouldYouRatherPackId } from '../../data/family/wouldYouRatherData';
import { shuffleArray } from '../../engine/familyGamesLogic';
import { feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';

export function WouldYouRatherGame() {
  const [pack, setPack] = useState<WouldYouRatherPackId>('all');
  const [deck, setDeck] = useState(() => shuffleArray(WYR_CARDS));
  const [index, setIndex] = useState(0);
  const [votesA, setVotesA] = useState(0);
  const [votesB, setVotesB] = useState(0);
  const [showTwist, setShowTwist] = useState(false);

  const pool = useMemo(
    () => (pack === 'all' ? WYR_CARDS : WYR_CARDS.filter((c) => c.pack === pack)),
    [pack]
  );

  const current = deck[index % deck.length] ?? pool[0];
  const totalVotes = votesA + votesB;
  const pctA = totalVotes === 0 ? 50 : Math.round((votesA / totalVotes) * 100);
  const pctB = totalVotes === 0 ? 50 : 100 - pctA;

  const switchPack = (nextPack: WouldYouRatherPackId) => {
    setPack(nextPack);
    const nextPool = nextPack === 'all' ? WYR_CARDS : WYR_CARDS.filter((c) => c.pack === nextPack);
    setDeck(shuffleArray(nextPool));
    setIndex(0);
    setVotesA(0);
    setVotesB(0);
    setShowTwist(false);
    feedbackLockClick();
  };

  const nextCard = () => {
    setIndex((i) => i + 1);
    setVotesA(0);
    setVotesB(0);
    setShowTwist(false);
    feedbackLockClick();
  };

  return (
    <div className="space-y-4">
      {/* Pack Selector */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {WYR_PACKS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => switchPack(p.id)}
            className={`shrink-0 min-h-[40px] px-3.5 rounded-xl border text-xs font-bold cursor-pointer ${
              pack === p.id
                ? 'border-[#A855F7] bg-[#A855F7] text-white'
                : 'border-white/[0.08] bg-[#10141C] text-[#CBD5E1]'
            }`}
          >
            {p.emoji} {p.label}
          </button>
        ))}
      </div>

      {current && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-[#9AA4B2] px-1">
            <span>لو خيروك؟ · اضغط على خيارك لتسجيل صوتك</span>
            <span className="tabular-nums">{(index % deck.length) + 1} / {deck.length}</span>
          </div>

          {/* Option A */}
          <button
            type="button"
            onClick={() => {
              setVotesA((v) => v + 1);
              feedbackSuccess();
            }}
            className="w-full min-h-[126px] rounded-3xl border border-[#D4A359]/45 bg-gradient-to-bl from-[#1C160E] to-[#10141C] p-6 text-right flex flex-col justify-between gap-3 cursor-pointer active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#E9C686]">الخيار الأول</span>
              {totalVotes > 0 && (
                <span className="text-lg font-black text-[#E9C686] tabular-nums">{pctA}% ({votesA})</span>
              )}
            </div>
            <p className="text-xl font-black text-white leading-snug">{current.optionA}</p>
          </button>

          {/* Split Percentage Bar */}
          {totalVotes > 0 && (
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div className="bg-[#E9C686] transition-all duration-300" style={{ width: `${pctA}%` }} />
              <div className="bg-[#38BDF8] transition-all duration-300" style={{ width: `${pctB}%` }} />
            </div>
          )}

          {/* Option B */}
          <button
            type="button"
            onClick={() => {
              setVotesB((v) => v + 1);
              feedbackSuccess();
            }}
            className="w-full min-h-[126px] rounded-3xl border border-[#38BDF8]/45 bg-gradient-to-bl from-[#0E1824] to-[#10141C] p-6 text-right flex flex-col justify-between gap-3 cursor-pointer active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#38BDF8]">الخيار الثاني</span>
              {totalVotes > 0 && (
                <span className="text-lg font-black text-[#38BDF8] tabular-nums">{pctB}% ({votesB})</span>
              )}
            </div>
            <p className="text-xl font-black text-white leading-snug">{current.optionB}</p>
          </button>

          {/* Twist Box */}
          {showTwist ? (
            <div className="rounded-2xl border border-[#A855F7]/40 bg-[#A855F7]/10 p-4 text-center">
              <p className="text-xs font-black text-[#D8B4FE] mb-1">الشرط الإضافي</p>
              <p className="text-sm font-bold text-white">{current.twist}</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setShowTwist(true);
                feedbackLockClick();
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#A855F7]/35 bg-[#A855F7]/10 text-xs font-extrabold text-[#D8B4FE] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>أضف شرطاً إضافياً للقرار!</span>
            </button>
          )}

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setVotesA(0);
                setVotesB(0);
                feedbackLockClick();
              }}
              className="min-h-[48px] rounded-2xl border border-white/[0.1] bg-[#10141C] text-xs font-bold text-[#CBD5E1] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>تصفير التصويت</span>
            </button>
            <button
              type="button"
              onClick={nextCard}
              className="min-h-[48px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-sm font-black flex items-center justify-center gap-1 cursor-pointer"
            >
              <span>الموقف التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

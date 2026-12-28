import { useState } from 'react';
import { Eye, Lightbulb, Send } from 'lucide-react';
import { EMOJI_DECODE_PACKS, EMOJI_DECODE_PUZZLES } from '../../data/family/emojiDecodeData';
import { isEmojiGuessCorrect, shuffleArray } from '../../engine/familyGamesLogic';
import { feedbackBuzzer, feedbackSuccess } from '../../utils/soundHaptics';
import { FamilyCardSurface } from './FamilyGameShell';

export function EmojiDecodeGame() {
  const [pack, setPack] = useState('all');
  const [deck, setDeck] = useState(() => shuffleArray(EMOJI_DECODE_PUZZLES));
  const [idx, setIdx] = useState(0);
  const [guess, setGuess] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [solved, setSolved] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  const puzzle = deck[idx % deck.length];

  const selectPack = (nextPack: string) => {
    setPack(nextPack);
    const pool =
      nextPack === 'all'
        ? EMOJI_DECODE_PUZZLES
        : EMOJI_DECODE_PUZZLES.filter((p) => p.pack === nextPack);
    setDeck(shuffleArray(pool));
    setIdx(0);
    setGuess('');
    setShowHint(false);
    setRevealed(false);
    setSolved(false);
    setFeedback(null);
  };

  const nextPuzzle = () => {
    if (idx + 1 >= deck.length) {
      setDeck((d) => shuffleArray(d));
      setIdx(0);
    } else {
      setIdx((i) => i + 1);
    }
    setGuess('');
    setShowHint(false);
    setRevealed(false);
    setSolved(false);
    setFeedback(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guess.trim() || solved || revealed) return;
    if (isEmojiGuessCorrect(guess, puzzle)) {
      feedbackSuccess();
      const pts = showHint ? 5 : 10;
      setScore((s) => s + pts);
      setStreak((st) => st + 1);
      setSolved(true);
      setFeedback(`إجابة صحيحة! +${pts} نقطة`);
    } else {
      feedbackBuzzer();
      setStreak(0);
      setFeedback('قريب! جرّب مرة ثانية أو افتح التلميح');
    }
  };

  return (
    <div className="space-y-4">
      {/* Pack Filter */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {EMOJI_DECODE_PACKS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => selectPack(p.id)}
            className={`shrink-0 min-h-[38px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              pack === p.id
                ? 'border-[#10B981] bg-[#10B981]/15 text-[#F5EFE6]'
                : 'border-white/[0.08] bg-[#0F131B] text-[#9AA4B2]'
            }`}
          >
            <span>{p.emoji}</span>
            <span>{p.label}</span>
          </button>
        ))}
      </div>

      {/* Stats Row */}
      <div className="flex items-center justify-between px-1 text-xs font-bold">
        <span className="text-[#9AA4B2] tabular-nums">
          لغز {idx + 1} / {deck.length}
        </span>
        <div className="flex items-center gap-4 tabular-nums">
          <span className="text-[#E9C686]">سلسلة: {streak}</span>
          <span className="text-emerald-400">النقاط: {score}</span>
        </div>
      </div>

      {/* Emoji Stage */}
      <FamilyCardSurface className="min-h-[210px] flex flex-col items-center justify-center text-center gap-4 border-[#10B981]/25 bg-gradient-to-b from-[#0E1816] to-[#0E1117]">
        <span className="text-xs font-bold text-emerald-300">
          {EMOJI_DECODE_PACKS.find((p) => p.id === puzzle.pack)?.label}
        </span>
        <div
          className="text-5xl sm:text-6xl leading-relaxed tracking-widest select-none"
          dir="ltr"
          aria-label="لغز الإيموجي"
        >
          {puzzle.emojis}
        </div>

        {(solved || revealed) && (
          <div className="space-y-1 pt-1">
            <p className="text-xs text-[#9AA4B2]">الإجابة هي:</p>
            <p className="text-2xl font-black text-[#E9C686]">{puzzle.answer}</p>
          </div>
        )}

        {showHint && !solved && !revealed && (
          <p className="text-xs font-bold text-[#FDBA74] px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25">
            تلميح: {puzzle.hint}
          </p>
        )}
      </FamilyCardSurface>

      {/* Guess Form or Next Button */}
      {!solved && !revealed ? (
        <>
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder="اكتب التخمين هنا…"
              className="flex-1 min-h-[48px] rounded-xl bg-[#0F131B] border border-white/[0.12] px-3.5 text-sm font-bold text-[#F5EFE6] placeholder:text-[#64748B] focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              className="min-h-[48px] px-4 rounded-xl bg-emerald-500 text-[#07110C] font-black text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>تحقق</span>
            </button>
          </form>

          {feedback && (
            <p className="text-center text-sm font-bold text-amber-300">{feedback}</p>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setShowHint(true)}
              className="min-h-[46px] rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4" />
              <span>تلميح</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRevealed(true);
                setStreak(0);
              }}
              className="min-h-[46px] rounded-xl border border-white/[0.1] bg-white/[0.03] text-[#CBD5E1] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>اكشف الحل</span>
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {feedback && <p className="text-center text-sm font-bold text-emerald-400">{feedback}</p>}
          <button
            type="button"
            onClick={nextPuzzle}
            className="w-full min-h-[54px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#0B0D12] font-black text-base cursor-pointer"
          >
            اللغز التالي ←
          </button>
        </div>
      )}
    </div>
  );
}

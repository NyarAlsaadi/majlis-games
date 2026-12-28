import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { MEMORY_MATCH_THEMES } from '../../data/family/memoryMatchThemes';
import { createMemoryDeck, type MemoryCardItem } from '../../engine/familyGamesLogic';
import {
  BOT_DIFFICULTY_META,
  pickMemoryBotPair,
  rememberMemoryCard,
  type BotDifficulty
} from '../../engine/botSystem';
import { feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';
import { BotDifficultySelector } from './BotDifficultySelector';
import { FamilyCardSurface } from './FamilyGameShell';

export function MemoryMatchGame() {
  const [themeId, setThemeId] = useState(MEMORY_MATCH_THEMES[0].id);
  const [pairCount, setPairCount] = useState<8 | 10 | 12>(8);
  const [mode, setMode] = useState<'solo' | 'bot' | 'pvp'>('solo');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [deck, setDeck] = useState<MemoryCardItem[]>(() =>
    createMemoryDeck(MEMORY_MATCH_THEMES[0].items, 8)
  );
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [botThinking, setBotThinking] = useState(false);
  const [moves, setMoves] = useState(0);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const botMemoryRef = useRef<Record<number, string>>({});

  const botPersona = BOT_DIFFICULTY_META[difficulty];
  const theme = MEMORY_MATCH_THEMES.find((t) => t.id === themeId) ?? MEMORY_MATCH_THEMES[0];
  const allMatched = deck.length > 0 && deck.every((c) => c.matched);

  const rebuild = (
    nextThemeId = themeId,
    nextPairs = pairCount,
    nextMode: 'solo' | 'bot' | 'pvp' = mode,
    nextDifficulty: BotDifficulty = difficulty
  ) => {
    const nextTheme = MEMORY_MATCH_THEMES.find((t) => t.id === nextThemeId) ?? MEMORY_MATCH_THEMES[0];
    setThemeId(nextThemeId);
    setPairCount(nextPairs);
    setMode(nextMode);
    setDifficulty(nextDifficulty);
    setDeck(createMemoryDeck(nextTheme.items, nextPairs));
    setFlippedIndices([]);
    setLocked(false);
    setBotThinking(false);
    setMoves(0);
    setTurn(0);
    setScores([0, 0]);
    botMemoryRef.current = {};
  };

  useEffect(() => {
    if (flippedIndices.length !== 2) return;
    setLocked(true);
    const [a, b] = flippedIndices;
    const isMatch = deck[a]?.pairKey === deck[b]?.pairKey;

    const timer = window.setTimeout(() => {
      if (isMatch) {
        feedbackSuccess();
        setDeck((prev) =>
          prev.map((card, i) => (i === a || i === b ? { ...card, matched: true, flipped: true } : card))
        );
        setScores((s) => (turn === 0 ? [s[0] + 1, s[1]] : [s[0], s[1] + 1]));
      } else {
        setDeck((prev) =>
          prev.map((card, i) => (i === a || i === b ? { ...card, flipped: false } : card))
        );
        if (mode === 'pvp' || mode === 'bot') setTurn((t) => (t === 0 ? 1 : 0));
      }
      setFlippedIndices([]);
      setLocked(false);
    }, isMatch ? 360 : 720);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flippedIndices]);

  // Bot turn using genuine working memory
  useEffect(() => {
    if (mode !== 'bot' || turn !== 1 || locked || allMatched || flippedIndices.length !== 0) return;
    const pair = pickMemoryBotPair(deck, botMemoryRef.current, difficulty);
    if (!pair) return;

    setBotThinking(true);
    const [firstIdx, secondIdx] = pair;
    const t1 = window.setTimeout(() => {
      const firstCard = deck[firstIdx];
      if (!firstCard) return;
      feedbackLockClick();
      botMemoryRef.current = rememberMemoryCard(
        botMemoryRef.current,
        firstIdx,
        firstCard.pairKey,
        difficulty
      );
      setDeck((prev) => prev.map((c, i) => (i === firstIdx ? { ...c, flipped: true } : c)));
      setFlippedIndices([firstIdx]);
    }, 380);

    const t2 = window.setTimeout(() => {
      const secondCard = deck[secondIdx];
      if (!secondCard) return;
      feedbackLockClick();
      botMemoryRef.current = rememberMemoryCard(
        botMemoryRef.current,
        secondIdx,
        secondCard.pairKey,
        difficulty
      );
      setDeck((prev) => prev.map((c, i) => (i === secondIdx ? { ...c, flipped: true } : c)));
      setFlippedIndices([firstIdx, secondIdx]);
      setMoves((m) => m + 1);
      setBotThinking(false);
    }, 880);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      setBotThinking(false);
    };
  }, [mode, turn, locked, allMatched, flippedIndices.length, deck, difficulty]);

  const handleFlip = (idx: number) => {
    if (locked || allMatched || botThinking) return;
    if (mode === 'bot' && turn === 1) return;
    const card = deck[idx];
    if (!card || card.flipped || card.matched) return;
    if (flippedIndices.includes(idx)) return;

    feedbackLockClick();
    if (mode === 'bot') {
      botMemoryRef.current = rememberMemoryCard(
        botMemoryRef.current,
        idx,
        card.pairKey,
        difficulty
      );
    }
    setDeck((prev) => prev.map((c, i) => (i === idx ? { ...c, flipped: true } : c)));
    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);
    if (nextFlipped.length === 2) setMoves((m) => m + 1);
  };

  return (
    <div className="space-y-4">
      {/* Controls Row */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-white/[0.09] bg-[#0F131B] p-1">
            {(
              [
                ['solo', 'فردي'],
                ['bot', 'ضد بوت'],
                ['pvp', 'لاعبين']
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => rebuild(themeId, pairCount, id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                  mode === id ? 'bg-[#06B6D4] text-[#051318]' : 'text-[#9AA4B2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl border border-white/[0.09] bg-[#0F131B] p-1">
            {([8, 10, 12] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => rebuild(themeId, p, mode)}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                  pairCount === p ? 'bg-white/15 text-[#E9C686]' : 'text-[#9AA4B2]'
                }`}
              >
                {p === 8 ? '٤×٤' : p === 10 ? '٥×٤' : '٦×٤'}
              </button>
            ))}
          </div>
        </div>

        {mode === 'bot' && (
          <BotDifficultySelector
            value={difficulty}
            onChange={(next) => rebuild(themeId, pairCount, 'bot', next)}
            showPersona
          />
        )}
      </div>

      {/* Theme Picker */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {MEMORY_MATCH_THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => rebuild(t.id, pairCount, mode)}
            className={`shrink-0 min-h-[36px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              themeId === t.id
                ? 'border-[#06B6D4] bg-[#06B6D4]/15 text-[#F5EFE6]'
                : 'border-white/[0.08] bg-[#0F131B] text-[#9AA4B2]'
            }`}
          >
            <span>{t.emoji}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Score Strip */}
      {mode === 'solo' ? (
        <div className="flex items-center justify-between px-1 text-xs font-bold tabular-nums">
          <span className="text-[#9AA4B2]">المحاولات: <strong className="text-[#F5EFE6]">{moves}</strong></span>
          <span className="text-[#06B6D4]">الأزواج: {scores[0]} / {pairCount}</span>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-2.5">
            {[0, 1].map((p) => (
              <div
                key={p}
                className={`rounded-xl border px-3 py-2 flex items-center justify-between ${
                  !allMatched && turn === p ? 'border-[#06B6D4] bg-[#06B6D4]/12' : 'border-white/[0.08] bg-[#0F131B]'
                }`}
              >
                <span className="text-xs font-bold text-[#F5EFE6] truncate">
                  {p === 0
                    ? mode === 'bot'
                      ? 'أنت'
                      : 'اللاعب ١'
                    : mode === 'bot'
                      ? `${botPersona.emoji} ${botPersona.shortName}`
                      : 'اللاعب ٢'}
                </span>
                <span className="text-xl font-black text-[#E9C686] tabular-nums">{scores[p]}</span>
              </div>
            ))}
          </div>
          {mode === 'bot' && !allMatched && (
            <p className="text-center text-[11px] font-bold text-[#06B6D4]">
              {turn === 1
                ? `${botPersona.emoji} ${botPersona.shortName} يتذكر البطاقات ويختار…`
                : 'دورك — اقلب بطاقتين متطابقتين'}
            </p>
          )}
        </div>
      )}

      {/* Grid */}
      <FamilyCardSurface className="p-2.5 sm:p-3.5">
        <div className="grid grid-cols-4 gap-2">
          {deck.map((card, idx) => {
            const faceUp = card.flipped || card.matched;
            return (
              <button
                key={card.id}
                type="button"
                disabled={locked || faceUp || botThinking || (mode === 'bot' && turn === 1)}
                onClick={() => handleFlip(idx)}
                className={`aspect-square rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all select-none ${
                  card.matched
                    ? 'border-emerald-500/45 bg-emerald-500/12'
                    : card.flipped
                      ? 'border-[#06B6D4] bg-[#12202B]'
                      : 'border-white/[0.09] bg-[#141923] hover:border-[#D4A359]/50 active:scale-[0.96] cursor-pointer'
                }`}
                aria-label={faceUp ? card.label : `بطاقة ${idx + 1}`}
              >
                {faceUp ? (
                  <>
                    <span className="text-2xl sm:text-3xl">{card.emoji}</span>
                    <span className="text-[10px] font-bold text-[#CBD5E1] truncate max-w-[90%]">
                      {card.label}
                    </span>
                  </>
                ) : (
                  <span className="text-lg text-[#D4A359]/60 font-black">؟</span>
                )}
              </button>
            );
          })}
        </div>
      </FamilyCardSurface>

      {allMatched && (
        <FamilyCardSurface className="text-center space-y-2 border-emerald-500/35 bg-emerald-500/8">
          <div className="text-3xl">🎉</div>
          <h2 className="text-lg font-black text-[#F5EFE6]">
            {mode === 'solo'
              ? `مبروك! أكملت كل الأزواج في ${moves} محاولة`
              : mode === 'bot'
                ? scores[0] === scores[1]
                  ? `تعادل رائع بينك وبين ${botPersona.shortName}!`
                  : scores[0] > scores[1]
                    ? `ذاكرتك أقوى من ${botPersona.name}! فزت 🎉`
                    : `فاز ${botPersona.name} ${botPersona.emoji} — جولة انتقامية؟`
                : scores[0] === scores[1]
                  ? 'تعادل رائع بين اللاعبين!'
                  : `فاز اللاعب ${scores[0] > scores[1] ? 'الأول' : 'الثاني'}!`}
          </h2>
          <p className="text-xs text-[#9AA4B2]">ثيم {theme.label}</p>
        </FamilyCardSurface>
      )}

      <button
        type="button"
        onClick={() => rebuild()}
        className="w-full min-h-[50px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#0B0D12] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
      >
        <RotateCcw className="w-4 h-4" />
        <span>لعبة جديدة</span>
      </button>
    </div>
  );
}

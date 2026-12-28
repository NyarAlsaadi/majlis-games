import { useState } from 'react';
import { BookOpen, Check, Copy, Plus, RotateCcw, Send } from 'lucide-react';
import { STORY_PACKS, STORY_STARTERS, type StoryPackId } from '../../data/family/chainStoryData';
import { shuffleArray } from '../../engine/familyGamesLogic';
import { feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';

export function ChainStoryGame() {
  const [phase, setPhase] = useState<'setup' | 'curtain' | 'write' | 'reveal'>('setup');
  const [pack, setPack] = useState<StoryPackId>('all');
  const [players, setPlayers] = useState(['الأول', 'الثاني', 'الثالث']);
  const [rounds, setRounds] = useState(2);
  const [useStarter, setUseStarter] = useState(true);
  const [lines, setLines] = useState<Array<{ author: string; text: string }>>([]);
  const [turnIndex, setTurnIndex] = useState(0);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);

  const totalTurns = players.length * rounds;
  const activePlayerName = players[turnIndex % players.length] || 'لاعب';

  const startGame = () => {
    const cleanPlayers = players.map((p) => p.trim()).filter(Boolean);
    if (cleanPlayers.length < 2) return;
    setPlayers(cleanPlayers);
    const pool = pack === 'all' ? STORY_STARTERS : STORY_STARTERS.filter((s) => s.pack === pack);
    const initial = useStarter
      ? [{ author: 'بداية القصة', text: shuffleArray(pool)[0].text }]
      : [];
    setLines(initial);
    setTurnIndex(0);
    setDraft('');
    setCopied(false);
    setPhase('curtain');
    feedbackLockClick();
  };

  const submitLine = () => {
    const text = draft.trim();
    if (!text) return;
    const nextLines = [...lines, { author: activePlayerName, text }];
    setLines(nextLines);
    setDraft('');
    feedbackSuccess();
    if (turnIndex + 1 >= totalTurns) {
      setPhase('reveal');
    } else {
      setTurnIndex((i) => i + 1);
      setPhase('curtain');
    }
  };

  const copyStory = async () => {
    const text = lines.map((l) => `${l.text}`).join('\n');
    try {
      await navigator.clipboard.writeText(`قصتنا الجماعية:\n\n${text}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      {phase === 'setup' && (
        <div className="rounded-3xl border border-white/[0.08] bg-[#10141C] p-5 space-y-5">
          <div>
            <p className="text-xs font-extrabold text-[#E9C686] mb-2">اللاعبون ({players.length})</p>
            <div className="space-y-2">
              {players.map((p, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    value={p}
                    onChange={(e) => {
                      const next = [...players];
                      next[idx] = e.target.value;
                      setPlayers(next);
                    }}
                    placeholder={`اسم اللاعب ${idx + 1}`}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#07080B] border border-white/[0.1] px-3 text-sm font-bold text-white"
                  />
                  {players.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setPlayers(players.filter((_, i) => i !== idx))}
                      className="min-h-[44px] px-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs font-bold text-rose-300 cursor-pointer"
                    >
                      حذف
                    </button>
                  )}
                </div>
              ))}
              {players.length < 10 && (
                <button
                  type="button"
                  onClick={() => setPlayers([...players, `لاعب ${players.length + 1}`])}
                  className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-dashed border-white/[0.2] text-xs font-bold text-[#E9C686] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة لاعب</span>
                </button>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-extrabold text-[#E9C686] mb-2">عدد الجولات لكل لاعب</p>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRounds(r)}
                  className={`min-h-[42px] rounded-xl border text-sm font-black cursor-pointer ${
                    rounds === r
                      ? 'border-[#F97316] bg-[#F97316]/15 text-[#FDBA74]'
                      : 'border-white/[0.08] bg-white/[0.03] text-[#CBD5E1]'
                  }`}
                >
                  {r} {r === 1 ? 'جولة' : 'جولات'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
              <input
                type="checkbox"
                checked={useStarter}
                onChange={(e) => setUseStarter(e.target.checked)}
                className="w-4 h-4 accent-[#F97316]"
              />
              <span>ابدأ بجملة جاهزة مثيرة من اختيار اللعبة</span>
            </label>
            {useStarter && (
              <div className="flex flex-wrap gap-2">
                {STORY_PACKS.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setPack(sp.id)}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                      pack === sp.id
                        ? 'border-[#F97316] bg-[#F97316] text-[#07080B]'
                        : 'border-white/[0.08] bg-white/[0.03] text-[#CBD5E1]'
                    }`}
                  >
                    {sp.emoji} {sp.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={startGame}
            className="w-full min-h-[50px] rounded-2xl bg-gradient-to-l from-[#F97316] to-[#FB923C] text-[#07080B] text-base font-black cursor-pointer"
          >
            ابدأ تأليف القصة
          </button>
        </div>
      )}

      {phase === 'curtain' && (
        <div className="rounded-3xl border border-[#F97316]/35 bg-[#10141C] p-6 text-center space-y-5">
          <p className="text-xs font-bold text-[#9AA4B2] tabular-nums">
            سطر {turnIndex + 1} من {totalTurns}
          </p>
          <p className="text-2xl font-black text-white">مرّر الجوال إلى «{activePlayerName}»</p>
          <p className="text-xs text-[#CBD5E1]">لا أحد ينظر للشاشة حتى يستلم الجوال ويضغط الزر!</p>
          <button
            type="button"
            onClick={() => {
              setPhase('write');
              feedbackLockClick();
            }}
            className="w-full min-h-[50px] rounded-2xl bg-gradient-to-l from-[#F97316] to-[#FB923C] text-[#07080B] text-base font-black cursor-pointer"
          >
            أنا {activePlayerName} — اعرض آخر سطر
          </button>
        </div>
      )}

      {phase === 'write' && (
        <div className="rounded-3xl border border-white/[0.1] bg-[#10141C] p-5 space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#9AA4B2]">
            <span>دور: <strong className="text-[#FDBA74]">{activePlayerName}</strong></span>
            <span className="tabular-nums">{turnIndex + 1} / {totalTurns}</span>
          </div>

          {lines.length > 0 ? (
            <div className="rounded-2xl border border-[#D4A359]/30 bg-[#07080B] p-4 space-y-1.5">
              <p className="text-[11px] font-bold text-[#E9C686]">آخر سطر فقط (الباقي مخفي):</p>
              <p className="text-base font-bold text-white leading-relaxed">
                «{lines[lines.length - 1].text}»
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-[#07080B] p-4 text-center text-xs font-bold text-[#9AA4B2]">
              أنت البداية — اكتب أول سطر في القصة!
            </div>
          )}

          <textarea
            rows={3}
            maxLength={180}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="كمّل القصة بجملة قصيرة ومضحكة..."
            className="w-full rounded-2xl border border-white/[0.12] bg-[#07080B] p-3.5 text-sm font-bold text-white placeholder:text-[#64748B] focus:border-[#F97316] focus:outline-none"
          />

          <button
            type="button"
            disabled={!draft.trim()}
            onClick={submitLine}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-l from-[#F97316] to-[#FB923C] text-[#07080B] text-sm font-black flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{turnIndex + 1 >= totalTurns ? 'إنهاء وكشف القصة كاملة!' : 'حفظ السطر وتمرير الجوال'}</span>
          </button>
        </div>
      )}

      {phase === 'reveal' && (
        <div className="rounded-3xl border border-[#D4A359]/40 bg-[#10141C] p-5 space-y-4">
          <div className="flex items-center justify-center gap-2 text-[#E9C686]">
            <BookOpen className="w-5 h-5" />
            <h2 className="text-xl font-black">قصتنا الجماعية جاهزة!</h2>
          </div>

          <div className="space-y-2.5">
            {lines.map((line, i) => (
              <div
                key={i}
                className="rounded-2xl border border-white/[0.08] bg-[#07080B] p-3.5 space-y-1"
              >
                <p className="text-[11px] font-bold text-[#FDBA74]">{line.author}</p>
                <p className="text-sm font-bold text-white leading-relaxed">{line.text}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={copyStory}
              className="min-h-[46px] rounded-xl border border-white/[0.12] bg-white/[0.04] text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'تم النسخ!' : 'نسخ القصة'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="min-h-[46px] rounded-xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>قصة جديدة</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

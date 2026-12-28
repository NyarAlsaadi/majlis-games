import { useMemo, useState } from 'react';
import {
  Check,
  Play,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Users
} from 'lucide-react';
import {
  SEEN_JEEM_CATEGORIES,
  SEEN_JEEM_GROUPS,
  SEEN_JEEM_PERKS,
  SEEN_JEEM_TEAM_PALETTES,
  type SeenJeemGroup,
  type SeenJeemPerkId
} from '../../data/family/seenJeemData';
import {
  SEEN_JEEM_REQUIRED_CATEGORIES,
  getClassicMajlisPresetIds,
  getFamilyMixPresetIds,
  getKidsNightPresetIds,
  getRandomCategoryIds,
  resizeTeamsList,
  toggleTeamPerk,
  type SeenJeemBoardSize,
  type SeenJeemMatchSnapshot,
  type SeenJeemTeam,
  type SeenJeemTimerOption
} from '../../engine/seenJeemLogic';
import { normalizeArabicWord } from '../../utils/arabicNormalize';
import { feedbackLockClick } from '../../utils/soundHaptics';
import {
  BOT_DIFFICULTY_META,
  EXTRA_BOT_ROSTER,
  type BotDifficulty
} from '../../engine/botSystem';
import { BotDifficultySelector } from './BotDifficultySelector';

interface SeenJeemSetupProps {
  teams: SeenJeemTeam[];
  boardSize: SeenJeemBoardSize;
  timerSeconds: SeenJeemTimerOption;
  selectedCategoryIds: string[];
  usedQuestionCount: number;
  totalQuestionCount: number;
  savedMatch: SeenJeemMatchSnapshot | null;
  onChangeTeams: (teams: SeenJeemTeam[]) => void;
  onChangeBoardSize: (size: SeenJeemBoardSize) => void;
  onChangeTimer: (sec: SeenJeemTimerOption) => void;
  onChangeCategories: (ids: string[]) => void;
  onResetUsedHistory: () => void;
  onResumeSaved: () => void;
  onDiscardSaved: () => void;
  onStart: () => void;
}

const TIMER_OPTIONS: Array<{ value: SeenJeemTimerOption; label: string }> = [
  { value: 20, label: '٢٠ث' },
  { value: 30, label: '٣٠ث' },
  { value: 45, label: '٤٥ث' },
  { value: 0, label: 'مفتوح' }
];

export function SeenJeemSetup({
  teams,
  boardSize,
  timerSeconds,
  selectedCategoryIds,
  usedQuestionCount,
  totalQuestionCount,
  savedMatch,
  onChangeTeams,
  onChangeBoardSize,
  onChangeTimer,
  onChangeCategories,
  onResetUsedHistory,
  onResumeSaved,
  onDiscardSaved,
  onStart
}: SeenJeemSetupProps) {
  const [group, setGroup] = useState<SeenJeemGroup | 'all'>('all');
  const [search, setSearch] = useState('');
  const [showPerkGuide, setShowPerkGuide] = useState(false);

  const filteredCategories = useMemo(() => {
    const q = normalizeArabicWord(search.trim(), { stripAl: true });
    return SEEN_JEEM_CATEGORIES.filter((cat) => {
      if (group !== 'all' && cat.group !== group) return false;
      if (!q) return true;
      return normalizeArabicWord(cat.title, { stripAl: true }).includes(q);
    });
  }, [group, search]);

  const toggleCategory = (id: string) => {
    feedbackLockClick();
    if (selectedCategoryIds.includes(id)) {
      onChangeCategories(selectedCategoryIds.filter((x) => x !== id));
    } else if (selectedCategoryIds.length < SEEN_JEEM_REQUIRED_CATEGORIES) {
      onChangeCategories([...selectedCategoryIds, id]);
    }
  };

  const applyPreset = (ids: string[], nextGroup?: SeenJeemGroup | 'all') => {
    feedbackLockClick();
    onChangeCategories(ids);
    if (nextGroup) setGroup(nextGroup);
  };

  const totalBoardQuestions = boardSize === '6x6' ? 36 : 18;
  const canStart = selectedCategoryIds.length === SEEN_JEEM_REQUIRED_CATEGORIES;

  return (
    <div className="space-y-5">
      {/* Resume Saved Match Banner */}
      {savedMatch && savedMatch.phase === 'board' && (
        <div className="rounded-2xl border border-[#D4A359]/45 bg-[#D4A359]/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-black text-[#E9C686]">لديك جلسة سين جيم محفوظة لم تكتمل</p>
            <p className="text-xs text-[#CBD5E1] mt-0.5 tabular-nums">
              {savedMatch.teams.length} فرق ·{' '}
              {savedMatch.boardSlots.filter((s) => s.resolved).length} /{' '}
              {savedMatch.boardSlots.length} سؤال محلول
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onResumeSaved}
              className="min-h-[42px] px-4 rounded-xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>متابعة الجلسة</span>
            </button>
            <button
              type="button"
              onClick={onDiscardSaved}
              className="min-h-[42px] px-3 rounded-xl border border-white/10 bg-white/[0.04] text-[#9AA4B2] hover:text-rose-300 cursor-pointer"
              aria-label="حذف الجلسة المحفوظة"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main 2-Column Broadcast Setup Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column 1: Teams & Perks */}
        <section className="lg:col-span-5 rounded-3xl border border-white/[0.08] bg-[#10141C] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#E9C686]" />
              <h2 className="text-base font-black text-white">١. الفرق والمزايا</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowPerkGuide((v) => !v)}
              className="text-xs font-bold text-[#38BDF8] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              {showPerkGuide ? 'إخفاء الشرح' : 'شرح المزايا (٦)'}
            </button>
          </div>

          {/* Team Count Segmented Selector (2..6) */}
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[#9AA4B2]">عدد الفرق (٢ إلى ٦)</p>
            <div className="grid grid-cols-5 gap-1.5">
              {[2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    feedbackLockClick();
                    onChangeTeams(resizeTeamsList(teams, n));
                  }}
                  className={`min-h-[42px] rounded-xl border text-sm font-black tabular-nums cursor-pointer transition-colors ${
                    teams.length === n
                      ? 'border-[#D4A359] bg-[#D4A359]/20 text-[#E9C686]'
                      : 'border-white/[0.08] bg-white/[0.03] text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Collapsible 6-Perks Guide */}
          {showPerkGuide && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0D12] p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {SEEN_JEEM_PERKS.map((perk) => (
                <div key={perk.id} className="flex items-start gap-2 text-xs">
                  <span className="text-base leading-none mt-0.5">{perk.emoji}</span>
                  <div>
                    <span className="font-black text-white">{perk.name}</span>
                    <span className="text-[#64748B] mx-1">·</span>
                    <span className="text-[#9AA4B2]">{perk.description}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Team Rows with Custom Name + 2-of-6 Perk Picker */}
          <div className="space-y-3">
            {teams.map((team, idx) => {
              const palette =
                SEEN_JEEM_TEAM_PALETTES.find((p) => p.key === team.colorKey) ??
                SEEN_JEEM_TEAM_PALETTES[idx % SEEN_JEEM_TEAM_PALETTES.length];
              return (
                <div
                  key={team.id}
                  className={`rounded-2xl border ${palette.border} ${palette.softBg} p-3 space-y-2.5`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg shrink-0" aria-hidden="true">
                      {team.isBot ? BOT_DIFFICULTY_META[team.botDifficulty ?? 'medium'].emoji : team.icon}
                    </span>
                    <input
                      type="text"
                      value={team.name}
                      maxLength={24}
                      onChange={(e) => {
                        const next = teams.map((t) =>
                          t.id === team.id ? { ...t, name: e.target.value } : t
                        );
                        onChangeTeams(next);
                      }}
                      placeholder={`اسم الفريق ${idx + 1}`}
                      aria-label={`اسم الفريق ${idx + 1}`}
                      className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-white/[0.1] bg-[#0B0D12]/80 px-3 text-sm font-black text-white placeholder-[#64748B] focus:outline-none focus:border-[#D4A359]"
                    />
                    <div className="inline-flex rounded-lg border border-white/[0.1] bg-[#0B0D12]/90 p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          feedbackLockClick();
                          const next = teams.map((t) =>
                            t.id === team.id ? { ...t, isBot: false } : t
                          );
                          onChangeTeams(next);
                        }}
                        className={`min-h-[30px] px-2 rounded-md text-[11px] font-extrabold cursor-pointer transition-colors ${
                          !team.isBot ? 'bg-[#D4A359] text-[#07080B]' : 'text-[#9AA4B2]'
                        }`}
                      >
                        إنسان
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          feedbackLockClick();
                          const defaultDiff: BotDifficulty =
                            team.botDifficulty ?? (idx === 1 ? 'medium' : idx % 2 === 0 ? 'easy' : 'hard');
                          const roster = EXTRA_BOT_ROSTER[(idx - 1 + EXTRA_BOT_ROSTER.length) % EXTRA_BOT_ROSTER.length];
                          const defaultName = palette.defaultName;
                          const nextName =
                            !team.isBot && (!team.name.trim() || team.name === defaultName)
                              ? idx === 1
                                ? BOT_DIFFICULTY_META[defaultDiff].name
                                : roster.name
                              : team.name;
                          const next = teams.map((t) =>
                            t.id === team.id
                              ? { ...t, isBot: true, botDifficulty: defaultDiff, name: nextName }
                              : t
                          );
                          onChangeTeams(next);
                        }}
                        className={`min-h-[30px] px-2 rounded-md text-[11px] font-extrabold cursor-pointer transition-colors ${
                          team.isBot ? 'bg-[#38BDF8] text-[#07080B]' : 'text-[#9AA4B2]'
                        }`}
                      >
                        بوت
                      </button>
                    </div>
                  </div>

                  {team.isBot && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <BotDifficultySelector
                        compact
                        value={team.botDifficulty ?? 'medium'}
                        onChange={(nextDiff) => {
                          const prevDiff = team.botDifficulty ?? 'medium';
                          const nextName =
                            team.name === BOT_DIFFICULTY_META[prevDiff].name
                              ? BOT_DIFFICULTY_META[nextDiff].name
                              : team.name;
                          onChangeTeams(
                            teams.map((t) =>
                              t.id === team.id
                                ? { ...t, botDifficulty: nextDiff, name: nextName }
                                : t
                            )
                          );
                        }}
                      />
                      <span className="text-[10px] font-bold text-[#9AA4B2]">
                        مستوى {BOT_DIFFICULTY_META[team.botDifficulty ?? 'medium'].label}
                      </span>
                    </div>
                  )}

                  {/* 6 Perk Toggles (always keeps 2 selected) */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {SEEN_JEEM_PERKS.map((perk) => {
                      const active = team.selectedPerks.includes(perk.id);
                      return (
                        <button
                          key={perk.id}
                          type="button"
                          onClick={() => {
                            const res = toggleTeamPerk(team, perk.id as SeenJeemPerkId);
                            if (res.changed) {
                              feedbackLockClick();
                              onChangeTeams(
                                teams.map((t) => (t.id === team.id ? res.team : t))
                              );
                            }
                          }}
                          title={perk.description}
                          className={`min-h-[36px] px-1.5 rounded-lg border text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                            active
                              ? 'border-white/50 bg-[#0B0D12]/90 text-white'
                              : 'border-white/[0.06] bg-black/20 text-[#9AA4B2] opacity-75 hover:opacity-100'
                          }`}
                        >
                          <span className="text-xs leading-none">{perk.emoji}</span>
                          <span>{perk.shortLabel}</span>
                          {active && <Check className={`w-3 h-3 shrink-0 ${palette.text}`} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Column 2: Board Format & 24 Categories */}
        <section className="lg:col-span-7 rounded-3xl border border-white/[0.08] bg-[#10141C] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-white">
                ٢. اللوحة والفئات ({selectedCategoryIds.length}/6)
              </h2>
              <p className="text-xs text-[#9AA4B2] tabular-nums">
                بنك ضخم: ٢٤ فئة · ٢٨٨ سؤالاً نظيفاً (لعبتم {usedQuestionCount} من{' '}
                {totalQuestionCount})
              </p>
            </div>
            {usedQuestionCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  feedbackLockClick();
                  onResetUsedHistory();
                }}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border border-white/[0.08] bg-white/[0.03] text-[11px] font-bold text-[#9AA4B2] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>تصفير سجل الأسئلة</span>
              </button>
            )}
          </div>

          {/* Board Size + Timer Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[#9AA4B2]">حجم اللوحة</p>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border border-white/[0.08] bg-[#0B0D12]">
                <button
                  type="button"
                  onClick={() => {
                    feedbackLockClick();
                    onChangeBoardSize('6x3');
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-black cursor-pointer transition-colors ${
                    boardSize === '6x3'
                      ? 'bg-[#38BDF8] text-[#07080B]'
                      : 'text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  ٦×٣ سريعة (١٨)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    feedbackLockClick();
                    onChangeBoardSize('6x6');
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-black cursor-pointer transition-colors ${
                    boardSize === '6x6'
                      ? 'bg-[#E9C686] text-[#07080B]'
                      : 'text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  ٦×٦ كاملة (٣٦)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[#9AA4B2]">مؤقت السؤال</p>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border border-white/[0.08] bg-[#0B0D12]">
                {TIMER_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      feedbackLockClick();
                      onChangeTimer(opt.value);
                    }}
                    className={`min-h-[40px] rounded-lg text-xs font-black tabular-nums cursor-pointer transition-colors ${
                      timerSeconds === opt.value
                        ? 'bg-white text-[#07080B]'
                        : 'text-[#9AA4B2] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 1-Tap Night Presets */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => applyPreset(getKidsNightPresetIds(), 'kids')}
              className="min-h-[44px] px-2.5 rounded-xl border border-emerald-400/40 bg-emerald-500/12 text-emerald-200 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer hover:bg-emerald-500/20 whitespace-nowrap"
            >
              <span>🧸</span>
              <span>ليلة الصغار</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset(getFamilyMixPresetIds(), 'all')}
              className="min-h-[44px] px-2.5 rounded-xl border border-[#D4A359]/45 bg-[#D4A359]/12 text-[#E9C686] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#D4A359]/20 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>سهرة العائلة</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset(getClassicMajlisPresetIds(), 'all')}
              className="min-h-[44px] px-2.5 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/12 text-[#38BDF8] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#38BDF8]/20 whitespace-nowrap"
            >
              <span>🇸🇦</span>
              <span>كلاسيك المجلس</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset(getRandomCategoryIds(SEEN_JEEM_CATEGORIES), 'all')}
              className="min-h-[44px] px-2.5 rounded-xl border border-white/[0.12] bg-white/[0.04] text-[#F5EFE6] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer hover:bg-white/[0.08] whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5 shrink-0" />
              <span>عشوائي</span>
            </button>
          </div>

          {/* Filter Tabs + Search */}
          <div className="space-y-2.5">
            <div className="flex gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible pb-1 no-scrollbar">
              {SEEN_JEEM_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    feedbackLockClick();
                    setGroup(g.id);
                  }}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-extrabold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors ${
                    group === g.id
                      ? g.id === 'kids'
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : 'border-[#38BDF8] bg-[#38BDF8]/18 text-white'
                      : 'border-white/[0.08] bg-[#0B0D12] text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  <span>{g.emoji}</span>
                  <span>{g.label}</span>
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#64748B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث عن فئة..."
                className="w-full min-h-[42px] rounded-xl border border-white/[0.08] bg-[#0B0D12] pr-9 pl-3 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
          </div>

          {/* Categories Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto pl-0.5">
            {filteredCategories.map((cat) => {
              const selected = selectedCategoryIds.includes(cat.id);
              const disabled = !selected && selectedCategoryIds.length >= SEEN_JEEM_REQUIRED_CATEGORIES;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className={`min-h-[60px] rounded-2xl border px-3 py-2 text-right flex items-center gap-2.5 cursor-pointer transition-colors ${
                    selected
                      ? cat.audience === 'kids'
                        ? 'border-emerald-400 bg-emerald-500/18 text-white'
                        : 'border-[#38BDF8] bg-[#38BDF8]/18 text-white'
                      : disabled
                        ? 'border-white/[0.05] bg-white/[0.015] text-[#64748B] opacity-60'
                        : 'border-white/[0.08] bg-[#0B0D12]/60 text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  <span className="text-xl shrink-0">{cat.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black leading-snug line-clamp-2">{cat.title}</p>
                    <p className="text-[10px] text-[#9AA4B2] mt-0.5">
                      {cat.audience === 'kids' ? 'صغار' : 'عائلة'} · ١٢ سؤال
                    </p>
                  </div>
                </button>
              );
            })}
            {filteredCategories.length === 0 && (
              <p className="col-span-full text-center text-xs text-[#64748B] py-8">
                لا توجد فئة مطابقة للبحث.
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={!canStart}
            onClick={onStart}
            className="w-full min-h-[54px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-base font-black disabled:opacity-35 cursor-pointer active:scale-[0.99] transition-transform"
          >
            {canStart
              ? `ابدأ عرض سين جيم · ${totalBoardQuestions} سؤال (${teams.length} فرق)`
              : `اختر ${SEEN_JEEM_REQUIRED_CATEGORIES - selectedCategoryIds.length} فئة إضافية للبدء`}
          </button>
        </section>
      </div>
    </div>
  );
}

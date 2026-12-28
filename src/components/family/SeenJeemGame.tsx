import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crown,
  History,
  Pause,
  Play,
  PlusCircle,
  RotateCcw,
  Shield,
  Undo2,
  Zap
} from 'lucide-react';
import {
  SEEN_JEEM_CATEGORIES,
  SEEN_JEEM_PERK_MAP,
  SEEN_JEEM_TEAM_PALETTES,
  type SeenJeemPerkId
} from '../../data/family/seenJeemData';
import {
  activateInQuestionPerk,
  addManualScoreAdjustment,
  cancelActiveQuestion,
  clearMatchSnapshot,
  clearUsedQuestionIds,
  composeSeenJeemBoard,
  createDefaultTeams,
  deriveTeamScores,
  getClassicMajlisPresetIds,
  hasAvailablePerk,
  loadMatchSnapshot,
  loadUsedQuestionIds,
  openBoardSlot,
  rankTeamsWithTies,
  reassignLedgerEntryWinner,
  removeLedgerEntry,
  resolveActiveQuestion,
  saveMatchSnapshot,
  saveUsedQuestionIds,
  undoLastLedgerEntry,
  type SeenJeemBoardSize,
  type SeenJeemMatchSnapshot,
  type SeenJeemTeam,
  type SeenJeemTimerOption
} from '../../engine/seenJeemLogic';
import {
  BOT_DIFFICULTY_META,
  decideSeenJeemBotPrePerks,
  pickSeenJeemBotFreezeTarget,
  pickSeenJeemBotSlot,
  shouldSeenJeemBotUseHint,
  simulateSeenJeemBotAnswer
} from '../../engine/botSystem';
import { feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';
import { SeenJeemSetup } from './SeenJeemSetup';
import { SeenJeemQuestionModal } from './SeenJeemQuestionModal';
import {
  SeenJeemHistoryDrawer,
  SeenJeemManualAdjustModal,
  SeenJeemPodiumView
} from './SeenJeemDrawers';

const TOTAL_BANK_QUESTIONS = SEEN_JEEM_CATEGORIES.reduce((sum, c) => sum + c.questions.length, 0);

function makeInitialSnapshot(): SeenJeemMatchSnapshot {
  return {
    version: 2,
    phase: 'setup',
    boardSize: '6x3',
    timerSeconds: 30,
    teams: createDefaultTeams(2),
    selectedCategoryIds: getClassicMajlisPresetIds(),
    turnIndex: 0,
    boardSlots: [],
    ledger: [],
    armedDouble: false,
    armedShield: false,
    activeQuestion: null,
    savedAt: Date.now()
  };
}

export function SeenJeemGame() {
  const [savedMatch, setSavedMatch] = useState<SeenJeemMatchSnapshot | null>(() => {
    const loaded = loadMatchSnapshot();
    return loaded && loaded.phase === 'board' && loaded.boardSlots.length > 0 ? loaded : null;
  });
  const [usedIds, setUsedIds] = useState<Set<string>>(() => loadUsedQuestionIds());
  const [match, setMatch] = useState<SeenJeemMatchSnapshot>(() => makeInitialSnapshot());

  const [historyOpen, setHistoryOpen] = useState(false);
  const [adjustTeamId, setAdjustTeamId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [botPaused, setBotPaused] = useState(false);
  const [botBanner, setBotBanner] = useState<string | null>(null);
  const botHandledSlotRef = useRef<string | null>(null);

  // Auto-save active matches cleanly
  useEffect(() => {
    if (match.phase === 'board') {
      saveMatchSnapshot(match);
    } else if (match.phase === 'podium') {
      clearMatchSnapshot();
    }
  }, [match]);

  // Persist anti-repeat question history
  const markQuestionUsed = (qId: string) => {
    setUsedIds((prev) => {
      if (prev.has(qId)) return prev;
      const next = new Set(prev);
      next.add(qId);
      saveUsedQuestionIds(next);
      return next;
    });
  };

  const scores = useMemo(
    () => deriveTeamScores(match.teams, match.ledger),
    [match.teams, match.ledger]
  );

  const ranked = useMemo(
    () => rankTeamsWithTies(match.teams, match.ledger),
    [match.teams, match.ledger]
  );

  const leaderScore = useMemo(() => {
    const vals = Object.values(scores);
    const max = vals.length > 0 ? Math.max(...vals) : 0;
    return max > 0 ? max : null;
  }, [scores]);

  const currentTeam = match.teams[match.turnIndex % match.teams.length] ?? match.teams[0];
  const canArmDouble = currentTeam ? hasAvailablePerk(currentTeam, 'double') : false;
  const canArmShield = currentTeam ? hasAvailablePerk(currentTeam, 'shield') : false;

  const boardCategories = useMemo(
    () =>
      match.selectedCategoryIds
        .map((id) => SEEN_JEEM_CATEGORIES.find((c) => c.id === id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c)),
    [match.selectedCategoryIds]
  );

  const activeSlot = match.activeQuestion
    ? match.boardSlots.find((s) => s.slotId === match.activeQuestion?.slotId) ?? null
    : null;

  const adjustTeam = adjustTeamId
    ? match.teams.find((t) => t.id === adjustTeamId) ?? null
    : null;

  // Reset per-question bot banner when modal closes
  useEffect(() => {
    if (!match.activeQuestion) {
      botHandledSlotRef.current = null;
      setBotBanner(null);
    }
  }, [match.activeQuestion]);

  // Bot picks a tile automatically on the board (with optional Double / Shield pre-perk)
  useEffect(() => {
    if (
      match.phase !== 'board' ||
      match.activeQuestion ||
      !currentTeam?.isBot ||
      botPaused ||
      historyOpen ||
      adjustTeamId ||
      confirmReset
    ) {
      return;
    }
    const diff = currentTeam.botDifficulty ?? 'medium';
    const meta = BOT_DIFFICULTY_META[diff];
    setBotBanner(`${meta.emoji} ${currentTeam.name} يختار سؤالاً من اللوحة…`);
    const timer = window.setTimeout(() => {
      const picked = pickSeenJeemBotSlot(match.boardSlots, diff);
      if (!picked) return;
      const pre = decideSeenJeemBotPrePerks(currentTeam, picked.tierPoints, diff);
      feedbackLockClick();
      setMatch((prev) =>
        openBoardSlot(
          { ...prev, armedDouble: pre.armDouble, armedShield: pre.armShield },
          picked.slotId
        )
      );
    }, 950);
    return () => window.clearTimeout(timer);
  }, [
    match.phase,
    match.activeQuestion,
    match.turnIndex,
    match.boardSlots,
    currentTeam,
    botPaused,
    historyOpen,
    adjustTeamId,
    confirmReset
  ]);

  // Bot plays inside the active question modal (Hint/Freeze → Answer → Award or Leave Open to Steal)
  useEffect(() => {
    const active = match.activeQuestion;
    if (!active || !activeSlot || botPaused || historyOpen || adjustTeamId) return;
    const owner = match.teams.find((t) => t.id === active.originalTeamId);
    if (!owner?.isBot) return;
    if (botHandledSlotRef.current === active.slotId) return;

    const diff = owner.botDifficulty ?? 'medium';
    const meta = BOT_DIFFICULTY_META[diff];
    botHandledSlotRef.current = active.slotId;

    setBotBanner(`${meta.emoji} ${owner.name} يقرأ السؤال ويفكّر…`);
    const timers: number[] = [];
    let usedHintNow = active.hintShown;

    timers.push(
      window.setTimeout(() => {
        setMatch((prev) => {
          const curActive = prev.activeQuestion;
          if (!curActive || curActive.slotId !== active.slotId || curActive.answerShown) return prev;
          const curOwner = prev.teams.find((t) => t.id === curActive.originalTeamId);
          if (!curOwner) return prev;

          let next = prev;
          if (shouldSeenJeemBotUseHint(curOwner, curActive, diff)) {
            const res = activateInQuestionPerk(next, 'hint');
            if (res.ok) {
              next = res.snapshot;
              usedHintNow = true;
              setBotBanner(`${meta.emoji} ${owner.name} فعّل 💡 تلميح ذكي!`);
            }
          } else if (
            hasAvailablePerk(curOwner, 'freeze') &&
            next.teams.length >= 2 &&
            curActive.basePoints >= 400
          ) {
            const targetId = pickSeenJeemBotFreezeTarget(curOwner.id, next.teams, scores);
            if (targetId) {
              const res = activateInQuestionPerk(next, 'freeze', targetId);
              if (res.ok) {
                next = res.snapshot;
                const targetName = next.teams.find((t) => t.id === targetId)?.name ?? '';
                setBotBanner(`${meta.emoji} ${owner.name} جمّد ${targetName} ❄️!`);
              }
            }
          }
          return next;
        });
      }, 850)
    );

    timers.push(
      window.setTimeout(() => {
        const correct = simulateSeenJeemBotAnswer(active.basePoints, diff, usedHintNow);
        setMatch((prev) =>
          prev.activeQuestion && prev.activeQuestion.slotId === active.slotId
            ? { ...prev, activeQuestion: { ...prev.activeQuestion, answerShown: true } }
            : prev
        );

        if (correct) {
          setBotBanner(`${meta.emoji} ${owner.name} جاوب صح! جاري احتساب النقاط…`);
          timers.push(
            window.setTimeout(() => {
              markQuestionUsed(activeSlot.activeQuestion.id);
              feedbackSuccess();
              setMatch((prev) => {
                if (!prev.activeQuestion || prev.activeQuestion.slotId !== active.slotId) return prev;
                return resolveActiveQuestion(prev, owner.id);
              });
            }, 1250)
          );
        } else {
          setBotBanner(
            `${meta.emoji} ${owner.name} ما عرف الإجابة! اختَر فريقاً آخر للسرقة أو تخطّى الدور.`
          );
        }
      }, 1750)
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.activeQuestion?.slotId, botPaused, historyOpen, adjustTeamId]);

  const startMatch = (overrideTeams?: SeenJeemTeam[]) => {
    const cleanTeams = (overrideTeams ?? match.teams).map((t, idx) => ({
      ...t,
      name: t.name.trim() || SEEN_JEEM_TEAM_PALETTES[idx % SEEN_JEEM_TEAM_PALETTES.length].defaultName,
      usedPerks: []
    }));
    const slots = composeSeenJeemBoard(match.selectedCategoryIds, match.boardSize, usedIds);
    setSavedMatch(null);
    setConfirmReset(false);
    setBotPaused(false);
    setBotBanner(null);
    botHandledSlotRef.current = null;
    setMatch({
      ...match,
      phase: 'board',
      teams: cleanTeams,
      turnIndex: 0,
      boardSlots: slots,
      ledger: [],
      armedDouble: false,
      armedShield: false,
      activeQuestion: null,
      savedAt: Date.now()
    });
    feedbackSuccess();
  };

  const handleResumeSaved = () => {
    if (!savedMatch) return;
    setMatch({ ...savedMatch, activeQuestion: null });
    setSavedMatch(null);
    feedbackLockClick();
  };

  const handleDiscardSaved = () => {
    clearMatchSnapshot();
    setSavedMatch(null);
    feedbackLockClick();
  };

  const handleResetUsed = () => {
    clearUsedQuestionIds();
    setUsedIds(new Set());
  };

  const handleOpenSlot = (slotId: string) => {
    feedbackLockClick();
    setConfirmReset(false);
    setMatch((prev) => openBoardSlot(prev, slotId));
  };

  const handleUsePerk = (
    perkId: Exclude<SeenJeemPerkId, 'double' | 'shield'>,
    freezeTargetId?: string
  ) => {
    const res = activateInQuestionPerk(match, perkId, freezeTargetId);
    if (res.ok) {
      feedbackSuccess();
      setMatch(res.snapshot);
    }
  };

  const handleAward = (winnerTeamId: string | 'none') => {
    if (activeSlot) markQuestionUsed(activeSlot.activeQuestion.id);
    if (winnerTeamId !== 'none') feedbackSuccess();
    else feedbackLockClick();
    setMatch((prev) => resolveActiveQuestion(prev, winnerTeamId));
  };

  const handleUndo = () => {
    feedbackLockClick();
    setMatch((prev) => undoLastLedgerEntry(prev));
  };

  const handleBackToSetup = () => {
    clearMatchSnapshot();
    setSavedMatch(null);
    setConfirmReset(false);
    setMatch((prev) => ({
      ...prev,
      phase: 'setup',
      armedDouble: false,
      armedShield: false,
      activeQuestion: null
    }));
  };

  const resolvedCount = match.boardSlots.filter((s) => s.resolved).length;
  const totalSlots = match.boardSlots.length;

  return (
    <div className="space-y-4">
      {match.phase === 'setup' && (
        <SeenJeemSetup
          teams={match.teams}
          boardSize={match.boardSize}
          timerSeconds={match.timerSeconds}
          selectedCategoryIds={match.selectedCategoryIds}
          usedQuestionCount={usedIds.size}
          totalQuestionCount={TOTAL_BANK_QUESTIONS}
          savedMatch={savedMatch}
          onChangeTeams={(teams) => setMatch((m) => ({ ...m, teams }))}
          onChangeBoardSize={(boardSize: SeenJeemBoardSize) => setMatch((m) => ({ ...m, boardSize }))}
          onChangeTimer={(timerSeconds: SeenJeemTimerOption) =>
            setMatch((m) => ({ ...m, timerSeconds }))
          }
          onChangeCategories={(selectedCategoryIds) =>
            setMatch((m) => ({ ...m, selectedCategoryIds }))
          }
          onResetUsedHistory={handleResetUsed}
          onResumeSaved={handleResumeSaved}
          onDiscardSaved={handleDiscardSaved}
          onStart={() => startMatch()}
        />
      )}

      {match.phase === 'board' && (
        <div className="space-y-4">
          {/* Dynamic 2–6 Team Scoreboard Strip */}
          <div
            className={`grid gap-2.5 ${
              match.teams.length === 2
                ? 'grid-cols-2'
                : match.teams.length === 3
                  ? 'grid-cols-3'
                  : match.teams.length === 4
                    ? 'grid-cols-2 sm:grid-cols-4'
                    : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
            }`}
          >
            {match.teams.map((team, idx) => {
              const palette =
                SEEN_JEEM_TEAM_PALETTES.find((p) => p.key === team.colorKey) ??
                SEEN_JEEM_TEAM_PALETTES[idx % SEEN_JEEM_TEAM_PALETTES.length];
              const isTurn = idx === match.turnIndex % match.teams.length;
              const score = scores[team.id] ?? 0;
              const isLeading = leaderScore !== null && score === leaderScore;
              return (
                <div
                  key={team.id}
                  className={`rounded-2xl border p-3 transition-colors relative flex flex-col justify-between gap-2 ${
                    isTurn
                      ? `${palette.border} ${palette.softBg}`
                      : 'border-white/[0.08] bg-[#10141C]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white truncate flex items-center gap-1">
                        {isLeading && <Crown className="w-3.5 h-3.5 text-[#E9C686] shrink-0" />}
                        <span className="truncate">
                          {team.isBot
                            ? BOT_DIFFICULTY_META[team.botDifficulty ?? 'medium'].emoji
                            : team.icon}{' '}
                          {team.name}
                        </span>
                      </p>
                      <p className="text-[10px] font-bold text-[#9AA4B2]">
                        {isTurn
                          ? 'الدور الآن'
                          : team.isBot
                            ? `بوت ${BOT_DIFFICULTY_META[team.botDifficulty ?? 'medium'].label}`
                            : `فريق ${idx + 1}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        feedbackLockClick();
                        setAdjustTeamId(team.id);
                      }}
                      aria-label={`تعديل نقاط ${team.name}`}
                      title="إضافة أو خصم نقاط"
                      className="w-7 h-7 rounded-lg border border-white/[0.1] bg-white/[0.04] flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer shrink-0"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-end justify-between gap-1">
                    <p className={`text-2xl font-black tabular-nums leading-none ${palette.text}`}>
                      {score}
                    </p>
                    <div className="flex items-center gap-1">
                      {team.selectedPerks.map((perkId) => {
                        const used = team.usedPerks.includes(perkId);
                        const perk = SEEN_JEEM_PERK_MAP[perkId];
                        return (
                          <span
                            key={perkId}
                            title={`${perk.name}${used ? ' (مستخدَمة)' : ''}`}
                            className={`text-xs leading-none ${used ? 'opacity-25 grayscale' : ''}`}
                          >
                            {perk.emoji}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Referee & Pre-Question Perks Bar */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#10141C] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#CBD5E1] tabular-nums">
                التقدم: <strong className="text-white">{resolvedCount}/{totalSlots}</strong>
              </span>
              {canArmDouble && (
                <button
                  type="button"
                  onClick={() => {
                    feedbackLockClick();
                    setMatch((m) => ({ ...m, armedDouble: !m.armedDouble }));
                  }}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-black flex items-center gap-1 cursor-pointer ${
                    match.armedDouble
                      ? 'bg-[#E9C686] text-[#07080B] border-[#E9C686]'
                      : 'border-[#D4A359]/45 bg-[#D4A359]/10 text-[#E9C686]'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{match.armedDouble ? 'دبل ×٢ جاهز!' : 'تفعيل دبل ×٢'}</span>
                </button>
              )}
              {canArmShield && (
                <button
                  type="button"
                  onClick={() => {
                    feedbackLockClick();
                    setMatch((m) => ({ ...m, armedShield: !m.armedShield }));
                  }}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-black flex items-center gap-1 cursor-pointer ${
                    match.armedShield
                      ? 'bg-violet-400 text-[#07080B] border-violet-300'
                      : 'border-violet-400/45 bg-violet-500/10 text-violet-200'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>{match.armedShield ? 'الدرع جاهز!' : 'تفعيل الدرع'}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                disabled={match.ledger.length === 0}
                onClick={handleUndo}
                className="min-h-[36px] px-2.5 rounded-xl border border-white/[0.1] bg-white/[0.04] text-xs font-bold text-[#F5EFE6] disabled:opacity-30 flex items-center gap-1 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5 text-[#E9C686]" />
                <span>تراجع</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  feedbackLockClick();
                  setHistoryOpen(true);
                }}
                className="min-h-[36px] px-2.5 rounded-xl border border-white/[0.1] bg-white/[0.04] text-xs font-bold text-[#F5EFE6] flex items-center gap-1 cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>السجل ({match.ledger.length})</span>
              </button>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[36px] px-2.5 rounded-xl border border-white/[0.08] bg-white/[0.02] text-xs font-bold text-[#9AA4B2] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>لوحة جديدة</span>
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleBackToSetup}
                    className="min-h-[36px] px-2.5 rounded-xl bg-rose-500 text-white text-xs font-black cursor-pointer"
                  >
                    تأكيد الخروج
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[36px] px-2.5 rounded-xl border border-white/10 text-xs font-bold text-[#CBD5E1] cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Active Bot Turn Banner (with pause / manual takeover) */}
          {currentTeam?.isBot && !match.activeQuestion && (
            <div className="rounded-2xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-black text-[#E0F2FE]">
                {botPaused
                  ? `تم إيقاف البوت (${currentTeam.name}) — اضغط أي خانة أو استأنف البوت`
                  : botBanner ??
                    `${BOT_DIFFICULTY_META[currentTeam.botDifficulty ?? 'medium'].emoji} ${currentTeam.name} يفكّر في اختيار السؤال…`}
              </p>
              <button
                type="button"
                onClick={() => {
                  feedbackLockClick();
                  setBotPaused((p) => !p);
                }}
                className="min-h-[34px] px-3 rounded-xl border border-white/15 bg-[#0B0D12]/80 text-xs font-black text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {botPaused ? <Play className="w-3.5 h-3.5 text-emerald-300" /> : <Pause className="w-3.5 h-3.5 text-[#E9C686]" />}
                <span>{botPaused ? 'استئناف البوت' : 'تدخّل يدوي'}</span>
              </button>
            </div>
          )}

          {/* TV-Show 6-Category Board (6 columns on desktop/TV, 3 on tablet, 2 on phone) */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
            {boardCategories.map((cat) => {
              const catSlots = match.boardSlots.filter((s) => s.categoryId === cat.id);
              const isKids = cat.audience === 'kids';
              return (
                <div
                  key={cat.id}
                  className={`rounded-2xl border p-2.5 flex flex-col gap-2 ${
                    isKids
                      ? 'border-emerald-400/25 bg-[#0D1614]'
                      : 'border-white/[0.08] bg-[#10141C]'
                  }`}
                >
                  <div className="text-center min-h-[54px] flex flex-col items-center justify-center gap-1 px-1">
                    <span className="text-2xl leading-none">{cat.emoji}</span>
                    <h3 className="text-xs font-black text-white leading-tight line-clamp-2">
                      {cat.title}
                    </h3>
                  </div>

                  <div
                    className={
                      match.boardSize === '6x6'
                        ? 'grid grid-cols-2 gap-1.5'
                        : 'flex flex-col gap-1.5'
                    }
                  >
                    {catSlots.map((slot) => {
                      const winner =
                        slot.resolved && slot.winnerTeamId && slot.winnerTeamId !== 'none'
                          ? match.teams.find((t) => t.id === slot.winnerTeamId)
                          : null;
                      const winnerPalette = winner
                        ? SEEN_JEEM_TEAM_PALETTES.find((p) => p.key === winner.colorKey)
                        : null;
                      const tierClass =
                        slot.tierPoints === 200
                          ? 'bg-emerald-500/14 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/24'
                          : slot.tierPoints === 400
                            ? 'bg-[#D4A359]/14 text-[#E9C686] border-[#D4A359]/40 hover:bg-[#D4A359]/24'
                            : 'bg-rose-500/14 text-rose-300 border-rose-500/35 hover:bg-rose-500/24';
                      return (
                        <button
                          key={slot.slotId}
                          type="button"
                          disabled={slot.resolved}
                          onClick={() => handleOpenSlot(slot.slotId)}
                          className={`min-h-[48px] rounded-xl border text-sm font-black tabular-nums flex items-center justify-center gap-1 cursor-pointer transition-transform active:scale-95 ${
                            slot.resolved
                              ? winnerPalette
                                ? `${winnerPalette.softBg} ${winnerPalette.border} ${winnerPalette.text} opacity-75 cursor-default`
                                : 'bg-white/[0.02] border-white/[0.05] text-[#475569] cursor-default'
                              : tierClass
                          }`}
                        >
                          {slot.resolved ? (
                            winner ? (
                              <span className="text-base leading-none">{winner.icon}</span>
                            ) : (
                              <Check className="w-4 h-4" />
                            )
                          ) : (
                            <span>{slot.tierPoints}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {match.phase === 'podium' && (
        <SeenJeemPodiumView
          ranked={ranked}
          onRematchSameTeams={() => startMatch(match.teams)}
          onChangeSetup={handleBackToSetup}
        />
      )}

      {/* Question Stage Modal */}
      {activeSlot && match.activeQuestion && (
        <SeenJeemQuestionModal
          slot={activeSlot}
          active={match.activeQuestion}
          teams={match.teams}
          timerSeconds={match.timerSeconds}
          onCancelRefund={() => {
            feedbackLockClick();
            setMatch((prev) => cancelActiveQuestion(prev));
          }}
          onRevealAnswer={() => {
            feedbackLockClick();
            setMatch((prev) =>
              prev.activeQuestion
                ? {
                    ...prev,
                    activeQuestion: { ...prev.activeQuestion, answerShown: true }
                  }
                : prev
            );
          }}
          onUsePerk={handleUsePerk}
          onToggleFreezePicker={() => {
            feedbackLockClick();
            setMatch((prev) =>
              prev.activeQuestion
                ? {
                    ...prev,
                    activeQuestion: {
                      ...prev.activeQuestion,
                      pickingFreezeTarget: !prev.activeQuestion.pickingFreezeTarget
                    }
                  }
                : prev
            );
          }}
          onToggleOverride={() => {
            feedbackLockClick();
            setMatch((prev) =>
              prev.activeQuestion
                ? {
                    ...prev,
                    activeQuestion: {
                      ...prev.activeQuestion,
                      hostOverrideFrozen: !prev.activeQuestion.hostOverrideFrozen
                    }
                  }
                : prev
            );
          }}
          onAward={handleAward}
          botStatusBanner={botBanner}
          botAutoPaused={botPaused}
          onToggleBotPause={() => {
            feedbackLockClick();
            setBotPaused((p) => !p);
          }}
        />
      )}

      {/* Manual Score Adjustment Modal */}
      {adjustTeam && (
        <SeenJeemManualAdjustModal
          team={adjustTeam}
          currentScore={scores[adjustTeam.id] ?? 0}
          onClose={() => setAdjustTeamId(null)}
          onApply={(delta, note) => {
            feedbackLockClick();
            setMatch((prev) => addManualScoreAdjustment(prev, adjustTeam.id, delta, note));
          }}
        />
      )}

      {/* Referee History & Reassign Drawer */}
      {historyOpen && (
        <SeenJeemHistoryDrawer
          teams={match.teams}
          ledger={match.ledger}
          onClose={() => setHistoryOpen(false)}
          onUndoLast={handleUndo}
          onReassignWinner={(entryId, winnerTeamId) =>
            setMatch((prev) => reassignLedgerEntryWinner(prev, entryId, winnerTeamId))
          }
          onRemoveManual={(entryId) => {
            feedbackLockClick();
            setMatch((prev) => removeLedgerEntry(prev, entryId));
          }}
        />
      )}
    </div>
  );
}

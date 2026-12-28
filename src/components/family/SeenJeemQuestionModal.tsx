import { useEffect, useState } from 'react';
import {
  Eye,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Snowflake,
  Unlock,
  X
} from 'lucide-react';
import {
  SEEN_JEEM_TEAM_PALETTES,
  type SeenJeemPerkId
} from '../../data/family/seenJeemData';
import {
  hasAvailablePerk,
  type SeenJeemActiveQuestionState,
  type SeenJeemBoardSlot,
  type SeenJeemTeam,
  type SeenJeemTimerOption
} from '../../engine/seenJeemLogic';
import { BOT_DIFFICULTY_META } from '../../engine/botSystem';
import { feedbackBuzzer, feedbackLockClick } from '../../utils/soundHaptics';

interface SeenJeemQuestionModalProps {
  slot: SeenJeemBoardSlot;
  active: SeenJeemActiveQuestionState;
  teams: SeenJeemTeam[];
  timerSeconds: SeenJeemTimerOption;
  onCancelRefund: () => void;
  onRevealAnswer: () => void;
  onUsePerk: (perkId: Exclude<SeenJeemPerkId, 'double' | 'shield'>, freezeTargetId?: string) => void;
  onToggleFreezePicker: () => void;
  onToggleOverride: () => void;
  onAward: (winnerTeamId: string | 'none') => void;
  botStatusBanner?: string | null;
  botAutoPaused?: boolean;
  onToggleBotPause?: () => void;
}

export function SeenJeemQuestionModal({
  slot,
  active,
  teams,
  timerSeconds,
  onCancelRefund,
  onRevealAnswer,
  onUsePerk,
  onToggleFreezePicker,
  onToggleOverride,
  onAward,
  botStatusBanner = null,
  botAutoPaused = false,
  onToggleBotPause
}: SeenJeemQuestionModalProps) {
  const [timeLeft, setTimeLeft] = useState<number>(timerSeconds);
  const [paused, setPaused] = useState(false);

  // Reset countdown cleanly when question swaps
  useEffect(() => {
    setTimeLeft(timerSeconds);
    setPaused(false);
  }, [slot.activeQuestion.id, timerSeconds]);

  useEffect(() => {
    if (timerSeconds === 0 || paused || active.answerShown) return;
    if (timeLeft <= 0) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          feedbackBuzzer();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerSeconds, paused, active.answerShown, timeLeft]);

  const owner = teams.find((t) => t.id === active.originalTeamId);
  const hasHint = owner ? hasAvailablePerk(owner, 'hint') : false;
  const hasSwap = owner ? hasAvailablePerk(owner, 'swap') && slot.reserveQueue.length > 0 : false;
  const hasExtraTime = owner ? hasAvailablePerk(owner, 'extra_time') && timerSeconds > 0 : false;
  const hasFreeze = owner ? hasAvailablePerk(owner, 'freeze') && teams.length >= 2 : false;
  const showPerkBar = !active.answerShown && (hasHint || hasSwap || hasExtraTime || hasFreeze);

  const frozenTeam = active.frozenTeamId
    ? teams.find((t) => t.id === active.frozenTeamId)
    : null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl border border-[#D4A359]/45 bg-[#0F131B] p-4 sm:p-6 space-y-4 shadow-2xl my-auto">
        {/* Top Bar: Category, Effective Points, Timer Controls, Safe Back */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl shrink-0">{slot.categoryEmoji}</span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#9AA4B2] truncate">
                {slot.categoryTitle} · دور {owner?.name ?? ''}
              </p>
              <p className="text-base font-black text-[#E9C686] tabular-nums">
                {active.effectivePoints} نقطة
                {active.doubleActive && <span className="text-xs mr-1.5">(دبل ×٢)</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {timerSeconds > 0 && (
              <>
                <span
                  className={`min-w-[44px] text-center text-lg font-black tabular-nums ${
                    timeLeft <= 8 && timeLeft > 0 && !active.answerShown
                      ? 'text-rose-400 animate-pulse'
                      : timeLeft === 0
                        ? 'text-rose-500'
                        : 'text-[#38BDF8]'
                  }`}
                >
                  {timeLeft}ث
                </span>
                <button
                  type="button"
                  onClick={() => {
                    feedbackLockClick();
                    setPaused((p) => !p);
                  }}
                  aria-label={paused ? 'استئناف المؤقت' : 'إيقاف المؤقت مؤقتاً'}
                  className="w-9 h-9 rounded-xl border border-white/10 bg-white/[0.04] flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer"
                >
                  {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    feedbackLockClick();
                    setTimeLeft((t) => t + 15);
                  }}
                  title="إضافة ١٥ ثانية"
                  className="h-9 px-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-black text-[#38BDF8] flex items-center gap-0.5 tabular-nums cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>15</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onCancelRefund}
              className="w-9 h-9 rounded-xl border border-white/10 bg-white/[0.04] flex items-center justify-center text-[#9AA4B2] hover:text-white cursor-pointer"
              aria-label="رجوع للوحة واسترجاع المزايا"
              title="رجوع بدون احتساب السؤال"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Active Protection Badges (unboxed clean inline row) */}
        {(active.shieldActive || frozenTeam || active.swappedCount > 0) && (
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold border-t border-white/[0.06] pt-2.5">
            {active.shieldActive && (
              <span className="inline-flex items-center gap-1 text-violet-300">
                <Shield className="w-3.5 h-3.5" />
                الدرع مفعّل: محمي من السرقة
              </span>
            )}
            {frozenTeam && (
              <span className="inline-flex items-center gap-1 text-cyan-300">
                <Snowflake className="w-3.5 h-3.5" />
                {frozenTeam.name} مجمّد عن هذا السؤال
              </span>
            )}
            {active.swappedCount > 0 && (
              <span className="inline-flex items-center gap-1 text-sky-300">
                <RefreshCw className="w-3.5 h-3.5" />
                تم استبدال السؤال
              </span>
            )}
          </div>
        )}

        {/* Question Card */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#07080B] px-5 py-8 sm:py-10 text-center space-y-4">
          <p className="text-xl sm:text-3xl font-black text-white leading-relaxed text-balance">
            {slot.activeQuestion.question}
          </p>

          {active.hintShown && (
            <div className="mx-auto max-w-md rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-200">
              💡 تلميح: {slot.activeQuestion.hint}
            </div>
          )}
        </div>

        {/* Live Bot Contestant Banner (only shown on bot turns) */}
        {owner?.isBot && (botStatusBanner || onToggleBotPause) && (
          <div className="rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-black text-[#E0F2FE]">
              {botStatusBanner ?? `تم إيقاف البوت مؤقتاً (${owner.name}) — التحكم اليدوي مفعّل`}
            </p>
            {onToggleBotPause && (
              <button
                type="button"
                onClick={onToggleBotPause}
                className="min-h-[32px] px-2.5 rounded-lg border border-white/15 bg-[#0B0D12]/80 text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
              >
                {botAutoPaused ? '▶ استئناف البوت' : '⏸ تدخّل يدوي'}
              </button>
            )}
          </div>
        )}

        {/* In-Question Perks Bar */}
        {showPerkBar && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {hasHint && (
                <button
                  type="button"
                  onClick={() => onUsePerk('hint')}
                  className="min-h-[40px] px-3 rounded-xl border border-amber-400/40 bg-amber-500/10 text-amber-200 text-xs font-black cursor-pointer hover:bg-amber-500/20"
                >
                  💡 تلميح ذكي
                </button>
              )}
              {hasSwap && (
                <button
                  type="button"
                  onClick={() => onUsePerk('swap')}
                  className="min-h-[40px] px-3 rounded-xl border border-sky-400/40 bg-sky-500/10 text-sky-200 text-xs font-black cursor-pointer hover:bg-sky-500/20"
                >
                  🔄 تغيير السؤال
                </button>
              )}
              {hasExtraTime && (
                <button
                  type="button"
                  onClick={() => {
                    setTimeLeft((t) => t + 30);
                    onUsePerk('extra_time');
                  }}
                  className="min-h-[40px] px-3 rounded-xl border border-emerald-400/40 bg-emerald-500/10 text-emerald-200 text-xs font-black cursor-pointer hover:bg-emerald-500/20"
                >
                  📞 اتصال بصديق +٣٠ث
                </button>
              )}
              {hasFreeze && (
                <button
                  type="button"
                  onClick={onToggleFreezePicker}
                  className="min-h-[40px] px-3 rounded-xl border border-cyan-400/40 bg-cyan-500/10 text-cyan-200 text-xs font-black cursor-pointer hover:bg-cyan-500/20"
                >
                  ❄️ تجميد خصم
                </button>
              )}
            </div>

            {active.pickingFreezeTarget && (
              <div className="rounded-2xl border border-cyan-400/35 bg-[#0B0D12] p-3 space-y-2">
                <p className="text-xs font-bold text-cyan-200">اختر الفريق الذي تريد تجميده في هذا السؤال:</p>
                <div className="flex flex-wrap gap-2">
                  {teams
                    .filter((t) => t.id !== active.originalTeamId)
                    .map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUsePerk('freeze', t.id)}
                        className="min-h-[38px] px-3 rounded-xl border border-white/15 bg-white/[0.06] text-xs font-black text-white hover:border-cyan-400 cursor-pointer"
                      >
                        {t.isBot ? BOT_DIFFICULTY_META[t.botDifficulty ?? 'medium'].emoji : t.icon} {t.name}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Reveal or Award Controls */}
        {!active.answerShown ? (
          <button
            type="button"
            onClick={onRevealAnswer}
            className="w-full min-h-[52px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-base font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>اكشف الإجابة</span>
          </button>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-center">
              <p className="text-xs font-bold text-emerald-300 mb-1">الإجابة الصحيحة</p>
              <p className="text-xl sm:text-2xl font-black text-white">{slot.activeQuestion.answer}</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#9AA4B2]">مين جاوب صح؟ اختر الفريق لاحتساب النقاط:</p>
                {(active.shieldActive || active.frozenTeamId) && (
                  <button
                    type="button"
                    onClick={onToggleOverride}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#38BDF8] cursor-pointer hover:underline"
                  >
                    {active.hostOverrideFrozen ? (
                      <>
                        <Lock className="w-3 h-3" />
                        <span>إعادة القفل</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3 h-3" />
                        <span>استثناء الحكم</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div
                className={`grid gap-2 ${
                  teams.length <= 2
                    ? 'grid-cols-2'
                    : teams.length === 3
                      ? 'grid-cols-3'
                      : teams.length === 4
                        ? 'grid-cols-2'
                        : 'grid-cols-2 sm:grid-cols-3'
                }`}
              >
                {teams.map((t) => {
                  const palette =
                    SEEN_JEEM_TEAM_PALETTES.find((p) => p.key === t.colorKey) ??
                    SEEN_JEEM_TEAM_PALETTES[0];
                  const isShieldBlocked =
                    active.shieldActive &&
                    t.id !== active.originalTeamId &&
                    !active.hostOverrideFrozen;
                  const isFrozenBlocked =
                    active.frozenTeamId === t.id && !active.hostOverrideFrozen;
                  const locked = isShieldBlocked || isFrozenBlocked;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={locked}
                      onClick={() => onAward(t.id)}
                      className={`min-h-[52px] px-2.5 py-2 rounded-xl border text-xs font-black flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform active:scale-[0.98] ${
                        locked
                          ? 'border-white/[0.06] bg-white/[0.02] text-[#64748B] cursor-not-allowed'
                          : `${palette.solidBg} border-transparent`
                      }`}
                    >
                      <span className="truncate max-w-full">
                        {t.isBot ? BOT_DIFFICULTY_META[t.botDifficulty ?? 'medium'].emoji : t.icon} {t.name}
                      </span>
                      <span
                        dir={locked ? undefined : 'ltr'}
                        className="text-[10px] opacity-85 tabular-nums"
                      >
                        {isShieldBlocked
                          ? 'محمي بالدرع'
                          : isFrozenBlocked
                            ? 'مجمّد'
                            : `+${active.effectivePoints}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onAward('none')}
                className="w-full min-h-[44px] rounded-xl border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-xs font-extrabold text-[#CBD5E1] cursor-pointer"
              >
                ولا أحد / بلا نقاط (تخطّي الدور)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

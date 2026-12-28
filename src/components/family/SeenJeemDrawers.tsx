import { useState } from 'react';
import { Award, History, RotateCcw, Trash2, Undo2, X } from 'lucide-react';
import { SEEN_JEEM_TEAM_PALETTES } from '../../data/family/seenJeemData';
import type {
  SeenJeemLedgerEntry,
  SeenJeemTeam,
  SeenJeemTeamStats
} from '../../engine/seenJeemLogic';
import { feedbackLockClick } from '../../utils/soundHaptics';

interface ManualAdjustModalProps {
  team: SeenJeemTeam;
  currentScore: number;
  onClose: () => void;
  onApply: (delta: number, note: string) => void;
}

const QUICK_STEPS = [-400, -200, -100, 100, 200, 400];

export function SeenJeemManualAdjustModal({
  team,
  currentScore,
  onClose,
  onApply
}: ManualAdjustModalProps) {
  const [customVal, setCustomVal] = useState('');
  const [note, setNote] = useState('');
  const palette =
    SEEN_JEEM_TEAM_PALETTES.find((p) => p.key === team.colorKey) ?? SEEN_JEEM_TEAM_PALETTES[0];

  const handleCustomSubmit = (sign: 1 | -1) => {
    const parsed = Math.abs(Math.floor(Number(customVal)));
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onApply(sign * parsed, note || 'تعديل يدوي من الحكم');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-white/[0.12] bg-[#0F131B] p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{team.icon}</span>
            <div>
              <h3 className="text-base font-black text-white">تعديل نقاط {team.name}</h3>
              <p className={`text-xs font-black tabular-nums ${palette.text}`}>
                الرصيد الحالي: {currentScore}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-xl border border-white/10 flex items-center justify-center text-[#9AA4B2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {QUICK_STEPS.map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => {
                onApply(step, note || (step > 0 ? 'زيادة يدوية من الحكم' : 'خصم يدوي من الحكم'));
                onClose();
              }}
              className={`min-h-[46px] rounded-xl border text-sm font-black tabular-nums cursor-pointer ${
                step > 0
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-rose-500/40 bg-rose-500/12 text-rose-300 hover:bg-rose-500/20'
              }`}
            >
              {step > 0 ? `+${step}` : step}
            </button>
          ))}
        </div>

        <div className="space-y-2 pt-2 border-t border-white/[0.08]">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={customVal}
            onChange={(e) => setCustomVal(e.target.value)}
            placeholder="رقم مخصّص (مثلاً 150)"
            className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-[#07080B] px-3 text-sm text-white placeholder-[#64748B] tabular-nums focus:outline-none focus:border-[#D4A359]"
          />
          <input
            type="text"
            value={note}
            maxLength={50}
            onChange={(e) => setNote(e.target.value)}
            placeholder="سبب التعديل (اختياري)"
            className="w-full min-h-[40px] rounded-xl border border-white/[0.1] bg-[#07080B] px-3 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#D4A359]"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!Number(customVal)}
              onClick={() => handleCustomSubmit(1)}
              className="min-h-[44px] rounded-xl bg-emerald-500 text-[#07080B] text-xs font-black disabled:opacity-35 cursor-pointer"
            >
              + إضافة
            </button>
            <button
              type="button"
              disabled={!Number(customVal)}
              onClick={() => handleCustomSubmit(-1)}
              className="min-h-[44px] rounded-xl bg-rose-500 text-white text-xs font-black disabled:opacity-35 cursor-pointer"
            >
              − خصم
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface HistoryDrawerProps {
  teams: SeenJeemTeam[];
  ledger: SeenJeemLedgerEntry[];
  onClose: () => void;
  onUndoLast: () => void;
  onReassignWinner: (entryId: string, winnerTeamId: string | 'none') => void;
  onRemoveManual: (entryId: string) => void;
}

export function SeenJeemHistoryDrawer({
  teams,
  ledger,
  onClose,
  onUndoLast,
  onReassignWinner,
  onRemoveManual
}: HistoryDrawerProps) {
  const reversed = [...ledger].reverse();

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[85vh] rounded-t-3xl sm:rounded-3xl border border-white/[0.12] bg-[#0F131B] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 p-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#E9C686]" />
            <h3 className="text-base font-black text-white">سجل النقاط وتصحيح الأخطاء</h3>
          </div>
          <div className="flex items-center gap-2">
            {ledger.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  feedbackLockClick();
                  onUndoLast();
                }}
                className="min-h-[36px] px-2.5 rounded-xl border border-[#D4A359]/45 bg-[#D4A359]/12 text-[#E9C686] text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>تراجع</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-9 h-9 rounded-xl border border-white/10 flex items-center justify-center text-[#9AA4B2] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {reversed.length === 0 ? (
            <p className="text-center text-sm text-[#64748B] py-10">
              لم تُسجّل أي نقاط بعد في هذه الجلسة.
            </p>
          ) : (
            reversed.map((entry, idx) => {
              const num = ledger.length - idx;
              if (entry.type === 'manual_adjust') {
                const t = teams.find((x) => x.id === entry.teamId);
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl border border-white/[0.08] bg-[#0B0D12] p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white">
                        #{num} · {entry.note} ({t?.icon} {t?.name})
                      </p>
                      <p
                        className={`text-xs font-black tabular-nums ${
                          entry.delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} نقطة
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveManual(entry.id)}
                      className="w-9 h-9 rounded-xl border border-white/10 flex items-center justify-center text-[#9AA4B2] hover:text-rose-300 cursor-pointer shrink-0"
                      aria-label="حذف التعديل"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#0B0D12] p-3 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#9AA4B2]">
                        #{num} · {entry.categoryEmoji} {entry.categoryTitle} ·{' '}
                        <span className="text-[#E9C686] tabular-nums">{entry.points} نقطة</span>
                      </p>
                      <p className="text-xs font-black text-white leading-snug mt-0.5 line-clamp-2">
                        {entry.questionText}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {teams.map((t) => {
                      const isWinner = entry.winnerTeamId === t.id;
                      const palette =
                        SEEN_JEEM_TEAM_PALETTES.find((p) => p.key === t.colorKey) ??
                        SEEN_JEEM_TEAM_PALETTES[0];
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            feedbackLockClick();
                            onReassignWinner(entry.id, t.id);
                          }}
                          className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-black cursor-pointer ${
                            isWinner
                              ? `${palette.solidBg} border-transparent`
                              : 'border-white/[0.1] bg-white/[0.03] text-[#CBD5E1] hover:border-white/30'
                          }`}
                        >
                          {t.icon} {t.name}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        feedbackLockClick();
                        onReassignWinner(entry.id, 'none');
                      }}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-black cursor-pointer ${
                        entry.winnerTeamId === 'none'
                          ? 'bg-white text-[#07080B] border-transparent'
                          : 'border-white/[0.1] bg-white/[0.03] text-[#9AA4B2] hover:text-white'
                      }`}
                    >
                      بلا نقاط
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

interface PodiumViewProps {
  ranked: SeenJeemTeamStats[];
  onRematchSameTeams: () => void;
  onChangeSetup: () => void;
}

export function SeenJeemPodiumView({
  ranked,
  onRematchSameTeams,
  onChangeSetup
}: PodiumViewProps) {
  const winners = ranked.filter((r) => r.rank === 1);
  const titleText =
    winners.length > 1
      ? `تعادل مثير في الصدارة: ${winners.map((w) => w.name).join(' و ')}`
      : `مبروك الصدارة لـ ${winners[0]?.name ?? ''}!`;

  return (
    <div className="rounded-3xl border border-[#D4A359]/45 bg-[#10141C] p-6 sm:p-8 text-center space-y-6">
      <div className="space-y-2">
        <div className="text-5xl">🏆</div>
        <h2 className="text-2xl sm:text-3xl font-black text-white text-balance">{titleText}</h2>
        <p className="text-xs sm:text-sm text-[#9AA4B2]">
          الترتيب النهائي لجميع الفرق مع إحصائيات الجولة
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-w-4xl mx-auto">
        {ranked.map((r) => {
          const palette =
            SEEN_JEEM_TEAM_PALETTES.find((p) => p.key === r.colorKey) ?? SEEN_JEEM_TEAM_PALETTES[0];
          const medal = r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : `#${r.rank}`;
          return (
            <div
              key={r.teamId}
              className={`rounded-2xl border p-4 text-right space-y-2 ${
                r.rank === 1
                  ? `${palette.border} ${palette.softBg}`
                  : 'border-white/[0.08] bg-[#0B0D12]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-lg font-black">{medal}</span>
                <span className={`text-2xl font-black tabular-nums ${palette.text}`}>{r.score}</span>
              </div>
              <p className="text-base font-black text-white truncate">
                {r.icon} {r.name}
                {r.tied && <span className="text-xs text-[#9AA4B2] mr-1.5">(تعادل)</span>}
              </p>
              <p className="text-[11px] text-[#9AA4B2] tabular-nums">
                {r.wins} إجابات صحيحة · {r.steals} سرقات · {r.perksUsed} مزايا
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={onRematchSameTeams}
          className="min-h-[50px] px-6 rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#07080B] text-sm font-black inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>جولة جديدة بنفس الفرق (أسئلة جديدة)</span>
        </button>
        <button
          type="button"
          onClick={onChangeSetup}
          className="min-h-[50px] px-5 rounded-2xl border border-white/[0.12] bg-white/[0.04] text-[#F5EFE6] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Award className="w-4 h-4 text-[#38BDF8]" />
          <span>تعديل الفرق والفئات</span>
        </button>
      </div>
    </div>
  );
}

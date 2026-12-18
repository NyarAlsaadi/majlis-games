import { useEffect, useState } from 'react';
import { Ban, Check, Hand, ListChecks, Play, Trophy } from 'lucide-react';
import type { CategoriesStopClientState, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { feedbackFreezeChime } from '../../utils/soundHaptics';
import { OfficialStamp } from '../OfficialStamp';

interface Props {
  room: RoomClientSnapshot;
  state: CategoriesStopClientState;
  onToggleCategory: (categoryId: string) => Promise<{ ok: boolean; error?: string }>;
  onStartRound: () => Promise<{ ok: boolean; error?: string }>;
  onUpdateDraft: (drafts: Record<string, string>) => void;
  onStopRound: (drafts: Record<string, string>) => Promise<{ ok: boolean; error?: string }>;
  onToggleVeto: (targetPlayerId: string, categoryId: string) => void;
  onConfirmResults: () => void;
  onNextPhase: () => void;
}

export function CategoriesStopGame({
  room,
  state,
  onToggleCategory,
  onStartRound,
  onUpdateDraft,
  onStopRound,
  onToggleVeto,
  onConfirmResults,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [drafts, setDrafts] = useState<Record<string, string>>(state.myDraft);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);

  useEffect(() => {
    setErrorMsg(null);
    setStopping(false);
    if (state.phase === 'play') {
      setDrafts(state.myDraft ?? {});
    }
  }, [state.phase, room.currentRound]);

  const allFourFilled =
    state.categories.length === 4 &&
    state.categories.every((c) => (drafts[c.id] ?? '').trim().length >= 2);

  const handleFieldChange = (catId: string, val: string) => {
    const next = { ...drafts, [catId]: val };
    setDrafts(next);
    setErrorMsg(null);
    onUpdateDraft(next);
  };

  const handleStop = async () => {
    if (!allFourFilled || stopping) return;
    setStopping(true);
    setErrorMsg(null);
    const res = await onStopRound(drafts);
    setStopping(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'أكمل جميع الفئات أولاً');
      soundFX.playAlert();
    } else {
      feedbackFreezeChime();
    }
  };

  if (state.phase === 'setup') {
    return (
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
            <ListChecks className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-extrabold text-white">اختيار فئات التحدي (٤ من ١٤)</h2>
          <p className="mt-1.5 text-sm text-slate-400">
            {isHost
              ? 'اختر ٤ فئات تلعبون بها طوال الجولات ثم ابدأ التحدي بالحرف العشوائي:'
              : 'يختار المضيف ٤ فئات لبدء تحدي الحروف...'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {state.availableCategories.map((cat) => {
            const active = state.selectedCategoryIds.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                disabled={!isHost}
                onClick={() => void onToggleCategory(cat.id)}
                className={`flex min-h-[44px] items-center justify-between gap-2 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors sm:text-sm ${
                  active
                    ? 'border-orange-400 bg-orange-500/20 text-orange-200'
                    : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600 disabled:opacity-65'
                }`}
              >
                <span className="truncate">{cat.label}</span>
                {active && <Check className="h-4 w-4 shrink-0 text-orange-300" />}
              </button>
            );
          })}
        </div>

        {isHost && (
          <button
            type="button"
            disabled={state.selectedCategoryIds.length !== 4}
            onClick={() => void onStartRound()}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-orange-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-orange-400 disabled:opacity-50"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>ابدأ اللعب الآن 🚀</span>
          </button>
        )}
      </div>
    );
  }

  if (state.phase === 'round_result' && state.roundResult) {
    const r = state.roundResult;
    return (
      <div className="animate-pop-in mx-auto max-w-xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
            <Trophy className="h-6 w-6" />
          </div>
          <h2 className="text-2xl font-extrabold text-white">
            نتيجة حرف ({r.letter})
          </h2>
          {r.stoppedByName && (
            <div className="mt-2 flex flex-col items-center gap-2">
              <OfficialStamp label="موقوف!" variant="crimson" className="scale-90" />
              <p className="text-sm font-bold text-slate-400">
                أوقف اللعب: <strong className="text-orange-300">{r.stoppedByName} ✋</strong>
              </p>
            </div>
          )}
        </div>

        <div className="space-y-2">
          {r.standings.map((row, idx) => (
            <div
              key={row.playerId}
              className={`flex items-center justify-between rounded-xl px-4 py-3 ${
                idx === 0 ? 'border border-orange-500/40 bg-orange-500/10' : 'bg-slate-950/60'
              }`}
            >
              <div className="flex items-center gap-2 text-sm">
                <span>{row.avatar}</span>
                <span className="font-extrabold text-white">{row.playerName}</span>
              </div>
              <span className="text-sm font-extrabold text-amber-300 tabular-nums">
                +{row.points} نقطة
              </span>
            </div>
          ))}
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onNextPhase}
            className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            {room.totalRounds !== null && room.currentRound >= room.totalRounds
              ? 'عرض النتائج النهائية 🏆'
              : 'الحرف التالي ➡️'}
          </button>
        )}
      </div>
    );
  }

  if (state.phase === 'review' && state.reviewRows) {
    return (
      <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
        <div className="text-center">
          <div className="mb-2 flex justify-center">
            <OfficialStamp label="موقوف!" variant="crimson" className="scale-90" />
          </div>
          <p className="text-xs font-extrabold text-orange-400">
            بس! أوقف اللعب: {state.stoppedByName ?? 'أحد اللاعبين'} ✋
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-white">
            مراجعة إجابات حرف ({state.letter})
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {isHost
              ? 'اضغط على أي إجابة لرفضها أو إعادتها (+٢٠ منفردة · +٥ مكررة · ٠ مرفوضة).'
              : 'يراجع المجلس الإجابات ويتحقق الهوست من صحتها قبل اعتماد النقاط...'}
          </p>
        </div>

        <div className="space-y-3">
          {state.reviewRows.map((row) => (
            <div key={row.playerId} className="rounded-xl bg-slate-950/60 p-4">
              <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2 text-sm">
                  <span>{row.avatar}</span>
                  <span className="font-extrabold text-white">{row.playerName}</span>
                </div>
                <span className="text-sm font-extrabold text-amber-300 tabular-nums">
                  {row.roundTotal} نقطة
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {state.categories.map((cat) => {
                  const cell = row.cells[cat.id];
                  const text = cell?.text || '—';
                  const isValid = cell?.validLetter && !cell?.vetoed;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={!isHost || !cell?.text || !cell?.validLetter}
                      onClick={() => {
                        soundFX.playTick();
                        onToggleVeto(row.playerId, cat.id);
                      }}
                      className={`rounded-xl border p-2.5 text-right transition-colors disabled:cursor-default ${
                        cell?.vetoed
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-200 line-through'
                          : !cell?.validLetter
                            ? 'border-slate-800 bg-slate-900/60 text-slate-500'
                            : cell?.shared
                              ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs text-slate-400">
                        <span>{cat.label}</span>
                        <span className="font-extrabold tabular-nums">
                          {isValid ? `+${cell.points}` : '0'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-1 text-sm font-extrabold">
                        <span className="truncate">{text}</span>
                        {isHost && cell?.text && cell?.validLetter && (
                          <Ban className="h-3.5 w-3.5 shrink-0 opacity-60" />
                        )}
                      </div>
                      {cell?.rejectionReason && (
                        <p className="mt-1 truncate text-[10px] font-bold text-rose-300">
                          {cell.rejectionReason}
                        </p>
                      )}
                      {!cell?.rejectionReason && cell?.shared && isValid && (
                        <p className="mt-1 truncate text-[10px] font-bold text-amber-300">
                          مكررة مع لاعب آخر
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {isHost && (
          <button
            type="button"
            onClick={onConfirmResults}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-orange-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-orange-400"
          >
            <Check className="h-5 w-5" />
            <span>اعتماد النقاط وإغلاق الجولة</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
      <div className="flex flex-col items-center rounded-xl bg-slate-950/60 p-4 text-center">
        <span className="text-xs font-extrabold text-orange-400">الحرف المطلوب لهذه الجولة</span>
        <div className="mt-2 flex h-16 w-16 items-center justify-center rounded-2xl border border-orange-500/40 bg-orange-500/15 text-4xl font-extrabold text-orange-300">
          {state.letter}
        </div>
        <p className="mt-2 text-sm text-slate-400">
          املأ الخانات الأربع بسرعة ثم اضغط "بس!" لتجميد الجولة.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {state.categories.map((cat) => (
          <div key={cat.id} className="space-y-1.5">
            <label
              htmlFor={`cat_${cat.id}`}
              className="block text-sm font-extrabold text-amber-300"
            >
              {cat.label}
            </label>
            <input
              id={`cat_${cat.id}`}
              type="text"
              value={drafts[cat.id] ?? ''}
              onChange={(e) => handleFieldChange(cat.id, e.target.value)}
              placeholder={`${cat.placeholder} (${state.letter}...)`}
              maxLength={40}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base font-bold text-white placeholder:text-slate-500 focus:border-orange-400 focus:outline-none"
            />
          </div>
        ))}
      </div>

      {errorMsg && (
        <p role="alert" className="text-center text-sm font-bold text-rose-300">
          {errorMsg}
        </p>
      )}

      <button
        type="button"
        disabled={!allFourFilled || stopping}
        onClick={() => void handleStop()}
        className="flex min-h-[88px] w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl bg-orange-500 px-6 py-4 text-lg font-black text-slate-950 transition-transform active:scale-[0.98] hover:bg-orange-400 disabled:opacity-45 sm:text-xl"
      >
        <Hand className="h-6 w-6" />
        <span>
          {allFourFilled ? 'بس! وقفوا اللعب ✋' : 'املأ الفئات الأربع لتفعيل زر بس!'}
        </span>
      </button>
    </div>
  );
}

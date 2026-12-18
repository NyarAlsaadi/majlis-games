import { useEffect, useState } from 'react';
import { Check, Eye, NotebookPen, Search, ShieldAlert } from 'lucide-react';
import type { CrimeSceneClientState, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import {
  loadCrimeDetectiveNotes,
  saveCrimeDetectiveNotes,
  type CrimeDetectiveLocalNotes,
  type DetectiveSuspectMark
} from '../../utils/storage';
import { SecretRoleReveal } from '../SecretRoleReveal';

interface Props {
  room: RoomClientSnapshot;
  state: CrimeSceneClientState;
  onMurdererChoose: (tool: string, evidence: string) => Promise<{ ok: boolean; error?: string }>;
  onReadyNight: () => void;
  onEyewitnessClue: (tile: string) => void;
  onDualVote: (suspectId: string, tool: string) => void;
  onNextPhase: () => void;
}

export function CrimeSceneGame({
  room,
  state,
  onMurdererChoose,
  onReadyNight,
  onEyewitnessClue,
  onDualVote,
  onNextPhase
}: Props) {
  const isHost = room.hostId === room.myPlayerId;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pickedTool, setPickedTool] = useState<string>(state.murdererSelectedTool ?? '');
  const [pickedEvidence, setPickedEvidence] = useState<string>(state.murdererSelectedEvidence ?? '');
  const [murdererError, setMurdererError] = useState<string | null>(null);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [notebook, setNotebook] = useState<CrimeDetectiveLocalNotes>(() =>
    loadCrimeDetectiveNotes(room.roomCode, room.currentRound)
  );

  useEffect(() => {
    setIsSubmitting(false);
    setMurdererError(null);
    if (state.murdererSelectedTool) setPickedTool(state.murdererSelectedTool);
    if (state.murdererSelectedEvidence) setPickedEvidence(state.murdererSelectedEvidence);
  }, [
    state.phase,
    state.selectedClues.length,
    room.currentRound,
    state.myVote?.suspectId,
    state.murdererSelectedTool,
    state.murdererSelectedEvidence
  ]);

  useEffect(() => {
    setNotebook(loadCrimeDetectiveNotes(room.roomCode, room.currentRound));
  }, [room.roomCode, room.currentRound]);

  const cycleMark = (bucket: 'suspects' | 'clues', key: string) => {
    const order: DetectiveSuspectMark[] = ['unknown', 'cleared', 'suspect'];
    const curr: DetectiveSuspectMark = notebook[bucket][key] ?? 'unknown';
    const nextMark = order[(order.indexOf(curr) + 1) % order.length];
    const next: CrimeDetectiveLocalNotes = {
      ...notebook,
      [bucket]: {
        ...notebook[bucket],
        [key]: nextMark
      }
    };
    setNotebook(next);
    saveCrimeDetectiveNotes(room.roomCode, room.currentRound, next);
  };

  const markBadge = (mark: DetectiveSuspectMark) =>
    mark === 'suspect' ? '✅ مشتبه' : mark === 'cleared' ? '❌ بريء' : '؟';

  const roleLabel =
    state.myRole === 'murderer'
      ? 'أنت المجرم 🔪'
      : state.myRole === 'accomplice'
        ? 'أنت شريك المجرم 🕶️'
        : state.myRole === 'eyewitness'
          ? 'أنت شاهد العيان 👁️ (ممنوع تتكلم!)'
          : 'أنت محقق 🔍';

  const canEyewitnessPick =
    state.myRole === 'eyewitness' &&
    ((state.phase === 'clue_1' && state.selectedClues.length < 2) ||
      (state.phase === 'clue_2' && state.selectedClues.length < 3));

  const canCastVote =
    state.phase === 'dual_vote' &&
    (state.myRole === 'detective' || state.myRole === 'accomplice');

  const handleConfirmMurdererChoice = async () => {
    if (!pickedTool || !pickedEvidence || isSubmitting) return;
    setIsSubmitting(true);
    setMurdererError(null);
    const res = await onMurdererChoose(pickedTool, pickedEvidence);
    setIsSubmitting(false);
    if (!res.ok) {
      setMurdererError(res.error || 'اختر الأداة والأثر الصحيحين');
      soundFX.playAlert();
    } else {
      soundFX.playSuccess();
      triggerHaptic(35);
    }
  };

  return (
    <div className="space-y-5">
      {/* Case-File Folder Wrapper (SecretRoleReveal remains uniform dark obsidian for Same-Room Majlis Stealth) */}
      <div className="overflow-hidden rounded-3xl border border-[#D4A359]/30 bg-[#0E1117]/95 shadow-[inset_0_1px_0_rgba(212,163,89,0.18)]">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#121620] px-5 py-2.5 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-[#D4A359]/35 bg-[#07080B] px-3 py-1 text-[#E9C686]">
            <span>📁 ملف التحقيق الجنائي</span>
          </span>
          <span className="text-slate-400 tabular-nums">جولة {room.currentRound}</span>
        </div>
        <div className="p-5">
        <SecretRoleReveal
          title="دورك السري في مسرح الجريمة"
          hideLabel="إخفاء الدور 👁️"
          showLabel="إظهار الدور 👁️"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-amber-300">{roleLabel}</h2>
            {state.myRole === 'murderer' && state.trueCrimeTool && (
              <span className="text-sm font-bold text-slate-200">
                الأداة المعتمدة: {state.trueCrimeTool}
                {state.hasAccomplice && state.accompliceName
                  ? ` · الشريك: ${state.accompliceName}`
                  : ''}
              </span>
            )}
            {state.myRole === 'accomplice' && state.trueCrimeTool && (
              <span className="text-sm font-bold text-slate-200">
                المجرم: {state.murdererName} · الأداة: {state.trueCrimeTool}
              </span>
            )}
            {state.myRole === 'eyewitness' && state.trueCrimeTool && (
              <span className="text-sm font-bold text-slate-200">
                المجرم: {state.murdererName} · الأداة: {state.trueCrimeTool}
              </span>
            )}
          </div>
          {state.myRole === 'accomplice' && (
            <p className="mt-2 text-xs font-bold text-slate-400">
              ساعد المجرم على الإفلات بتوجيه الشكوك نحو الأبرياء، وصوّت في النهاية للتمويه.
            </p>
          )}
        </SecretRoleReveal>

        {/* Selected Clues Strip + Detective Notebook Toggle */}
        <div className="mt-4 border-t border-slate-800 pt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-400 tabular-nums">
              الأدلة الجنائية المختارة ({state.selectedClues.length}/3):
            </p>
            <button
              type="button"
              onClick={() => setNotebookOpen((prev) => !prev)}
              data-testid="crime-notebook-btn"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-xs font-extrabold text-amber-300 hover:border-amber-400"
            >
              <NotebookPen className="h-3.5 w-3.5" />
              <span>{notebookOpen ? 'إخفاء دفتر المحقق' : '📓 دفتر المحقق السري'}</span>
            </button>
          </div>

          {state.selectedClues.length === 0 ? (
            <p className="text-sm text-slate-500">لم يرسل الشاهد أدلة بعد...</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {state.selectedClues.map((clue) => (
                <span
                  key={clue}
                  className="rounded-lg bg-slate-950/70 px-3 py-1.5 text-sm font-extrabold text-amber-300"
                >
                  {clue}
                </span>
              ))}
            </div>
          )}

          {notebookOpen && (
            <div className="mt-3 space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-amber-300">دفترك الخاص (لا يراه غيرك)</span>
                <span className="text-slate-400">اضغط لتبديل العلامة: ؟ ← ❌ مستبعد ← ✅ مشتبه</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {state.profiles.map((prof) => {
                  const m = notebook.suspects[prof.playerId] ?? 'unknown';
                  return (
                    <button
                      key={prof.playerId}
                      type="button"
                      onClick={() => cycleMark('suspects', prof.playerId)}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                        m === 'suspect'
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : m === 'cleared'
                            ? 'border-rose-500/40 bg-rose-500/15 text-rose-300 line-through'
                            : 'border-slate-700 bg-slate-900 text-slate-200'
                      }`}
                    >
                      <span>{prof.avatar} {prof.playerName}</span>
                      <span className="text-[11px]">{markBadge(m)}</span>
                    </button>
                  );
                })}
              </div>

              {state.selectedClues.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-2">
                  {state.selectedClues.map((clue) => {
                    const m = notebook.clues[clue] ?? 'unknown';
                    return (
                      <button
                        key={clue}
                        type="button"
                        onClick={() => cycleMark('clues', clue)}
                        className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                          m === 'suspect'
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : m === 'cleared'
                              ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                              : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        <span>{clue}</span>
                        <span>{markBadge(m)}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <input
                type="text"
                maxLength={160}
                value={notebook.memo}
                onChange={(e) => {
                  const next: CrimeDetectiveLocalNotes = { ...notebook, memo: e.target.value };
                  setNotebook(next);
                  saveCrimeDetectiveNotes(room.roomCode, room.currentRound, next);
                }}
                placeholder="ملاحظاتك الخاصة (مثلاً: الدليل يطابق الأثر عند فلان)..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Phase Action Views */}
      {state.phase === 'night' && (() => {
        const ready = Boolean(room.players.find((p) => p.id === room.myPlayerId)?.hasSubmitted);
        const isMurdererSelecting = state.myRole === 'murderer' && (state.murdererToolOptions?.length ?? 0) > 0;

        return (
          <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center sm:p-6">
            <Eye className="mx-auto h-7 w-7 text-rose-400" />
            <div>
              <h3 className="text-xl font-extrabold text-white">مرحلة الليل</h3>
              <p className="mt-1 text-sm text-slate-300 sm:text-base">
                {isMurdererSelecting
                  ? 'اختر بحرية أداة الجريمة والأثر من بطاقاتك الثمانية ثم اعتمد قرارك سراً:'
                  : state.hasAccomplice
                    ? 'يتعرف المجرم وشريكه وشاهد العيان على القضية ويجهز المجرم خطته سراً...'
                    : 'يختار المجرم أداته سراً ويتعرف الشاهد على تفاصيل القضية...'}
              </p>
            </div>

            {isMurdererSelecting && !ready && (
              <div className="space-y-4 rounded-xl bg-slate-950/60 p-4 text-right">
                <div>
                  <p className="mb-2 text-xs font-extrabold text-amber-400">
                    ١. اختر أداة الجريمة (٤ خيارات):
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {state.murdererToolOptions!.map((tool) => {
                      const active = pickedTool === tool;
                      return (
                        <button
                          key={tool}
                          type="button"
                          onClick={() => setPickedTool(tool)}
                          className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3 text-xs font-extrabold transition-colors sm:text-sm ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-slate-800 bg-slate-900/90 text-slate-200 hover:border-slate-600'
                          }`}
                        >
                          <span>{tool}</span>
                          {active && <Check className="h-4 w-4 text-amber-300" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-extrabold text-sky-400">
                    ٢. اختر الأثر الجنائي (٤ خيارات):
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {state.murdererEvidenceOptions!.map((ev) => {
                      const active = pickedEvidence === ev;
                      return (
                        <button
                          key={ev}
                          type="button"
                          onClick={() => setPickedEvidence(ev)}
                          className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3 text-xs font-extrabold transition-colors sm:text-sm ${
                            active
                              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                              : 'border-slate-800 bg-slate-900/90 text-slate-200 hover:border-slate-600'
                          }`}
                        >
                          <span>{ev}</span>
                          {active && <Check className="h-4 w-4 text-sky-300" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {murdererError && (
                  <p role="alert" className="text-center text-sm font-bold text-rose-300">
                    {murdererError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={!pickedTool || !pickedEvidence || isSubmitting}
                  onClick={() => void handleConfirmMurdererChoice()}
                  className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
                >
                  تثبيت الأداة والأثر وبدء التحقيق 👍
                </button>
              </div>
            )}

            {ready ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3.5 text-sm font-extrabold text-emerald-300">
                تم تأكيد جاهزيتك ✓ بانتظار البقية (مؤشر التقدم مخفي لضمان السرية)...
              </div>
            ) : !isMurdererSelecting ? (
              <button
                type="button"
                onClick={() => {
                  soundFX.playSuccess();
                  triggerHaptic(30);
                  onReadyNight();
                }}
                className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
              >
                جاهز للتحقيق 👍
              </button>
            ) : null}

            {isHost && (
              <button
                type="button"
                onClick={onNextPhase}
                className="flex min-h-[46px] w-full items-center justify-center whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950/70 px-5 text-sm font-extrabold text-slate-200 hover:border-amber-400"
              >
                بدء طرح الأدلة ➡️
              </button>
            )}
          </div>
        );
      })()}

      {state.phase === 'interrogate_1' && (
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-center">
          <h3 className="text-lg font-extrabold text-white">مرحلة الاستجواب والنقاش 🗣️</h3>
          <p className="text-sm font-bold text-slate-300 sm:text-base">
            قارنوا الأدلة الأولية بملفات المشتبه بهم واستجوبوا الحاضرين قبل كشف الدليل الأخير!
          </p>
          {isHost && (
            <button
              type="button"
              onClick={onNextPhase}
              className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-emerald-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              إنهاء النقاش والمواصلة ⏭️
            </button>
          )}
        </div>
      )}

      {(state.phase === 'clue_1' || state.phase === 'clue_2') && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
          <h3 className="mb-3 text-base font-extrabold text-white">
            لوحة الأدلة الجنائية (٢٤ بطاقة)
          </h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {state.forensicTiles.map((tile) => {
              const isChosen = state.selectedClues.includes(tile);
              const clickable = !isSubmitting && canEyewitnessPick && !isChosen;

              return (
                <button
                  key={tile}
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (isSubmitting || !clickable) return;
                    setIsSubmitting(true);
                    soundFX.playTick();
                    triggerHaptic(35);
                    onEyewitnessClue(tile);
                  }}
                  className={`min-h-[46px] rounded-xl border px-2 py-2 text-xs font-bold transition-colors sm:text-sm ${
                    isChosen
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : clickable
                        ? 'border-slate-700 bg-slate-950/70 text-white hover:border-amber-400'
                        : 'border-slate-800/70 bg-slate-950/50 text-slate-400'
                  }`}
                >
                  {tile}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {state.phase === 'round_result' && state.roundResult && (
        <div className="animate-pop-in space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
          <div className="text-center">
            <ShieldAlert className="mx-auto mb-2 h-8 w-8 text-rose-400" />
            <h3 className="text-2xl font-extrabold text-white">
              المجرم: {state.roundResult.murdererName}
              {state.roundResult.accompliceName
                ? ` · الشريك: ${state.roundResult.accompliceName}`
                : ''}{' '}
              · الشاهد: {state.roundResult.eyewitnessName}
            </h3>
            <p className="mt-1 text-base font-bold text-amber-400">
              أداة الجريمة: {state.roundResult.trueCrimeTool}
            </p>
            <p className="mt-2 text-sm text-slate-300 sm:text-base">
              {state.roundResult.detectivesCaughtMurdererAndTool
                ? 'نجح المحققون والشاهد بالعدالة!'
                : state.roundResult.escapedByTie
                  ? 'تعادلت أصوات المحققين فأفلت المجرم (+٢٥٠ نقطة)!'
                  : 'أفلت المجرم من العقاب (+٢٥٠ نقطة)!'}
            </p>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={onNextPhase}
              className="flex min-h-[50px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-amber-500 px-6 py-3.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
            >
              {room.totalRounds !== null && room.currentRound >= room.totalRounds
                ? 'عرض النتائج النهائية 🏆'
                : 'الجولة التالية ➡️'}
            </button>
          )}
        </div>
      )}

      {/* Public Suspects Case-File Board (Uniform dark obsidian cards for stealth) */}
      <div className="overflow-hidden rounded-3xl border border-[#D4A359]/25 bg-[#0E1117]/95 shadow-[inset_0_1px_0_rgba(212,163,89,0.15)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121620] px-5 py-3">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-white">
            <Search className="h-5 w-5 text-[#E9C686]" />
            <span>ملفات المشتبه بهم</span>
          </h3>
          {canCastVote && (
            <span className="text-xs font-bold text-amber-400">
              اضغط على ملف المشتبه لاتهامه مع أداته
            </span>
          )}
        </div>
        <div className="p-5">

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {state.profiles.map((prof) => {
            const canVoteThis = canCastVote && prof.playerId !== room.myPlayerId;
            const isVoted = state.myVote?.suspectId === prof.playerId;

            return (
              <div
                key={prof.playerId}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  isVoted ? 'border-amber-400 bg-amber-500/15' : 'border-slate-800 bg-slate-950/60'
                }`}
              >
                <div>
                  <div className="mb-2.5 flex items-center gap-2 border-b border-slate-800 pb-2">
                    <span className="text-2xl">{prof.avatar}</span>
                    <span className="font-extrabold text-white">{prof.playerName}</span>
                  </div>
                  <dl className="space-y-1.5 text-xs sm:text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">الأداة:</dt>
                      <dd className="text-left font-bold text-amber-300">{prof.tool}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">الأثر:</dt>
                      <dd className="text-left font-semibold text-slate-200">{prof.evidence}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">المكان:</dt>
                      <dd className="text-left font-semibold text-slate-200">{prof.location}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">الدافع:</dt>
                      <dd className="text-left font-semibold text-slate-200">{prof.motive}</dd>
                    </div>
                  </dl>
                </div>

                {canVoteThis && (
                  <button
                    type="button"
                    disabled={isSubmitting || isVoted}
                    onClick={() => {
                      if (isSubmitting || isVoted) return;
                      setIsSubmitting(true);
                      soundFX.playTick();
                      triggerHaptic(35);
                      onDualVote(prof.playerId, prof.tool);
                    }}
                    className={`mt-3 min-h-[44px] w-full rounded-xl text-xs font-extrabold transition-colors disabled:cursor-default ${
                      isVoted
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-amber-300 hover:bg-slate-700'
                    }`}
                  >
                    {isVoted ? 'تم الاتهام ✓' : `اتهام ${prof.playerName} + ${prof.tool}`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        </div>
      </div>
    </div>
  );
}

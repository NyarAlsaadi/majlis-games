import { useEffect, useState } from 'react';
import { Crosshair, Eye, Search, ShieldAlert, Shuffle } from 'lucide-react';
import type { CrimeSceneClientState, RoomClientSnapshot } from '../../shared/types';
import { soundFX } from '../../utils/sound';
import { triggerHaptic } from '../../utils/haptics';
import { SecretRoleReveal } from '../SecretRoleReveal';

interface Props {
  room: RoomClientSnapshot;
  state: CrimeSceneClientState;
  onEyewitnessClue: (tile: string) => void;
  onMurdererSabotage: (replaceTile: string, withTile: string) => void;
  onDualVote: (suspectId: string, tool: string) => void;
  onLastBullet: (targetId: string) => void;
}

export function CrimeSceneGame({
  room,
  state,
  onEyewitnessClue,
  onMurdererSabotage,
  onDualVote,
  onLastBullet
}: Props) {
  const [sabotageMode, setSabotageMode] = useState(false);
  const [replaceTile, setReplaceTile] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setIsSubmitting(false);
    setSabotageMode(false);
    setReplaceTile(null);
  }, [state.phase, state.selectedClues.length, room.currentRound, state.myVote?.suspectId]);

  const roleLabel =
    state.myRole === 'murderer'
      ? 'أنت المجرم 🔪'
      : state.myRole === 'eyewitness'
        ? 'أنت شاهد العيان 👁️ (ممنوع تتكلم!)'
        : 'أنت محقق 🔍';

  const canEyewitnessPick =
    state.myRole === 'eyewitness' &&
    ((state.phase === 'clue_1' && state.selectedClues.length < 2) ||
      (state.phase === 'clue_2_sabotage' && state.selectedClues.length < 3));

  const canMurdererSabotage =
    state.myRole === 'murderer' &&
    state.phase === 'clue_2_sabotage' &&
    !state.sabotageUsed &&
    state.selectedClues.length > 0;

  return (
    <div className="space-y-5">
      {/* Role & Secret Banner with Anti-Peeking Toggle */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <SecretRoleReveal
          title="دورك السري في مسرح الجريمة"
          hideLabel="إخفاء الدور 👁️"
          showLabel="إظهار الدور 👁️"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-rose-400">{roleLabel}</h2>
            {(state.myRole === 'murderer' || state.myRole === 'eyewitness') && state.trueCrimeTool && (
              <span className="text-sm font-bold text-amber-300">
                المجرم: {state.murdererName} · الأداة: {state.trueCrimeTool}
              </span>
            )}
          </div>
        </SecretRoleReveal>

        {/* Selected Clues Strip */}
        <div className="mt-4 rounded-2xl bg-slate-950 p-4">
          <p className="mb-2 text-xs font-bold text-slate-400">
            الأدلة الجنائية المختارة ({state.selectedClues.length}/3):
          </p>
          {state.selectedClues.length === 0 ? (
            <p className="text-sm text-slate-500">لم يرسل الشاهد أدلة بعد...</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {state.selectedClues.map((clue) => (
                <button
                  key={clue}
                  type="button"
                  disabled={!sabotageMode}
                  onClick={() => setReplaceTile(clue)}
                  className={`rounded-xl border px-3.5 py-2 text-sm font-extrabold ${
                    replaceTile === clue
                      ? 'border-rose-400 bg-rose-500/25 text-white'
                      : sabotageMode
                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-amber-300'
                  }`}
                >
                  {clue}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Murderer One-Time Misdirection Button */}
        {canMurdererSabotage && (
          <div className="mt-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4">
            {!sabotageMode ? (
              <button
                type="button"
                onClick={() => setSabotageMode(true)}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 text-sm font-extrabold text-white hover:bg-rose-400"
              >
                <Shuffle className="h-4 w-4" />
                <span>تضليل 🎭 (تبديل أحد الأدلة لمرة واحدة)</span>
              </button>
            ) : (
              <div className="space-y-2 text-xs font-bold text-rose-200">
                <p>
                  {!replaceTile
                    ? '١. اضغط على أحد الأدلة المختارة أعلاه لاستبداله'
                    : `٢. اختر من اللوحة بالأسفل الدليل البديل لـ "${replaceTile}"`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSabotageMode(false);
                    setReplaceTile(null);
                  }}
                  className="text-slate-300 underline"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Phase Action Views */}
      {state.phase === 'night' && (
        <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
          <Eye className="mx-auto mb-2 h-8 w-8 text-rose-400" />
          <h3 className="text-xl font-extrabold text-white">مرحلة الليل</h3>
          <p className="mt-1 text-sm text-slate-300">
            يتعرف المجرم وشاهد العيان على بعضهما سراً وأداة الجريمة الحقيقية...
          </p>
        </div>
      )}

      {(state.phase === 'clue_1' || state.phase === 'clue_2_sabotage') && (
        <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="mb-3 text-base font-extrabold text-white">
            لوحة الأدلة الجنائية (٢٤ بطاقة)
          </h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {state.forensicTiles.map((tile) => {
              const isChosen = state.selectedClues.includes(tile);
              const clickable =
                !isSubmitting &&
                ((canEyewitnessPick && !isChosen) ||
                  (sabotageMode && replaceTile && !isChosen));

              return (
                <button
                  key={tile}
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (isSubmitting) return;
                    if (sabotageMode && replaceTile) {
                      setIsSubmitting(true);
                      soundFX.playAlert();
                      triggerHaptic(35);
                      onMurdererSabotage(replaceTile, tile);
                      setSabotageMode(false);
                      setReplaceTile(null);
                    } else if (canEyewitnessPick) {
                      setIsSubmitting(true);
                      soundFX.playTick();
                      triggerHaptic(35);
                      onEyewitnessClue(tile);
                    }
                  }}
                  className={`min-h-[46px] rounded-xl border px-2 py-2 text-xs font-bold transition-colors sm:text-sm ${
                    isChosen
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : clickable
                        ? 'border-slate-700 bg-slate-950 text-white hover:border-amber-400'
                        : 'border-slate-800/70 bg-slate-950/60 text-slate-400'
                  }`}
                >
                  {tile}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {state.phase === 'last_bullet' && (
        <div className="rounded-3xl border border-rose-500/60 bg-slate-900 p-6">
          <div className="mb-4 text-center">
            <Crosshair className="mx-auto mb-2 h-8 w-8 text-rose-400" />
            <h3 className="text-2xl font-extrabold text-white">رصاصة الرحمة!</h3>
            <p className="mt-1 text-sm text-slate-300">
              {state.myRole === 'murderer'
                ? 'تم كشفك! لكن إذا أصبت شاهد العيان الآن فستسرق الفوز!'
                : 'المحققون أمسكوا بالمجرم! المجرم يطلق رصاصته الأخيرة لمحاولة اغتيال شاهد العيان...'}
            </p>
          </div>
          {state.myRole === 'murderer' && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {room.players
                .filter((p) => p.id !== room.myPlayerId)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      if (isSubmitting) return;
                      setIsSubmitting(true);
                      soundFX.playGavel();
                      triggerHaptic(35);
                      onLastBullet(p.id);
                    }}
                    className="flex min-h-[52px] items-center justify-between rounded-2xl border border-rose-500/40 bg-slate-950 px-4 py-3 font-bold text-white hover:bg-rose-500/20 disabled:opacity-50"
                  >
                    <span>
                      {p.avatar} {p.name}
                    </span>
                    <span className="text-xs text-rose-400">إطلاق النار 🎯</span>
                  </button>
                ))}
            </div>
          )}
        </div>
      )}

      {state.phase === 'round_result' && state.roundResult && (
        <div className="animate-pop-in space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-6">
          <div className="text-center">
            <ShieldAlert className="mx-auto mb-2 h-8 w-8 text-rose-400" />
            <h3 className="text-2xl font-extrabold text-white">
              المجرم: {state.roundResult.murdererName} · الشاهد: {state.roundResult.eyewitnessName}
            </h3>
            <p className="mt-1 text-base font-bold text-amber-400">
              أداة الجريمة: {state.roundResult.trueCrimeTool}
            </p>
            <p className="mt-2 text-sm text-slate-300">
              {state.roundResult.murdererShotEyewitness
                ? 'رصاصة المجرم أصابت الشاهد! المجرم سرق الفوز (+٢٥٠ نقطة)!'
                : state.roundResult.detectivesCaughtMurdererAndTool
                  ? 'نجح المحققون والشاهد بالعدالة!'
                  : 'أفلت المجرم من العقاب (+٢٥٠ نقطة)!'}
            </p>
            {state.roundResult.sabotagedTileFrom && (
              <p className="mt-2 text-xs font-bold text-rose-300">
                تضليل المجرم بدّل &quot;{state.roundResult.sabotagedTileFrom}&quot; بـ &quot;{state.roundResult.sabotagedTileTo}&quot;
              </p>
            )}
          </div>
        </div>
      )}

      {/* All Suspects Profiles Grid (Visible during Investigation & Dual Vote) */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-white">
            <Search className="h-5 w-5 text-amber-400" />
            <span>ملفات المشتبه بهم</span>
          </h3>
          {state.phase === 'dual_vote' && state.myRole === 'detective' && (
            <span className="text-xs font-bold text-amber-400">
              اضغط على ملف المشتبه لاتهامه مع أداته
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {state.profiles.map((prof) => {
            const canVoteThis =
              state.phase === 'dual_vote' &&
              state.myRole === 'detective' &&
              prof.playerId !== room.myPlayerId;
            const isVoted = state.myVote?.suspectId === prof.playerId;

            return (
              <div
                key={prof.playerId}
                className={`flex flex-col justify-between rounded-2xl border p-4 ${
                  isVoted
                    ? 'border-rose-400 bg-rose-500/15'
                    : 'border-slate-800 bg-slate-950'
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
                        ? 'bg-rose-500 text-white'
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
  );
}

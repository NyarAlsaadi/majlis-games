import { useEffect, useState } from 'react';
import { clampMuhaibisHands, resolveMuhaibisAction } from '../../engine/familyGamesLogic';
import {
  BOT_DIFFICULTY_META,
  pickMuhaibisBotHideHand,
  pickMuhaibisBotSeekMove,
  type BotDifficulty
} from '../../engine/botSystem';
import { feedbackBuzzer, feedbackLockClick, feedbackSuccess } from '../../utils/soundHaptics';
import { BotDifficultySelector } from './BotDifficultySelector';
import { FamilyCardSurface } from './FamilyGameShell';

type Phase = 'hide' | 'seek' | 'result';

export function MuhaibisGame() {
  const [playMode, setPlayMode] = useState<'bot' | 'pvp'>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [handCount, setHandCount] = useState(6);
  const [phase, setPhase] = useState<Phase>('hide');
  const [ringHand, setRingHand] = useState<number>(0);
  const [opened, setOpened] = useState<number[]>([]);
  const [mode, setMode] = useState<'sweep' | 'guess'>('sweep');
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [hiderTeam, setHiderTeam] = useState<0 | 1>(0);
  const [resultMsg, setResultMsg] = useState<{ won: boolean; title: string; subtitle: string } | null>(null);
  const [botStatus, setBotStatus] = useState<string | null>(null);

  const botPersona = BOT_DIFFICULTY_META[difficulty];
  const seekerTeam: 0 | 1 = hiderTeam === 0 ? 1 : 0;
  const openedSet = new Set(opened);
  const isBotHiding = playMode === 'bot' && phase === 'hide' && hiderTeam === 1;
  const isBotSeeking = playMode === 'bot' && phase === 'seek' && seekerTeam === 1;

  const teamLabel = (t: 0 | 1) => {
    if (playMode === 'bot') {
      return t === 0 ? 'أنت' : `${botPersona.emoji} ${botPersona.shortName}`;
    }
    return t === 0 ? 'الفريق الأول' : 'الفريق الثاني';
  };

  const resetMatch = (nextPlayMode: 'bot' | 'pvp' = playMode, nextDifficulty: BotDifficulty = difficulty) => {
    setPlayMode(nextPlayMode);
    setDifficulty(nextDifficulty);
    setScores([0, 0]);
    setHiderTeam(0);
    setOpened([]);
    setMode('sweep');
    setResultMsg(null);
    setBotStatus(null);
    setPhase('hide');
    feedbackLockClick();
  };

  const hideRingUnder = (idx: number) => {
    setRingHand(idx);
    setOpened([]);
    setMode('sweep');
    setBotStatus(null);
    setPhase('seek');
    feedbackLockClick();
  };

  const handleTapHand = (idx: number, overrideMode: 'sweep' | 'guess' = mode) => {
    if (phase !== 'seek') return;
    const outcome = resolveMuhaibisAction(ringHand, idx, overrideMode, openedSet, handCount);
    if (outcome === 'already_opened') return;

    if (outcome === 'safe_empty') {
      feedbackLockClick();
      setOpened((o) => [...o, idx]);
      return;
    }

    const seekerName = teamLabel(seekerTeam);
    const hiderName = teamLabel(hiderTeam);

    if (outcome === 'found_ring_win' || outcome === 'last_hand_win') {
      feedbackSuccess();
      setOpened((o) => [...o, idx]);
      setScores((s) => (seekerTeam === 0 ? [s[0] + 1, s[1]] : [s[0], s[1] + 1]));
      setBotStatus(null);
      setResultMsg({
        won: true,
        title:
          outcome === 'last_hand_win'
            ? `كشفها ${seekerName} بالطاق! نقطة للباحث`
            : `جيبها! ${seekerName} أصاب المحيبس!`,
        subtitle: `الخاتم كان مخبأ في اليد رقم ${ringHand + 1}`
      });
      setPhase('result');
      return;
    }

    // hit_ring_lose
    feedbackBuzzer();
    setOpened((o) => [...o, idx]);
    setScores((s) => (hiderTeam === 0 ? [s[0] + 1, s[1]] : [s[0], s[1] + 1]));
    setBotStatus(null);
    setResultMsg({
      won: false,
      title:
        overrideMode === 'guess'
          ? `فاضية! خسر ${seekerName} الجولة`
          : `أوه! ${seekerName} ضرب الخاتم بالطاق!`,
      subtitle: `الخاتم كان مخبأ في اليد رقم ${ringHand + 1} — نقطة لـ ${hiderName}`
    });
    setPhase('result');
  };

  // Bot hides the ring automatically when it is the hider team
  useEffect(() => {
    if (!isBotHiding) return;
    setBotStatus(`${botPersona.emoji} ${botPersona.shortName} يخبّي المحيبس…`);
    const t = window.setTimeout(() => {
      const hiddenIdx = pickMuhaibisBotHideHand(handCount, difficulty);
      hideRingUnder(hiddenIdx);
    }, 680);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBotHiding, handCount, difficulty]);

  // Bot seeks/sweeps automatically when it is the seeker team
  useEffect(() => {
    if (!isBotSeeking) return;
    const move = pickMuhaibisBotSeekMove(openedSet, handCount, difficulty);
    if (!move) return;
    setMode(move.mode);
    setBotStatus(
      move.mode === 'guess'
        ? `${botPersona.emoji} ${botPersona.shortName} يجهّز التخمين: جيبها في يد ${move.index + 1}!`
        : `${botPersona.emoji} ${botPersona.shortName} يقول طاق على يد ${move.index + 1}…`
    );
    const t = window.setTimeout(() => {
      handleTapHand(move.index, move.mode);
    }, 820);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBotSeeking, opened.length, handCount, difficulty, ringHand]);

  const nextRound = () => {
    setHiderTeam((t) => (t === 0 ? 1 : 0));
    setOpened([]);
    setResultMsg(null);
    setBotStatus(null);
    setPhase('hide');
    feedbackLockClick();
  };

  return (
    <div className="space-y-4">
      {/* Mode & Bot Difficulty Controls */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-white/[0.09] bg-[#0F131B] p-1">
            {(
              [
                ['bot', 'ضد البوت'],
                ['pvp', 'فريقين معاً']
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => resetMatch(id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                  playMode === id ? 'bg-[#D4A359] text-[#07080B]' : 'text-[#9AA4B2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {phase === 'hide' && !isBotHiding && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#9AA4B2]">الأيادي:</span>
              {[4, 6, 8, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setHandCount(clampMuhaibisHands(n))}
                  className={`min-w-[36px] min-h-[34px] rounded-lg border text-xs font-black tabular-nums cursor-pointer ${
                    handCount === n
                      ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#E9C686]'
                      : 'border-white/10 bg-white/[0.03] text-[#CBD5E1]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          )}
        </div>

        {playMode === 'bot' && (
          <BotDifficultySelector
            value={difficulty}
            onChange={(next) => resetMatch('bot', next)}
            showPersona
          />
        )}
      </div>

      {/* Scoreboard */}
      <div className="grid grid-cols-2 gap-3">
        {([0, 1] as const).map((t) => (
          <div
            key={t}
            className={`rounded-2xl border p-3.5 flex items-center justify-between ${
              (phase === 'hide' && hiderTeam === t) || (phase === 'seek' && seekerTeam === t)
                ? 'border-[#D4A359] bg-[#D4A359]/12'
                : 'border-white/[0.08] bg-[#0F131B]'
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#9AA4B2] truncate">{teamLabel(t)}</div>
              <div className="text-[11px] font-black text-[#E9C686]">
                {phase === 'hide'
                  ? hiderTeam === t
                    ? 'يخبّي الخاتم 💍'
                    : 'يبعد نظره 🙈'
                  : seekerTeam === t
                    ? 'يبحث الآن 🔍'
                    : 'يستعد بالخداع'}
              </div>
            </div>
            <div className="text-3xl font-black text-[#F5EFE6] tabular-nums shrink-0">{scores[t]}</div>
          </div>
        ))}
      </div>

      {/* Seek mode toggle (only for human seeker) */}
      {phase === 'seek' && !isBotSeeking && (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setMode('sweep')}
            className={`min-h-[48px] rounded-xl border text-sm font-black cursor-pointer ${
              mode === 'sweep'
                ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#E9C686]'
                : 'border-white/[0.09] bg-[#0F131B] text-[#CBD5E1]'
            }`}
          >
            طاق (إخراج الفاضية)
          </button>
          <button
            type="button"
            onClick={() => setMode('guess')}
            className={`min-h-[48px] rounded-xl border text-sm font-black cursor-pointer ${
              mode === 'guess'
                ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                : 'border-white/[0.09] bg-[#0F131B] text-[#CBD5E1]'
            }`}
          >
            جيبها! (مكان الخاتم)
          </button>
        </div>
      )}

      <FamilyCardSurface className="space-y-4 border-[#D4A359]/25">
        <p className="text-center text-sm font-bold text-[#CBD5E1]">
          {botStatus
            ? botStatus
            : phase === 'hide'
              ? `${teamLabel(hiderTeam)}: اضغط على اليد اللي بتخبّي تحتها الخاتم الذهبي!`
              : phase === 'seek'
                ? mode === 'sweep'
                  ? 'اختَر يداً تعتقد إنها فاضية لتستبعدها — احذر تضرب الخاتم!'
                  : 'جاهز تحسمها؟ اضغط على اليد اللي تتوقع فيها المحيبس!'
                : resultMsg?.title}
        </p>

        <div
          className={`grid gap-3 ${
            handCount === 6
              ? 'grid-cols-2 sm:grid-cols-3'
              : handCount === 10
                ? 'grid-cols-2 sm:grid-cols-5'
                : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {Array.from({ length: handCount }, (_, idx) => {
            const isOpened = openedSet.has(idx);
            const showRing =
              (phase === 'result' && idx === ringHand) ||
              (playMode === 'bot' && hiderTeam === 0 && phase === 'seek' && idx === ringHand);
            const isHitWrong = phase === 'result' && isOpened && idx !== ringHand;
            const disabled = phase === 'result' || isOpened || isBotHiding || isBotSeeking;

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onClick={() => (phase === 'hide' ? hideRingUnder(idx) : handleTapHand(idx))}
                className={`min-h-[104px] rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all ${
                  showRing
                    ? 'border-[#E9C686] bg-[#D4A359]/25 scale-[1.03]'
                    : isOpened
                      ? isHitWrong
                        ? 'border-white/[0.06] bg-white/[0.02] opacity-55'
                        : 'border-white/[0.06] bg-white/[0.02] opacity-40'
                      : disabled
                        ? 'border-[#D4A359]/20 bg-[#121620] opacity-85 cursor-default'
                        : 'border-[#D4A359]/30 bg-gradient-to-b from-[#171B26] to-[#0E1117] hover:border-[#E9C686] active:scale-[0.97] cursor-pointer'
                }`}
              >
                <span className="text-4xl">
                  {showRing ? '💍' : isOpened ? '✋' : '✊'}
                </span>
                <span className="text-xs font-black text-[#E9C686] tabular-nums">
                  يد {idx + 1}
                </span>
              </button>
            );
          })}
        </div>

        {phase === 'result' && resultMsg && (
          <div className="text-center space-y-3 pt-2">
            <p className="text-xs text-[#9AA4B2]">{resultMsg.subtitle}</p>
            <button
              type="button"
              onClick={nextRound}
              className="w-full min-h-[52px] rounded-2xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#0B0D12] font-black text-base cursor-pointer"
            >
              تبديل الأدوار والجولة التالية
            </button>
          </div>
        )}
      </FamilyCardSurface>
    </div>
  );
}

import { useState, type ReactNode } from 'react';
import { ArrowRight, HelpCircle, Volume2, VolumeX, X } from 'lucide-react';
import { FAMILY_GAMES_META, type FamilyGameId } from '../../shared/familyTypes';
import { soundFX } from '../../utils/sound';
import { useWakeLock } from '../../utils/useWakeLock';
import { LazyFamilyGameRenderer } from './LazyFamilyGameRenderer';

interface FamilyGameShellProps {
  gameId: FamilyGameId;
  onExit: () => void;
}

export function FamilyGameShell({ gameId, onExit }: FamilyGameShellProps) {
  const meta = FAMILY_GAMES_META[gameId];
  const [muted, setMuted] = useState<boolean>(() => soundFX.isMuted());
  const [showRules, setShowRules] = useState(false);

  useWakeLock(true);

  const toggleSound = () => {
    const next = !muted;
    soundFX.setMuted(next);
    setMuted(next);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex flex-col bg-[#07080B] text-[#F5EFE6] overflow-hidden"
    >
      {/* Slim OLED Header */}
      <header className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-white/[0.07] bg-[#0B0D12]/95 backdrop-blur-md">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-white/[0.09] bg-white/[0.03] hover:bg-white/[0.07] text-sm font-bold text-[#F5EFE6] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4 text-[#E9C686]" />
          <span>المجلس</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl shrink-0" aria-hidden="true">
            {meta.emoji}
          </span>
          <h1 className="text-base sm:text-lg font-black text-[#F5EFE6] truncate">
            {meta.name}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowRules(true)}
            aria-label="طريقة اللعب"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-white/[0.09] bg-white/[0.03] hover:bg-white/[0.07] text-[#E9C686] transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-white/[0.09] bg-white/[0.03] hover:bg-white/[0.07] text-[#D4A359] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Scrollable Stage */}
      <main className="flex-1 overflow-y-auto overscroll-contain">
        <div
          className={`mx-auto w-full px-4 py-5 pb-12 ${
            gameId === 'seen_jeem' ? 'max-w-6xl' : 'max-w-2xl'
          }`}
        >
          <LazyFamilyGameRenderer gameId={gameId} />
        </div>
      </main>

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#D4A359]/30 bg-[#11151E] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{meta.emoji}</span>
                <div>
                  <h2 className="text-lg font-black text-[#F5EFE6]">طريقة لعب {meta.name}</h2>
                  <p className="text-xs text-[#9AA4B2]">{meta.modeBadge}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="w-9 h-9 rounded-xl border border-white/10 flex items-center justify-center text-[#9AA4B2] hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-[#CBD5E1]">{meta.description}</p>
            <ol className="space-y-2.5 text-sm text-[#F5EFE6]">
              {meta.rulesSteps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-6 h-6 shrink-0 rounded-lg bg-[#D4A359]/15 border border-[#D4A359]/35 text-[#E9C686] text-xs font-black flex items-center justify-center tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-l from-[#D4A359] to-[#E9C686] text-[#0B0D12] font-black text-sm cursor-pointer"
            >
              فهمت، نكمّل اللعب
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function FamilyCardSurface({
  children,
  className = ''
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-white/[0.08] bg-[#0F131B] p-5 ${className}`}
    >
      {children}
    </div>
  );
}

import { BOT_DIFFICULTIES, BOT_DIFFICULTY_META, type BotDifficulty } from '../../engine/botSystem';
import { feedbackLockClick } from '../../utils/soundHaptics';

interface BotDifficultySelectorProps {
  value: BotDifficulty;
  onChange: (next: BotDifficulty) => void;
  showPersona?: boolean;
  compact?: boolean;
}

export function BotDifficultySelector({
  value,
  onChange,
  showPersona = false,
  compact = false
}: BotDifficultySelectorProps) {
  const persona = BOT_DIFFICULTY_META[value];
  return (
    <div className="space-y-1.5">
      <div className="inline-flex rounded-xl border border-white/[0.09] bg-[#0F131B] p-1">
        {BOT_DIFFICULTIES.map((id) => {
          const meta = BOT_DIFFICULTY_META[id];
          const active = value === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                feedbackLockClick();
                onChange(id);
              }}
              className={`${
                compact ? 'min-h-[30px] px-2 text-[11px]' : 'min-h-[34px] px-2.5 text-xs'
              } rounded-lg font-extrabold cursor-pointer transition-colors whitespace-nowrap flex items-center gap-1 ${
                active
                  ? id === 'easy'
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : id === 'medium'
                      ? 'bg-[#D4A359]/25 text-[#E9C686]'
                      : 'bg-rose-500/25 text-rose-200'
                  : 'text-[#9AA4B2] hover:text-white'
              }`}
            >
              <span>{meta.emoji}</span>
              <span>{meta.label}</span>
            </button>
          );
        })}
      </div>
      {showPersona && (
        <p className="text-[11px] font-bold text-[#9AA4B2]">
          المنافس: <span className="text-white">{persona.name}</span> · {persona.tagline}
        </p>
      )}
    </div>
  );
}

export type OfficialStampVariant = 'gold' | 'crimson' | 'emerald';

interface OfficialStampProps {
  label: string;
  variant?: OfficialStampVariant;
  className?: string;
}

const VARIANT_TOKENS: Record<
  OfficialStampVariant,
  { stroke: string; bg: string; textClass: string }
> = {
  gold: {
    stroke: '#D4A359',
    bg: 'rgba(212, 163, 89, 0.10)',
    textClass: 'text-[#F3D79B]'
  },
  crimson: {
    stroke: '#C95A63',
    bg: 'rgba(184, 74, 82, 0.14)',
    textClass: 'text-[#F5B8BD]'
  },
  emerald: {
    stroke: '#2FA87A',
    bg: 'rgba(47, 168, 122, 0.12)',
    textClass: 'text-[#9FE8C9]'
  }
};

export function OfficialStamp({
  label,
  variant = 'gold',
  className = ''
}: OfficialStampProps) {
  const palette = VARIANT_TOKENS[variant];

  return (
    <span
      role="status"
      className={`stamp-drop relative inline-flex min-h-[54px] min-w-[144px] items-center justify-center px-6 py-2.5 select-none ${palette.textClass} ${className}`}
    >
      <svg
        viewBox="0 0 180 68"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <polygon
          points="14,3 166,3 177,14 177,54 166,65 14,65 3,54 3,14"
          fill={palette.bg}
          stroke={palette.stroke}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <polygon
          points="17,8 163,8 172,17 172,51 163,60 17,60 8,51 8,17"
          fill="none"
          stroke={palette.stroke}
          strokeOpacity="0.55"
          strokeWidth="1"
          strokeDasharray="3 2"
          strokeLinejoin="round"
        />
      </svg>
      <span className="relative z-10 whitespace-nowrap text-xs font-black tracking-wide sm:text-sm">
        {label}
      </span>
    </span>
  );
}

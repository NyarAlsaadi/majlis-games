interface MajlisLogoProps {
  size?: number;
  className?: string;
}

export function MajlisLogo({ size = 48, className = '' }: MajlisLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2.5"
        y="2.5"
        width="43"
        height="43"
        rx="12"
        fill="#0E1117"
        stroke="#D4A359"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      {/* Najdi pointed arch */}
      <path
        d="M11 39V22.5C11 16.5 17 11.5 24 8.5C31 11.5 37 16.5 37 22.5V39"
        stroke="#D4A359"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Geometric playing-card diamond & stylized dallah silhouette */}
      <path
        d="M24 15.5L31.5 24.5L24 33.5L16.5 24.5Z"
        fill="#D4A359"
        fillOpacity="0.12"
        stroke="#E9C686"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Dallah spout & handle accents */}
      <path
        d="M21.5 25.5C21.5 23.2 22.6 21.5 24 21.5C25.4 21.5 26.5 23.2 26.5 25.5C26.5 27.6 25.3 29 24 29C22.7 29 21.5 27.6 21.5 25.5Z"
        fill="#D4A359"
      />
      <path
        d="M24 19.2V21.5M26.5 23.5L28.5 22.3M21.5 23.8C19.8 23.8 19.2 25.6 21.2 26.8"
        stroke="#E9C686"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      {/* Threshold base line */}
      <path d="M14 39H34" stroke="#D4A359" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

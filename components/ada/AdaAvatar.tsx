// Ada's face.
//
// Deliberately a stylised illustration, not a photoreal portrait: a parent must
// never think they are messaging a real member of staff. Pure SVG so it stays
// sharp at any size, needs no image request, and themes with the brand.
//
// Gradient ids are static. Multiple instances on a page emit identical <defs>,
// and duplicate identical ids resolve to the first — which is the same artwork.

export interface AdaAvatarProps {
  size?: number;
  /** Adds a soft pulsing ring — use while she is generating a reply. */
  speaking?: boolean;
  className?: string;
}

export default function AdaAvatar({ size = 48, speaking = false, className }: AdaAvatarProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      role="img"
      aria-label="Ada, the SchoolID AI receptionist"
      className={className}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id="ada-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4C1D95" />
          <stop offset="55%" stopColor="#3B1668" />
          <stop offset="100%" stopColor="#1E1035" />
        </linearGradient>
        <linearGradient id="ada-skin" x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0%" stopColor="#B4713F" />
          <stop offset="60%" stopColor="#9A5A2E" />
          <stop offset="100%" stopColor="#834A26" />
        </linearGradient>
        <linearGradient id="ada-hair" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="#2A1B33" />
          <stop offset="100%" stopColor="#120B18" />
        </linearGradient>
        <linearGradient id="ada-collar" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="55%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
        <radialGradient id="ada-glow" cx="0.5" cy="0.28" r="0.75">
          <stop offset="0%" stopColor="#F97316" stopOpacity="0.30" />
          <stop offset="70%" stopColor="#F97316" stopOpacity="0" />
        </radialGradient>
        <clipPath id="ada-clip">
          <circle cx="48" cy="48" r="47" />
        </clipPath>
      </defs>

      {/* Backdrop */}
      <circle cx="48" cy="48" r="47" fill="url(#ada-bg)" />
      <circle cx="48" cy="48" r="47" fill="url(#ada-glow)" />

      <g clipPath="url(#ada-clip)">
        {/* Hair, back mass — sits behind the face */}
        <path
          d="M48 11c-16.5 0-25.5 11-25.5 26.5 0 9 1.6 15.2 1.6 21.5 0 4.4-1.9 7.4-4.6 9.6 7-1.2 10.8-4.6 12.6-8.6h31.8c1.8 4 5.6 7.4 12.6 8.6-2.7-2.2-4.6-5.2-4.6-9.6 0-6.3 1.6-12.5 1.6-21.5C73.5 22 64.5 11 48 11Z"
          fill="url(#ada-hair)"
        />

        {/* Shoulders + collar */}
        <path
          d="M48 69.5c-16.4 0-29.6 9.2-31.9 26.5h63.8C77.6 78.7 64.4 69.5 48 69.5Z"
          fill="url(#ada-collar)"
        />
        {/* Collar notch */}
        <path
          d="M48 69.5c-3.6 0-7 .45-10.2 1.3L48 83l10.2-12.2A39 39 0 0 0 48 69.5Z"
          fill="#1E1035"
          opacity="0.22"
        />

        {/* Neck */}
        <path d="M39.5 56h17v16c0 4.1-3.8 6.6-8.5 6.6S39.5 76.1 39.5 72V56Z" fill="#834A26" />
        <path d="M39.5 56h17v7.5c-4.4 3-12.6 3-17 0V56Z" fill="#6E3C1E" opacity="0.55" />

        {/* Ears */}
        <ellipse cx="28.6" cy="45.5" rx="3.4" ry="4.6" fill="#8E5229" />
        <ellipse cx="67.4" cy="45.5" rx="3.4" ry="4.6" fill="#8E5229" />
        {/* Earrings — small brand touch */}
        <circle cx="28.4" cy="51.4" r="1.9" fill="#F97316" />
        <circle cx="67.6" cy="51.4" r="1.9" fill="#F97316" />

        {/* Face */}
        <path
          d="M48 19.5c-11 0-18.4 7.6-18.4 19.8 0 13.6 8.2 24.2 18.4 24.2s18.4-10.6 18.4-24.2c0-12.2-7.4-19.8-18.4-19.8Z"
          fill="url(#ada-skin)"
        />

        {/* Hairline / front crown */}
        <path
          d="M48 14.5c-12.2 0-19.8 7.8-20.3 19.8-.1 2.4.3 4.4.9 6 .9-5.4 3.3-8.9 7-11.2 4-2.5 8.4-3 12.4-3s8.4.5 12.4 3c3.7 2.3 6.1 5.8 7 11.2.6-1.6 1-3.6.9-6-.5-12-8.1-19.8-20.3-19.8Z"
          fill="url(#ada-hair)"
        />

        {/* Brows */}
        <path d="M36.4 38.2c2.2-1.5 5.2-1.6 7.4-.4" stroke="#2A1B33" strokeWidth="1.9" strokeLinecap="round" fill="none" />
        <path d="M59.6 38.2c-2.2-1.5-5.2-1.6-7.4-.4" stroke="#2A1B33" strokeWidth="1.9" strokeLinecap="round" fill="none" />

        {/* Eyes */}
        <ellipse cx="40.4" cy="44.2" rx="3.1" ry="3.4" fill="#FDF6EE" />
        <ellipse cx="55.6" cy="44.2" rx="3.1" ry="3.4" fill="#FDF6EE" />
        <circle cx="40.7" cy="44.5" r="2" fill="#2A1B33" />
        <circle cx="55.9" cy="44.5" r="2" fill="#2A1B33" />
        <circle cx="41.4" cy="43.6" r="0.75" fill="#FFFFFF" />
        <circle cx="56.6" cy="43.6" r="0.75" fill="#FFFFFF" />

        {/* Nose */}
        <path d="M48 46.5c-1.5 2.6-2.2 4.2-.2 4.9 1.3.45 2.6.1 3.1-.6" stroke="#7A4322" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.75" />

        {/* Smile */}
        <path d="M42.8 55.2c2.6 2.6 7.8 2.6 10.4 0" stroke="#5E3119" strokeWidth="2" strokeLinecap="round" fill="none" />

        {/* Cheek warmth */}
        <ellipse cx="35.8" cy="50.6" rx="3.4" ry="2.1" fill="#C2410C" opacity="0.16" />
        <ellipse cx="60.2" cy="50.6" rx="3.4" ry="2.1" fill="#C2410C" opacity="0.16" />
      </g>

      {/* Rim */}
      <circle cx="48" cy="48" r="46.5" stroke="#F97316" strokeOpacity="0.30" strokeWidth="1.5" fill="none" />

      {speaking ? (
        <>
          <circle cx="48" cy="48" r="46" stroke="#F97316" strokeWidth="2" fill="none" opacity="0.7">
            <animate attributeName="r" values="44;47;44" dur="1.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.7;0.15;0.7" dur="1.6s" repeatCount="indefinite" />
          </circle>
        </>
      ) : null}
    </svg>
  );
}

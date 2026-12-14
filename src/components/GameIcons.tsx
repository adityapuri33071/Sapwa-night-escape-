import React from 'react';

export const TitleLockupSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 460 175"
    className={className}
    role="img"
    aria-label="SAPWA: NIGHT ESCAPE"
  >
    <defs>
      <filter id="cartoonDrop" x="-10%" y="-10%" width="125%" height="130%">
        <feDropShadow dx="0" dy="6" stdDeviation="0" floodColor="#10173a" floodOpacity="1" />
      </filter>
    </defs>

    {/* Glowing cartoon full moon badge behind logo */}
    <circle cx="80" cy="76" r="56" fill="#ffd166" stroke="#151b3d" strokeWidth="6" />
    <circle cx="98" cy="56" r="11" fill="#f4b942" />
    <circle cx="62" cy="94" r="8" fill="#f4b942" />
    <circle cx="96" cy="98" r="6" fill="#f4b942" />

    {/* Playful SAPWA Gangster Cap + Shades Icon inside the moon! */}
    <g transform="translate(38, 44)">
      {/* Cap Crown */}
      <path
        d="M16 32 C16 10, 68 10, 68 32 Z"
        fill="#161b33"
        stroke="#0a0d1c"
        strokeWidth="3.5"
      />
      {/* Cap Visor */}
      <path
        d="M10 32 L78 32 C82 32, 82 40, 72 40 L14 38 Z"
        fill="#232a4d"
        stroke="#0a0d1c"
        strokeWidth="3.5"
      />
      {/* Gold Cap Emblem */}
      <polygon points="42,16 48,24 42,29 36,24" fill="#ffd166" stroke="#0a0d1c" strokeWidth="1.5" />
      {/* Gangster Aviator Sunglasses */}
      <rect x="16" y="42" width="22" height="15" rx="5" fill="#0d1020" stroke="#ffd166" strokeWidth="3" />
      <rect x="46" y="42" width="22" height="15" rx="5" fill="#0d1020" stroke="#ffd166" strokeWidth="3" />
      <line x1="38" y1="47" x2="46" y2="47" stroke="#ffd166" strokeWidth="3" />
      {/* Cute glint on shades */}
      <line x1="20" y1="46" x2="26" y2="52" stroke="#72efdd" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="50" y1="46" x2="56" y2="52" stroke="#72efdd" strokeWidth="2.5" strokeLinecap="round" />
    </g>

    {/* Sparkle Stars */}
    <polygon points="424,24 428,34 438,38 428,42 424,52 420,42 410,38 420,34" fill="#72efdd" />
    <polygon points="154,18 157,25 164,28 157,31 154,38 151,31 144,28 151,25" fill="#ffd166" />

    {/* Main Bold Cartoon Display Title */}
    <g filter="url(#cartoonDrop)">
      <text
        x="150"
        y="94"
        fontFamily="Fredoka, Nunito, sans-serif"
        fontWeight="700"
        fontSize="74"
        letterSpacing="2"
        fill="#4ad66d"
        stroke="#121836"
        strokeWidth="12"
        paintOrder="stroke fill"
      >
        SAPWA
      </text>
    </g>

    {/* Playful Subtitle Ribbon Plaque */}
    <g transform="translate(150, 112)">
      <rect
        x="0"
        y="0"
        width="268"
        height="42"
        rx="12"
        fill="#ff5964"
        stroke="#121836"
        strokeWidth="5"
      />
      <text
        x="134"
        y="29"
        textAnchor="middle"
        fontFamily="Fredoka, Nunito, sans-serif"
        fontWeight="700"
        fontSize="24"
        letterSpacing="3"
        fill="#fff8e7"
      >
        NIGHT ESCAPE
      </text>
    </g>
  </svg>
);

export const MoonKeyIcon: React.FC<{ collected: boolean; size?: number }> = ({
  collected,
  size = 30,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 28 28"
    aria-hidden="true"
  >
    {/* Outer silhouette */}
    <path
      d="M14 2.5 C8.5 2.5 5 6.8 5 11.4 C5 15.2 7.5 18.2 11.3 19.1 L11.3 25.2 L16.2 25.2 L16.2 22.8 L18.8 22.8 L18.8 20.2 L16.2 20.2 L16.2 18.9 C18.8 18.2 20.8 16.4 21.8 14.0 C18.8 15.2 15.2 14.3 13.7 11.4 C12.4 8.8 13.4 5.4 16.2 3.3 C15.5 2.8 14.8 2.5 14 2.5 Z"
      fill={collected ? '#ffd166' : 'rgba(18, 26, 62, 0.72)'}
      stroke={collected ? '#141a38' : '#5368a8'}
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    {collected && (
      <>
        <circle cx="10.4" cy="9.4" r="2.2" fill="#4cc9f0" stroke="#141a38" strokeWidth="1" />
        <path
          d="M9 6.5 C10 5.3 11.4 4.8 12.6 4.7"
          stroke="#ffffff"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
      </>
    )}
  </svg>
);

export const PauseIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="5" y="4" width="5" height="16" rx="2" fill="currentColor" />
    <rect x="14" y="4" width="5" height="16" rx="2" fill="currentColor" />
  </svg>
);

export const VolumeIcon: React.FC<{ muted: boolean }> = ({ muted }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M4 9.5 H8.5 L14 5 V19 L8.5 14.5 H4 Z"
      fill="currentColor"
    />
    {muted ? (
      <path
        d="M17 9 L21 15 M21 9 L17 15"
        stroke="#ff5964"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    ) : (
      <path
        d="M17 8.5 C19.2 10.5 19.2 13.5 17 15.5 M19.5 6 C23 9.5 23 14.5 19.5 18"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
    )}
  </svg>
);

export const RestartIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M19.5 12 A7.5 7.5 0 1 1 16.5 6"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      fill="none"
    />
    <polygon points="16.5,2.5 21,6.5 15.5,8.5" fill="currentColor" />
  </svg>
);

export const LockIcon: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" />
    <path
      d="M8 11 V8 A4 4 0 0 1 16 8 V11"
      stroke="currentColor"
      strokeWidth="2.4"
      fill="none"
    />
  </svg>
);

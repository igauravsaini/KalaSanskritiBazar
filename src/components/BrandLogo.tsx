import { useId } from 'react';

interface BrandLogoProps {
  variant?: 'mark' | 'header' | 'footer';
  theme?: 'dark' | 'light';
  className?: string;
}

/**
 * KalaSanskritiBazar vector monogram inspired directly by the brand logo:
 * ornate serif K stem with lotus vine, terracotta pot, spinning craft chakra wheel,
 * and QR traceability squares. Renders at zero network cost with explicit dimensions.
 */
export function BrandLogoMark({
  size = 40,
  theme = 'light',
  className = '',
}: {
  size?: number;
  theme?: 'dark' | 'light';
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const primary = theme === 'dark' ? '#FAF7F1' : '#5C180A';
  const accent = theme === 'dark' ? '#E09F24' : '#B86F0A';
  const highlight = theme === 'dark' ? '#F3D28B' : '#D8972A';
  const stemStroke = theme === 'dark' ? '#1E2852' : '#FAF7F1';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="KalaSanskritiBazar emblem"
      className={`shrink-0 block ${className}`}
    >
      <defs>
        <linearGradient id={`ksb-sweep-${uid}`} x1="20" y1="62" x2="106" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={primary} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>

      {/* Ornate Serif K Vertical Stem */}
      <path
        d="M16 14H44V19C40.5 19.5 39 21 39 24.5V95.5C39 99 40.5 100.5 44 101V106H16V101C19.5 100.5 21 99 21 95.5V24.5C21 21 19.5 19.5 16 19V14Z"
        fill={primary}
      />

      {/* Lotus Vine inside Stem */}
      <path
        d="M30 95C29.5 76 31 58 30 39"
        stroke={highlight}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Lotus Bloom */}
      <path
        d="M30 22C27.2 26.5 27.2 31.8 30 35.5C32.8 31.8 32.8 26.5 30 22Z"
        fill={highlight}
      />
      <path
        d="M29 35C24.5 33 22 29.5 22.8 25.5C25.8 27 27.8 30 29 35Z"
        fill={highlight}
      />
      <path
        d="M31 35C35.5 33 38 29.5 37.2 25.5C34.2 27 32.2 30 31 35Z"
        fill={highlight}
      />
      {/* Vine Leaves */}
      <path d="M29 53C24 51 22.5 47 23.5 43.5C26.5 45.2 28.2 48.8 29 53Z" fill={highlight} />
      <path d="M31 61C36 59 37.5 55 36.5 51.5C33.5 53.2 31.8 56.8 31 61Z" fill={highlight} />
      <path d="M29 73C24 71 22.5 67 23.5 63.5C26.5 65.2 28.2 68.8 29 73Z" fill={highlight} />
      <path d="M31 82C35.8 80 37.2 76.2 36.3 73C33.4 74.6 31.8 77.9 31 82Z" fill={highlight} />

      {/* Sweeping Upper K Arm */}
      <path
        d="M36 62C46 47 59 27 77 16C80.5 14 84 14 86.5 15C74 17 61 36 41 64Z"
        fill={`url(#ksb-sweep-${uid})`}
      />

      {/* Sweeping Lower K Curve */}
      <path
        d="M37 62C54 71 67 98 88 100C96.5 100.8 104 97 110 89C102 103 91 109.5 78 108C58 105.5 49 78 36 69Z"
        fill={primary}
      />
      {/* Inner Gold Ribbon Accent */}
      <path
        d="M42 63C57 70 69 91 88 93.5C95 94.3 102 91.5 108 85C101 95.5 93 99.5 83 98C66 95.5 55 75 41 66Z"
        fill={highlight}
      />

      {/* Terracotta Craft Pot */}
      <ellipse cx="64" cy="54" rx="8.5" ry="2.6" fill={primary} />
      <path
        d="M57 56.5C53.2 60.5 52 65.5 53.5 71C55.2 76.5 59.4 79.5 64 79.5C68.6 79.5 72.8 76.5 74.5 71C76 65.5 74.8 60.5 71 56.5H57Z"
        fill={primary}
      />
      <path d="M54.5 62.5H73.5" stroke={highlight} strokeWidth="1.4" />
      <circle cx="59.5" cy="68.5" r="1.5" fill={highlight} />
      <circle cx="64" cy="68.5" r="1.5" fill={highlight} />
      <circle cx="68.5" cy="68.5" r="1.5" fill={highlight} />
      <path d="M56.5 73.5H71.5" stroke={highlight} strokeWidth="1.1" strokeOpacity="0.85" />

      {/* Spinning Craft Chakra Wheel */}
      <circle cx="91" cy="70" r="15.5" stroke={accent} strokeWidth="2.8" />
      <circle cx="91" cy="70" r="3" fill={accent} />
      <path
        d="M91 54.5V85.5M75.5 70H106.5M80 59L102 81M102 59L80 81M83 56.5L99 83.5M99 56.5L83 83.5"
        stroke={accent}
        strokeWidth="1.45"
        strokeLinecap="round"
      />

      {/* QR Traceability Squares */}
      <rect x="74" y="21" width="13" height="13" stroke={primary} strokeWidth="2.6" />
      <rect x="78.2" y="25.2" width="4.6" height="4.6" fill={primary} />

      <rect x="93" y="16" width="16" height="16" stroke={primary} strokeWidth="2.8" />
      <rect x="98" y="21" width="6" height="6" fill={primary} />

      <rect x="90" y="38" width="9" height="9" stroke={accent} strokeWidth="2.2" />
      <rect x="103" y="37" width="5" height="5" fill={accent} />
      <rect x="103" y="46" width="4.5" height="4.5" fill={primary} />
      <rect x="79" y="41" width="5.5" height="5.5" fill={accent} />

      {/* Crisp hairline separation between stem and pot */}
      <path d="M39 59L43 63" stroke={stemStroke} strokeWidth="0.6" strokeOpacity="0.4" />
    </svg>
  );
}

export function BrandLogo({
  variant = 'header',
  theme = 'dark',
  className = '',
}: BrandLogoProps) {
  const isDark = theme === 'dark';

  if (variant === 'mark') {
    return <BrandLogoMark size={36} theme={theme} className={className} />;
  }

  if (variant === 'footer') {
    return (
      <div className={`inline-flex items-center gap-3.5 ${className}`}>
        <BrandLogoMark size={58} theme={theme} />
        <div className="min-w-0">
          <p className="font-display text-2xl sm:text-[30px] font-bold leading-none tracking-[-0.015em]">
            <span className={isDark ? 'text-[#FAF7F1]' : 'text-[#5C180A]'}>KalaSanskriti</span>
            <span className={isDark ? 'text-[#E09F24]' : 'text-[#B86F0A]'}>Bazar</span>
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-px w-5 ${isDark ? 'bg-[#E09F24]/70' : 'bg-[#B86F0A]/70'}`}
            />
            <span
              className={`text-[10px] uppercase tracking-[0.16em] font-medium whitespace-nowrap ${
                isDark ? 'text-[#FAF7F1]/80' : 'text-[#5C180A]/85'
              }`}
            >
              Traceable Heritage · UP GI Clusters
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      <BrandLogoMark size={38} theme={theme} className="sm:w-11 sm:h-11" />
      <div className="min-w-0 leading-none">
        <p className="font-display text-[20px] sm:text-[25px] font-bold tracking-[-0.015em] truncate">
          <span className={isDark ? 'text-[#FAF7F1]' : 'text-[#5C180A]'}>KalaSanskriti</span>
          <span className={isDark ? 'text-[#E09F24]' : 'text-[#B86F0A]'}>Bazar</span>
        </p>
        <p
          className={`hidden sm:block mt-0.5 text-[10px] uppercase tracking-[0.14em] truncate ${
            isDark ? 'text-[#FAF7F1]/75' : 'text-[#635A50]'
          }`}
        >
          Traceable Heritage · 42 UP GI Clusters
        </p>
      </div>
    </div>
  );
}

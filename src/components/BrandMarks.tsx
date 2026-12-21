import { useId } from 'react';

interface EkasaMainLogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'hero';
  showTagline?: boolean;
  tone?: 'dark-bg' | 'light-bg';
}

const EKASA_SIZE_CLASS: Record<NonNullable<EkasaMainLogoProps['size']>, string> = {
  xs: 'h-6',
  sm: 'h-8',
  md: 'h-10',
  lg: 'h-12',
  hero: 'h-16',
};

/**
 * Official EKASA main brand wordmark in sculpted metallic gold serif lettering.
 */
export function EkasaMainLogo({
  className = '',
  size = 'md',
  showTagline = false,
  tone = 'light-bg',
}: EkasaMainLogoProps) {
  const uid = useId().replace(/:/g, '');
  const faceGradId = `ekGoldFace_${uid}`;
  const rimGradId = `ekGoldRim_${uid}`;
  const bevelId = `ekGoldBevel_${uid}`;

  return (
    <div className={`inline-flex flex-col items-start select-none ${className}`}>
      <svg
        viewBox="0 0 560 132"
        className={`${EKASA_SIZE_CLASS[size]} w-auto block`}
        role="img"
        aria-label="EKASA"
      >
        <defs>
          <linearGradient id={faceGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFDF5" />
            <stop offset="15%" stopColor="#FFF5C4" />
            <stop offset="34%" stopColor="#F4CA51" />
            <stop offset="52%" stopColor="#C8871B" />
            <stop offset="68%" stopColor="#FFF1B0" />
            <stop offset="85%" stopColor="#BC7715" />
            <stop offset="100%" stopColor="#5D3205" />
          </linearGradient>
          <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF7D6" />
            <stop offset="30%" stopColor="#B87616" />
            <stop offset="55%" stopColor="#3D1F03" />
            <stop offset="82%" stopColor="#E4AD3A" />
            <stop offset="100%" stopColor="#6D3D08" />
          </linearGradient>
          <filter id={bevelId} x="-4%" y="-8%" width="108%" height="122%">
            <feDropShadow
              dx="0"
              dy="2"
              stdDeviation="1.3"
              floodColor="#2E1602"
              floodOpacity={tone === 'dark-bg' ? 0.72 : 0.45}
            />
          </filter>
        </defs>

        <text
          x="280"
          y="108"
          textAnchor="middle"
          fontFamily="'Cinzel', 'Playfair Display', 'Times New Roman', Georgia, serif"
          fontSize="118"
          fontWeight="700"
          letterSpacing="10"
          fill="#351B03"
          stroke="#251202"
          strokeWidth="5"
          strokeLinejoin="round"
          transform="translate(0, 2.2)"
        >
          EKASA
        </text>
        <text
          x="280"
          y="108"
          textAnchor="middle"
          fontFamily="'Cinzel', 'Playfair Display', 'Times New Roman', Georgia, serif"
          fontSize="118"
          fontWeight="700"
          letterSpacing="10"
          fill={`url(#${faceGradId})`}
          stroke={`url(#${rimGradId})`}
          strokeWidth="2.3"
          strokeLinejoin="round"
          filter={`url(#${bevelId})`}
        >
          EKASA
        </text>
        <text
          x="280"
          y="107"
          textAnchor="middle"
          fontFamily="'Cinzel', 'Playfair Display', 'Times New Roman', Georgia, serif"
          fontSize="118"
          fontWeight="700"
          letterSpacing="10"
          fill="none"
          stroke="#FFFDF0"
          strokeOpacity="0.48"
          strokeWidth="0.9"
        >
          EKASA
        </text>
      </svg>

      {showTagline && (
        <span
          className={`mt-0.5 text-[8.5px] font-semibold uppercase tracking-[0.2em] leading-none ${
            tone === 'dark-bg' ? 'text-[#E8D29B]' : 'text-[#5F6368]'
          }`}
        >
          Emotional · Knowledge · Aptitude · Strength · Awareness
        </span>
      )}
    </div>
  );
}

interface ApwCompanyLogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const APW_SIZE_CLASS: Record<NonNullable<ApwCompanyLogoProps['size']>, string> = {
  xs: 'h-5',
  sm: 'h-6',
  md: 'h-8',
  lg: 'h-11',
};

/**
 * Official Arch Point Wellness Pvt. Ltd. (APW) logo with exact blue/gold/orange arch & dot.
 */
export function ApwCompanyLogo({ className = '', size = 'sm' }: ApwCompanyLogoProps) {
  return (
    <svg
      viewBox="0 0 920 310"
      className={`${APW_SIZE_CLASS[size]} w-auto block shrink-0 ${className}`}
      role="img"
      aria-label="Arch Point Wellness Pvt. Ltd."
    >
      <path d="M 8 242 C 13 214 21 188 31 168 L 58 168 C 46 190 38 216 33 242 Z" fill="#030764" />
      <path d="M 46 242 C 53 214 64 188 78 168 L 154 168 C 136 190 125 216 119 242 Z" fill="#EE7812" />
      <path
        d="M 42 150 C 122 36 286 -8 450 18 C 530 31 592 60 634 90 L 626 98 C 584 68 524 41 446 29 C 292 5 138 48 66 150 Z"
        fill="#0A4B94"
      />
      <path
        d="M 642 96 C 655 106 666 117 675 127 L 671 129 C 660 119 648 109 635 101 Z"
        fill="#0A4B94"
      />
      <path
        d="M 89 150 C 166 56 312 18 458 42 C 532 54 589 79 627 104 L 619 113 C 581 89 523 68 446 60 C 316 46 212 85 168 150 Z"
        fill="#F8BE00"
      />
      <path
        d="M 635 110 C 649 119 660 127 668 133 L 664 134 C 654 128 642 121 628 115 Z"
        fill="#F8BE00"
      />
      <circle cx="696" cy="145" r="14" fill="#EE7812" />
      <text
        x="194"
        y="243"
        fontFamily="'Arial Black', 'Inter', 'Helvetica Neue', Arial, sans-serif"
        fontSize="88"
        fontWeight="900"
        letterSpacing="2.5"
        fill="#23376B"
      >
        ARCH POINT
      </text>
      <g transform="translate(884, 152)">
        <circle cx="0" cy="0" r="26" fill="none" stroke="#23376B" strokeWidth="3.6" />
        <text
          x="0"
          y="10"
          textAnchor="middle"
          fontFamily="'Inter', Arial, sans-serif"
          fontSize="31"
          fontWeight="600"
          fill="#23376B"
        >
          R
        </text>
      </g>
      <text
        x="196"
        y="302"
        fontFamily="'Times New Roman', 'Playfair Display', Georgia, serif"
        fontSize="55"
        fontWeight="500"
        letterSpacing="4.2"
        fill="#23376B"
      >
        WELLNESS PVT. LTD.
      </text>
    </svg>
  );
}

interface PoweredByApwProps {
  variant?: 'light' | 'dark' | 'inline' | 'report';
  className?: string;
}

/**
 * Clean "Powered by [APW Logo]" lockup for app sidebars, login screens, client portals, and A4 reports.
 */
export function PoweredByApw({ variant = 'light', className = '' }: PoweredByApwProps) {
  if (variant === 'dark') {
    return (
      <div className={`inline-flex items-center gap-2 ${className}`}>
        <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-slate-300 shrink-0">
          Powered by
        </span>
        <span className="inline-flex items-center px-2 py-1 rounded bg-white shadow-xs">
          <ApwCompanyLogo size="xs" />
        </span>
      </div>
    );
  }

  if (variant === 'report') {
    return (
      <div className={`inline-flex items-center gap-2 ${className}`}>
        <span className="text-[9.5px] font-sans font-semibold uppercase tracking-[0.14em] text-[#6B5A4D] shrink-0">
          Powered by
        </span>
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-white/95 border border-[#E6D6B4]">
          <ApwCompanyLogo size="xs" />
        </span>
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <div className={`inline-flex items-center gap-1.5 ${className}`}>
        <span className="text-[10px] font-medium text-[#5F6368] shrink-0">Powered by</span>
        <ApwCompanyLogo size="xs" />
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 ${className}`}
    >
      <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#5F6368] shrink-0">
        Powered by
      </span>
      <ApwCompanyLogo size="xs" />
    </div>
  );
}

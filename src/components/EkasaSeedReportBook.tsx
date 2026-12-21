import type { ReactNode } from 'react';
import { Upload } from 'lucide-react';
import {
  BIRD_ARCHETYPE_PROFILES,
  DEFAULT_REPORT_BRAND_CONFIG,
  type AssessmentMediaId,
  type AssessmentMediaRecord,
  type BirdType,
  type ClientAssessment,
  type LockedReportDocument,
  type ReportBrandConfig,
} from '../types/ekasa';
import eagleBirdImg from '../assets/images/bird_eagle_emblem_1797682543064.jpg';
import peacockBirdImg from '../assets/images/bird_peacock_emblem_1797682544470.jpg';
import doveBirdImg from '../assets/images/bird_dove_emblem_1797682546362.jpg';
import owlBirdImg from '../assets/images/bird_owl_emblem_1797682547550.jpg';
import { EkasaMainLogo, PoweredByApw } from './BrandMarks';

export const EKASA_BIRD_ARTWORK: Record<BirdType, string> = {
  Eagle: eagleBirdImg,
  Peacock: peacockBirdImg,
  Dove: doveBirdImg,
  Owl: owlBirdImg,
};

export interface ReportPageNavItem {
  anchorId: string;
  shortLabel: string;
  pageNumber: number;
}

export function getEkasaReportOutline(includeBrandPages: boolean): ReportPageNavItem[] {
  const items: ReportPageNavItem[] = [];
  let p = 0;
  if (includeBrandPages) {
    items.push({ anchorId: 'report-page-cover', shortLabel: 'Cover', pageNumber: ++p });
    items.push({ anchorId: 'report-page-welcome', shortLabel: 'Welcome', pageNumber: ++p });
  }
  items.push({ anchorId: 'report-page-01', shortLabel: '01 Identity', pageNumber: ++p });
  items.push({ anchorId: 'report-page-02', shortLabel: '02 Four-Bird', pageNumber: ++p });
  items.push({ anchorId: 'report-page-03', shortLabel: '03 Brain & VAK', pageNumber: ++p });
  items.push({ anchorId: 'report-page-04', shortLabel: '04 Leadership & IACEQ', pageNumber: ++p });
  items.push({ anchorId: 'report-page-05', shortLabel: '05 Careers & Skills', pageNumber: ++p });
  items.push({ anchorId: 'report-page-06', shortLabel: '06 Evidence & Models', pageNumber: ++p });
  items.push({ anchorId: 'report-page-07', shortLabel: '07 Astrology & Numerology', pageNumber: ++p });
  items.push({ anchorId: 'report-page-08', shortLabel: '08 Dasha Roadmap', pageNumber: ++p });
  items.push({ anchorId: 'report-page-09', shortLabel: '09 Action & Sign-Off', pageNumber: ++p });
  return items;
}

interface EkasaSeedReportBookProps {
  assessment: Pick<
    ClientAssessment,
    | 'id'
    | 'clientCode'
    | 'clientName'
    | 'gender'
    | 'birthDate'
    | 'birthTime'
    | 'birthPlace'
    | 'reportGeneratedAt'
    | 'counsellingNotes'
    | 'reportNotes'
  >;
  report: LockedReportDocument;
  mediaMap: Partial<Record<AssessmentMediaId, AssessmentMediaRecord>>;
  includeBrandPages: boolean;
  showAllTenCareers?: boolean;
  showSkillLedger?: boolean;
  brandConfig?: ReportBrandConfig;
  onQuickUploadMedia?: (mediaId: 'face' | 'handwriting', file: File) => Promise<void>;
}

const BIRD_ORDER: BirdType[] = ['Eagle', 'Peacock', 'Dove', 'Owl'];

const BIRD_BAR_COLORS: Record<BirdType, string> = {
  Eagle: '#800F19',
  Peacock: '#C9A34E',
  Dove: '#0F6B4E',
  Owl: '#3B282C',
};

function formatOrdinalDate(dateInput?: string): string {
  if (!dateInput) return '—';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
    ? new Date(`${dateInput}T00:00:00`)
    : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return dateInput;
  const day = d.getDate();
  const suffix =
    day % 10 === 1 && day !== 11
      ? 'st'
      : day % 10 === 2 && day !== 12
        ? 'nd'
        : day % 10 === 3 && day !== 13
          ? 'rd'
          : 'th';
  const month = d.toLocaleString('en-US', { month: 'long' });
  return `${String(day).padStart(2, '0')}${suffix} ${month}, ${d.getFullYear()}`;
}

function GoldCornerOrnament({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 110 110"
      className={`w-16 h-16 pointer-events-none select-none ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 102V26C8 14 14 8 26 8H102"
        stroke="#C9A34E"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M15 86V30C15 20 20 15 30 15H86"
        stroke="#DFC076"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      <path
        d="M12 36C18 30 27 30 31 23C35 16 43 12 50 14C43 20 40 28 32 33C24 37 21 45 16 52C12 46 10 40 12 36Z"
        fill="#C9A34E"
        fillOpacity="0.22"
        stroke="#9E7828"
        strokeWidth="1.1"
      />
      <circle cx="102" cy="8" r="2.4" fill="#C9A34E" />
      <circle cx="8" cy="102" r="2.4" fill="#C9A34E" />
    </svg>
  );
}

function SectionHeading({
  kicker,
  title,
  metaRight,
}: {
  kicker: string;
  title: string;
  metaRight?: string;
}) {
  return (
    <div className="border-b border-[#D8C39A] pb-2.5 mb-3.5 flex items-end justify-between gap-4">
      <div>
        <div className="text-[10px] font-sans font-bold uppercase tracking-[0.18em] text-[#8E6A1E]">
          {kicker}
        </div>
        <h2 className="text-[22px] font-bold text-[#800F19] ekasa-book-serif leading-tight mt-0.5">
          {title}
        </h2>
      </div>
      {metaRight && (
        <div className="text-right text-[11px] font-sans font-semibold text-[#570A12] shrink-0">
          {metaRight}
        </div>
      )}
    </div>
  );
}

function EkasaParchmentPage({
  anchorId,
  pageNumber,
  totalPages,
  footerLabel,
  children,
}: {
  anchorId: string;
  pageNumber: number;
  totalPages: number;
  footerLabel: string;
  children: ReactNode;
}) {
  return (
    <section
      id={anchorId}
      className="ekasa-page ekasa-book-serif flex flex-col justify-between px-10 py-8 scroll-mt-4"
    >
      <GoldCornerOrnament className="absolute top-2 left-2" />
      <GoldCornerOrnament className="absolute top-2 right-2 -scale-x-100" />
      <GoldCornerOrnament className="absolute bottom-2 left-2 -scale-y-100" />
      <GoldCornerOrnament className="absolute bottom-2 right-2 -scale-x-100 -scale-y-100" />

      <div className="relative z-10 flex-1 flex flex-col">{children}</div>

      <div className="relative z-10 pt-2.5 mt-2 border-t border-[#E1D1B0] flex items-center justify-between gap-3 text-[10px] font-sans text-[#6B5A4D]">
        <div className="flex items-center gap-2.5 min-w-0">
          <PoweredByApw variant="inline" className="shrink-0" />
          <span className="text-[#C9A34E]" aria-hidden="true">·</span>
          <span className="truncate">{footerLabel}</span>
        </div>
        <span className="font-mono font-semibold text-[#800F19] tabular-nums shrink-0">
          Page {pageNumber} / {totalPages}
        </span>
      </div>
    </section>
  );
}

function SplitBrainGraphic({ leftPct, rightPct }: { leftPct: number; rightPct: number }) {
  return (
    <div className="relative flex items-center justify-center my-1.5">
      <div className="w-20 h-20 rounded-full bg-[#FBF1F2] border-2 border-[#800F19] flex flex-col items-center justify-center -mr-3 z-10 shadow-xs">
        <span className="text-base font-bold text-[#800F19] font-mono tabular-nums">{leftPct}%</span>
        <span className="text-[8.5px] font-sans font-bold uppercase tracking-wider text-[#570A12]">
          Left Brain
        </span>
      </div>

      <svg viewBox="0 0 220 220" className="w-40 h-40 z-20" aria-label="Left and right brain hemisphere split">
        <path
          d="M107 24 C74 22 46 44 42 75 C32 88 31 112 40 128 C34 148 44 176 68 188 C82 195 98 194 107 186 Z"
          fill="#F5DDE0"
          stroke="#800F19"
          strokeWidth="2.4"
        />
        <path
          d="M98 44 C78 46 66 58 64 74 M98 72 C76 74 58 86 56 104 M98 106 C74 108 58 122 58 140 M98 144 C78 146 66 160 72 174"
          fill="none"
          stroke="#800F19"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M113 24 C146 22 174 44 178 75 C188 88 189 112 180 128 C186 148 176 176 152 188 C138 195 122 194 113 186 Z"
          fill="url(#rightBrainGoldGrad)"
          stroke="#9E7828"
          strokeWidth="2.4"
        />
        <defs>
          <linearGradient id="rightBrainGoldGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F9E5A3" />
            <stop offset="100%" stopColor="#DEC06B" />
          </linearGradient>
        </defs>
        <path
          d="M122 44 C142 46 154 58 156 74 M122 72 C144 74 162 86 164 104 M122 106 C146 108 162 122 162 140 M122 144 C142 146 154 160 148 174"
          fill="none"
          stroke="#8E6A1E"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      <div className="w-20 h-20 rounded-full bg-[#FCF6E7] border-2 border-[#C9A34E] flex flex-col items-center justify-center -ml-3 z-10 shadow-xs">
        <span className="text-base font-bold text-[#8E6A1E] font-mono tabular-nums">{rightPct}%</span>
        <span className="text-[8.5px] font-sans font-bold uppercase tracking-wider text-[#5B4D3E]">
          Right Brain
        </span>
      </div>
    </div>
  );
}

function VakDonutChart({
  visual,
  auditory,
  kinesthetic,
}: {
  visual: number;
  auditory: number;
  kinesthetic: number;
}) {
  const r = 46;
  const circ = 2 * Math.PI * r;
  const vLen = (visual / 100) * circ;
  const aLen = (auditory / 100) * circ;
  const kLen = (kinesthetic / 100) * circ;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 130 130" className="w-26 h-26 shrink-0">
        <circle cx="65" cy="65" r={r} fill="none" stroke="#EFE6D5" strokeWidth="18" />
        <circle
          cx="65"
          cy="65"
          r={r}
          fill="none"
          stroke="#800F19"
          strokeWidth="18"
          strokeDasharray={`${vLen} ${circ}`}
          transform="rotate(-90 65 65)"
        />
        <circle
          cx="65"
          cy="65"
          r={r}
          fill="none"
          stroke="#0F6B4E"
          strokeWidth="18"
          strokeDasharray={`${aLen} ${circ}`}
          strokeDashoffset={-vLen}
          transform="rotate(-90 65 65)"
        />
        <circle
          cx="65"
          cy="65"
          r={r}
          fill="none"
          stroke="#C9A34E"
          strokeWidth="18"
          strokeDasharray={`${kLen} ${circ}`}
          strokeDashoffset={-(vLen + aLen)}
          transform="rotate(-90 65 65)"
        />
        <text
          x="65"
          y="62"
          textAnchor="middle"
          className="text-[11px] font-sans font-bold fill-[#292323]"
        >
          VAK
        </text>
        <text
          x="65"
          y="76"
          textAnchor="middle"
          className="text-[9px] font-mono fill-[#6B5A4D]"
        >
          100%
        </text>
      </svg>
      <div className="space-y-2 flex-1 font-sans text-xs">
        {[
          { label: 'Visual', pct: visual, color: '#800F19' },
          { label: 'Auditory', pct: auditory, color: '#0F6B4E' },
          { label: 'Kinesthetic', pct: kinesthetic, color: '#C9A34E' },
        ].map((item) => (
          <div key={item.label} className="space-y-0.5">
            <div className="flex justify-between items-center">
              <span className="font-semibold text-[#292323]">{item.label}</span>
              <span className="font-mono font-bold text-[#292323] tabular-nums">{item.pct}%</span>
            </div>
            <div className="h-1.5 bg-[#EFE6D5] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{ width: `${item.pct}%`, backgroundColor: item.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EkasaSeedReportBook({
  assessment,
  report,
  mediaMap,
  includeBrandPages,
  showAllTenCareers = true,
  showSkillLedger = true,
  brandConfig,
  onQuickUploadMedia,
}: EkasaSeedReportBookProps) {
  const brand = { ...DEFAULT_REPORT_BRAND_CONFIG, ...(brandConfig || {}) };
  const { coreData, phrasing } = report;
  const firstName = (assessment.clientName || 'Client').trim().split(/\s+/)[0] || 'Client';
  const innerProfile = BIRD_ARCHETYPE_PROFILES[coreData.innerBird];
  const outerProfile = BIRD_ARCHETYPE_PROFILES[coreData.outerBird];
  const primaryBirdImage = EKASA_BIRD_ARTWORK[coreData.innerBird];
  const secondaryBirdImage = EKASA_BIRD_ARTWORK[coreData.outerBird];

  const clientPortraitUrl = mediaMap.face?.dataUrl || '';
  const handwritingImageUrl = mediaMap.handwriting?.dataUrl || '';

  const birdDist: Record<BirdType, number> = coreData.birdDistribution || {
    Eagle: coreData.innerBird === 'Eagle' ? 42 : coreData.outerBird === 'Eagle' ? 28 : 15,
    Peacock: coreData.innerBird === 'Peacock' ? 42 : coreData.outerBird === 'Peacock' ? 28 : 15,
    Dove: coreData.innerBird === 'Dove' ? 42 : coreData.outerBird === 'Dove' ? 28 : 15,
    Owl: coreData.innerBird === 'Owl' ? 42 : coreData.outerBird === 'Owl' ? 28 : 15,
  };

  const brainDominance = coreData.brainDominance || {
    leftBrainPct: 52,
    rightBrainPct: 48,
    dominantSide: 'Whole-Brain Balanced' as const,
    leftBrainStrengths: ['Analytical sequencing', 'Structured planning', 'Logical verification'],
    rightBrainStrengths: ['Pattern synthesis', 'Creative visualization', 'Intuitive empathy'],
    summary: 'Balanced bilateral processing supporting structured execution and adaptive insight.',
  };

  const learningProfile = coreData.learningProfile || {
    cognitivePct: 28,
    affectivePct: 24,
    reflectivePct: 25,
    integrativePct: 23,
    primaryStyle: 'Cognitive Learner' as const,
    secondaryStyle: 'Reflective Learner' as const,
    summary: 'Absorbs new mastery best through clear concepts combined with structured reflection.',
  };

  const knowledgeAcquiring = coreData.knowledgeAcquiring || {
    visualPct: 42,
    auditoryPct: 26,
    kinestheticPct: 32,
    primaryChannel: 'Visual' as const,
    secondaryChannel: 'Kinesthetic' as const,
    recommendations: [
      'Use visual mind-maps, structured diagrams, and color-coded summaries.',
      'Reinforce concepts through hands-on practice and real case application.',
    ],
  };

  const leadershipPairs = coreData.leadershipPairs || {
    relationshipPct: Math.round(
      (coreData.leadership.relationshipOriented /
        Math.max(1, coreData.leadership.relationshipOriented + coreData.leadership.taskOriented)) *
        100
    ),
    taskPct: Math.round(
      (coreData.leadership.taskOriented /
        Math.max(1, coreData.leadership.relationshipOriented + coreData.leadership.taskOriented)) *
        100
    ),
    objectDrivenPct: Math.round(
      (coreData.leadership.objectDriven /
        Math.max(1, coreData.leadership.objectDriven + coreData.leadership.conceptDriven)) *
        100
    ),
    conceptDrivenPct: Math.round(
      (coreData.leadership.conceptDriven /
        Math.max(1, coreData.leadership.objectDriven + coreData.leadership.conceptDriven)) *
        100
    ),
    peopleVsTaskLabel: 'Balanced People & Execution Focus',
    objectVsConceptLabel: 'Balanced Systems & Strategy Focus',
  };

  const iaceqItems = [
    {
      code: 'IQ',
      title: 'Intelligence Quotient',
      score: coreData.iaceq.iq,
      color: '#570A12',
      desc: phrasing.iaceqExplanations.iq,
    },
    {
      code: 'AQ',
      title: 'Adversity Quotient',
      score: coreData.iaceq.aq,
      color: '#800F19',
      desc: phrasing.iaceqExplanations.aq,
    },
    {
      code: 'CQ',
      title: 'Creativity Quotient',
      score: coreData.iaceq.cq,
      color: '#C9A34E',
      desc: phrasing.iaceqExplanations.cq,
    },
    {
      code: 'EQ',
      title: 'Emotional Quotient',
      score: coreData.iaceq.eq,
      color: '#0F6B4E',
      desc: phrasing.iaceqExplanations.eq,
    },
  ];
  const topQuotient = [...iaceqItems].sort((a, b) => b.score - a.score)[0];

  const assessmentDateLabel = formatOrdinalDate(
    assessment.reportGeneratedAt || coreData.calculatedAtIso
  );
  const dobLabel = formatOrdinalDate(assessment.birthDate);
  const currentYear = new Date().getFullYear();
  const activeDasha =
    coreData.dashaTimeline.find((d) => currentYear >= d.startYear && currentYear <= d.endYear) ||
    coreData.dashaTimeline[0];

  const skillOutputs = coreData.skillModelOutputs || [];
  const frontBrandCount = includeBrandPages ? 2 : 0;
  const totalPages = frontBrandCount + 9;
  let pNum = frontBrandCount;
  const nextPage = () => {
    pNum += 1;
    return pNum;
  };

  const footerText = brand.footerContact || `${brand.companyName} · EKASA Global`;

  return (
    <div className="print-sheet space-y-6 print:space-y-0">
      {/* ===================================================================== */}
      {/* FRONT BRAND PAGES (Zero-Duplication Royal Cover + Personalized Welcome) */}
      {/* ===================================================================== */}
      {includeBrandPages && (
        <>
          <section
            id="report-page-cover"
            className="ekasa-page p-0 bg-[#570A12] scroll-mt-4"
          >
            <img
              src="/assets/ekasa-seed/page-01.jpg"
              alt="EKASA SEED Official Cover"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover block"
            />
            <div className="absolute top-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
              {brand.logoDataUrl ? (
                <div className="bg-white/95 px-4 py-2 rounded-md shadow-md border border-[#C9A34E]">
                  <img
                    src={brand.logoDataUrl}
                    alt={brand.companyName}
                    className="h-10 max-w-[180px] object-contain"
                  />
                </div>
              ) : (
                <div
                  className="px-6 py-2.5 rounded-md border border-[#C9A34E]/80 shadow-lg flex flex-col items-center"
                  style={{
                    background: 'radial-gradient(ellipse at center, rgba(128,15,25,0.92) 0%, rgba(65,7,14,0.96) 100%)',
                  }}
                >
                  <EkasaMainLogo size="lg" tone="dark-bg" />
                </div>
              )}
            </div>
            <div
              className="absolute left-[9%] right-[9%] bottom-[4%] py-4 px-6 text-center rounded-sm border border-[#C9A34E]/65"
              style={{
                background: 'radial-gradient(ellipse at center, #800F19 0%, #570A12 100%)',
              }}
            >
              <div className="ekasa-book-display text-[22px] font-bold tracking-[0.12em] text-[#F4CD4A] uppercase leading-tight">
                {brand.reportSubtitle || 'EKASA SEED REPORT'}
              </div>
              <div className="mt-1.5 ekasa-book-display text-[19px] font-semibold tracking-[0.1em] text-[#FFF8E9] uppercase">
                {assessment.clientName}
              </div>
              <div className="mt-1 flex items-center justify-center gap-2.5 text-[11px] font-mono tracking-[0.12em] text-[#E6C57A]/95 uppercase">
                <span>{assessment.clientCode}</span>
                <span>·</span>
                <span>{coreData.birdCombinationLabel}</span>
                <span>·</span>
                <span>{assessmentDateLabel}</span>
              </div>
              <div className="mt-2.5 flex justify-center">
                <PoweredByApw variant="dark" />
              </div>
            </div>
          </section>

          <EkasaParchmentPage
            anchorId="report-page-welcome"
            pageNumber={2}
            totalPages={totalPages}
            footerLabel={footerText}
          >
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div className="text-center border-b border-[#D8C39A] pb-4 flex flex-col items-center">
                {brand.logoDataUrl ? (
                  <img
                    src={brand.logoDataUrl}
                    alt={brand.companyName}
                    className="h-11 mx-auto mb-2 object-contain"
                  />
                ) : (
                  <EkasaMainLogo size="md" tone="light-bg" className="items-center mb-1.5" />
                )}
                <PoweredByApw variant="report" className="mb-2" />
                <h2 className="text-[24px] font-bold text-[#800F19] ekasa-book-serif mt-0.5">
                  Dear {firstName}, Welcome to Your EKASA Blueprint
                </h2>
                <p className="text-[12.5px] font-sans text-[#5B493C] mt-1">{brand.tagline}</p>
              </div>

              <div className="bg-[#FCF6E7] border border-[#DFC99B] rounded-lg p-5 space-y-2.5">
                <div className="text-[10.5px] font-sans font-bold uppercase tracking-widest text-[#800F19]">
                  Message from Leadership
                </div>
                <p className="text-[13px] leading-[1.7] text-[#292323] whitespace-pre-line">
                  {brand.founderMessage}
                </p>
                <div className="pt-1 text-[12px] font-sans font-semibold text-[#800F19]">
                  — {brand.founderName}{' '}
                  <span className="font-normal text-[#6B5A4D]">({brand.founderTitle})</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10.5px] font-sans font-bold uppercase tracking-widest text-[#8E6A1E]">
                  Multi-Modal Quantitative Methodology
                </div>
                <p className="text-[12.5px] leading-[1.65] text-[#292323]">
                  {brand.aboutParagraph}
                </p>
              </div>

              {brand.testimonials.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10.5px] font-sans font-bold uppercase tracking-widest text-[#8E6A1E]">
                    Client Voices
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {brand.testimonials.slice(0, 3).map((t, idx) => (
                      <div
                        key={idx}
                        className="bg-white/90 border border-[#E2D3B5] rounded-md p-3 flex flex-col justify-between gap-2"
                      >
                        <p className="text-[11px] leading-relaxed text-[#292323] italic">
                          &ldquo;{t.quote}&rdquo;
                        </p>
                        <div className="font-sans">
                          <div className="text-[11px] font-bold text-[#800F19]">{t.author}</div>
                          <div className="text-[10px] text-[#6B5A4D]">{t.role}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </EkasaParchmentPage>
        </>
      )}

      {/* ===================================================================== */}
      {/* 01: CLIENT IDENTITY & EXECUTIVE QUANTITATIVE SCORECARD                */}
      {/* ===================================================================== */}
      <EkasaParchmentPage
        anchorId="report-page-01"
        pageNumber={nextPage()}
        totalPages={totalPages}
        footerLabel={footerText}
      >
        <div className="flex-1 flex flex-col justify-between gap-3">
          <SectionHeading
            kicker="01 · Personal Profile & Executive Summary"
            title="Client Identity & At-a-Glance Scorecard"
            metaRight={assessment.clientCode}
          />

          {/* 3-Column Identity Row: Primary Bird (Left) · Client Info (Center) · Verified Portrait (Right) */}
          <div className="grid grid-cols-12 items-center gap-3">
            <div className="col-span-4 flex flex-col items-center">
              <div className="w-[158px] h-[158px] rounded-full p-1.5 border-[3px] border-[#C9A34E] bg-[#FFF8E9] shadow-xs">
                <div className="w-full h-full rounded-full border border-[#DFC076] overflow-hidden bg-[#FFF8E9]">
                  <img
                    src={primaryBirdImage}
                    alt={coreData.innerBird}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="mt-1.5 text-center font-sans">
                <div className="text-[12px] font-bold text-[#800F19] uppercase tracking-wider">
                  {innerProfile.displayName}
                </div>
                <div className="text-[10px] text-[#5B493C]">{innerProfile.discRole}</div>
              </div>
            </div>

            <div className="col-span-4 text-center space-y-1.5 px-1">
              <div className="text-[19px] font-bold uppercase tracking-wide text-[#292323] leading-snug">
                {assessment.clientName}
              </div>
              <div className="text-[11.5px] font-sans text-[#5B493C] capitalize">
                {assessment.gender} · ID {assessment.clientCode}
              </div>
              <div className="text-[12.5px] font-sans text-[#292323]">DOB: {dobLabel}</div>
              <div className="text-[12px] font-sans text-[#292323]">
                {assessment.birthTime} · {assessment.birthPlace}
              </div>
              <div className="text-[10.5px] font-sans text-[#6B5A4D]">
                Assessed: {assessmentDateLabel}
              </div>
              <div className="pt-1">
                <span className="inline-block px-3 py-1 rounded bg-[#800F19] text-[#FFF8E9] font-sans text-[10.5px] font-bold tracking-wider uppercase border border-[#C9A34E]/60">
                  {coreData.birdCombinationLabel}
                </span>
              </div>
            </div>

            <div className="col-span-4 flex flex-col items-center">
              <div className="w-[158px] h-[158px] rounded-full p-1.5 border-[3px] border-[#C9A34E] bg-[#FFF8E9] shadow-xs relative group">
                <div className="w-full h-full rounded-full border border-[#DFC076] overflow-hidden bg-[#F5EBD8] flex items-center justify-center">
                  {clientPortraitUrl ? (
                    <img
                      src={clientPortraitUrl}
                      alt={assessment.clientName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center px-3">
                      <div className="w-14 h-14 mx-auto rounded-full bg-[#800F19]/10 text-[#800F19] flex items-center justify-center text-xl font-bold ekasa-book-display">
                        {assessment.clientName
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0]?.toUpperCase() || '')
                          .join('')}
                      </div>
                      <p className="mt-1.5 text-[10px] font-sans text-[#6B5A4D]">Client Portrait</p>
                    </div>
                  )}
                </div>
                {onQuickUploadMedia && (
                  <label className="no-print absolute inset-0 rounded-full bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center cursor-pointer text-white text-[11px] font-sans font-medium">
                    <Upload className="w-4 h-4 mb-1" />
                    <span>{clientPortraitUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void onQuickUploadMedia('face', f);
                      }}
                    />
                  </label>
                )}
              </div>
              <div className="mt-1.5 text-center text-[10px] font-sans text-[#5B493C]">
                Verified Client Portrait
              </div>
            </div>
          </div>

          {/* Executive 4-KPI Quantitative Strip */}
          <div className="grid grid-cols-2 gap-3 font-sans">
            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Brain Dominance Split
              </div>
              <div className="mt-1 text-[16px] font-bold text-[#800F19] font-mono tabular-nums">
                {brainDominance.leftBrainPct}% Left / {brainDominance.rightBrainPct}% Right
              </div>
              <div className="text-[11px] text-[#5B493C] mt-0.5">{brainDominance.dominantSide}</div>
            </div>

            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Primary Learning &amp; VAK Channel
              </div>
              <div className="mt-1 text-[16px] font-bold text-[#0F6B4E]">
                {knowledgeAcquiring.primaryChannel} (
                {knowledgeAcquiring.primaryChannel === 'Visual'
                  ? knowledgeAcquiring.visualPct
                  : knowledgeAcquiring.primaryChannel === 'Auditory'
                    ? knowledgeAcquiring.auditoryPct
                    : knowledgeAcquiring.kinestheticPct}
                %)
              </div>
              <div className="text-[11px] text-[#5B493C] mt-0.5">{learningProfile.primaryStyle}</div>
            </div>

            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Leadership Balance
              </div>
              <div className="mt-1 text-[15px] font-bold text-[#800F19] font-mono tabular-nums">
                {leadershipPairs.relationshipPct}% People · {leadershipPairs.taskPct}% Task
              </div>
              <div className="text-[11px] text-[#5B493C] mt-0.5">
                {leadershipPairs.objectDrivenPct}% Object · {leadershipPairs.conceptDrivenPct}% Concept
              </div>
            </div>

            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Lead Quotient &amp; Vedic Core
              </div>
              <div className="mt-1 text-[15px] font-bold text-[#292323] font-mono tabular-nums">
                {topQuotient.code} {topQuotient.score}/100 · {coreData.astrologySummary.moonSign} Moon
              </div>
              <div className="text-[11px] text-[#5B493C] mt-0.5">
                Life Path #{coreData.numerology.lifePathNumber} · {coreData.astrologySummary.nakshatra}
              </div>
            </div>
          </div>

          {/* Executive Synthesis & Verification Block */}
          <div className="bg-[#FCF6E7] border border-[#DEC99F] rounded-lg p-4 space-y-2 font-sans">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#800F19]">
              Executive Profile Synthesis
            </div>
            <p className="text-[12px] text-[#292323] leading-relaxed">
              <strong>{assessment.clientName}</strong> presents a{' '}
              <strong>{coreData.birdCombinationLabel}</strong> temperament ({innerProfile.discRole} inner core supported by {outerProfile.discRole} outer expression), anchored in{' '}
              <strong>{brainDominance.dominantSide.toLowerCase()}</strong> cognition and{' '}
              <strong>{knowledgeAcquiring.primaryChannel}</strong> knowledge acquisition. Top career alignment peaks in{' '}
              <strong>{coreData.careerDomains[0]?.domain || 'strategic advisory'}</strong> ({coreData.careerDomains[0]?.alignmentScore ?? 90}% fit) alongside active{' '}
              <strong>{activeDasha ? `${activeDasha.planet} Mahadasha` : 'growth phase'}</strong>.
            </p>
            <div className="pt-2 border-t border-[#E6D6B4] flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#5B493C]">
              <span>
                Compiled from <strong>{skillOutputs.length || 6} verified models</strong> · Confidential Advisory Document
              </span>
              <span className="font-mono text-[#800F19]">SHA {report.integrityHash.slice(0, 16)}</span>
            </div>
          </div>
        </div>
      </EkasaParchmentPage>

      {/* ===================================================================== */}
      {/* 02: FOUR-BIRD PERSONALITY MATRIX (DISC / DOPE)                        */}
      {/* ===================================================================== */}
      <EkasaParchmentPage
        anchorId="report-page-02"
        pageNumber={nextPage()}
        totalPages={totalPages}
        footerLabel={footerText}
      >
        <div className="flex-1 flex flex-col justify-between gap-3">
          <SectionHeading
            kicker="02 · Temperament Architecture"
            title={`Four-Bird Personality Matrix — ${innerProfile.displayName}`}
            metaRight={assessment.clientName}
          />

          {/* Compact Inner/Outer Archetype Pair + Full 100% Four-Bird Bars */}
          <div className="grid grid-cols-12 gap-4 items-stretch">
            <div className="col-span-5 bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 flex flex-col justify-between font-sans">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Inner Core vs Outer Expression
              </div>
              <div className="flex items-center justify-around gap-2 my-2">
                <div className="text-center">
                  <div className="w-22 h-22 rounded-full border-2 border-[#C9A34E] overflow-hidden bg-white mx-auto">
                    <img src={primaryBirdImage} alt={coreData.innerBird} className="w-full h-full object-cover" />
                  </div>
                  <div className="mt-1.5 text-[11px] font-bold text-[#800F19]">
                    Inner: {innerProfile.displayName}
                  </div>
                  <div className="text-[9.5px] text-[#6B5A4D]">{innerProfile.discRole}</div>
                </div>
                <div className="text-center">
                  <div className="w-20 h-20 rounded-full border-2 border-[#800F19]/45 overflow-hidden bg-white mx-auto">
                    <img src={secondaryBirdImage} alt={coreData.outerBird} className="w-full h-full object-cover" />
                  </div>
                  <div className="mt-1.5 text-[11px] font-bold text-[#570A12]">
                    Outer: {outerProfile.displayName}
                  </div>
                  <div className="text-[9.5px] text-[#6B5A4D]">{outerProfile.discRole}</div>
                </div>
              </div>
              <p className="text-[11px] text-[#5B493C] text-center leading-snug">
                Inner Bird governs authentic motivation; Outer Bird shapes daily social &amp; workplace communication.
              </p>
            </div>

            <div className="col-span-7 bg-white/95 border border-[#DFCCA6] rounded-lg p-4 space-y-2.5 font-sans">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Four-Bird Energy Distribution (100% Scale)
              </div>
              {BIRD_ORDER.map((bird) => {
                const pct = birdDist[bird] ?? 25;
                const prof = BIRD_ARCHETYPE_PROFILES[bird];
                const roleTag =
                  bird === coreData.innerBird
                    ? 'Primary'
                    : bird === coreData.outerBird
                      ? 'Secondary'
                      : '';
                return (
                  <div key={bird} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#292323]">
                        {prof.displayName}{' '}
                        <span className="text-[10.5px] font-normal text-[#6B5A4D]">
                          · {prof.discRole}
                          {roleTag ? ` (${roleTag})` : ''}
                        </span>
                      </span>
                      <span className="font-mono font-bold text-[#292323] tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-2.5 bg-[#EFE6D5] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: BIRD_BAR_COLORS[bird] }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Core Strengths / Blind Spots / Best Fit Matrix */}
          <div className="grid grid-cols-3 gap-3 font-sans">
            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F6B4E]">
                Core Strengths
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#292323]">
                {innerProfile.coreStrengths}. Reinforced by {outerProfile.displayName} traits:{' '}
                {outerProfile.coreStrengths.toLowerCase()}.
              </p>
            </div>
            <div className="bg-[#FDF1F2] border border-[#E6BDC1] rounded-lg p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#800F19]">
                Stress Blind Spots
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#292323]">
                {innerProfile.blindSpots}. Under high stress, monitor for{' '}
                {outerProfile.blindSpots.toLowerCase()}.
              </p>
            </div>
            <div className="bg-[#FCF6E7] border border-[#DFC99B] rounded-lg p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Best Fit at Work
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#292323]">
                {innerProfile.bestFitAtWork}. Also delivers high value in{' '}
                {outerProfile.bestFitAtWork.toLowerCase()}.
              </p>
            </div>
          </div>

          {/* Compact 4-Bird DISC/DOPE Reference Table + Behavioral Traits */}
          <div className="bg-white/95 border border-[#DFCCA6] rounded-lg overflow-hidden font-sans">
            <div className="px-3.5 py-1.5 bg-[#FCF6E7] border-b border-[#DFCCA6] flex items-center justify-between">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#800F19]">
                Complete Four-Bird Reference Matrix (DISC / DOPE)
              </span>
              <span className="text-[9.5px] text-[#6B5A4D]">
                Primary: {innerProfile.displayName} · Secondary: {outerProfile.displayName}
              </span>
            </div>
            <table className="w-full text-left border-collapse text-[10px]">
              <thead>
                <tr className="bg-[#F5EBD8] text-[#570A12] uppercase tracking-wider text-[9px]">
                  <th className="py-1 px-3">Bird</th>
                  <th className="py-1 px-2">DISC Role</th>
                  <th className="py-1 px-2 text-right">Score</th>
                  <th className="py-1 px-3">Core Strength &amp; Work Fit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE6D5]">
                {BIRD_ORDER.map((b) => {
                  const p = BIRD_ARCHETYPE_PROFILES[b];
                  const isActiveBird = b === coreData.innerBird || b === coreData.outerBird;
                  return (
                    <tr key={b} className={isActiveBird ? 'bg-[#FFF8E9]' : 'bg-white'}>
                      <td className="py-1 px-3 font-bold text-[#800F19] whitespace-nowrap">
                        {p.displayName}
                      </td>
                      <td className="py-1 px-2 text-[#5B493C] whitespace-nowrap">{p.discRole}</td>
                      <td className="py-1 px-2 text-right font-mono font-bold tabular-nums text-[#292323]">
                        {birdDist[b] ?? 25}%
                      </td>
                      <td className="py-1 px-3 text-[#292323] leading-snug">
                        {p.coreStrengths} · <span className="text-[#5B493C]">{p.bestFitAtWork}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Verified Personality Trait Grid */}
          <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 font-sans">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E] mb-2">
              Verified Behavioral Traits
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {coreData.personalityTraits.slice(0, 9).map((trait, idx) => (
                <div
                  key={idx}
                  className="px-2.5 py-1.5 rounded bg-[#FFF8E9] border border-[#E6D6B4] text-[11px] font-medium text-[#292323]"
                >
                  {trait}
                </div>
              ))}
            </div>
          </div>
        </div>
      </EkasaParchmentPage>

      {/* ===================================================================== */}
      {/* 03: BRAIN DOMINANCE, LEARNING STYLE & VAK CHANNELS                    */}
      {/* ===================================================================== */}
      <EkasaParchmentPage
        anchorId="report-page-03"
        pageNumber={nextPage()}
        totalPages={totalPages}
        footerLabel={footerText}
      >
        <div className="flex-1 flex flex-col justify-between gap-3">
          <SectionHeading
            kicker="03 · Cognitive & Learning Blueprint"
            title="Brain Dominance, Learning Style & Knowledge Channels"
            metaRight={assessment.clientName}
          />

          <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between font-sans">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#800F19]">
                Hemispheric Processing — {brainDominance.dominantSide}
              </span>
              <span className="text-xs font-mono font-bold text-[#570A12] tabular-nums">
                Left {brainDominance.leftBrainPct}% · Right {brainDominance.rightBrainPct}%
              </span>
            </div>
            <SplitBrainGraphic
              leftPct={brainDominance.leftBrainPct}
              rightPct={brainDominance.rightBrainPct}
            />
            <div className="grid grid-cols-2 gap-3 font-sans text-xs pt-1">
              <div className="bg-[#FBF1F2] border border-[#E6C5C9] rounded p-3">
                <div className="font-bold text-[#800F19] mb-1">Left-Brain Strengths</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[#292323]">
                  {brainDominance.leftBrainStrengths.slice(0, 4).map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-[#FCF6E7] border border-[#E5CF9F] rounded p-3">
                <div className="font-bold text-[#8E6A1E] mb-1">Right-Brain Strengths</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[#292323]">
                  {brainDominance.rightBrainStrengths.slice(0, 4).map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 font-sans">
            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-4 space-y-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Learning Style Distribution (100%)
              </div>
              {[
                { label: 'Cognitive Learner', pct: learningProfile.cognitivePct, color: '#800F19' },
                { label: 'Affective Learner', pct: learningProfile.affectivePct, color: '#570A12' },
                { label: 'Reflective Learner', pct: learningProfile.reflectivePct, color: '#0F6B4E' },
                { label: 'Integrative Learner', pct: learningProfile.integrativePct, color: '#C9A34E' },
              ].map((st) => (
                <div key={st.label} className="space-y-0.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#292323]">{st.label}</span>
                    <span className="font-mono font-bold tabular-nums">{st.pct}%</span>
                  </div>
                  <div className="h-2 bg-[#EFE6D5] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${st.pct}%`, backgroundColor: st.color }}
                    />
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-[#5B493C] pt-1 leading-relaxed">
                Primary: <strong>{learningProfile.primaryStyle}</strong> · Secondary:{' '}
                <strong>{learningProfile.secondaryStyle}</strong>.
              </p>
            </div>

            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-4 flex flex-col justify-between gap-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Knowledge Acquiring Channels (VAK)
              </div>
              <VakDonutChart
                visual={knowledgeAcquiring.visualPct}
                auditory={knowledgeAcquiring.auditoryPct}
                kinesthetic={knowledgeAcquiring.kinestheticPct}
              />
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[#292323]">
                {knowledgeAcquiring.recommendations.slice(0, 2).map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </EkasaParchmentPage>

      {/* ===================================================================== */}
      {/* 04: LEADERSHIP STYLE & IACEQ 4-PILLAR QUOTIENT                        */}
      {/* ===================================================================== */}
      <EkasaParchmentPage
        anchorId="report-page-04"
        pageNumber={nextPage()}
        totalPages={totalPages}
        footerLabel={footerText}
      >
        <div className="flex-1 flex flex-col justify-between gap-3">
          <SectionHeading
            kicker="04 · Executive Leadership & Quotients"
            title="Leadership Orientation & IACEQ Scorecard"
            metaRight={assessment.clientName}
          />

          <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-4 space-y-3.5 font-sans">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
              Leadership Style Balance (Dual 100% Axes)
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#0F6B4E]">
                  Relationship-Oriented ({leadershipPairs.relationshipPct}%)
                </span>
                <span className="text-[#570A12]">
                  Task-Oriented ({leadershipPairs.taskPct}%)
                </span>
              </div>
              <div className="h-3.5 rounded-full overflow-hidden flex border border-[#D8C39A]">
                <div
                  className="bg-[#0F6B4E] h-full"
                  style={{ width: `${leadershipPairs.relationshipPct}%` }}
                />
                <div
                  className="bg-[#570A12] h-full"
                  style={{ width: `${leadershipPairs.taskPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#800F19]">
                  Object-Driven ({leadershipPairs.objectDrivenPct}%)
                </span>
                <span className="text-[#8E6A1E]">
                  Concept-Driven ({leadershipPairs.conceptDrivenPct}%)
                </span>
              </div>
              <div className="h-3.5 rounded-full overflow-hidden flex border border-[#D8C39A]">
                <div
                  className="bg-[#800F19] h-full"
                  style={{ width: `${leadershipPairs.objectDrivenPct}%` }}
                />
                <div
                  className="bg-[#C9A34E] h-full"
                  style={{ width: `${leadershipPairs.conceptDrivenPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[11px] pt-1">
              <div className="px-3 py-1.5 rounded bg-[#FFF8E9] border border-[#E6D6B4]">
                <span className="text-[#6B5A4D]">People vs Task Profile:</span>{' '}
                <strong className="text-[#292323]">{leadershipPairs.peopleVsTaskLabel}</strong>
              </div>
              <div className="px-3 py-1.5 rounded bg-[#FFF8E9] border border-[#E6D6B4]">
                <span className="text-[#6B5A4D]">Object vs Concept Focus:</span>{' '}
                <strong className="text-[#292323]">{leadershipPairs.objectVsConceptLabel}</strong>
              </div>
            </div>

            <p className="text-[12px] text-[#292323] leading-relaxed pt-1 border-t border-[#EFE6D5]">
              {phrasing.leadershipSummary}
            </p>
          </div>

          {/* Composite IACEQ Summary Strip */}
          {(() => {
            const composite = Math.round(
              (coreData.iaceq.iq + coreData.iaceq.aq + coreData.iaceq.cq + coreData.iaceq.eq) / 4
            );
            return (
              <div className="bg-[#FCF6E7] border border-[#DFC99B] rounded-lg px-4 py-2.5 flex items-center justify-between gap-4 font-sans">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#800F19]">
                    IACEQ 4-Pillar Composite Index
                  </div>
                  <div className="text-[11px] text-[#5B493C]">
                    Lead Quotient: <strong>{topQuotient.title} ({topQuotient.score}/100)</strong>
                  </div>
                </div>
                <div className="flex items-center gap-3 w-48">
                  <div className="flex-1 h-2.5 bg-[#EFE6D5] rounded-full overflow-hidden">
                    <div className="h-full bg-[#800F19] rounded-full" style={{ width: `${composite}%` }} />
                  </div>
                  <span className="font-mono font-bold text-sm text-[#800F19] tabular-nums">
                    {composite}/100
                  </span>
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-2 gap-3 font-sans">
            {iaceqItems.map((q) => (
              <div
                key={q.code}
                className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span
                      className="text-xs font-bold px-2 py-0.5 rounded text-white"
                      style={{ backgroundColor: q.color }}
                    >
                      {q.code}
                    </span>
                    <span className="ml-2 text-xs font-bold text-[#292323]">{q.title}</span>
                  </div>
                  <span className="text-lg font-mono font-bold text-[#292323] tabular-nums">
                    {q.score}
                    <span className="text-[10px] text-[#6B5A4D]">/100</span>
                  </span>
                </div>
                <div className="h-2 bg-[#EFE6D5] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${q.score}%`, backgroundColor: q.color }}
                  />
                </div>
                <p className="text-[11.5px] leading-relaxed text-[#3E3229]">{q.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </EkasaParchmentPage>

      {/* ===================================================================== */}
      {/* 05: CAREER ALIGNMENT, SUBJECTIVE SKILLS & HOBBY PROFILE               */}
      {/* ===================================================================== */}
      <EkasaParchmentPage
        anchorId="report-page-05"
        pageNumber={nextPage()}
        totalPages={totalPages}
        footerLabel={footerText}
      >
        <div className="flex-1 flex flex-col justify-between gap-3">
          <SectionHeading
            kicker="05 · Career & Capability Matrix"
            title="Top Career Domains, Subjective Skills & Hobby Fit"
            metaRight={assessment.clientName}
          />

          <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 space-y-2 font-sans">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Top 5 Ranked Career Domain Alignment
              </span>
              <span className="text-[10px] font-mono text-[#6B5A4D]">100% Quantitative Fit Scale</span>
            </div>
            {coreData.careerDomains.slice(0, 5).map((item, idx) => {
              const rationale = phrasing.careerRationales.find((r) => r.domain === item.domain)?.rationale;
              return (
                <div
                  key={item.domain}
                  className="space-y-0.5 pb-1.5 border-b border-[#F2E9D5] last:border-b-0 last:pb-0"
                >
                  <div className="flex justify-between items-center text-[11.5px]">
                    <span className="font-bold text-[#292323]">
                      {idx + 1}. {item.domain}
                    </span>
                    <span className="font-mono font-bold text-[#800F19] tabular-nums">
                      {item.alignmentScore}% Fit
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#EFE6D5] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#800F19]"
                      style={{ width: `${item.alignmentScore}%` }}
                    />
                  </div>
                  <p className="text-[10.5px] text-[#4E4237] leading-snug">
                    {rationale || item.skillBasis}
                  </p>
                </div>
              );
            })}

            {showAllTenCareers && coreData.careerDomains.length > 5 && (
              <div className="pt-2 border-t border-[#DFCCA6]">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#570A12] mb-1.5">
                  Secondary Aligned Pathways (Ranks 6–10)
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {coreData.careerDomains.slice(5, 10).map((item, i) => (
                    <div
                      key={item.domain}
                      className="p-2 rounded bg-[#FFF8E9] border border-[#E6D6B4] flex flex-col justify-between gap-1"
                    >
                      <div className="text-[9.5px] font-semibold text-[#292323] leading-tight">
                        {i + 6}. {item.domain}
                      </div>
                      <div className="text-[10.5px] font-mono font-bold text-[#800F19] tabular-nums">
                        {item.alignmentScore}%
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3.5 font-sans">
            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Subjective Skill Scores
              </div>
              {(coreData.subjectiveSkills || []).slice(0, 6).map((s) => (
                <div key={s.skill} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#292323] truncate">{s.skill}</span>
                    <span className="font-mono font-bold text-[#0F6B4E] tabular-nums shrink-0">
                      {s.scorePct}%
                    </span>
                  </div>
                  <div className="h-1 bg-[#EFE6D5] rounded-full overflow-hidden">
                    <div className="h-full bg-[#0F6B4E] rounded-full" style={{ width: `${s.scorePct}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                Recommended Hobby &amp; Recharge Skills
              </div>
              {(coreData.hobbySkillScores && coreData.hobbySkillScores.length > 0
                ? coreData.hobbySkillScores.slice(0, 6)
                : coreData.hobbySkills.slice(0, 6).map((h, i) => ({
                    skill: h,
                    fitPct: Math.max(72, 92 - i * 3),
                    category: 'Personal Recharge',
                  }))
              ).map((h) => (
                <div key={h.skill} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#292323] truncate">{h.skill}</span>
                    <span className="font-mono font-bold text-[#800F19] tabular-nums shrink-0">
                      {h.fitPct}%
                    </span>
                  </div>
                  <div className="h-1 bg-[#EFE6D5] rounded-full overflow-hidden">
                    <div className="h-full bg-[#C9A34E] rounded-full" style={{ width: `${h.fitPct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </EkasaParchmentPage>

      {/* ===================================================================== */}
      {/* 06: MULTI-MODAL EVIDENCE — HANDWRITING, VOICE & ALL SKILL MODELS      */}
      {/* ===================================================================== */}
      <EkasaParchmentPage
        anchorId="report-page-06"
        pageNumber={nextPage()}
        totalPages={totalPages}
        footerLabel={footerText}
      >
        <div className="flex-1 flex flex-col justify-between gap-3">
          <SectionHeading
            kicker="06 · Multi-Modal Evidence"
            title="Handwriting Graphology, Voice & Model Ledger"
            metaRight={assessment.clientName}
          />

          <div className="grid grid-cols-12 gap-3 bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 font-sans">
            <div className="col-span-5 flex flex-col justify-between">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E] mb-1.5">
                Handwriting Sample
              </div>
              <div className="aspect-[4/3] bg-[#FFF8E9] border border-[#DFCCA6] rounded overflow-hidden flex items-center justify-center relative group">
                {handwritingImageUrl ? (
                  <img
                    src={handwritingImageUrl}
                    alt="Client handwriting sample"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-[#6B5A4D] px-3 text-center">
                    No handwriting scan attached
                  </span>
                )}
                {onQuickUploadMedia && (
                  <label className="no-print absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center cursor-pointer text-white text-[11px]">
                    <Upload className="w-4 h-4 mb-1" />
                    <span>{handwritingImageUrl ? 'Replace Scan' : 'Upload Scan'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void onQuickUploadMedia('handwriting', f);
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="col-span-7 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#800F19]">
                Graphology &amp; Voice Acoustic Synthesis
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                <div className="bg-[#FFF8E9] p-2 rounded border border-[#E6D6B4]">
                  <div className="text-[#6B5A4D]">Pressure</div>
                  <div className="font-bold text-[#292323]">
                    {coreData.handwritingSignalSummary.pressureStyle}
                  </div>
                </div>
                <div className="bg-[#FFF8E9] p-2 rounded border border-[#E6D6B4]">
                  <div className="text-[#6B5A4D]">Spacing</div>
                  <div className="font-bold text-[#292323]">
                    {coreData.handwritingSignalSummary.socialSpacing}
                  </div>
                </div>
                <div className="bg-[#FFF8E9] p-2 rounded border border-[#E6D6B4]">
                  <div className="text-[#6B5A4D]">Slant</div>
                  <div className="font-bold text-[#292323]">
                    {coreData.handwritingSignalSummary.emotionalOrientation}
                  </div>
                </div>
              </div>
              <p className="text-[11.5px] leading-relaxed text-[#292323]">
                {phrasing.handwritingParagraph}
              </p>
              <div className="pt-1.5 border-t border-[#EFE6D5] grid grid-cols-3 gap-1.5 text-[10px] font-mono text-[#5B493C]">
                <div>
                  <span className="text-[#8E6A1E] font-sans font-semibold">Pitch:</span>{' '}
                  {Math.round(coreData.voiceSummary.pitchHzMean)} Hz
                </div>
                <div>
                  <span className="text-[#8E6A1E] font-sans font-semibold">Pause:</span>{' '}
                  {Math.round((coreData.voiceSummary.pauseRatio || 0) * 100)}%
                </div>
                <div>
                  <span className="text-[#8E6A1E] font-sans font-semibold">Cadence:</span>{' '}
                  {(coreData.voiceSummary.onsetRatePerSec || 0).toFixed(1)}/s
                </div>
              </div>
              <div className="text-[10.5px] font-sans text-[#5B493C]">
                <strong>Vocal Profile:</strong> {coreData.voiceSummary.vocalProfileLabel}
              </div>
            </div>
          </div>

          {/* Unified Complete Skill Model Contribution Table (Core + All Add-On Models) */}
          {showSkillLedger && (
            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg overflow-hidden font-sans">
              <div className="px-3.5 py-2 bg-[#FCF6E7] border-b border-[#DFCCA6] flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#800F19]">
                  Verified Skill Model Contributions ({skillOutputs.length} Models)
                </span>
                <span className="text-[10px] font-mono text-[#6B5A4D]">
                  Deterministic Weighted Synthesis
                </span>
              </div>
              <table className="w-full text-left border-collapse text-[10.5px]">
                <thead>
                  <tr className="bg-[#F5EBD8] text-[#570A12] uppercase tracking-wider text-[9.5px]">
                    <th className="py-1.5 px-3">Skill Model</th>
                    <th className="py-1.5 px-2 text-right">Wt</th>
                    <th className="py-1.5 px-2">Bird</th>
                    <th className="py-1.5 px-2 text-right">Score</th>
                    <th className="py-1.5 px-3">Key Observation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE6D5]">
                  {skillOutputs.map((m) => (
                    <tr key={m.skillId} className="bg-white">
                      <td className="py-1.5 px-3 font-bold text-[#800F19] whitespace-nowrap">
                        {m.reportSectionTitle || m.skillTitle}
                        {m.isCustom && (
                          <span className="ml-1 text-[9px] font-semibold text-[#8E6A1E]">
                            (Add-On)
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[#5B493C]">
                        {m.weightPct}%
                      </td>
                      <td className="py-1.5 px-2 font-semibold text-[#292323] whitespace-nowrap">
                        {m.signalBird}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono font-bold tabular-nums text-[#0F6B4E]">
                        {m.confidenceScore}
                      </td>
                      <td className="py-1.5 px-3 text-[#3E3229] leading-snug">
                        {m.outputSummary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Custom Add-On Skill Model Key Metrics (Rendered only when Add-On Models are active) */}
          {(() => {
            const customWithMetrics = skillOutputs.filter(
              (m) => m.isCustom && m.keyMetrics && m.keyMetrics.length > 0
            );
            if (customWithMetrics.length === 0) return null;
            return (
              <div className="bg-[#FCF6E7] border border-[#DFC99B] rounded-lg p-3 font-sans space-y-1.5">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#800F19]">
                  Add-On Skill Model Metrics
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10.5px]">
                  {customWithMetrics.slice(0, 4).map((m) => (
                    <div key={m.skillId} className="bg-white/90 border border-[#E6D6B4] rounded p-2">
                      <div className="font-bold text-[#800F19] mb-1">
                        {m.reportSectionTitle || m.skillTitle}
                      </div>
                      <div className="space-y-0.5">
                        {m.keyMetrics.slice(0, 3).map((km, idx) => (
                          <div key={idx} className="flex justify-between gap-2 text-[10px]">
                            <span className="text-[#5B493C] truncate">{km.label}</span>
                            <span className="font-mono font-semibold text-[#292323] shrink-0">
                              {km.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      </EkasaParchmentPage>

      {/* ===================================================================== */}
      {/* 07: VEDIC EPHEMERIS & NUMEROLOGY BLUEPRINT                            */}
      {/* ===================================================================== */}
      <EkasaParchmentPage
        anchorId="report-page-07"
        pageNumber={nextPage()}
        totalPages={totalPages}
        footerLabel={footerText}
      >
        <div className="flex-1 flex flex-col justify-between gap-3">
          <SectionHeading
            kicker="07 · Vedic Ephemeris & Numerology"
            title="Astrological Chart Summary & Numerology Profile"
            metaRight={assessment.clientName}
          />

          <div className="grid grid-cols-4 gap-2.5 font-sans">
            {[
              { label: 'Sun Sign', val: coreData.astrologySummary.sunSign },
              { label: 'Moon Sign', val: coreData.astrologySummary.moonSign },
              { label: 'Ascendant (Lagna)', val: coreData.astrologySummary.ascendantSign },
              {
                label: 'Nakshatra',
                val: `${coreData.astrologySummary.nakshatra}${
                  coreData.astrologySummary.nakshatraPada
                    ? ` · P${coreData.astrologySummary.nakshatraPada}`
                    : ''
                }`,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-white/95 border border-[#DFCCA6] rounded-md p-3 text-center"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                  {item.label}
                </div>
                <div className="mt-1 text-sm font-bold text-[#800F19]">{item.val}</div>
              </div>
            ))}
          </div>

          {coreData.astrologySummary.planetaryPositions &&
            coreData.astrologySummary.planetaryPositions.length > 0 && (
              <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 font-sans">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E] mb-2">
                  Planetary Longitudes at Birth ({assessment.birthDate} · {assessment.birthTime})
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {coreData.astrologySummary.planetaryPositions.slice(0, 9).map((p) => (
                    <div
                      key={p.body}
                      className="flex items-center justify-between px-2.5 py-1.5 bg-[#FFF8E9] rounded border border-[#E6D6B4]"
                    >
                      <span className="font-bold text-[#292323]">{p.body}</span>
                      <span className="font-mono text-[11px] text-[#5B493C] tabular-nums">
                        {p.sign} {p.degree.toFixed(1)}°
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-4 space-y-3 font-sans">
            <div className="flex items-center justify-between border-b border-[#EFE6D5] pb-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                  Numerology Blueprint
                </div>
                <div className="text-sm font-bold text-[#800F19]">
                  {coreData.numerology.coreArchetype}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-center px-3 py-1 bg-[#FBF1F2] rounded border border-[#E6C5C9]">
                  <div className="text-[9.5px] uppercase text-[#5B493C]">Birth No.</div>
                  <div className="text-lg font-mono font-bold text-[#800F19]">
                    {coreData.numerology.birthNumber}
                  </div>
                </div>
                <div className="text-center px-3 py-1 bg-[#FCF6E7] rounded border border-[#DEC99F]">
                  <div className="text-[9.5px] uppercase text-[#5B493C]">Life Path</div>
                  <div className="text-lg font-mono font-bold text-[#8E6A1E]">
                    {coreData.numerology.lifePathNumber}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-[11px]">
              <div className="bg-[#FFF8E9] p-2.5 rounded border border-[#EAE0C8]">
                <div className="font-bold text-[#800F19]">Lucky Numbers</div>
                <div className="mt-0.5 font-mono text-[#292323]">
                  {coreData.numerology.luckyNumbers.join(', ')}
                </div>
              </div>
              <div className="bg-[#FFF8E9] p-2.5 rounded border border-[#EAE0C8]">
                <div className="font-bold text-[#800F19]">Lucky Colors</div>
                <div className="mt-0.5 text-[#292323]">
                  {coreData.numerology.luckyColors.join(', ')}
                </div>
              </div>
              <div className="bg-[#FFF8E9] p-2.5 rounded border border-[#EAE0C8]">
                <div className="font-bold text-[#800F19]">Lucky Days</div>
                <div className="mt-0.5 text-[#292323]">
                  {coreData.numerology.luckyDays.join(', ')}
                </div>
              </div>
              <div className="bg-[#FFF8E9] p-2.5 rounded border border-[#EAE0C8]">
                <div className="font-bold text-[#800F19]">Lucky Letters</div>
                <div className="mt-0.5 font-mono text-[#292323]">
                  {coreData.numerology.luckyAlphabets.join(', ')}
                </div>
              </div>
            </div>

            <p className="text-[11.5px] leading-relaxed text-[#292323]">
              {phrasing.numerologyBehavior}
            </p>

            {(coreData.numerology.strengths?.length > 0 || coreData.numerology.challenges?.length > 0) && (
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#EFE6D5] text-[10.5px]">
                <div className="bg-[#FFF8E9] border border-[#E6D6B4] rounded p-2.5">
                  <div className="font-bold text-[#0F6B4E] uppercase text-[9.5px] tracking-wider mb-1">
                    Numerology Strengths
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[#292323]">
                    {(coreData.numerology.strengths || []).slice(0, 3).map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="bg-[#FDF1F2] border border-[#E6BDC1] rounded p-2.5">
                  <div className="font-bold text-[#800F19] uppercase text-[9.5px] tracking-wider mb-1">
                    Growth Challenges to Balance
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[#292323]">
                    {(coreData.numerology.challenges || []).slice(0, 3).map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </EkasaParchmentPage>

      {/* ===================================================================== */}
      {/* 08: 0–80 YEAR VIMSHOTTARI DASHA ROADMAP (& VERIFIED CHAKRA IF SCANNED) */}
      {/* ===================================================================== */}
      <EkasaParchmentPage
        anchorId="report-page-08"
        pageNumber={nextPage()}
        totalPages={totalPages}
        footerLabel={footerText}
      >
        <div className="flex-1 flex flex-col justify-between gap-3">
          <SectionHeading
            kicker="08 · Life Timing & Strategic Cycles"
            title="0–80 Year Vimshottari Dasha Roadmap"
            metaRight={assessment.clientName}
          />

          <div className="bg-white/95 border border-[#DFCCA6] rounded-lg overflow-hidden font-sans">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-[#800F19] text-[#FFF8E9] uppercase tracking-wider text-[10px]">
                  <th className="py-2 px-3">Mahadasha</th>
                  <th className="py-2 px-2">Ages</th>
                  <th className="py-2 px-2">Years</th>
                  <th className="py-2 px-3">Core Theme &amp; Strategic Guidance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE6D5]">
                {coreData.dashaTimeline.slice(0, 9).map((d, idx) => {
                  const isCurrent = currentYear >= d.startYear && currentYear <= d.endYear;
                  return (
                    <tr
                      key={`${d.planet}-${idx}`}
                      className={isCurrent ? 'bg-[#FCF6E7] font-semibold' : 'bg-white'}
                    >
                      <td className="py-2 px-3 text-[#800F19] font-bold whitespace-nowrap">
                        {d.planet}
                        {isCurrent && (
                          <span className="ml-1.5 px-1.5 py-0.5 text-[9px] bg-[#800F19] text-[#FFF8E9] rounded uppercase">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2 font-mono tabular-nums whitespace-nowrap">
                        {d.startAge}–{d.endAge}
                      </td>
                      <td className="py-2 px-2 font-mono tabular-nums whitespace-nowrap">
                        {d.startYear}–{d.endYear}
                      </td>
                      <td className="py-2 px-3 text-[#292323]">
                        <span className="font-semibold">{d.theme}:</span> {d.focusGuidance}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Render 7-Chakra Matrix ONLY when verified scan data exists; otherwise highlight Active Dasha window */}
          {coreData.chakraProvided && coreData.chakraCenters && coreData.chakraCenters.length > 0 ? (
            <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 font-sans space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                  Verified 7-Chakra Energy Matrix
                </span>
                <span className="text-[10px] font-semibold text-[#0F6B4E]">Scan Attached</span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {coreData.chakraCenters.map((c) => (
                  <div
                    key={c.name}
                    className="p-2 rounded bg-[#FFF8E9] border border-[#E6D6B4]"
                  >
                    <div className="text-[9.5px] font-bold text-[#292323] truncate">
                      {c.name.split(' ')[0]}
                    </div>
                    <div className="text-sm font-mono font-bold text-[#800F19] tabular-nums mt-0.5">
                      {c.balanceScore}%
                    </div>
                    <div className="text-[9px] text-[#6B5A4D]">{c.state}</div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#3E3229]">{phrasing.chakraNarrative}</p>
            </div>
          ) : activeDasha ? (
            <div className="bg-[#FCF6E7] border border-[#DFC99B] rounded-lg p-4 font-sans space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#800F19]">
                Current Active Cycle Spotlight — {activeDasha.planet} Mahadasha ({activeDasha.startYear}–{activeDasha.endYear})
              </div>
              <p className="text-[12px] text-[#292323] leading-relaxed">
                <strong>Primary Theme:</strong> {activeDasha.theme}. {activeDasha.focusGuidance}
              </p>
            </div>
          ) : null}
        </div>
      </EkasaParchmentPage>

      {/* ===================================================================== */}
      {/* 09: STRATEGIC ACTION ROADMAP & OFFICIAL COUNSELLOR SIGN-OFF           */}
      {/* ===================================================================== */}
      <EkasaParchmentPage
        anchorId="report-page-09"
        pageNumber={nextPage()}
        totalPages={totalPages}
        footerLabel={footerText}
      >
        <div className="flex-1 flex flex-col justify-between gap-4">
          <SectionHeading
            kicker="09 · Strategic Next Steps & Certification"
            title="Personalized Action Plan & Official Sign-Off"
            metaRight={assessment.clientName}
          />

          <div className="space-y-3 font-sans">
            {/* Concrete 30 / 60 / 90-Day Strategic Action Plan */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F6B4E]">
                  Days 1–30 · Foundation &amp; Strengths
                </div>
                <p className="text-[11.5px] text-[#292323] leading-relaxed">
                  Anchor daily decisions in your <strong>{innerProfile.displayName}</strong> core ({innerProfile.bestFitAtWork.toLowerCase()}) and structure study/work using your{' '}
                  <strong>{knowledgeAcquiring.primaryChannel}</strong> intake channel.
                </p>
              </div>
              <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#800F19]">
                  Days 31–60 · Blind-Spot Safeguard
                </div>
                <p className="text-[11.5px] text-[#292323] leading-relaxed">
                  Actively balance stress blind spots ({innerProfile.blindSpots.toLowerCase()}) via weekly{' '}
                  <strong>{learningProfile.primaryStyle}</strong> reflection and recharge habits in{' '}
                  <strong>{coreData.hobbySkills[0] || 'creative restoration'}</strong>.
                </p>
              </div>
              <div className="bg-white/95 border border-[#DFCCA6] rounded-lg p-3.5 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6A1E]">
                  Days 61–90 · Career &amp; Cycle Mastery
                </div>
                <p className="text-[11.5px] text-[#292323] leading-relaxed">
                  Build tangible portfolio milestones toward{' '}
                  <strong>{coreData.careerDomains[0]?.domain || 'top-aligned roles'}</strong>
                  {activeDasha
                    ? ` aligned with your active ${activeDasha.planet} Mahadasha (${activeDasha.startYear}–${activeDasha.endYear}).`
                    : '.'}
                </p>
              </div>
            </div>

            {(assessment.counsellingNotes || assessment.reportNotes) && (
              <div className="bg-white/95 border border-[#C9A34E] rounded-lg p-4 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#800F19]">
                  Counsellor Personalized Guidance
                </div>
                <p className="text-[12px] leading-relaxed text-[#292323] whitespace-pre-wrap">
                  {assessment.counsellingNotes || assessment.reportNotes}
                </p>
              </div>
            )}

            <div className="bg-[#FCF6E7] border border-[#E6D6B4] rounded-md px-3.5 py-2.5 text-[10.5px] text-[#5B493C] leading-relaxed">
              <strong className="text-[#800F19]">Confidential Advisory Notice:</strong> This EKASA Global blueprint is prepared exclusively for {assessment.clientName} based on verified multi-modal practitioner inputs. Use alongside scheduled counselling sessions for educational, personal, and career guidance.
            </div>
          </div>

          <div className="mt-auto pt-5 border-t-2 border-[#C9A34E] flex items-end justify-between gap-6 font-sans">
            <div className="space-y-1.5 text-xs text-[#5B493C]">
              <EkasaMainLogo size="xs" tone="light-bg" />
              <PoweredByApw variant="report" />
              <div className="pt-0.5">Client ID: <strong className="font-mono text-[#292323]">{assessment.clientCode}</strong></div>
              <div className="font-mono text-[10.5px]">
                Integrity Hash: {report.integrityHash.slice(0, 18)}
              </div>
            </div>

            <div className="text-right space-y-1">
              {brand.counsellorSignatureDataUrl ? (
                <img
                  src={brand.counsellorSignatureDataUrl}
                  alt="Counsellor signature"
                  className="h-14 ml-auto object-contain"
                />
              ) : (
                <div className="h-10 border-b border-[#292323] w-48 ml-auto" />
              )}
              <div className="text-sm font-bold text-[#292323]">
                {brand.counsellorName}
              </div>
              <div className="text-[11px] text-[#5B493C]">{brand.counsellorTitle}</div>
              <div className="text-[10.5px] text-[#6B5A4D]">Date: {assessmentDateLabel}</div>
            </div>
          </div>
        </div>
      </EkasaParchmentPage>
    </div>
  );
}

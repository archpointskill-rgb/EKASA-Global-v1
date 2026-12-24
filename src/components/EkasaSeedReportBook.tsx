import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Globe, Mail, MapPin, Phone, Upload } from 'lucide-react';
import {
  BIRD_ARCHETYPE_PROFILES,
  DEFAULT_REPORT_BRAND_CONFIG,
  DEFAULT_REPORT_PAGE_CONFIG,
  DEFAULT_REPORT_TEMPLATE_CONFIG,
  formatBirdName,
  formatBirdPairLabel,
  mergeVisualOverrides,
  resolveReportTemplateConfig,
  type AssessmentMediaId,
  type AssessmentMediaRecord,
  type BirdType,
  type ClientAssessment,
  type DynamicReportPageConfig,
  type LockedReportDocument,
  type ReportBrandConfig,
  type ReportTemplateConfig,
  type ReportVisualOverrides,
} from '../types/ekasa';
import { ReportPageCanvasOverlay } from './ReportVisualEditorLayer';
import { compressImageFile } from '../utils/imageCompression';
import {
  PAEI_ROLE_GUIDES,
  PAEI_ROLE_ORDER,
} from '../../shared/paeiPersonalityModel';
import { formatDateReadable, parseIsoDateParts } from '../utils/dateTimeFormat';
import eagleBirdImg from '../assets/images/bird_eagle_emblem_1797682543064.jpg';
import peacockBirdImg from '../assets/images/bird_peacock_emblem_1797682544470.jpg';
import doveBirdImg from '../assets/images/bird_dove_emblem_1797682546362.jpg';
import kingfisherBirdImg from '../assets/images/bird_kingfisher_emblem_1797927322722.jpg';

export const EKASA_BIRD_ARTWORK: Record<BirdType, string> = {
  Eagle: eagleBirdImg,
  Peacock: peacockBirdImg,
  Dove: doveBirdImg,
  Owl: kingfisherBirdImg,
};

export interface ReportPageNavItem {
  anchorId: string;
  shortLabel: string;
  pageNumber: number;
  hidden?: boolean;
}

export function resolveEffectiveReportLayout(
  reportLayout?: DynamicReportPageConfig,
  overrideIncludeBrandPages?: boolean
): DynamicReportPageConfig {
  const merged: DynamicReportPageConfig = {
    ...DEFAULT_REPORT_PAGE_CONFIG,
    ...(reportLayout || {}),
    customPages: Array.isArray(reportLayout?.customPages)
      ? reportLayout.customPages.filter((cp) => cp && cp.title?.trim())
      : [],
  };
  if (typeof overrideIncludeBrandPages === 'boolean') {
    merged.includeBrandPages = overrideIncludeBrandPages;
  }
  return merged;
}

export interface EkasaOutlineOptions {
  templateConfig?: ReportTemplateConfig;
  chakraProvided?: boolean;
  hasChakraScreenshot?: boolean;
  visualOverrides?: ReportVisualOverrides;
  /** When true (Visual Edit Sidebar), includes hidden pages marked hidden: true so users can toggle them back on */
  includeHidden?: boolean;
}

export function shouldIncludeChakraPage(params: {
  layout?: DynamicReportPageConfig;
  templateConfig?: ReportTemplateConfig;
  chakraProvided?: boolean;
  hasChakraScreenshot?: boolean;
}): boolean {
  const mode = params.templateConfig?.chakraPageMode ?? 'auto_when_provided';
  if (mode === 'always_off') return false;
  if (mode === 'always_on') return true;
  return Boolean(
    params.hasChakraScreenshot ||
      params.chakraProvided ||
      params.layout?.includeChakras
  );
}

export function getEkasaReportOutline(
  includeBrandPages: boolean,
  hasPaeiProfile = false,
  reportLayout?: DynamicReportPageConfig,
  hasCustomSkills = false,
  options?: EkasaOutlineOptions
): ReportPageNavItem[] {
  const layout = resolveEffectiveReportLayout(reportLayout, includeBrandPages);
  const tpl = options?.templateConfig || DEFAULT_REPORT_TEMPLATE_CONFIG;
  const showCoverAndWelcome = layout.includeBrandPages && tpl.showCoverAndWelcome;
  const showFounders = layout.includeBrandPages && tpl.showFoundersPage;
  const showHandwriting = layout.includeHandwriting && tpl.showHandwritingPage;
  const showAstrology = layout.includeAstrologyAndNumerology && tpl.showAstrologyAndNumerology;
  const showChakras = shouldIncludeChakraPage({
    layout,
    templateConfig: tpl,
    chakraProvided: options?.chakraProvided,
    hasChakraScreenshot: options?.hasChakraScreenshot,
  });
  const showNotes = layout.includeNotes && tpl.showNotesPage;
  const showBackCover = layout.includeBrandPages && tpl.showBackCover;

  const items: ReportPageNavItem[] = [];
  let p = 0;
  if (showCoverAndWelcome) {
    items.push({ anchorId: 'report-page-01', shortLabel: 'Cover', pageNumber: ++p });
    items.push({ anchorId: 'report-page-02', shortLabel: 'Welcome', pageNumber: ++p });
    items.push({ anchorId: 'report-page-03', shortLabel: 'Congrats', pageNumber: ++p });
  }
  if (showFounders) {
    items.push({ anchorId: 'report-page-04', shortLabel: 'Founders', pageNumber: ++p });
  }
  if (layout.includePersonality) {
    items.push({ anchorId: 'report-page-05', shortLabel: 'Profile', pageNumber: ++p });
    items.push({ anchorId: 'report-page-06', shortLabel: 'Personality', pageNumber: ++p });
    items.push({ anchorId: 'report-page-07', shortLabel: '12 Traits', pageNumber: ++p });
  }
  if (hasPaeiProfile && layout.includePaeiAddOn) {
    items.push({ anchorId: 'report-page-07a', shortLabel: 'PAEI Scorecard', pageNumber: ++p });
    items.push({ anchorId: 'report-page-07b', shortLabel: 'PAEI Style Guide', pageNumber: ++p });
  }
  if (layout.includeBrainDominance) {
    items.push({ anchorId: 'report-page-08', shortLabel: 'Brain Split', pageNumber: ++p });
  }
  if (layout.includeLearningAndVak) {
    items.push({ anchorId: 'report-page-09', shortLabel: 'Learning', pageNumber: ++p });
    items.push({ anchorId: 'report-page-10', shortLabel: 'VAK Method', pageNumber: ++p });
  }
  if (layout.includeLeadership) {
    items.push({ anchorId: 'report-page-11', shortLabel: 'Leadership', pageNumber: ++p });
  }
  if (layout.includeHobbiesAndCareers) {
    items.push({ anchorId: 'report-page-12', shortLabel: 'Hobbies', pageNumber: ++p });
    items.push({ anchorId: 'report-page-13', shortLabel: 'Skills', pageNumber: ++p });
  }
  if (layout.includeIeacs) {
    items.push({ anchorId: 'report-page-14', shortLabel: 'IEACS', pageNumber: ++p });
  }
  if (showHandwriting) {
    items.push({ anchorId: 'report-page-15', shortLabel: 'Handwriting', pageNumber: ++p });
  }
  if (showAstrology) {
    items.push({ anchorId: 'report-page-16', shortLabel: 'Dasha', pageNumber: ++p });
    items.push({ anchorId: 'report-page-17', shortLabel: 'Current Phase', pageNumber: ++p });
    items.push({ anchorId: 'report-page-18', shortLabel: 'Numerology', pageNumber: ++p });
  }
  if (showChakras) {
    items.push({ anchorId: 'report-page-19', shortLabel: '7 Chakras', pageNumber: ++p });
  }
  if (layout.includeGrowthAndLifeStory) {
    items.push({ anchorId: 'report-page-20', shortLabel: 'Growth', pageNumber: ++p });
    items.push({ anchorId: 'report-page-21', shortLabel: 'Career & Life', pageNumber: ++p });
    items.push({ anchorId: 'report-page-22', shortLabel: 'Word Picture', pageNumber: ++p });
  }
  if (hasCustomSkills) {
    items.push({ anchorId: 'report-page-addons', shortLabel: 'Add-On Models', pageNumber: ++p });
  }
  for (const cp of layout.customPages || []) {
    items.push({
      anchorId: `report-page-custom-${cp.id}`,
      shortLabel: cp.title.slice(0, 22),
      pageNumber: ++p,
    });
  }
  if (showNotes) {
    items.push({ anchorId: 'report-page-23', shortLabel: 'Notes', pageNumber: ++p });
  }
  if (showBackCover) {
    items.push({ anchorId: 'report-page-24', shortLabel: 'Back Cover', pageNumber: ++p });
  }

  // Apply custom drag-and-drop page order and hidden page visibility from visual overrides
  const effectiveVisual = mergeVisualOverrides(
    tpl.visualOverrides,
    options?.visualOverrides
  );
  let ordered = items;
  if (effectiveVisual.pageOrder && effectiveVisual.pageOrder.length > 0) {
    const orderIndex = new Map<string, number>();
    effectiveVisual.pageOrder.forEach((id, idx) => orderIndex.set(id, idx));
    ordered = [...items].sort((a, b) => {
      const ia = orderIndex.has(a.anchorId) ? (orderIndex.get(a.anchorId) as number) : 9999;
      const ib = orderIndex.has(b.anchorId) ? (orderIndex.get(b.anchorId) as number) : 9999;
      return ia - ib;
    });
  }

  const hiddenSet = new Set(effectiveVisual.hiddenPageIds || []);
  const finalItems: ReportPageNavItem[] = [];
  let visiblePageNo = 0;
  for (const item of ordered) {
    const isHidden = hiddenSet.has(item.anchorId);
    if (isHidden) {
      if (options?.includeHidden) {
        finalItems.push({ ...item, pageNumber: 0, hidden: true });
      }
      continue;
    }
    finalItems.push({ ...item, pageNumber: ++visiblePageNo, hidden: false });
  }
  return finalItems;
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
  /** When true, activates click-to-edit text, click/drop image swap, drag-and-drop canvas blocks, and per-page BG tools */
  visualEditMode?: boolean;
  /** Optional explicit visual overrides (draft state while editing, or overrides to merge over template defaults) */
  visualOverrides?: ReportVisualOverrides;
  /** Callback invoked when the user edits text, replaces an image, uploads a background, or drags blocks in Visual Edit Mode */
  onChangeVisualOverrides?: (next: ReportVisualOverrides) => void;
  /** Optional toast/status callback from visual editing actions */
  onVisualNotify?: (msg: string) => void;
}

const BIRD_ARCHETYPE_META: Record<
  BirdType,
  {
    discParen: string;
    archetypeTitle: string;
    coreTraits: [string, string];
    strengths: [string, string];
    leadership: [string, string];
    communication: [string, string];
    bestSuitedFor: [string, string];
    growthAreas: [string, string];
    coreLifeTheme: string;
    careerHeadline: string;
    relationshipStyle: string[];
    lifeSkillsExtra: string;
    affirmation: string;
    quote: string;
  }
> = {
  Eagle: {
    discParen: 'Dominant',
    archetypeTitle: 'The Decisive Visionary',
    coreTraits: ['Goal-driven and decisive', 'Bold, focused and independent'],
    strengths: ['Sees the big picture fast', 'Turns vision into decisive action'],
    leadership: ['Leads from the front with clarity', 'Takes ownership under pressure'],
    communication: ['Direct, crisp and purposeful', 'Values outcomes over small talk'],
    bestSuitedFor: ['Executive strategy, founding ventures', 'operations and high-stakes leadership'],
    growthAreas: ['Pause to hear every viewpoint', 'Pair speed with steady empathy'],
    coreLifeTheme: 'Envision → Decide → Execute → Elevate Others',
    careerHeadline:
      'Lead, Strategise, Execute: you are naturally suited to roles that need bold ownership, sharp direction and decisive outcomes.',
    relationshipStyle: [
      'Protective, loyal and direct.',
      'Values honesty, respect and shared ambition.',
      'Grows by slowing down to listen deeply.',
    ],
    lifeSkillsExtra: 'Strong decision-maker and natural problem-solver.',
    affirmation: 'I lead with clear vision, act with courage, and uplift those around me every day.',
    quote: 'I lead with clarity and empower with strength.',
  },
  Peacock: {
    discParen: 'Influential',
    archetypeTitle: 'The Radiant Catalyst',
    coreTraits: ['Expressive and enthusiastic', 'Warm, imaginative and social'],
    strengths: ['Inspires people and sparks ideas', 'Builds lively, trusting connections'],
    leadership: ['Leads with energy and encouragement', 'Rallies teams around a shared story'],
    communication: ['Vibrant, engaging and persuasive', 'Brings colour and clarity to rooms'],
    bestSuitedFor: ['Brand storytelling, creative direction', 'public speaking and people leadership'],
    growthAreas: ['Anchor big ideas in simple plans', 'Finish key priorities before starting new ones'],
    coreLifeTheme: 'Imagine → Express → Inspire → Follow Through',
    careerHeadline:
      'Create, Inspire, Connect: you are naturally suited to roles that thrive on original expression, human warmth and visible impact.',
    relationshipStyle: [
      'Warm, open-hearted and expressive.',
      'Values joy, appreciation and genuine connection.',
      'Grows through quiet reflection and steady follow-through.',
    ],
    lifeSkillsExtra: 'Natural communicator and creative energiser.',
    affirmation: 'I express my authentic voice with joy, focus my creativity, and inspire lasting trust.',
    quote: 'I inspire with warmth and bring bright ideas to life.',
  },
  Dove: {
    discParen: 'Steady',
    archetypeTitle: 'The Harmonious Anchor',
    coreTraits: ['Warm, steady and empathetic', 'Loyal, calm and cooperative'],
    strengths: ['Creates safety and deep trust', 'Listens with genuine understanding'],
    leadership: ['Leads with empathy and steadiness', 'Builds cohesive, loyal teams'],
    communication: ['Gentle, thoughtful and supportive', 'Brings calm clarity to tension'],
    bestSuitedFor: ['Counselling, people culture, healthcare', 'education and client stewardship'],
    growthAreas: ['Voice your boundaries with confidence', 'Embrace timely change without hesitation'],
    coreLifeTheme: 'Listen → Nurture → Align → Lead with Calm',
    careerHeadline:
      'Support, Harmonise, Guide: you are naturally suited to roles that value deep trust, steady execution and meaningful human impact.',
    relationshipStyle: [
      'Warm, devoted and deeply empathetic.',
      'Values harmony, loyalty and emotional sincerity.',
      'Grows by voicing personal needs clearly.',
    ],
    lifeSkillsExtra: 'Dependable team anchor and thoughtful peacemaker.',
    affirmation: 'I honour my calm strength, speak my truth gently, and create harmony wherever I go.',
    quote: 'I bring steady calm and care to every space I enter.',
  },
  Owl: {
    discParen: 'Compliant',
    archetypeTitle: 'The Precise Analyst',
    coreTraits: ['Methodical and analytical', 'Calm, precise and careful'],
    strengths: ['Spots risks and patterns early', 'Loves clear, working systems'],
    leadership: ['Leads with evidence and logic', 'Decides after checking facts'],
    communication: ['Measured, clear and accurate', 'Speaks when it adds value'],
    bestSuitedFor: ['Architecture, research, audit', 'and quality assurance'],
    growthAreas: ['Decide sooner with enough data', 'Stay flexible as rules shift'],
    coreLifeTheme: 'Observe → Analyse → Decide → Share with Care',
    careerHeadline:
      'Analyse, Design, Assure: you are naturally suited to roles that need careful thinking, sound systems and accurate results.',
    relationshipStyle: [
      'Calm, loyal and thoughtful.',
      'Values trust and honesty.',
      'Grows by sharing feelings openly.',
    ],
    lifeSkillsExtra: 'Strong planner and deep researcher.',
    affirmation: 'I think with clarity, decide with confidence, and grow stronger every day.',
    quote: 'I think with clarity and share with warmth.',
  },
};

const ARCHETYPE_12_TRAITS: Record<BirdType, string[]> = {
  Eagle: [
    'Decisive', 'Visionary', 'Focused',
    'Driven', 'Independent', 'Strategic',
    'Bold', 'Resourceful', 'Direct',
    'Resilient', 'Ambitious', 'Action-led',
  ],
  Peacock: [
    'Expressive', 'Creative', 'Warm',
    'Optimistic', 'Charismatic', 'Imaginative',
    'Social', 'Inspiring', 'Vibrant',
    'Persuasive', 'Playful', 'Collaborative',
  ],
  Dove: [
    'Empathetic', 'Calm', 'Loyal',
    'Supportive', 'Patient', 'Harmonious',
    'Dependable', 'Kind', 'Thoughtful',
    'Grounded', 'Cooperative', 'Trustworthy',
  ],
  Owl: [
    'Analytical', 'Thoughtful', 'Disciplined',
    'Precise', 'Careful', 'Accurate',
    'Logical', 'Methodical', 'Systematic',
    'Organised', 'Detail-minded', 'Reserved',
  ],
};

const TRAIT_CIRCLE_COLORS = [
  '#DCFCE7', '#E0F2FE', '#E5E0F0',
  '#DEC2D5', '#E0F2FE', '#E8CEB6',
  '#FCE99F', '#FDD0C2', '#EED3DF',
  '#F5A9E5', '#E5E3FA', '#C7E7DB',
];

const HOBBY_BAR_COLORS = ['#8A1219', '#DC7F2C', '#8249D6', '#179982', '#D6429D'];

function getFirstName(fullName: string): string {
  const clean = (fullName || 'Client').trim();
  return clean.split(/\s+/)[0] || clean;
}

function formatReadableDate(dateInput?: string): string {
  if (!dateInput) return '—';
  // If ISO timestamp (e.g. calculatedAtIso), extract YYYY-MM-DD prefix first
  const isoDay = dateInput.trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoDay)) {
    return formatDateReadable(isoDay);
  }
  return formatDateReadable(dateInput);
}

function computeDestinyMathBreakdown(birthDate: string, lifePathNumber: number): string {
  const parts = parseIsoDateParts(birthDate);
  if (!parts) return `Life Path Number: ${lifePathNumber}`;
  const ordered = `${String(parts.day).padStart(2, '0')}${String(parts.month).padStart(2, '0')}${String(parts.year).padStart(4, '0')}`
    .split('')
    .map(Number);
  const sum = ordered.reduce((a, b) => a + b, 0);
  if (sum < 10) return `${ordered.join(' + ')} = ${sum}`;
  const step2 = String(sum).split('').map(Number);
  const finalVal = step2.reduce((a, b) => a + b, 0);
  return `${ordered.join(' + ')} = ${sum} → ${step2.join(' + ')} = ${finalVal}`;
}

const VIMSHOTTARI_CYCLE: Array<{ planet: string; years: number }> = [
  { planet: 'Ketu', years: 7 },
  { planet: 'Venus', years: 20 },
  { planet: 'Sun', years: 6 },
  { planet: 'Moon', years: 10 },
  { planet: 'Mars', years: 7 },
  { planet: 'Rahu', years: 18 },
  { planet: 'Jupiter', years: 16 },
  { planet: 'Saturn', years: 19 },
  { planet: 'Mercury', years: 17 },
];

const SHORT_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatYearMonth(decimalYear: number): string {
  const yr = Math.floor(decimalYear);
  const monthIdx = Math.min(11, Math.max(0, Math.floor((decimalYear - yr) * 12)));
  return `${SHORT_MONTH_NAMES[monthIdx]} ${yr}`;
}

function computeCurrentAntardasha(
  activeDasha?: { planet: string; startYear: number; endYear: number }
): { planet: string; rangeLabel: string } | null {
  if (!activeDasha) return null;
  const startIdx = VIMSHOTTARI_CYCLE.findIndex(
    (entry) => entry.planet.toLowerCase() === activeDasha.planet.trim().toLowerCase()
  );
  if (startIdx < 0) return null;
  const now = new Date();
  const nowDec = now.getFullYear() + now.getMonth() / 12;
  const totalSpan = Math.max(1, activeDasha.endYear - activeDasha.startYear);
  let cursor = activeDasha.startYear;
  for (let offset = 0; offset < VIMSHOTTARI_CYCLE.length; offset++) {
    const sub = VIMSHOTTARI_CYCLE[(startIdx + offset) % VIMSHOTTARI_CYCLE.length];
    const subSpan = (totalSpan * sub.years) / 120;
    const subEnd = cursor + subSpan;
    if (nowDec <= subEnd || offset === VIMSHOTTARI_CYCLE.length - 1) {
      return {
        planet: sub.planet,
        rangeLabel: `Approximately ${formatYearMonth(cursor)} to ${formatYearMonth(subEnd)}`,
      };
    }
    cursor = subEnd;
  }
  return null;
}

function GoldFlourishCorner({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 140 140"
      className={`w-[104px] h-[104px] pointer-events-none select-none ${className}`}
      fill="none"
      aria-hidden="true"
    >
      {/* Top-left ornate botanical scroll matching EKASA parchment */}
      <path
        d="M12 132 L12 36 C12 18 18 12 36 12 L132 12"
        stroke="#C9A24B"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M12 52 C24 44 26 24 46 22 C60 20 68 32 58 40 C50 46 39 38 45 30"
        stroke="#B88D32"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M52 12 C44 24 24 26 22 46 C20 60 32 68 40 58 C46 50 38 39 30 45"
        stroke="#B88D32"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M20 20 C30 14 44 16 52 24 M20 20 C14 30 16 44 24 52"
        stroke="#D8B665"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="12" cy="84" r="3" fill="#D5B25C" />
      <circle cx="84" cy="12" r="3" fill="#D5B25C" />
      <polygon points="12,126 15.5,132 12,138 8.5,132" fill="#E3C474" />
      <polygon points="126,12 132,15.5 138,12 132,8.5" fill="#E3C474" />
    </svg>
  );
}

const ShowPageNumbersContext = createContext<boolean>(true);

interface VisualBookContextValue {
  editMode: boolean;
  overrides: ReportVisualOverrides;
  onChangeOverrides?: (next: ReportVisualOverrides) => void;
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  pageLabels: Map<string, string>;
  onNotify?: (msg: string) => void;
}

const VisualBookContext = createContext<VisualBookContextValue>({
  editMode: false,
  overrides: {},
  selectedElementId: null,
  onSelectElement: () => {},
  pageLabels: new Map(),
});

/**
 * Reorders and filters top-level report page elements in normal block flow
 * so @media print A4 page breaks remain 100% deterministic.
 */
function OrderedReportPages({
  pageOrder,
  hiddenPageIds,
  children,
}: {
  pageOrder?: string[];
  hiddenPageIds?: string[];
  children: ReactNode;
}) {
  const flat = Children.toArray(children).filter(Boolean);
  const hiddenSet = new Set(hiddenPageIds || []);
  const visible = flat.filter((child) => {
    if (!isValidElement<{ id?: string }>(child)) return true;
    const id = child.props?.id;
    return !id || !hiddenSet.has(id);
  });

  if (!pageOrder || pageOrder.length === 0) {
    return <>{visible}</>;
  }

  const orderMap = new Map<string, number>();
  pageOrder.forEach((id, idx) => orderMap.set(id, idx));

  const sorted = [...visible].sort((a, b) => {
    const idA = isValidElement<{ id?: string }>(a) ? a.props?.id : undefined;
    const idB = isValidElement<{ id?: string }>(b) ? b.props?.id : undefined;
    const idxA = idA && orderMap.has(idA) ? (orderMap.get(idA) as number) : 9999;
    const idxB = idB && orderMap.has(idB) ? (orderMap.get(idB) as number) : 9999;
    return idxA - idxB;
  });

  return <>{sorted}</>;
}

function ParchmentPage({
  id,
  pageNumber,
  children,
}: {
  id: string;
  pageNumber: number;
  children: ReactNode;
}) {
  const showPageNumbers = useContext(ShowPageNumbersContext);
  const visual = useContext(VisualBookContext);
  const customBg =
    visual.overrides.pageBackgrounds?.[id] ||
    visual.overrides.pageBackgrounds?.['default_interior'];
  const showCorners = !visual.overrides.hideDefaultCorners;

  return (
    <section
      id={id}
      className="ekasa-page ekasa-book-serif flex flex-col justify-between px-[16mm] pt-[15mm] pb-[11mm]"
      style={{ backgroundColor: '#FDF8EE', color: '#221C1B' }}
    >
      {customBg && (
        <img
          src={customBg}
          alt=""
          data-ek-page-bg="true"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none z-0"
        />
      )}

      {showCorners && (
        <>
          <GoldFlourishCorner className="absolute top-[5mm] left-[5mm] z-[1]" />
          <GoldFlourishCorner className="absolute top-[5mm] right-[5mm] -scale-x-100 z-[1]" />
          <GoldFlourishCorner className="absolute bottom-[5mm] left-[5mm] -scale-y-100 z-[1]" />
          <GoldFlourishCorner className="absolute bottom-[5mm] right-[5mm] -scale-x-100 -scale-y-100 z-[1]" />
        </>
      )}

      <div className="relative z-10 flex-1 flex flex-col">{children}</div>

      {showPageNumbers ? (
        <footer className="relative z-10 pt-2 text-center text-[13px] font-serif text-[#2C2422] tabular-nums">
          {pageNumber}
        </footer>
      ) : (
        <div className="h-3" />
      )}

      <ReportPageCanvasOverlay
        pageId={id}
        pageLabel={visual.pageLabels.get(id) || id}
        editMode={visual.editMode}
        overrides={visual.overrides}
        onChangeOverrides={visual.onChangeOverrides}
        selectedElementId={visual.selectedElementId}
        onSelectElement={visual.onSelectElement}
        onNotify={visual.onNotify}
      />
    </section>
  );
}

function StarDivider() {
  return (
    <div className="flex items-center justify-center gap-3 my-4 px-8">
      <div className="flex-1 h-[1.4px] bg-[#2C2422]" />
      <div className="flex items-center gap-2 text-[#2C2422] text-[13px] leading-none">
        <span>★</span>
        <span>★</span>
        <span>★</span>
      </div>
      <div className="flex-1 h-[1.4px] bg-[#2C2422]" />
    </div>
  );
}

function GoldFiligreeDivider() {
  return (
    <svg viewBox="0 0 420 34" className="w-[300px] h-7 mx-auto my-2" fill="none" aria-hidden="true">
      <line x1="16" y1="17" x2="112" y2="17" stroke="#C89D3D" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="17" r="3.5" fill="#C89D3D" />
      <line x1="308" y1="17" x2="404" y2="17" stroke="#C89D3D" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="408" cy="17" r="3.5" fill="#C89D3D" />
      <path
        d="M118 17 C134 5 154 6 164 17 C174 28 192 27 210 17 C228 27 246 28 256 17 C266 6 286 5 302 17"
        stroke="#C89D3D"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M188 17 C192 5 206 3 210 13 C214 3 228 5 232 17 C224 26 214 25 210 18 C206 25 196 26 188 17 Z"
        stroke="#B98A28"
        strokeWidth="2"
        fill="#F4E1AA"
      />
      <circle cx="144" cy="17" r="3" fill="#C89D3D" />
      <circle cx="276" cy="17" r="3" fill="#C89D3D" />
    </svg>
  );
}

function CrimsonOliveBranches({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 320 44"
      className={`w-[250px] h-9 mx-auto ${flip ? 'scale-y-[-1]' : ''}`}
      fill="none"
      aria-hidden="true"
    >
      {/* Left branch */}
      <path d="M152 34 C122 24 84 18 32 8" stroke="#8A1219" strokeWidth="1.8" strokeLinecap="round" />
      {[
        [136, 28, -28], [116, 23, -24], [94, 19, -20], [72, 15, -18], [50, 11, -16],
        [124, 32, 26], [100, 29, 28], [76, 26, 30], [54, 22, 32],
      ].map(([cx, cy, rot], idx) => (
        <ellipse
          key={`l-${idx}`}
          cx={cx}
          cy={cy}
          rx="10"
          ry="4.2"
          transform={`rotate(${rot} ${cx} ${cy})`}
          stroke="#8A1219"
          strokeWidth="1.4"
          fill="#FDF8EE"
        />
      ))}
      {/* Right branch */}
      <path d="M168 34 C198 24 236 18 288 8" stroke="#8A1219" strokeWidth="1.8" strokeLinecap="round" />
      {[
        [184, 28, 28], [204, 23, 24], [226, 19, 20], [248, 15, 18], [270, 11, 16],
        [196, 32, -26], [220, 29, -28], [244, 26, -30], [266, 22, -32],
      ].map(([cx, cy, rot], idx) => (
        <ellipse
          key={`r-${idx}`}
          cx={cx}
          cy={cy}
          rx="10"
          ry="4.2"
          transform={`rotate(${rot} ${cx} ${cy})`}
          stroke="#8A1219"
          strokeWidth="1.4"
          fill="#FDF8EE"
        />
      ))}
    </svg>
  );
}

function EkasaFlowerDiagram({ includeChakras = false }: { includeChakras?: boolean }) {
  const nodes: Array<{ label: string[]; color: string; angleDeg: number }> = [
    { label: ['Personality', 'Type'], color: '#F97316', angleDeg: -90 },
    { label: ['Personality', 'Trait'], color: '#4ADE80', angleDeg: -60 },
    { label: ['Brain', 'Dominance'], color: '#CA8A04', angleDeg: -30 },
    { label: ['Learning', 'Type'], color: '#C084FC', angleDeg: 0 },
    { label: ['Knowledge', 'Acquiring', 'Method'], color: '#B48800', angleDeg: 30 },
    { label: ['Leadership', 'Style'], color: '#DC5349', angleDeg: 60 },
    { label: ['Hobby', 'Skills'], color: '#9C7F70', angleDeg: 90 },
    { label: ['Subjective', 'Skills'], color: '#BE3455', angleDeg: 120 },
    { label: ["IEAC'S", 'Analysis'], color: '#0EA5E9', angleDeg: 150 },
    { label: ['Handwriting', 'Analysis'], color: '#B93C3C', angleDeg: 180 },
    {
      label: includeChakras
        ? ['Astrology,', 'Numerology,', 'Chakra']
        : ['Astrology &', 'Numerology'],
      color: '#9D7A6E',
      angleDeg: 210,
    },
    { label: ['Life Story', '& Word', 'Picture'], color: '#D97706', angleDeg: 240 },
  ];

  const cx = 260;
  const cy = 190;
  const iconR = 112;
  const labelR = 158;

  return (
    <svg viewBox="0 0 520 385" className="w-[465px] max-w-full mx-auto" role="img" aria-label="EKASA Flower 12 dimensions">
      {/* Radial spokes */}
      {nodes.map((n, i) => {
        const rad = (n.angleDeg * Math.PI) / 180;
        const x1 = cx + Math.cos(rad) * 48;
        const y1 = cy + Math.sin(rad) * 48;
        const x2 = cx + Math.cos(rad) * 84;
        const y2 = cy + Math.sin(rad) * 84;
        const ax = cx + Math.cos(rad) * 90;
        const ay = cy + Math.sin(rad) * 90;
        const perpX = -Math.sin(rad) * 6;
        const perpY = Math.cos(rad) * 6;
        return (
          <g key={`spoke-${i}`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#D1D5DB" strokeWidth="7" />
            <polygon
              points={`${ax},${ay} ${x2 + perpX},${y2 + perpY} ${x2 - perpX},${y2 - perpY}`}
              fill="#D1D5DB"
            />
          </g>
        );
      })}

      {/* Center Hub */}
      <circle cx={cx} cy={cy} r="49" fill="#E5E7EB" />
      <text x={cx} y={cy - 4} textAnchor="middle" fontSize="18" fontWeight="800" fill="#1F2937" fontFamily="sans-serif">
        EKASA
      </text>
      <text x={cx} y={cy + 17} textAnchor="middle" fontSize="17" fontWeight="800" fill="#1F2937" fontFamily="sans-serif">
        Flower
      </text>

      {/* 12 Outer Nodes */}
      {nodes.map((n, i) => {
        const rad = (n.angleDeg * Math.PI) / 180;
        const ix = cx + Math.cos(rad) * iconR;
        const iy = cy + Math.sin(rad) * iconR;
        const lx = cx + Math.cos(rad) * (n.angleDeg === -90 || n.angleDeg === 90 ? 156 : labelR);
        const ly = cy + Math.sin(rad) * (n.angleDeg === -90 || n.angleDeg === 90 ? 152 : labelR - 4);
        const anchor =
          Math.abs(Math.cos(rad)) < 0.2 ? 'middle' : Math.cos(rad) > 0 ? 'start' : 'end';
        const tx =
          anchor === 'start' ? lx - 14 : anchor === 'end' ? lx + 14 : lx;

        return (
          <g key={`node-${i}`}>
            <circle cx={ix} cy={iy} r="20" fill={n.color} />
            <circle cx={ix} cy={iy} r="10" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeDasharray={i % 2 === 0 ? 'none' : '3 2'} />
            <circle cx={ix} cy={iy} r="3.2" fill="#FFFFFF" />
            {n.label.map((line, li) => (
              <text
                key={li}
                x={tx}
                y={ly + (li - (n.label.length - 1) / 2) * 14}
                textAnchor={anchor}
                fontSize="11.5"
                fontWeight="700"
                fill={n.color}
                fontFamily="sans-serif"
              >
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function ScallopedBox({
  fill,
  maxWidthClass = 'max-w-[555px]',
  children,
}: {
  fill: string;
  maxWidthClass?: string;
  children: ReactNode;
}) {
  const horizCount = 20;
  const vertCount = 6;
  return (
    <div className={`relative mx-auto ${maxWidthClass} px-11 py-7 text-[15px] leading-[1.6] text-[#141110]`}>
      {/* Solid inner body */}
      <div
        className="absolute inset-[10px] rounded-[6px] pointer-events-none"
        style={{ backgroundColor: fill }}
      />
      {/* Top scalloped edge */}
      <div
        className="absolute top-0 left-[6px] right-[6px] h-[24px] flex items-center justify-between pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        {Array.from({ length: horizCount }).map((_, idx) => (
          <span
            key={`t-${idx}`}
            className="w-[26px] h-[26px] rounded-full shrink-0 -mx-[3px]"
            style={{ backgroundColor: fill }}
          />
        ))}
      </div>
      {/* Bottom scalloped edge */}
      <div
        className="absolute bottom-0 left-[6px] right-[6px] h-[24px] flex items-center justify-between pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        {Array.from({ length: horizCount }).map((_, idx) => (
          <span
            key={`b-${idx}`}
            className="w-[26px] h-[26px] rounded-full shrink-0 -mx-[3px]"
            style={{ backgroundColor: fill }}
          />
        ))}
      </div>
      {/* Left scalloped edge */}
      <div
        className="absolute left-0 top-[8px] bottom-[8px] w-[24px] flex flex-col items-center justify-between pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        {Array.from({ length: vertCount }).map((_, idx) => (
          <span
            key={`l-${idx}`}
            className="w-[24px] h-[24px] rounded-full shrink-0 -my-[3px]"
            style={{ backgroundColor: fill }}
          />
        ))}
      </div>
      {/* Right scalloped edge */}
      <div
        className="absolute right-0 top-[8px] bottom-[8px] w-[24px] flex flex-col items-center justify-between pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        {Array.from({ length: vertCount }).map((_, idx) => (
          <span
            key={`r-${idx}`}
            className="w-[24px] h-[24px] rounded-full shrink-0 -my-[3px]"
            style={{ backgroundColor: fill }}
          />
        ))}
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}

function VakChannelIcon({ channel }: { channel: 'Visual' | 'Auditory' | 'Kinesthetic' }) {
  if (channel === 'Visual') {
    return (
      <svg viewBox="0 0 64 56" className="w-[54px] h-[46px] mb-1.5" aria-hidden="true">
        {/* Purple viewfinder brackets */}
        <path d="M12 18 V10 H20" fill="none" stroke="#8B3FD9" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M44 10 H52 V18" fill="none" stroke="#8B3FD9" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 38 V46 H20" fill="none" stroke="#8B3FD9" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M44 46 H52 V38" fill="none" stroke="#8B3FD9" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Eye outline & iris */}
        <path d="M16 28 C21 19 43 19 48 28 C43 37 21 37 16 28 Z" fill="#FFFFFF" stroke="#E2D6F5" strokeWidth="2" />
        <circle cx="32" cy="28" r="8" fill="#8B3FD9" />
        <circle cx="32" cy="28" r="4" fill="#1F2937" />
        <circle cx="34.5" cy="25.5" r="1.6" fill="#FFFFFF" />
      </svg>
    );
  }
  if (channel === 'Kinesthetic') {
    return (
      <svg viewBox="0 0 68 62" className="w-[60px] h-[54px] mb-1.5" aria-hidden="true">
        {/* Blue clipboard with slight tilt */}
        <g transform="rotate(10 38 32)">
          <rect x="20" y="10" width="32" height="42" rx="5" fill="#4A7BD0" stroke="#2D57A1" strokeWidth="2" />
          <rect x="24" y="15" width="24" height="33" rx="2.5" fill="#FDFBF7" />
          <rect x="29" y="6" width="14" height="7" rx="2.5" fill="#334155" />
          <circle cx="36" cy="9.5" r="1.6" fill="#E2E8F0" />
          {/* Checkboxes & lines */}
          <rect x="27" y="21" width="5" height="5" rx="1" fill="#3B82F6" />
          <line x1="34" y1="23.5" x2="45" y2="23.5" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="27" y="29" width="5" height="5" rx="1" fill="#F97316" />
          <line x1="34" y1="31.5" x2="45" y2="31.5" stroke="#F97316" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="27" y="37" width="5" height="5" rx="1" fill="#64748B" />
          <line x1="34" y1="39.5" x2="43" y2="39.5" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" />
        </g>
        {/* Angled pencil on left */}
        <g transform="rotate(-38 18 22)">
          <rect x="13" y="8" width="5" height="22" rx="1.2" fill="#F59E0B" stroke="#92400E" strokeWidth="1" />
          <polygon points="13,30 18,30 15.5,35" fill="#FDE68A" />
          <polygon points="14.7,33.3 16.3,33.3 15.5,35" fill="#1F2937" />
          <rect x="13" y="6" width="5" height="3.5" rx="0.8" fill="#3B82F6" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 72 60" className="w-[64px] h-[54px] mb-1.5" aria-hidden="true">
      {/* Headset band */}
      <path d="M12 31 C12 14 22 8 31 11 C38 13 40 21 38 30" fill="none" stroke="#6488C4" strokeWidth="5.5" strokeLinecap="round" />
      <rect x="8" y="24" width="7" height="16" rx="3.5" fill="#7D9CCF" stroke="#47669C" strokeWidth="1.2" />
      {/* Ear illustration */}
      <path d="M22 25 C22 14 35 12 40 21 C44 28 41 37 39 42 C37 49 28 52 24 46 C22 43 24 38 22 33 Z" fill="#F2C7BA" stroke="#B67B6C" strokeWidth="1.5" />
      <path d="M27 24 C29 19 35 20 36 26 C37 31 32 33 32 38 C32 41 28 42 27 39" fill="none" stroke="#B67B6C" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="36" cy="36" r="3" fill="#2563EB" />
      {/* Pink soundwaves */}
      <path d="M47 22 C52 27 52 37 47 42" fill="none" stroke="#E889C1" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M53 18 C60 25 60 39 53 46" fill="none" stroke="#E889C1" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M59 14 C68 23 68 41 59 50" fill="none" stroke="#F0A5D2" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function EkasaSeedReportBook({
  assessment,
  report,
  mediaMap,
  includeBrandPages,
  showAllTenCareers = true,
  brandConfig = DEFAULT_REPORT_BRAND_CONFIG,
  onQuickUploadMedia,
  visualEditMode = false,
  visualOverrides,
  onChangeVisualOverrides,
  onVisualNotify,
}: EkasaSeedReportBookProps) {
  const { coreData, phrasing } = report;
  const bookRef = useRef<HTMLDivElement | null>(null);
  const imgSwapInputRef = useRef<HTMLInputElement | null>(null);
  const pendingImgSlotRef = useRef<{
    slotKey: string;
    mediaHint?: 'face' | 'handwriting';
  } | null>(null);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const firstName = getFirstName(assessment.clientName);
  const primaryBird = coreData.innerBird;
  const secondaryBird = coreData.outerBird;
  const primaryName = formatBirdName(primaryBird);
  const secondaryName = formatBirdName(secondaryBird);
  const primaryMeta = BIRD_ARCHETYPE_META[primaryBird];
  const secondaryMeta = BIRD_ARCHETYPE_META[secondaryBird];
  const pairLabel = `${primaryName}-${secondaryName}`;

  const facePhotoUrl = mediaMap.face?.dataUrl?.startsWith('data:image/')
    ? mediaMap.face.dataUrl
    : undefined;
  const handwritingPhotoUrl = mediaMap.handwriting?.dataUrl?.startsWith('data:image/')
    ? mediaMap.handwriting.dataUrl
    : undefined;
  const geniusInsightsPhotoUrl = mediaMap.genius_insights?.dataUrl?.startsWith('data:image/')
    ? mediaMap.genius_insights.dataUrl
    : undefined;

  const tpl = resolveReportTemplateConfig(brandConfig);
  const assessmentDateFormatted = formatReadableDate(
    assessment.reportGeneratedAt || coreData.calculatedAtIso
  );
  const dobFormatted = formatReadableDate(assessment.birthDate);

  // Dynamic report layout & sequential page numbering
  const paei = coreData.paeiProfile;
  const customSkillOutputs = (coreData.skillModelOutputs || []).filter((m) => m.isCustom);
  const layout = resolveEffectiveReportLayout(coreData.reportLayout, includeBrandPages);
  const effectiveShowAllTenCareers =
    coreData.reportLayout !== undefined ? layout.showAllTenCareers : showAllTenCareers;
  const paeiWeightPct = coreData.weightsUsed?.personality?.adizesPaei ?? 0;
  const paeiMatchesMain = Boolean(
    paei &&
      (paeiWeightPct >= 50 ||
        (paei.primaryBird === primaryBird && paei.secondaryBird === secondaryBird))
  );

  // Chakras availability check (needed before building outline)
  const chakraProvided = Boolean(
    coreData.chakraProvided && coreData.chakraCenters && coreData.chakraCenters.length === 7
  );
  const effectiveShowCoverAndWelcome = layout.includeBrandPages && tpl.showCoverAndWelcome;
  const effectiveShowFounders = layout.includeBrandPages && tpl.showFoundersPage;
  const effectiveShowHandwriting = layout.includeHandwriting && tpl.showHandwritingPage;
  const effectiveShowAstrology =
    layout.includeAstrologyAndNumerology && tpl.showAstrologyAndNumerology;
  const effectiveIncludeChakras = shouldIncludeChakraPage({
    layout,
    templateConfig: tpl,
    chakraProvided,
    hasChakraScreenshot: Boolean(geniusInsightsPhotoUrl),
  });
  const effectiveShowNotes = layout.includeNotes && tpl.showNotesPage;
  const effectiveShowBackCover = layout.includeBrandPages && tpl.showBackCover;

  const effectiveOverrides = useMemo(
    () =>
      mergeVisualOverrides(
        tpl.visualOverrides,
        visualOverrides !== undefined ? visualOverrides : coreData.visualOverrides
      ),
    [tpl.visualOverrides, visualOverrides, coreData.visualOverrides]
  );

  // Keep fresh refs for DOM event listeners in Visual Edit Mode
  const latestOverridesRef = useRef<ReportVisualOverrides>(effectiveOverrides);
  latestOverridesRef.current = effectiveOverrides;
  const latestOnChangeRef = useRef(onChangeVisualOverrides);
  latestOnChangeRef.current = onChangeVisualOverrides;
  const latestOnQuickUploadRef = useRef(onQuickUploadMedia);
  latestOnQuickUploadRef.current = onQuickUploadMedia;
  const latestNotifyRef = useRef(onVisualNotify);
  latestNotifyRef.current = onVisualNotify;

  const dynamicOutline = getEkasaReportOutline(
    layout.includeBrandPages,
    Boolean(paei),
    layout,
    customSkillOutputs.length > 0,
    {
      templateConfig: tpl,
      chakraProvided,
      hasChakraScreenshot: Boolean(geniusInsightsPhotoUrl),
      visualOverrides: visualOverrides !== undefined ? visualOverrides : coreData.visualOverrides,
    }
  );
  const pageNoMap = new Map<string, number>(
    dynamicOutline.map((item) => [item.anchorId, item.pageNumber])
  );
  const pageLabelMap = useMemo(
    () => new Map<string, string>(dynamicOutline.map((item) => [item.anchorId, item.shortLabel])),
    [dynamicOutline]
  );
  const getPageNo = (anchorId: string, fallback: number) => pageNoMap.get(anchorId) ?? fallback;

  // Deterministic DOM tagging & replay for inline text edits and image swaps (works in Read, Edit, Print & HTML Export)
  useEffect(() => {
    const root = bookRef.current;
    if (!root) return;

    const BLOCK_TAGS = new Set([
      'DIV',
      'P',
      'UL',
      'OL',
      'LI',
      'TABLE',
      'THEAD',
      'TBODY',
      'TR',
      'SECTION',
      'H1',
      'H2',
      'H3',
      'H4',
      'SVG',
      'IMG',
    ]);

    const pages = root.querySelectorAll<HTMLElement>('section.ekasa-page[id^="report-page-"]');
    const textEdits = effectiveOverrides.inlineTextEdits || {};
    const imgEdits = effectiveOverrides.imageOverrides || {};

    pages.forEach((section) => {
      const pageId = section.id;
      let textIdx = 0;

      const candidates = section.querySelectorAll<HTMLElement>(
        'h1, h2, h3, h4, p, li, td, th, div, span'
      );
      candidates.forEach((el) => {
        if (
          el.closest('[data-ek-canvas-layer]') ||
          el.closest('.no-print') ||
          el.closest('svg') ||
          el.closest('footer') ||
          el.closest('button') ||
          el.closest('label')
        ) {
          return;
        }
        // Skip if a parent element was already tagged as an editable text slot
        const parentSlot = el.parentElement?.closest('[data-ek-text-slot]');
        if (parentSlot && parentSlot !== el) return;

        // Check if this element is a clean leaf text block (no block-level children)
        let hasBlockChild = false;
        for (let i = 0; i < el.children.length; i++) {
          const child = el.children[i];
          if (BLOCK_TAGS.has(child.tagName.toUpperCase())) {
            hasBlockChild = true;
            break;
          }
        }
        if (hasBlockChild) return;

        const rawText = (el.textContent || '').trim();
        if (!rawText) return;

        const slotKey = `${pageId}::t${textIdx++}`;
        el.dataset.ekTextSlot = slotKey;
        if (el.dataset.ekOrigText === undefined) {
          el.dataset.ekOrigText = el.textContent || '';
        }

        const isFocused = document.activeElement === el;
        if (!isFocused) {
          if (Object.prototype.hasOwnProperty.call(textEdits, slotKey)) {
            const overrideVal = textEdits[slotKey];
            if (el.textContent !== overrideVal) {
              el.textContent = overrideVal;
            }
            el.dataset.ekEdited = '1';
          } else if (el.dataset.ekEdited === '1' && el.dataset.ekOrigText !== undefined) {
            el.textContent = el.dataset.ekOrigText;
            delete el.dataset.ekEdited;
          }
        }
      });

      // Tag & replay content images on this sheet
      let imgIdx = 0;
      const imgs = section.querySelectorAll<HTMLImageElement>('img:not([data-ek-page-bg="true"])');
      imgs.forEach((img) => {
        if (img.closest('[data-ek-canvas-layer]') || img.closest('.no-print')) return;
        const slotKey = `${pageId}::img${imgIdx++}`;
        img.dataset.ekImgSlot = slotKey;
        if (img.dataset.ekOrigSrc === undefined) {
          img.dataset.ekOrigSrc = img.getAttribute('src') || '';
        }
        if (visualEditMode) {
          img.title = 'Click or drop an image file here to replace this picture';
        } else if (img.title === 'Click or drop an image file here to replace this picture') {
          img.removeAttribute('title');
        }
        if (Object.prototype.hasOwnProperty.call(imgEdits, slotKey)) {
          const nextSrc = imgEdits[slotKey];
          if (img.getAttribute('src') !== nextSrc) {
            img.src = nextSrc;
          }
          img.dataset.ekImgEdited = '1';
        } else if (img.dataset.ekImgEdited === '1' && img.dataset.ekOrigSrc !== undefined) {
          img.src = img.dataset.ekOrigSrc;
          delete img.dataset.ekImgEdited;
        }
      });
    });
  }, [
    effectiveOverrides,
    visualEditMode,
    includeBrandPages,
    assessment.clientName,
    report.integrityHash,
  ]);

  // Interactive Click-to-Edit Text & Click/Drop Image Replacement when Visual Edit Mode is active
  useEffect(() => {
    const root = bookRef.current;
    if (!root || !visualEditMode) return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-ek-canvas-layer]') || target.closest('.no-print')) return;

      const imgEl = target.closest<HTMLImageElement>('img[data-ek-img-slot]');
      if (imgEl && imgEl.dataset.ekImgSlot) {
        e.preventDefault();
        e.stopPropagation();
        setSelectedElementId(null);
        const pageId = imgEl.closest('section')?.id || '';
        const alt = (imgEl.getAttribute('alt') || '').toLowerCase();
        let mediaHint: 'face' | 'handwriting' | undefined;
        if (pageId === 'report-page-05' && !alt.includes('bird')) {
          mediaHint = 'face';
        } else if (pageId === 'report-page-15') {
          mediaHint = 'handwriting';
        }
        pendingImgSlotRef.current = { slotKey: imgEl.dataset.ekImgSlot, mediaHint };
        imgSwapInputRef.current?.click();
        return;
      }

      const textEl = target.closest<HTMLElement>('[data-ek-text-slot]');
      if (textEl && textEl.dataset.ekTextSlot) {
        setSelectedElementId(null);
        if (textEl.getAttribute('contenteditable') !== 'true') {
          textEl.setAttribute('contenteditable', 'true');
          textEl.setAttribute('spellcheck', 'true');
          textEl.focus();
        }
        return;
      }

      setSelectedElementId(null);
    };

    const handleFocusOut = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.dataset.ekTextSlot) return;
      target.removeAttribute('contenteditable');

      const slotKey = target.dataset.ekTextSlot;
      const nextVal = target.textContent ?? '';
      const origVal = target.dataset.ekOrigText ?? '';
      const onChange = latestOnChangeRef.current;
      if (!onChange) return;

      const base = latestOverridesRef.current;
      const nextEdits = { ...(base.inlineTextEdits || {}) };
      if (nextVal.trim() === origVal.trim()) {
        delete nextEdits[slotKey];
      } else {
        nextEdits[slotKey] = nextVal;
      }
      onChange({
        ...base,
        inlineTextEdits: nextEdits,
      });
    };

    const handleDragOver = (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      const imgEl = target?.closest<HTMLImageElement>('img[data-ek-img-slot]');
      if (imgEl && e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const handleDrop = async (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      const imgEl = target?.closest<HTMLImageElement>('img[data-ek-img-slot]');
      const file = e.dataTransfer?.files?.[0];
      if (!imgEl || !imgEl.dataset.ekImgSlot || !file || !file.type.startsWith('image/')) return;
      e.preventDefault();
      e.stopPropagation();
      const slotKey = imgEl.dataset.ekImgSlot;
      try {
        const compressed = await compressImageFile(file, 900, 0.8);
        const onChange = latestOnChangeRef.current;
        if (onChange) {
          const base = latestOverridesRef.current;
          onChange({
            ...base,
            imageOverrides: {
              ...(base.imageOverrides || {}),
              [slotKey]: compressed.dataUrl,
            },
          });
          latestNotifyRef.current?.('Replaced image directly on the report sheet.');
        }
      } catch {
        latestNotifyRef.current?.('Could not read dropped image file.');
      }
    };

    root.addEventListener('click', handleClick);
    root.addEventListener('focusout', handleFocusOut);
    root.addEventListener('dragover', handleDragOver);
    root.addEventListener('drop', handleDrop);
    return () => {
      root.removeEventListener('click', handleClick);
      root.removeEventListener('focusout', handleFocusOut);
      root.removeEventListener('dragover', handleDragOver);
      root.removeEventListener('drop', handleDrop);
    };
  }, [visualEditMode]);

  const handleSwapImgFileChange = async (file: File) => {
    const pending = pendingImgSlotRef.current;
    pendingImgSlotRef.current = null;
    if (!pending) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.8);
      if (pending.mediaHint && latestOnQuickUploadRef.current) {
        void latestOnQuickUploadRef.current(pending.mediaHint, file);
      }
      const onChange = latestOnChangeRef.current;
      if (onChange) {
        const base = latestOverridesRef.current;
        onChange({
          ...base,
          imageOverrides: {
            ...(base.imageOverrides || {}),
            [pending.slotKey]: compressed.dataUrl,
          },
        });
        latestNotifyRef.current?.('Updated image directly on the report.');
      }
    } catch {
      latestNotifyRef.current?.('Could not process that image file.');
    }
  };

  // Brain Dominance
  const brain = coreData.brainDominance ?? {
    leftBrainPct: 50,
    rightBrainPct: 50,
    dominantSide: 'Whole-Brain Balanced' as const,
    leftBrainStrengths: [],
    rightBrainStrengths: [],
    summary: '',
  };

  // Learning Type (Top 3 sorted by %)
  const lp = coreData.learningProfile ?? {
    cognitivePct: 32,
    reflectivePct: 29,
    affectivePct: 20,
    integrativePct: 19,
    primaryStyle: 'Cognitive Learner' as const,
    secondaryStyle: 'Reflective Learner' as const,
    summary: '',
  };
  const learningEntries = [
    {
      name: 'Cognitive Learner',
      pct: lp.cognitivePct,
      desc: `${firstName}, you learn best by understanding how and why things work. Clear logic, structured explanations and facts you can verify help you grow.`,
    },
    {
      name: 'Reflective Learner',
      pct: lp.reflectivePct,
      desc: 'You also like to think things over quietly and in depth. Time to read, reflect and connect ideas brings out your best.',
    },
    {
      name: 'Affective Learner',
      pct: lp.affectivePct,
      desc: 'A respectful, supportive setting and a clear purpose keep you motivated and engaged.',
    },
    {
      name: 'Integrative Learner',
      pct: lp.integrativePct,
      desc: 'Connecting theory with real-life examples helps you turn insight into confident action.',
    },
  ].sort((a, b) => b.pct - a.pct);
  const LEARNING_CARD_COLORS = ['#E1FDE3', '#E4E3FA', '#F6E99C'] as const;
  const rawTop3 = learningEntries.slice(0, 3);
  const top3Sum = Math.max(1, rawTop3.reduce((acc, item) => acc + item.pct, 0));
  const top3Pct0 = Number(((rawTop3[0].pct / top3Sum) * 100).toFixed(1));
  const top3Pct1 = Number(((rawTop3[1].pct / top3Sum) * 100).toFixed(1));
  const top3Pct2 = Number((100 - top3Pct0 - top3Pct1).toFixed(1));
  const top3Learning = [
    { ...rawTop3[0], displayPct: top3Pct0.toFixed(1), bg: LEARNING_CARD_COLORS[0] },
    { ...rawTop3[1], displayPct: top3Pct1.toFixed(1), bg: LEARNING_CARD_COLORS[1] },
    { ...rawTop3[2], displayPct: top3Pct2.toFixed(1), bg: LEARNING_CARD_COLORS[2] },
  ];

  // VAK Knowledge Acquiring
  const vak = coreData.knowledgeAcquiring ?? {
    visualPct: 39,
    auditoryPct: 30,
    kinestheticPct: 31,
    primaryChannel: 'Visual' as const,
    secondaryChannel: 'Kinesthetic' as const,
    recommendations: [],
  };
  const vakEntries = [
    {
      key: 'Visual' as const,
      pct: vak.visualPct,
      tip: 'Mind maps, diagrams and flowcharts help you see the whole picture.',
    },
    {
      key: 'Kinesthetic' as const,
      pct: vak.kinestheticPct,
      tip: 'Hands-on practice and movement help you turn ideas into action.',
    },
    {
      key: 'Auditory' as const,
      pct: vak.auditoryPct,
      tip: 'You learn best by listening and talking it through.',
    },
  ].sort((a, b) => b.pct - a.pct);
  const vakPrimary = vakEntries[0];
  const vakSecond = vakEntries[1];
  const vakThird = vakEntries[2];

  // Leadership chevrons (Page 11)
  const relLead = coreData.leadershipPairs?.relationshipPct ?? coreData.leadership.relationshipOriented ?? 52;
  const taskLead = coreData.leadershipPairs?.taskPct ?? coreData.leadership.taskOriented ?? 48;
  const objLead = coreData.leadershipPairs?.objectDrivenPct ?? coreData.leadership.objectDriven ?? 56;
  const conLead = coreData.leadershipPairs?.conceptDrivenPct ?? coreData.leadership.conceptDriven ?? 44;

  // Hobby skills normalized to sum to 100.0% (Page 12)
  const rawHobbies = (
    coreData.hobbySkillScores && coreData.hobbySkillScores.length > 0
      ? coreData.hobbySkillScores
      : coreData.hobbySkills.map((skill, idx) => ({
          skill,
          fitPct: Math.max(76, 92 - idx * 3),
          category: 'Personality Alignment',
        }))
  ).slice(0, 5);
  const hobbySum = Math.max(1, rawHobbies.reduce((acc, h) => acc + h.fitPct, 0));
  const hobbyBars = rawHobbies.map((h) => ({
    ...h,
    sharePct: Number(((h.fitPct / hobbySum) * 100).toFixed(1)),
  }));

  // 10 Subjective / Career Skills table (Page 13)
  const subjectiveRows = (
    coreData.careerDomains && coreData.careerDomains.length > 0
      ? coreData.careerDomains.slice(0, showAllTenCareers ? 10 : 6).map((c, idx) => ({
          skillArea: c.domain,
          rating: c.alignmentScore >= 86 || idx < 5 ? '(5/5)' : '(4/5)',
          description: phrasing.careerRationales[idx]?.rationale || c.skillBasis,
        }))
      : (coreData.subjectiveSkills || []).slice(0, 10).map((s, idx) => ({
          skillArea: s.skill,
          rating: s.scorePct >= 86 || idx < 5 ? '(5/5)' : '(4/5)',
          description: s.basis,
        }))
  );

  // IEACS normalized to 100.0% (Page 14)
  const iqRaw = coreData.iaceq.iq || 80;
  const aqRaw = coreData.iaceq.aq || 75;
  const cqRaw = coreData.iaceq.cq || 72;
  const eqRaw = coreData.iaceq.eq || 82;
  const ieacsSum = Math.max(1, iqRaw + aqRaw + cqRaw + eqRaw);
  const esPct = Number(((eqRaw / ieacsSum) * 100).toFixed(1));
  const isPct = Number(((iqRaw / ieacsSum) * 100).toFixed(1));
  const asPct = Number(((aqRaw / ieacsSum) * 100).toFixed(1));
  const csPct = Number((100 - esPct - isPct - asPct).toFixed(1));
  const ieacsRanking = [
    { code: 'ES', pct: esPct },
    { code: 'IS', pct: isPct },
    { code: 'AS', pct: asPct },
    { code: 'CS', pct: csPct },
  ]
    .sort((a, b) => b.pct - a.pct)
    .map((x) => x.code)
    .join(' > ');

  // 12 Personality Traits (Page 7) — use exact PAEI confirmed 12 traits when PAEI matches primary/secondary result
  const primaryTraits = ARCHETYPE_12_TRAITS[primaryBird];
  const secondaryTraits = ARCHETYPE_12_TRAITS[secondaryBird];
  const traits12 =
    paeiMatchesMain && paei && paei.confirmedTraits && paei.confirmedTraits.length === 12
      ? paei.confirmedTraits.map((t) => t.trait)
      : primaryBird === secondaryBird
        ? primaryTraits
        : [
            primaryTraits[0], primaryTraits[1], secondaryTraits[0],
            primaryTraits[2], primaryTraits[3], secondaryTraits[1],
            primaryTraits[4], primaryTraits[5], secondaryTraits[2],
            primaryTraits[6], primaryTraits[7], secondaryTraits[3],
          ];

  // Astrology & Dasha (Pages 16–17)
  const dashas = (coreData.dashaTimeline || []).slice(0, 6);
  const currentYear = new Date().getFullYear();
  const activeDasha =
    coreData.dashaTimeline.find((d) => currentYear >= d.startYear && currentYear <= d.endYear) ||
    coreData.dashaTimeline[0];
  const activeAntardasha = computeCurrentAntardasha(activeDasha);
  const moonPos = coreData.astrologySummary.planetaryPositions?.find((p) =>
    p.body.toLowerCase().includes('moon')
  );
  const moonDegStr = moonPos
    ? `${Math.floor(moonPos.degree)}°${String(Math.round((moonPos.degree % 1) * 60)).padStart(2, '0')}′`
    : '';

  // Numerology (Page 18)
  const num = coreData.numerology;
  void computeDestinyMathBreakdown(assessment.birthDate, num.lifePathNumber);

  // Chakras (Page 19)
  const chakraCenters = coreData.chakraCenters || [];
  const totalChakraEnergy = chakraProvided
    ? Math.round(chakraCenters.reduce((a, c) => a + c.balanceScore, 0) / 7)
    : null;

  const chakraLayout = [
    { key: 'Crown', sanskrit: 'SAHASRARA', eng: '(Crown)', side: 'left' as const, color: '#D946EF', glyph: 'ॐ', idx: 6 },
    { key: 'Third Eye', sanskrit: 'AJNA', eng: '(Third Eye)', side: 'right' as const, color: '#6366F1', glyph: 'ॐ', idx: 5 },
    { key: 'Throat', sanskrit: 'VISHUDDHA', eng: '(Throat)', side: 'left' as const, color: '#38BDF8', glyph: 'हं', idx: 4 },
    { key: 'Heart', sanskrit: 'ANAHATA', eng: '(Heart)', side: 'right' as const, color: '#84CC16', glyph: 'यं', idx: 3 },
    { key: 'Solar Plexus', sanskrit: 'MANIPURA', eng: '(Solar Plexus)', side: 'left' as const, color: '#FACC15', glyph: 'रं', idx: 2 },
    { key: 'Sacral', sanskrit: 'SVADHISHTHANA', eng: '(Sacral)', side: 'right' as const, color: '#FB923C', glyph: 'वं', idx: 1 },
    { key: 'Root', sanskrit: 'MULADHARA', eng: '(Root)', side: 'left' as const, color: '#EF4444', glyph: 'लं', idx: 0 },
  ];

  const hobbyNamesText = hobbyBars
    .slice(0, 3)
    .map((h) => h.skill.toLowerCase())
    .join(', ');
  const topCareerNames = subjectiveRows
    .slice(0, 5)
    .map((r) => r.skillArea.split('/')[0].trim())
    .join(', ');

  const displayedSubjectiveRows = effectiveShowAllTenCareers
    ? subjectiveRows
    : subjectiveRows.slice(0, 6);

  const visualContextValue: VisualBookContextValue = useMemo(
    () => ({
      editMode: visualEditMode,
      overrides: effectiveOverrides,
      onChangeOverrides: onChangeVisualOverrides,
      selectedElementId,
      onSelectElement: setSelectedElementId,
      pageLabels: pageLabelMap,
      onNotify: onVisualNotify,
    }),
    [
      visualEditMode,
      effectiveOverrides,
      onChangeVisualOverrides,
      selectedElementId,
      pageLabelMap,
      onVisualNotify,
    ]
  );

  return (
    <ShowPageNumbersContext.Provider value={tpl.showPageNumbers}>
    <VisualBookContext.Provider value={visualContextValue}>
    <div
      ref={bookRef}
      className={`ekasa-report-book space-y-6 print:space-y-0 ${
        visualEditMode ? 'ek-visual-edit-active' : ''
      }`}
    >
      {/* Hidden input used when clicking any report image in Visual Edit Mode */}
      <input
        ref={imgSwapInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden no-print"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void handleSwapImgFileChange(f);
        }}
      />

      <OrderedReportPages
        pageOrder={effectiveOverrides.pageOrder}
        hiddenPageIds={effectiveOverrides.hiddenPageIds}
      >
      {/* ==================== PAGE 1: CRIMSON GOLD MEDALLION COVER ==================== */}
      {effectiveShowCoverAndWelcome && (
        <section
          id="report-page-01"
          className="ekasa-page relative overflow-hidden"
          style={{ backgroundColor: '#72080E' }}
        >
          <img
            src={effectiveOverrides.pageBackgrounds?.['report-page-01'] || '/assets/ekasa-seed/page-01.jpg'}
            alt="EKASA Report Cover"
            data-ek-page-bg="true"
            className="w-full h-full object-cover absolute inset-0 select-none"
          />
          {/* Clean crimson cover mask over the template bottom caption, displaying bold gold Client Name */}
          <div
            className="absolute inset-x-[18mm] bottom-[15mm] py-4 flex items-center justify-center text-center z-10"
            style={{
              background:
                'radial-gradient(ellipse at center, #6F070D 58%, rgba(111,7,13,0.95) 85%, rgba(111,7,13,0) 100%)',
            }}
          >
            <div
              className="ekasa-book-display text-[28px] font-bold tracking-[0.06em] uppercase"
              style={{
                color: '#F5CA3F',
                textShadow: '0 2px 6px rgba(0,0,0,0.45)',
              }}
            >
              {assessment.clientName}
            </div>
          </div>
          <ReportPageCanvasOverlay
            pageId="report-page-01"
            pageLabel={pageLabelMap.get('report-page-01') || 'Cover'}
            editMode={visualEditMode}
            overrides={effectiveOverrides}
            onChangeOverrides={onChangeVisualOverrides}
            selectedElementId={selectedElementId}
            onSelectElement={setSelectedElementId}
            onNotify={onVisualNotify}
          />
        </section>
      )}

      {/* ==================== PAGE 2: WELCOMES YOU TO EKASA ==================== */}
      {effectiveShowCoverAndWelcome && (
        <ParchmentPage id="report-page-02" pageNumber={getPageNo('report-page-02', 2)}>
          <div className="flex flex-col items-center text-center pt-1">
            {/* Top Arch Point Logo (or custom uploaded studio logo) */}
            <div className="mb-3 flex flex-col items-center">
              {brandConfig.logoDataUrl ? (
                <img
                  src={brandConfig.logoDataUrl}
                  alt={brandConfig.companyName || 'Arch Point'}
                  className="h-[54px] w-auto object-contain"
                />
              ) : (
                <svg viewBox="0 0 320 74" className="h-[52px] w-auto" role="img" aria-label="Arch Point">
                  <path d="M40 50 C76 14 146 2 206 20 C228 27 244 37 254 46" stroke="#0A4B94" strokeWidth="5.5" fill="none" strokeLinecap="round" />
                  <path d="M52 50 C88 22 150 13 206 29 C226 35 240 42 250 49" stroke="#F8BE00" strokeWidth="8" fill="none" strokeLinecap="round" />
                  <path d="M36 56 L47 56 L43 70 L32 70 Z" fill="#030764" />
                  <path d="M51 56 L70 56 L64 70 L47 70 Z" fill="#EE7812" />
                  <circle cx="261" cy="51" r="4.5" fill="#EE7812" />
                  <text x="80" y="65" fontFamily="Arial, sans-serif" fontWeight="900" fontSize="22" letterSpacing="1" fill="#18181B">
                    ARCH POINT
                  </text>
                </svg>
              )}
              <div className="text-[11px] italic text-[#3B3330] -mt-1">
                {brandConfig.tagline || 'Your dream is our mission'}
              </div>
            </div>

            <div className="text-[21px] font-bold text-[#141110] mt-2">{tpl.welcomeHeading}</div>

            <h1
              className="ekasa-book-display text-[46px] font-semibold tracking-[0.06em] mt-2 leading-none"
              style={{ color: '#8A1219' }}
            >
              EKASA
            </h1>

            <p className="text-[15.5px] mt-2" style={{ color: '#8A1219' }}>
              {tpl.welcomeSubtitle}
            </p>

            <p className="mt-5 max-w-[565px] text-justify text-[15.5px] leading-[1.62] text-[#1A1615]">
              {tpl.welcomeIntro}
            </p>

            <div className="mt-4 w-full flex justify-center">
              <EkasaFlowerDiagram includeChakras={effectiveIncludeChakras} />
            </div>
          </div>
        </ParchmentPage>
      )}

      {/* ==================== PAGE 3: CONGRATULATIONS ==================== */}
      {effectiveShowCoverAndWelcome && (
        <ParchmentPage id="report-page-03" pageNumber={getPageNo('report-page-03', 3)}>
          <div className="flex-1 flex flex-col justify-between py-4">
            <div className="text-center space-y-5">
              <div className="text-[22px] italic font-semibold text-[#231D1C]">
                {tpl.congratsSubtitle}
              </div>
              <div className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
                Dear {firstName}
              </div>

              {/* Celebratory CONGRATULATIONS ribbon */}
              <div className="py-1 flex justify-center">
                <svg viewBox="0 0 360 110" className="w-[270px] h-[86px]" aria-label="Congratulations">
                  {/* Top starburst rays */}
                  <line x1="118" y1="22" x2="106" y2="11" stroke="#8A1219" strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="136" y1="16" x2="134" y2="4" stroke="#8A1219" strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="156" y1="16" x2="162" y2="5" stroke="#8A1219" strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="175" y1="22" x2="188" y2="14" stroke="#8A1219" strokeWidth="2.4" strokeLinecap="round" />
                  {/* Bottom starburst rays */}
                  <line x1="196" y1="86" x2="186" y2="96" stroke="#8A1219" strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="215" y1="90" x2="214" y2="103" stroke="#8A1219" strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="234" y1="90" x2="241" y2="101" stroke="#8A1219" strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="252" y1="83" x2="266" y2="91" stroke="#8A1219" strokeWidth="2.4" strokeLinecap="round" />
                  {/* Ribbon swoosh */}
                  <path d="M26 78 C110 42 232 96 322 44" stroke="#8A1219" strokeWidth="3.2" fill="none" strokeLinecap="round" />
                  <path d="M56 34 C142 18 228 60 330 22" stroke="#8A1219" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                  <text
                    x="180"
                    y="64"
                    textAnchor="middle"
                    fontSize="27"
                    fontWeight="900"
                    letterSpacing="1.5"
                    fill="#FFFFFF"
                    stroke="#8A1219"
                    strokeWidth="2.4"
                    paintOrder="stroke"
                    fontFamily="sans-serif"
                  >
                    CONGRATULATIONS
                  </text>
                  <circle cx="92" cy="18" r="2.2" fill="#8A1219" />
                  <circle cx="272" cy="76" r="2.2" fill="#8A1219" />
                  <circle cx="152" cy="88" r="2.2" fill="#8A1219" />
                </svg>
              </div>

              <div className="max-w-[540px] mx-auto space-y-6 text-[16px] leading-[1.68] text-[#1D1816]">
                <p className="whitespace-pre-line">{tpl.congratsLead}</p>

                <p>{tpl.congratsQuote}</p>

                <p>
                  Wishing you growth, clarity, and endless possibilities as you explore your
                </p>

                <div className="pt-1 text-[15px] tracking-[0.04em] text-[#1A1615]">
                  <div>EKASA</div>
                  <div className="mt-1">EMOTIONAL KNOWLEDGE APTITUDE &amp; STRENGTH AWARENESS</div>
                </div>

                <div className="pt-4">
                  <div>Warm regards,</div>
                  <div className="font-bold mt-1">
                    {brandConfig.companyName || 'Arch Point Wellness'}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-8 pl-2 text-[17px] font-bold text-[#1A1615] leading-snug">
              <div>Founder</div>
              <div>{brandConfig.companyName || 'Arch Point Wellness'}</div>
            </div>
          </div>
        </ParchmentPage>
      )}

      {/* ==================== PAGE 4: FOUNDER'S MESSAGE (AUTHENTIC ARCH POINT PAGE) ==================== */}
      {effectiveShowFounders && (
        <section
          id="report-page-04"
          className="ekasa-page relative overflow-hidden"
          style={{ backgroundColor: '#FDF8EE' }}
        >
          <img
            src={effectiveOverrides.pageBackgrounds?.['report-page-04'] || '/assets/ekasa-seed/page-04.jpg'}
            alt="Founder's Message — Ar. Amit Khandelwal & Ar. Poonam Jain"
            data-ek-page-bg="true"
            className="w-full h-full object-cover select-none"
          />
          <ReportPageCanvasOverlay
            pageId="report-page-04"
            pageLabel={pageLabelMap.get('report-page-04') || 'Founders'}
            editMode={visualEditMode}
            overrides={effectiveOverrides}
            onChangeOverrides={onChangeVisualOverrides}
            selectedElementId={selectedElementId}
            onSelectElement={setSelectedElementId}
            onNotify={onVisualNotify}
          />
        </section>
      )}

      {/* ==================== PAGE 5: CLIENT PROFILE, VISION & DISCLAIMER ==================== */}
      {layout.includePersonality && (
      <ParchmentPage id="report-page-05" pageNumber={getPageNo('report-page-05', 5)}>
        <div className="flex-1 flex flex-col justify-between pt-2">
          <div>
            {tpl.showAssessmentDatePlace && (
              <div className="text-center">
                <h2 className="text-[24px] font-semibold" style={{ color: '#8A1219' }}>
                  Date &amp; Place of Assessment
                </h2>
                <div className="text-[16px] text-[#221C1B] mt-1">
                  {assessmentDateFormatted} - {assessment.birthPlace || 'Jaipur'}
                </div>
              </div>
            )}

            {/* Dual Gold Circular Frames + Center Identity */}
            <div className={`grid grid-cols-12 items-center gap-3 ${tpl.showAssessmentDatePlace ? 'mt-7' : 'mt-10'}`}>
              {/* Left: Primary Bird Emblem */}
              <div className="col-span-4 flex justify-center">
                <div className="w-[172px] h-[172px] rounded-full p-[4px] border-[2.5px] border-[#C9A24B] bg-[#FDF8EE] flex items-center justify-center">
                  <div className="w-full h-full rounded-full border border-[#D9B86A] overflow-hidden bg-[#FDF8EE] flex items-center justify-center">
                    <img
                      src={EKASA_BIRD_ARTWORK[primaryBird]}
                      alt={`${primaryName} Personality Bird`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>

              {/* Center: Client Name, DOB, Birth Place */}
              <div className="col-span-4 text-center space-y-2.5 px-1">
                <div className="text-[17px] font-bold uppercase tracking-[0.03em] text-[#141110]">
                  {assessment.clientName}
                </div>
                {tpl.showClientDobAndBirthPlace && (
                  <div className="text-[13.5px] text-[#2B2422] leading-relaxed">
                    <div>DOB: {dobFormatted}</div>
                    <div>Birth Place : {assessment.birthPlace || '—'}</div>
                  </div>
                )}
              </div>

              {/* Right: Client Face Portrait */}
              <div className="col-span-4 flex justify-center">
                <div className="relative group w-[172px] h-[172px] rounded-full p-[4px] border-[2.5px] border-[#C9A24B] bg-[#FDF8EE] flex items-center justify-center">
                  <div className="w-full h-full rounded-full border border-[#D9B86A] overflow-hidden bg-slate-100 flex items-center justify-center">
                    {facePhotoUrl ? (
                      <img
                        src={facePhotoUrl}
                        alt={assessment.clientName}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="text-center px-3 text-[11px] text-slate-500">
                        Client Portrait
                      </div>
                    )}
                  </div>
                  {onQuickUploadMedia && (
                    <label className="no-print absolute bottom-1 right-1 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#1E3A5F] text-white text-[10px] font-sans font-medium cursor-pointer shadow opacity-90 hover:opacity-100">
                      <Upload className="w-3 h-3" />
                      <span>{facePhotoUrl ? 'Edit' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void onQuickUploadMedia('face', f);
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>

            {tpl.showProfileTagline && tpl.profileTagline.trim().length > 0 && (
              <div className="text-center text-[22px] text-[#1D1816] mt-9">
                {tpl.profileTagline}
              </div>
            )}
          </div>

          <div className="space-y-2 pb-2">
            {(tpl.showVisionBlock || tpl.showDisclaimerBlock) && <StarDivider />}

            {tpl.showVisionBlock && (
              <div className="text-center px-6">
                <h3 className="text-[26px] font-normal" style={{ color: '#8A1219' }}>
                  {tpl.visionTitle}
                </h3>
                <p className="mt-2 text-[14.5px] font-semibold leading-[1.68] text-[#1D1816]">
                  {tpl.visionBody}
                </p>
              </div>
            )}

            {tpl.showVisionBlock && tpl.showDisclaimerBlock && <StarDivider />}

            {tpl.showDisclaimerBlock && (
              <div className="text-center px-8">
                <h3 className="text-[26px] font-normal" style={{ color: '#8A1219' }}>
                  {tpl.disclaimerTitle}
                </h3>
                <p className="mt-2 text-[14px] font-semibold leading-[1.65] text-[#1D1816]">
                  {tpl.disclaimerBody}
                </p>
              </div>
            )}

            {(tpl.showVisionBlock || tpl.showDisclaimerBlock) && <StarDivider />}
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 6: PERSONALITY TYPE & 6-BRANCH MIND-MAP ==================== */}
      {layout.includePersonality && (
      <ParchmentPage id="report-page-06" pageNumber={getPageNo('report-page-06', 6)}>
        <div className="flex-1 flex flex-col justify-between pt-1">
          <div className="text-center">
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your Personality Type is {primaryName}
            </div>

            {/* Twin Birds Perched on Branch */}
            <div className="relative flex flex-col items-center mt-4">
              <div className="flex items-end justify-center gap-8 relative z-10">
                <div className="w-[152px] h-[152px] rounded-2xl overflow-hidden bg-[#FDF8EE]">
                  <img
                    src={EKASA_BIRD_ARTWORK[primaryBird]}
                    alt={primaryName}
                    className="w-full h-full object-contain mix-blend-multiply"
                  />
                </div>
                <div className="w-[152px] h-[152px] rounded-2xl overflow-hidden bg-[#FDF8EE]">
                  <img
                    src={EKASA_BIRD_ARTWORK[secondaryBird]}
                    alt={secondaryName}
                    className="w-full h-full object-contain mix-blend-multiply -scale-x-100"
                  />
                </div>
              </div>
              {/* Hand-drawn branch under both birds */}
              <svg viewBox="0 0 420 34" className="w-[380px] h-8 -mt-3 relative z-20" fill="none" aria-hidden="true">
                <path
                  d="M28 18 C112 24 270 10 388 18"
                  stroke="#8B4A1E"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <path
                  d="M42 20 C125 25 270 14 374 20"
                  stroke="#5C2D10"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <ellipse cx="48" cy="28" rx="10" ry="4.5" transform="rotate(-24 48 28)" fill="#4D9C2E" />
                <ellipse cx="386" cy="11" rx="10" ry="4.5" transform="rotate(-32 386 11)" fill="#4D9C2E" />
              </svg>
            </div>

            {/* Blush Summary Pill */}
            <div
              className="mx-auto mt-3 max-w-[490px] rounded-[34px] px-8 py-4 text-[15.5px] font-bold leading-relaxed text-[#141110]"
              style={{ backgroundColor: '#EBD3CA' }}
            >
              <div>
                Primary: {primaryName} ({paeiMatchesMain ? `${PAEI_ROLE_GUIDES[primaryBird].letter} · ${PAEI_ROLE_GUIDES[primaryBird].roleName}` : primaryMeta.discParen})
              </div>
              <div>
                Secondary: {secondaryName} ({paeiMatchesMain ? `${PAEI_ROLE_GUIDES[secondaryBird].letter} · ${PAEI_ROLE_GUIDES[secondaryBird].roleName}` : secondaryMeta.discParen})
              </div>
              <div>
                {paeiMatchesMain && paei
                  ? `PAEI Code: ${paei.letterCode} · ${primaryMeta.archetypeTitle}`
                  : primaryMeta.archetypeTitle}
              </div>
              {paei && !paeiMatchesMain && (
                <div className="text-[11.5px] font-sans font-medium text-[#5A2D2C] mt-0.5">
                  Ichak Adizes Add-On: {paei.letterCode} ({paei.combinationLabel}) · See Pages 07A–07B
                </div>
              )}
            </div>
          </div>

          {/* 6-Branch Mind-Map */}
          <div className="grid grid-cols-12 items-center gap-2 py-4">
            {/* Left 3 Branches */}
            <div className="col-span-4 space-y-6 text-center">
              <div>
                <div className="rounded-full py-1.5 px-4 text-white text-[13px] font-sans font-semibold bg-[#3B71E8]">
                  Core Traits
                </div>
                <div className="mt-1.5 text-[12px] font-sans text-[#231D1C] leading-snug">
                  <div>{primaryMeta.coreTraits[0]}</div>
                  <div>{primaryMeta.coreTraits[1]}</div>
                </div>
              </div>
              <div>
                <div className="rounded-full py-1.5 px-4 text-white text-[13px] font-sans font-semibold bg-[#8A4AD8]">
                  Strengths
                </div>
                <div className="mt-1.5 text-[12px] font-sans text-[#231D1C] leading-snug">
                  {paeiMatchesMain && paei ? (
                    <>
                      <div className="font-semibold">{paei.combinationStrength}</div>
                      <div>{PAEI_ROLE_GUIDES[primaryBird].strengths}</div>
                    </>
                  ) : (
                    <>
                      <div>{primaryMeta.strengths[0]}</div>
                      <div>{primaryMeta.strengths[1]}</div>
                    </>
                  )}
                </div>
              </div>
              <div>
                <div className="rounded-full py-1.5 px-4 text-white text-[13px] font-sans font-semibold bg-[#E47824]">
                  Leadership Style
                </div>
                <div className="mt-1.5 text-[12px] font-sans text-[#231D1C] leading-snug">
                  <div>{primaryMeta.leadership[0]}</div>
                  <div>{primaryMeta.leadership[1]}</div>
                </div>
              </div>
            </div>

            {/* Center Crimson Personality Hub with Connector Lines */}
            <div className="col-span-4 flex items-center justify-center relative">
              <div className="w-4 h-[230px] border-y-2 border-r-2 border-slate-400 rounded-r-md" />
              <div className="w-3 h-[2px] bg-slate-400" />
              <div
                className="px-6 py-5 rounded-2xl text-white text-center text-[15px] font-sans font-bold leading-snug shrink-0 shadow-sm min-w-[162px]"
                style={{ backgroundColor: '#8A1219' }}
              >
                {pairLabel}
                {paeiMatchesMain && paei && (
                  <div className="mt-1 text-[11px] font-mono tracking-wider text-[#FDE68A]">
                    {paei.letterCode}
                  </div>
                )}
              </div>
              <div className="w-3 h-[2px] bg-slate-400" />
              <div className="w-4 h-[230px] border-y-2 border-l-2 border-slate-400 rounded-l-md" />
            </div>

            {/* Right 3 Branches */}
            <div className="col-span-4 space-y-6 text-center">
              <div>
                <div className="rounded-full py-1.5 px-4 text-white text-[13px] font-sans font-semibold bg-[#D63F98]">
                  Communication
                </div>
                <div className="mt-1.5 text-[12px] font-sans text-[#231D1C] leading-snug">
                  {paeiMatchesMain && paei ? (
                    <>
                      <div>{PAEI_ROLE_GUIDES[primaryBird].talkPaceAndFocus}</div>
                      <div>{PAEI_ROLE_GUIDES[primaryBird].discussionTactic}</div>
                    </>
                  ) : (
                    <>
                      <div>{primaryMeta.communication[0]}</div>
                      <div>{primaryMeta.communication[1]}</div>
                    </>
                  )}
                </div>
              </div>
              <div>
                <div className="rounded-full py-1.5 px-4 text-white text-[13px] font-sans font-semibold bg-[#189B87]">
                  Best Suited For
                </div>
                <div className="mt-1.5 text-[12px] font-sans text-[#231D1C] leading-snug">
                  <div>{primaryMeta.bestSuitedFor[0]}</div>
                  <div>{primaryMeta.bestSuitedFor[1]}</div>
                </div>
              </div>
              <div>
                <div className="rounded-full py-1.5 px-4 text-white text-[13px] font-sans font-semibold bg-[#5CA22D]">
                  Growth Areas
                </div>
                <div className="mt-1.5 text-[12px] font-sans text-[#231D1C] leading-snug">
                  {paeiMatchesMain && paei ? (
                    <>
                      <div className="font-semibold">{paei.combinationGrowsFurtherBy}</div>
                      <div>{primaryMeta.growthAreas[1]}</div>
                    </>
                  ) : (
                    <>
                      <div>{primaryMeta.growthAreas[0]}</div>
                      <div>{primaryMeta.growthAreas[1]}</div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 7: 12 PERSONALITY TRAITS ==================== */}
      {layout.includePersonality && (
      <ParchmentPage id="report-page-07" pageNumber={getPageNo('report-page-07', 7)}>
        <div className="flex-1 flex flex-col justify-between items-center pt-1">
          <div className="text-center">
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your personality traits are
            </div>

            {/* Warm Taupe Mask Emblem */}
            <div className="mt-4 flex justify-center">
              <div className="w-[110px] h-[110px] rounded-full bg-[#D1B598] flex items-center justify-center">
                <svg viewBox="0 0 80 80" className="w-16 h-16" fill="none" stroke="#533928" strokeWidth="2.2">
                  <path d="M16 26 C18 42 28 48 36 44 C41 40 42 28 38 22 C30 20 22 21 16 26 Z" />
                  <path d="M42 22 C48 20 56 21 62 26 C60 42 50 48 42 44" />
                  <path d="M23 31 Q26 28 29 31 M49 31 Q52 28 55 31" strokeLinecap="round" />
                  <path d="M24 38 Q28 42 33 38 M47 38 Q51 42 56 38" strokeLinecap="round" />
                  <path d="M24 64 L24 52 C24 49 28 48 32 48 L48 48 C52 48 56 49 56 52 L56 64 Z" />
                  <path d="M40 48 L36 62 L44 62 Z" />
                </svg>
              </div>
            </div>

            <div className="mt-2">
              <CrimsonOliveBranches />
            </div>
          </div>

          {/* 4x3 Grid of 12 Puzzle-Interconnected Bronze/Gold Frames with Pastel Trait Circles */}
          <div className="flex flex-col gap-3.5 my-1">
            {[0, 1, 2, 3].map((rowIdx) => {
              const rowColors: [string, string, string] =
                rowIdx === 0
                  ? ['#8C6239', '#B9922B', '#B9922B']
                  : rowIdx === 1
                    ? ['#B9922B', '#8C6239', '#8C6239']
                    : ['#B9922B', '#B9922B', '#8C6239'];
              const rowTraits = traits12.slice(rowIdx * 3, rowIdx * 3 + 3);
              return (
                <div key={`trait-row-${rowIdx}`} className="relative w-[436px] h-[112px] mx-auto">
                  {/* Puzzle-Interconnected Frame SVG */}
                  <svg
                    viewBox="0 0 436 112"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    fill="none"
                    aria-hidden="true"
                  >
                    {/* Cell 0 (left) with right interlocking bridge into Cell 1 */}
                    <path
                      d="M124 44 V18 Q124 4 110 4 H18 Q4 4 4 18 V94 Q4 108 18 108 H110 Q124 108 124 94 V58 H148"
                      stroke={rowColors[0]}
                      strokeWidth="4.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Cell 1 (center) upper path + right bridge into Cell 2 */}
                    <path
                      d="M148 58 V18 Q148 4 162 4 H254 Q268 4 268 18 V44"
                      stroke={rowColors[1]}
                      strokeWidth="4.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M148 70 V94 Q148 108 162 108 H254 Q268 108 268 94 V58 H292"
                      stroke={rowColors[1]}
                      strokeWidth="4.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Cell 2 (right) closed on right, open notch on left */}
                    <path
                      d="M292 58 V18 Q292 4 306 4 H418 Q432 4 432 18 V94 Q432 108 418 108 H306 Q292 108 292 94 V70"
                      stroke={rowColors[2]}
                      strokeWidth="4.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>

                  {/* 3 Centered Pastel Trait Circles */}
                  {rowTraits.map((trait, colIdx) => {
                    const globalIdx = rowIdx * 3 + colIdx;
                    const leftPos = colIdx === 0 ? 14 : colIdx === 1 ? 158 : 302;
                    return (
                      <div
                        key={`${trait}-${globalIdx}`}
                        className="absolute top-[14px] w-[100px] h-[84px] rounded-full flex items-center justify-center text-center px-2 text-[14.5px] font-bold leading-tight"
                        style={{
                          left: `${leftPos}px`,
                          backgroundColor: TRAIT_CIRCLE_COLORS[globalIdx % TRAIT_CIRCLE_COLORS.length],
                          color: '#5C3016',
                        }}
                      >
                        {trait}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          <div className="pb-1">
            <CrimsonOliveBranches flip />
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 7A (RAW PAEI OUTPUT): BEHAVIOURAL SCORECARD & TRAIT EVIDENCE ==================== */}
      {paei && layout.includePaeiAddOn && (
        <ParchmentPage id="report-page-07a" pageNumber={getPageNo('report-page-07a', 8)}>
          <div className="flex-1 flex flex-col justify-between pt-0.5 text-[#1F1A18] font-sans">
            <div className="space-y-3.5">
              {/* Header */}
              <div className="text-center">
                <h2 className="text-[22px] font-serif font-bold" style={{ color: '#8A1219' }}>
                  {firstName} — Behavioural Personality &amp; PAEI Scorecard
                </h2>
                <div className="text-[11px] text-[#5C4B42] mt-0.5">
                  Direct output from 24-Question {paei.questionSetVersion === 'students_v1' ? 'EKASA Seed Student' : 'Adult & Professional'} Behavioural Questionnaire
                  {paei.assessedDate ? ` · Assessed ${paei.assessedDate}` : ''}
                  {paei.counsellorName ? ` · Verified by ${paei.counsellorName}` : ''}
                </div>
              </div>

              {/* PAEI Code & Combination Banner */}
              <div className="grid grid-cols-12 gap-2.5 items-stretch">
                <div
                  className="col-span-4 rounded-xl px-3.5 py-2.5 text-white flex flex-col justify-center text-center"
                  style={{ backgroundColor: '#7A1822' }}
                >
                  <div className="text-[9.5px] uppercase tracking-widest text-[#FDE68A] font-semibold">
                    PAEI Letter Code
                  </div>
                  <div className="text-[24px] font-mono font-bold tracking-wider leading-tight mt-0.5">
                    {paei.letterCode}
                  </div>
                  <div className="text-[11px] font-semibold text-white/95 mt-0.5">
                    {paei.combinationLabel}
                  </div>
                </div>
                <div className="col-span-8 rounded-xl px-3.5 py-2.5 bg-[#F6ECE1] border border-[#DEC9B1] flex flex-col justify-between">
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="font-bold text-[#7A1822]">Natural Strength: </span>
                      <span>{paei.combinationStrength}</span>
                    </div>
                    <div>
                      <span className="font-bold text-[#7A1822]">Grows Further By: </span>
                      <span>{paei.combinationGrowsFurtherBy}</span>
                    </div>
                  </div>
                  <div className="text-[11px] text-[#3B2E28] mt-1.5 pt-1.5 border-t border-[#E4D3BE] leading-snug">
                    {paei.reportSummaryWording}
                  </div>
                </div>
              </div>

              {/* Raw Four-Role Score Table (6 to 30) */}
              <div>
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr style={{ backgroundColor: '#7A1822', color: '#FFFFFF' }}>
                      <th className="py-1.5 px-2.5 text-left font-semibold border border-[#7A1822]">Bird &amp; Role</th>
                      <th className="py-1.5 px-2 text-center font-semibold border border-[#7A1822]">Code</th>
                      <th className="py-1.5 px-2.5 text-left font-semibold border border-[#7A1822]">Natural (Inner) Score</th>
                      <th className="py-1.5 px-2 text-center font-semibold border border-[#7A1822]">Level</th>
                      <th className="py-1.5 px-2.5 text-left font-semibold border border-[#7A1822]">Core Question</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PAEI_ROLE_ORDER.map((bird, idx) => {
                      const g = PAEI_ROLE_GUIDES[bird];
                      const score = paei.scores[bird];
                      const tier = paei.tiers[bird];
                      const pct = Math.min(100, Math.round((score / 30) * 100));
                      const roleTag =
                        bird === paei.primaryBird
                          ? 'Primary'
                          : bird === paei.secondaryBird && paei.primaryBird !== paei.secondaryBird
                            ? 'Secondary'
                            : '';
                      return (
                        <tr
                          key={bird}
                          style={{ backgroundColor: idx % 2 === 0 ? '#FBF5EA' : '#F4EAD8' }}
                        >
                          <td className="py-1.5 px-2.5 border border-[#DFCEB6] font-semibold">
                            {g.displayName} — {g.roleName}
                            {roleTag && (
                              <span className="ml-1.5 text-[9.5px] font-bold uppercase text-[#7A1822]">
                                ({roleTag})
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-2 border border-[#DFCEB6] text-center font-mono font-bold text-[#7A1822]">
                            ({g.letter})
                          </td>
                          <td className="py-1.5 px-2.5 border border-[#DFCEB6]">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold w-11 shrink-0 tabular-nums">
                                {score} / 30
                              </span>
                              <div className="flex-1 h-2 rounded-full bg-[#E5D6BE] overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: tier === 'strong' ? '#7A1822' : tier === 'adequate' ? '#1E3A5F' : '#B47B38',
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-1.5 px-2 border border-[#DFCEB6] text-center font-semibold capitalize">
                            {tier === 'strong' ? 'Strong (23–30)' : tier === 'adequate' ? 'Adequate (14–22)' : 'Gap (6–13)'}
                          </td>
                          <td className="py-1.5 px-2.5 border border-[#DFCEB6] text-[#4A3D36]">
                            {g.job} ({g.asks})
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {paei.outerComparison && (
                  <div className="mt-2 px-3 py-1.5 rounded-lg bg-[#EEF4F2] border border-[#B9D5CE] text-[10.5px] flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-[#0F5A53]">
                        Current (Outer — {paei.outerComparison.raterRole}):
                      </span>{' '}
                      <span>
                        {paei.outerComparison.combinationLabel} ({paei.outerComparison.letterCode})
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-[#0F5A53] tabular-nums">
                      P:{paei.outerComparison.scores.Eagle} · A:{paei.outerComparison.scores.Owl} · E:{paei.outerComparison.scores.Peacock} · I:{paei.outerComparison.scores.Dove}
                    </div>
                  </div>
                )}
              </div>

              {/* Raw 12 Confirmed Traits + What You Should See */}
              <div>
                <div className="text-[11.5px] font-serif font-bold mb-1" style={{ color: '#7A1822' }}>
                  Confirmed 12 Traits &amp; Observable Behavioural Cues
                </div>
                <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 text-[10.5px]">
                  {paei.confirmedTraits.map((item, idx) => (
                    <div
                      key={`${item.trait}-${idx}`}
                      className="flex items-baseline justify-between gap-1.5 px-2.5 py-1 rounded border border-[#E4D3BE] bg-[#FBF5EA]"
                    >
                      <span className="font-bold text-[#221A17] shrink-0">
                        {idx + 1}. {item.trait}
                      </span>
                      <span className="text-[#4F4038] text-right truncate">
                        {item.cue}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Counsellor Verified Real-Life Examples (Raw Output) */}
              {paei.realLifeExamples &&
                Object.values(paei.realLifeExamples).some((v) => Boolean(v && v.trim())) && (
                  <div className="rounded-lg border border-[#DEC9B1] bg-[#F8EFE2] px-3 py-2 space-y-1">
                    <div className="text-[11px] font-serif font-bold" style={{ color: '#7A1822' }}>
                      Counsellor-Verified Real-Life Examples
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] leading-snug text-[#2D241F]">
                      {paei.realLifeExamples.eagle?.trim() && (
                        <div>
                          <span className="font-bold">Eagle (P): </span>
                          {paei.realLifeExamples.eagle.trim()}
                        </div>
                      )}
                      {paei.realLifeExamples.kingfisher?.trim() && (
                        <div>
                          <span className="font-bold">Kingfisher (A): </span>
                          {paei.realLifeExamples.kingfisher.trim()}
                        </div>
                      )}
                      {paei.realLifeExamples.peacock?.trim() && (
                        <div>
                          <span className="font-bold">Peacock (E): </span>
                          {paei.realLifeExamples.peacock.trim()}
                        </div>
                      )}
                      {paei.realLifeExamples.dove?.trim() && (
                        <div>
                          <span className="font-bold">Dove (I): </span>
                          {paei.realLifeExamples.dove.trim()}
                        </div>
                      )}
                      {paei.realLifeExamples.leastLikeMe?.trim() && (
                        <div className="col-span-2 pt-0.5 border-t border-[#E4D3BE]">
                          <span className="font-bold">Least-Like-Me Note: </span>
                          {paei.realLifeExamples.leastLikeMe.trim()}
                        </div>
                      )}
                    </div>
                  </div>
                )}
            </div>

            {/* Footer Reflection Talking Point & Consent Status */}
            <div className="pt-2 border-t border-[#DFCEB6] flex items-center justify-between gap-3 text-[9.5px] text-[#5C4B42]">
              <div>
                {paei.reflectionTalkingPoint && (
                  <span>
                    Traditional Reflection Talking Point (Face/Handwriting/Horoscope):{' '}
                    <strong>{paei.reflectionTalkingPoint.label}</strong> (kept separate from questionnaire score)
                  </span>
                )}
              </div>
              <div className="shrink-0 font-mono">
                Consent: {paei.consentObtained ? 'Verified' : 'Recorded'}
                {paei.ageGroup === 'student_under_18'
                  ? ` · Guardian: ${paei.guardianConsentObtained ? 'Verified' : 'Pending'}`
                  : ''}
              </div>
            </div>
          </div>
        </ParchmentPage>
      )}

      {/* ==================== PAGE 7B (RAW PAEI OUTPUT): WORKING, LEADING & COMMUNICATING ==================== */}
      {paei && layout.includePaeiAddOn && (
        <ParchmentPage id="report-page-07b" pageNumber={getPageNo('report-page-07b', 9)}>
          <div className="flex-1 flex flex-col justify-between pt-0.5 text-[#1F1A18] font-sans">
            <div className="space-y-3.5">
              {/* Header */}
              <div className="text-center">
                <h2 className="text-[22px] font-serif font-bold" style={{ color: '#8A1219' }}>
                  {firstName} — How You Work, Lead &amp; Communicate
                </h2>
                <div className="text-[11px] text-[#5C4B42] mt-0.5">
                  Practical PAEI Four-Bird Interaction Guide for {paei.combinationLabel} ({paei.letterCode})
                </div>
              </div>

              {/* 1. How to Work With Your Style (Do / Avoid) */}
              <div>
                <div className="text-[12px] font-serif font-bold mb-1" style={{ color: '#7A1822' }}>
                  How to Work Best With Each Style
                </div>
                <table className="w-full border-collapse text-[10.5px]">
                  <thead>
                    <tr style={{ backgroundColor: '#7A1822', color: '#FFFFFF' }}>
                      <th className="py-1.5 px-2 text-left border border-[#7A1822] w-[22%]">Style</th>
                      <th className="py-1.5 px-2 text-left border border-[#7A1822] w-[42%]">Do</th>
                      <th className="py-1.5 px-2 text-left border border-[#7A1822] w-[36%]">Avoid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PAEI_ROLE_ORDER.map((bird, idx) => {
                      const g = PAEI_ROLE_GUIDES[bird];
                      const isYours = bird === paei.primaryBird || bird === paei.secondaryBird;
                      return (
                        <tr
                          key={`work-${bird}`}
                          style={{
                            backgroundColor: isYours
                              ? '#F3E3D1'
                              : idx % 2 === 0
                                ? '#FBF5EA'
                                : '#F6EFE1',
                          }}
                        >
                          <td className="py-1.5 px-2 border border-[#DFCEB6] font-bold">
                            {g.letter} ({g.displayName})
                            {bird === paei.primaryBird && (
                              <div className="text-[9px] uppercase text-[#7A1822]">Your Primary</div>
                            )}
                            {bird === paei.secondaryBird && bird !== paei.primaryBird && (
                              <div className="text-[9px] uppercase text-[#0F5A53]">Your Secondary</div>
                            )}
                          </td>
                          <td className="py-1.5 px-2 border border-[#DFCEB6] leading-snug">{g.doTips}</td>
                          <td className="py-1.5 px-2 border border-[#DFCEB6] leading-snug">{g.avoidTips}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 2. Communication Pace, Clues & Discussion Tactics */}
              <div>
                <div className="text-[12px] font-serif font-bold mb-1" style={{ color: '#7A1822' }}>
                  How Each Style Talks &amp; Discussion Tactics
                </div>
                <table className="w-full border-collapse text-[10.5px]">
                  <thead>
                    <tr style={{ backgroundColor: '#7A1822', color: '#FFFFFF' }}>
                      <th className="py-1.5 px-2 text-left border border-[#7A1822] w-[18%]">Role</th>
                      <th className="py-1.5 px-2 text-left border border-[#7A1822] w-[24%]">Pace &amp; Focus</th>
                      <th className="py-1.5 px-2 text-left border border-[#7A1822] w-[28%]">Communication Clues</th>
                      <th className="py-1.5 px-2 text-left border border-[#7A1822] w-[30%]">Discussion Tactic</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PAEI_ROLE_ORDER.map((bird, idx) => {
                      const g = PAEI_ROLE_GUIDES[bird];
                      const isYours = bird === paei.primaryBird || bird === paei.secondaryBird;
                      return (
                        <tr
                          key={`talk-${bird}`}
                          style={{
                            backgroundColor: isYours
                              ? '#F3E3D1'
                              : idx % 2 === 0
                                ? '#FBF5EA'
                                : '#F6EFE1',
                          }}
                        >
                          <td className="py-1.5 px-2 border border-[#DFCEB6] font-bold">
                            {g.letter} · {g.displayName}
                          </td>
                          <td className="py-1.5 px-2 border border-[#DFCEB6]">{g.talkPaceAndFocus}</td>
                          <td className="py-1.5 px-2 border border-[#DFCEB6] leading-snug">{g.talkClues}</td>
                          <td className="py-1.5 px-2 border border-[#DFCEB6] leading-snug">{g.discussionTactic}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 3. Strengths vs When Overdone + How Your Primary Style Sees Others */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-[#DEC9B1] bg-[#FBF5EA] p-2.5 space-y-1.5">
                  <div className="text-[11px] font-serif font-bold" style={{ color: '#7A1822' }}>
                    Your Strengths vs Watch-Outs When Overdone
                  </div>
                  {(paei.primaryBird === paei.secondaryBird
                    ? [paei.primaryBird]
                    : [paei.primaryBird, paei.secondaryBird]
                  ).map((bird) => {
                    const g = PAEI_ROLE_GUIDES[bird];
                    return (
                      <div key={`risk-${bird}`} className="text-[10.5px] leading-snug border-t border-[#E6D7C0] pt-1.5 first:border-t-0 first:pt-0">
                        <div className="font-bold text-[#221A17]">
                          {g.displayName} ({g.letter} — {g.roleName})
                        </div>
                        <div>
                          <span className="font-semibold text-[#0F5A53]">Strengths:</span> {g.strengths}
                        </div>
                        <div>
                          <span className="font-semibold text-[#8A1219]">Watch-out:</span> {g.whenOverdone}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-lg border border-[#DEC9B1] bg-[#FBF5EA] p-2.5 space-y-1.5">
                  <div className="text-[11px] font-serif font-bold" style={{ color: '#7A1822' }}>
                    How Your Primary Style ({PAEI_ROLE_GUIDES[paei.primaryBird].displayName}) Sees Others
                  </div>
                  <div className="space-y-1 text-[10.5px] leading-snug">
                    {PAEI_ROLE_ORDER.map((targetBird) => {
                      const tg = PAEI_ROLE_GUIDES[targetBird];
                      return (
                        <div key={`lens-${targetBird}`} className="flex justify-between gap-2 border-b border-[#EDE1CF] pb-1 last:border-b-0">
                          <span className="font-semibold shrink-0">
                            Sees {tg.displayName} ({tg.letter}):
                          </span>
                          <span className="text-right text-[#4A3D36]">
                            {PAEI_ROLE_GUIDES[paei.primaryBird].seesOthers[targetBird]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Transparency & Privacy Note (PDF Section 6.5) */}
            <div className="rounded-lg bg-[#F5ECDF] border border-[#DEC9B1] px-3 py-2 text-[9.5px] leading-relaxed text-[#4F4038]">
              <span className="font-bold text-[#7A1822]">Transparency &amp; Ethical Use Note: </span>
              The Four-Bird personality type, PAEI letter code, and 12 traits on Pages 5–7B come directly from your 24-question behavioural questionnaire and counsellor verification. Handwriting, Palmistry, Astrology, Numerology, and Chakra sections in this booklet are presented strictly as traditional reflection pages, not personality tests or predictions. Never use a bird profile to hire, fire, promote, or stream anyone.
            </div>
          </div>
        </ParchmentPage>
      )}

      {/* ==================== PAGE 8: BRAIN DOMINANCE SCORE ==================== */}
      {layout.includeBrainDominance && (
      <ParchmentPage id="report-page-08" pageNumber={getPageNo('report-page-08', 8)}>
        <div className="flex-1 flex flex-col justify-between items-center text-center pt-1 pb-2">
          <div>
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your Brain Dominance Score is
            </div>

            {/* Split Blue (Left) & Gold-Orange (Right) Brain Diagram */}
            <div className="mt-6 flex items-center justify-center gap-0">
              <div className="w-[96px] h-[96px] rounded-full border border-[#8E7D6F] bg-[#E8DFD3]/90 flex items-center justify-center -mr-5 z-0">
                <span className="text-[19px] font-bold text-[#141110] tabular-nums">
                  {brain.leftBrainPct}%
                </span>
              </div>
              <svg viewBox="0 0 220 210" className="w-[196px] h-[186px] relative z-10" aria-label="Brain Dominance Illustration">
                <defs>
                  <linearGradient id="leftBrainGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A6E8FA" />
                    <stop offset="55%" stopColor="#5ECAF2" />
                    <stop offset="100%" stopColor="#2A9DF4" />
                  </linearGradient>
                  <linearGradient id="rightBrainGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FDE073" />
                    <stop offset="55%" stopColor="#FBB040" />
                    <stop offset="100%" stopColor="#F06449" />
                  </linearGradient>
                </defs>
                {/* Left Hemisphere */}
                <path
                  d="M106 20 C72 16 40 44 38 78 C22 86 18 112 30 130 C22 152 38 182 68 186 C82 198 100 194 106 180 Z"
                  fill="url(#leftBrainGrad)"
                  stroke="#1F2937"
                  strokeWidth="2.8"
                />
                <path d="M98 46 C76 42 64 56 72 70 M94 82 C68 78 52 94 64 110 M98 124 C74 118 52 134 62 152 M96 158 C76 164 68 154 74 144" stroke="#1E3A5F" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                {/* Right Hemisphere */}
                <path
                  d="M114 20 C148 16 180 44 182 78 C198 86 202 112 190 130 C198 152 182 182 152 186 C138 198 120 194 114 180 Z"
                  fill="url(#rightBrainGrad)"
                  stroke="#1F2937"
                  strokeWidth="2.8"
                />
                <path d="M122 46 C144 42 156 56 148 70 M126 82 C152 78 168 94 156 110 M122 124 C146 118 168 134 158 152 M124 158 C144 164 152 154 146 144" stroke="#7C2D12" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              </svg>
              <div className="w-[96px] h-[96px] rounded-full border border-[#8E7D6F] bg-[#E8DFD3]/90 flex items-center justify-center -ml-5 z-0">
                <span className="text-[19px] font-bold text-[#141110] tabular-nums">
                  {brain.rightBrainPct}%
                </span>
              </div>
            </div>

            <div className="text-[24px] font-bold text-[#141110] mt-4">
              {brain.rightBrainPct > brain.leftBrainPct
                ? 'Right Brain Dominance'
                : brain.leftBrainPct > brain.rightBrainPct
                  ? 'Left Brain Dominance'
                  : 'Whole-Brain Balanced'}
            </div>
          </div>

          <div className="w-full space-y-6">
            <div>
              <div className="text-[22px] font-bold text-[#141110] mb-3">You Have:</div>
              <ScallopedBox
                fill={brain.rightBrainPct > brain.leftBrainPct ? '#F4B81D' : '#AEE2EB'}
                maxWidthClass="max-w-[565px]"
              >
                <p className="text-left">
                  {brain.rightBrainPct > brain.leftBrainPct
                    ? 'A creative, intuitive mind that sees the whole picture. Brings fresh ideas, enjoys art, colour and imagination, and connects easily with people and their feelings.'
                    : 'Analytical, logical thinking with a step-by-step approach. Good at expressing things clearly, and stays disciplined, organised and structured in daily work and life.'}
                </p>
              </ScallopedBox>
            </div>

            <div>
              <div className="text-[22px] font-bold text-[#141110] mb-3">You Also Have:</div>
              <ScallopedBox
                fill={brain.rightBrainPct > brain.leftBrainPct ? '#AEE2EB' : '#F4B81D'}
                maxWidthClass="max-w-[495px]"
              >
                <p className="text-left">
                  {brain.rightBrainPct > brain.leftBrainPct
                    ? 'Analytical, logical thinking with a step-by-step approach. Good at expressing things clearly, and stays disciplined, organised and structured in daily work and life.'
                    : 'A creative, intuitive mind that sees the whole picture. Brings fresh ideas, enjoys art, colour and imagination, and connects easily with people and their feelings.'}
                </p>
              </ScallopedBox>
            </div>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 9: LEARNING TYPE ==================== */}
      {layout.includeLearningAndVak && (
      <ParchmentPage id="report-page-09" pageNumber={getPageNo('report-page-09', 9)}>
        <div className="flex-1 flex flex-col justify-between items-center text-center pt-1 pb-2">
          <div>
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your Learning Type is
            </div>

            {/* Golden Fingerprint Diagram with Top 3 Badges (Normalized to 100.0%) */}
            <div className="relative mt-7 flex items-center justify-center gap-5">
              {/* Left Badge */}
              <div className="flex flex-col items-center">
                <div className="w-10 h-6 border-t-[6px] border-l-[6px] border-[#333333] self-end -mb-3 mr-1" />
                <div className="w-[78px] h-[78px] rounded-full border border-[#8E7D6F] bg-[#E8DFD3] flex items-center justify-center text-[16.5px] font-bold tabular-nums">
                  {top3Learning[0].displayPct}%
                </div>
                <div className="text-[13px] font-bold text-[#1A1615] mt-1 leading-tight">
                  {top3Learning[0].name.split(' ')[0]}
                  <br />
                  Learner
                </div>
                <div className="w-10 h-6 border-b-[6px] border-l-[6px] border-[#333333] self-end mt-1 mr-1" />
              </div>

              {/* Center Golden Fingerprint */}
              <div className="relative flex flex-col items-center">
                <svg viewBox="0 0 120 175" className="w-[116px] h-[168px]" aria-label="Fingerprint Learning Emblem">
                  <path
                    d="M22 162 L18 68 C18 26 40 12 60 12 C80 12 102 26 102 68 L98 162 Z"
                    fill="#FBD372"
                  />
                  <path d="M36 66 C36 44 48 34 62 34 C76 34 86 44 86 64 C86 84 74 96 60 98" stroke="#A16F1B" strokeWidth="3" fill="none" strokeLinecap="round" />
                  <path d="M44 74 C44 54 52 44 62 44 C72 44 78 52 78 66 C78 80 68 90 56 90" stroke="#A16F1B" strokeWidth="3" fill="none" strokeLinecap="round" />
                  <path d="M52 76 C52 62 56 54 62 54 C68 54 71 60 71 68 C71 76 65 82 58 82" stroke="#A16F1B" strokeWidth="3" fill="none" strokeLinecap="round" />
                  <path d="M60 66 C60 62 63 62 63 68" stroke="#A16F1B" strokeWidth="3" fill="none" strokeLinecap="round" />
                  <path d="M36 130 C52 126 68 126 84 130 C76 136 44 136 36 130 Z" fill="#C48F2D" />
                </svg>
                {/* Bottom Center Badge */}
                <div className="-mt-8 flex flex-col items-center">
                  <div className="w-[74px] h-[74px] rounded-full border border-[#8E7D6F] bg-[#E8DFD3] flex items-center justify-center text-[16px] font-bold tabular-nums">
                    {top3Learning[2].displayPct}%
                  </div>
                  <div className="text-[13px] font-bold text-[#1A1615] mt-1 leading-tight">
                    {top3Learning[2].name.split(' ')[0]}
                    <br />
                    Learner
                  </div>
                </div>
              </div>

              {/* Right Badge */}
              <div className="flex flex-col items-center">
                <div className="w-10 h-6 border-t-[6px] border-r-[6px] border-[#333333] self-start -mb-3 ml-1" />
                <div className="w-[78px] h-[78px] rounded-full border border-[#8E7D6F] bg-[#E8DFD3] flex items-center justify-center text-[16.5px] font-bold tabular-nums">
                  {top3Learning[1].displayPct}%
                </div>
                <div className="text-[13px] font-bold text-[#1A1615] mt-1 leading-tight">
                  {top3Learning[1].name.split(' ')[0]}
                  <br />
                  Learner
                </div>
                <div className="w-10 h-6 border-b-[6px] border-r-[6px] border-[#333333] self-start mt-1 ml-1" />
              </div>
            </div>
          </div>

          {/* 3 Stacked Pastel Learning Cards */}
          <div className="w-full space-y-4 mt-4">
            {top3Learning.map((item) => (
              <div
                key={item.name}
                className="rounded-[26px] px-8 py-5 text-center"
                style={{ backgroundColor: item.bg }}
              >
                <div className="text-[18px] font-bold text-[#141110]">{item.name}</div>
                <p className="mt-2 text-[14.5px] leading-relaxed text-[#221C1B]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 10: KNOWLEDGE & ACQUIRING METHOD (VAK PODIUM) ==================== */}
      {layout.includeLearningAndVak && (
      <ParchmentPage id="report-page-10" pageNumber={getPageNo('report-page-10', 10)}>
        <div className="flex-1 flex flex-col justify-between items-center text-center pt-1 pb-3">
          <div>
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[25px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your Knowledge &amp; Acquiring Method is
            </div>

            {/* Study Illustration */}
            <svg viewBox="0 0 220 130" className="w-[210px] h-[124px] mx-auto mt-3" aria-label="Study Illustration">
              <ellipse cx="110" cy="70" rx="76" ry="52" fill="#F3EFE6" />
              <circle cx="145" cy="30" r="14" fill="#F59E0B" />
              <circle cx="145" cy="30" r="10" fill="#FFFBEB" />
              <line x1="145" y1="30" x2="145" y2="23" stroke="#D97706" strokeWidth="2" />
              <line x1="145" y1="30" x2="150" y2="30" stroke="#D97706" strokeWidth="2" />
              <circle cx="62" cy="44" r="12" fill="none" stroke="#8B7E74" strokeWidth="2.5" />
              <circle cx="62" cy="44" r="5" fill="#DC2626" />
              {/* Seated learner with laptop */}
              <circle cx="110" cy="56" r="12" fill="#3B2F2F" />
              <path d="M84 102 C86 76 134 76 136 102 Z" fill="#8199C4" />
              <rect x="92" y="88" width="36" height="22" rx="3" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.5" />
              <path d="M72 110 C86 102 134 102 148 110 C134 120 86 120 72 110 Z" fill="#2563EB" />
            </svg>
          </div>

          <div className="space-y-2">
            <h3 className="text-[21px] font-bold underline underline-offset-4 text-[#141110]">
              Primary Learning Style
            </h3>
            <div className="text-[20px] font-bold underline underline-offset-4 text-[#141110] pt-2">
              {vakPrimary.key}
            </div>
            <p className="text-[15px] text-[#221C1B] max-w-[500px] mx-auto">{vakPrimary.tip}</p>
          </div>

          {/* 3-Step Colorful Podium with Crisp Inline SVG Icons & Overhanging Ledges */}
          <div className="w-full max-w-[530px] mx-auto pt-2">
            <div className="grid grid-cols-3 items-end gap-0">
              {/* Left (2nd place) */}
              <div className="flex flex-col items-center">
                <VakChannelIcon channel={vakSecond.key} />
                <div
                  className="relative w-full text-center text-[#141110]"
                  style={{ backgroundColor: '#8CC63F', height: '112px' }}
                >
                  <div
                    className="h-[8px] -mx-[6px] rounded-full"
                    style={{ backgroundColor: '#8CC63F' }}
                  />
                  <div className="pt-2 text-[13.5px] font-bold">{vakSecond.key}</div>
                  <div className="text-[22px] font-bold mt-3 tabular-nums">{vakSecond.pct}%</div>
                </div>
              </div>

              {/* Center (1st place) */}
              <div className="flex flex-col items-center z-10">
                <VakChannelIcon channel={vakPrimary.key} />
                <div
                  className="relative w-full text-center text-[#141110] border-x-[2px] border-[#FDF8EE]"
                  style={{ backgroundColor: '#34C77B', height: '142px' }}
                >
                  <div
                    className="h-[9px] -mx-[8px] rounded-full"
                    style={{ backgroundColor: '#34C77B' }}
                  />
                  <div className="pt-2 text-[14px] font-bold">{vakPrimary.key}</div>
                  <div className="text-[24px] font-bold mt-4 tabular-nums">{vakPrimary.pct}%</div>
                </div>
              </div>

              {/* Right (3rd place) */}
              <div className="flex flex-col items-center">
                <VakChannelIcon channel={vakThird.key} />
                <div
                  className="relative w-full text-center text-[#141110]"
                  style={{ backgroundColor: '#1BA1E2', height: '86px' }}
                >
                  <div
                    className="h-[8px] -mx-[6px] rounded-full"
                    style={{ backgroundColor: '#1BA1E2' }}
                  />
                  <div className="pt-2 text-[13.5px] font-bold">{vakThird.key}</div>
                  <div className="text-[21px] font-bold mt-1.5 tabular-nums">{vakThird.pct}%</div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 pb-2">
            <h3 className="text-[21px] font-bold underline underline-offset-4 text-[#141110]">
              Secondary Styles
            </h3>
            <div>
              <div className="text-[19px] font-bold underline underline-offset-4 text-[#141110]">
                {vakSecond.key}
              </div>
              <p className="text-[14.5px] text-[#221C1B] mt-1">{vakSecond.tip}</p>
            </div>
            <div>
              <div className="text-[19px] font-bold underline underline-offset-4 text-[#141110]">
                {vakThird.key}
              </div>
              <p className="text-[14.5px] text-[#221C1B] mt-1">{vakThird.tip}</p>
            </div>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 11: LEADERSHIP STYLE ==================== */}
      {layout.includeLeadership && (
      <ParchmentPage id="report-page-11" pageNumber={getPageNo('report-page-11', 11)}>
        <div className="flex-1 flex flex-col justify-between pt-1 pb-2">
          <div className="text-center">
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your Leadership Style is
            </div>
          </div>

          {/* 4-Branch Leader's Style Profile Analysis Diagram */}
          <div className="relative my-2 font-sans">
            <svg viewBox="0 0 600 295" className="w-full max-w-[590px] mx-auto" aria-label="Leader's Style Profile Analysis">
              {/* Top-left gold stem -> Concept-Driven */}
              <path d="M236 128 H222 Q212 128 212 118 V30 Q212 20 202 20 H196" fill="none" stroke="#D99B38" strokeWidth="1.8" />
              <circle cx="196" cy="20" r="3.5" fill="#D99B38" />
              {/* Concept sub-branches */}
              <path d="M188 46 V100 Q188 108 180 108" fill="none" stroke="#D99B38" strokeWidth="1.5" />
              <line x1="188" y1="62" x2="180" y2="62" stroke="#D99B38" strokeWidth="1.5" />
              <line x1="188" y1="84" x2="180" y2="84" stroke="#D99B38" strokeWidth="1.5" />
              {/* Lightbulb icon */}
              <circle cx="228" cy="20" r="5" fill="none" stroke="#D99B38" strokeWidth="1.5" />
              <line x1="228" y1="10" x2="228" y2="12" stroke="#D99B38" strokeWidth="1.5" />
              <line x1="219" y1="20" x2="221" y2="20" stroke="#D99B38" strokeWidth="1.5" />
              <line x1="235" y1="20" x2="237" y2="20" stroke="#D99B38" strokeWidth="1.5" />
              <text x="186" y="24" textAnchor="end" fontSize="14.5" fontWeight="600" fill="#1F2937">Concept-Driven</text>
              <text x="174" y="66" textAnchor="end" fontSize="12" fill="#374151">Abstract Ideas</text>
              <text x="174" y="88" textAnchor="end" fontSize="12" fill="#374151">Long-Term Vision</text>
              <text x="174" y="112" textAnchor="end" fontSize="12" fill="#374151">Innovation</text>

              {/* Bottom-left coral stem -> Object-Driven Motive */}
              <path d="M236 146 H222 Q212 146 212 156 V164 Q212 174 202 174 H196" fill="none" stroke="#D95D52" strokeWidth="1.8" />
              <circle cx="196" cy="174" r="3.5" fill="#D95D52" />
              <path d="M188 196 V266 Q188 274 180 274" fill="none" stroke="#D95D52" strokeWidth="1.5" />
              <line x1="188" y1="212" x2="180" y2="212" stroke="#D95D52" strokeWidth="1.5" />
              <line x1="188" y1="238" x2="180" y2="238" stroke="#D95D52" strokeWidth="1.5" />
              {/* Target icon */}
              <circle cx="218" cy="191" r="8" fill="none" stroke="#D95D52" strokeWidth="1.5" />
              <circle cx="218" cy="191" r="3.5" fill="none" stroke="#D95D52" strokeWidth="1.5" />
              <line x1="224" y1="185" x2="230" y2="179" stroke="#D95D52" strokeWidth="1.5" />
              <text x="186" y="178" textAnchor="end" fontSize="14.5" fontWeight="600" fill="#1F2937">Object-Driven Motive</text>
              <text x="174" y="216" textAnchor="end" fontSize="12" fill="#374151">Clear Objectives</text>
              <text x="174" y="236" textAnchor="end" fontSize="12" fill="#374151">Pragmatic</text>
              <text x="174" y="251" textAnchor="end" fontSize="12" fill="#374151">Approach</text>
              <text x="174" y="278" textAnchor="end" fontSize="12" fill="#374151">Results-Driven</text>

              {/* Top-right magenta stem -> Task-Oriented Leading */}
              <path d="M364 128 H378 Q388 128 388 118 V30 Q388 20 398 20 H404" fill="none" stroke="#D94B9F" strokeWidth="1.8" />
              <circle cx="404" cy="20" r="3.5" fill="#D94B9F" />
              <path d="M412 40 V88 Q412 96 420 96" fill="none" stroke="#D94B9F" strokeWidth="1.5" />
              <line x1="412" y1="50" x2="420" y2="50" stroke="#D94B9F" strokeWidth="1.5" />
              <line x1="412" y1="70" x2="420" y2="70" stroke="#D94B9F" strokeWidth="1.5" />
              {/* Checklist icon */}
              <rect x="364" y="13" width="14" height="17" rx="2" fill="none" stroke="#D94B9F" strokeWidth="1.5" />
              <line x1="368" y1="19" x2="375" y2="19" stroke="#D94B9F" strokeWidth="1.4" />
              <line x1="368" y1="24" x2="375" y2="24" stroke="#D94B9F" strokeWidth="1.4" />
              <text x="414" y="24" textAnchor="start" fontSize="14.5" fontWeight="600" fill="#1F2937">Task-Oriented Leading</text>
              <text x="426" y="54" textAnchor="start" fontSize="12" fill="#374151">Organizing Work</text>
              <text x="426" y="74" textAnchor="start" fontSize="12" fill="#374151">Assigning Duties</text>
              <text x="426" y="96" textAnchor="start" fontSize="12" fill="#374151">Ensuring Task</text>
              <text x="426" y="111" textAnchor="start" fontSize="12" fill="#374151">Completion</text>

              {/* Bottom-right green stem -> Relationship-Oriented */}
              <path d="M364 146 H378 Q388 146 388 156 V164 Q388 174 398 174 H404" fill="none" stroke="#7FB542" strokeWidth="1.8" />
              <circle cx="404" cy="174" r="3.5" fill="#7FB542" />
              <path d="M412 196 V250 Q412 258 420 258" fill="none" stroke="#7FB542" strokeWidth="1.5" />
              <line x1="412" y1="212" x2="420" y2="212" stroke="#7FB542" strokeWidth="1.5" />
              <line x1="412" y1="234" x2="420" y2="234" stroke="#7FB542" strokeWidth="1.5" />
              {/* People icon */}
              <circle cx="381" cy="186" r="3" fill="none" stroke="#7FB542" strokeWidth="1.5" />
              <circle cx="390" cy="186" r="3" fill="none" stroke="#7FB542" strokeWidth="1.5" />
              <path d="M376 196 C376 191 395 191 395 196" fill="none" stroke="#7FB542" strokeWidth="1.5" />
              <text x="414" y="178" textAnchor="start" fontSize="14.5" fontWeight="600" fill="#1F2937">Relationship-Oriented</text>
              <text x="426" y="216" textAnchor="start" fontSize="12" fill="#374151">Empathy</text>
              <text x="426" y="238" textAnchor="start" fontSize="12" fill="#374151">Communication</text>
              <text x="426" y="262" textAnchor="start" fontSize="12" fill="#374151">Team Morale</text>

              {/* Center Hub Box */}
              <rect x="236" y="110" width="128" height="54" rx="5" fill="#5E5E5E" />
              <text x="300" y="134" textAnchor="middle" fontSize="14.5" fontWeight="600" fill="#FFFFFF">
                Leader&apos;s Style
              </text>
              <text x="300" y="153" textAnchor="middle" fontSize="14.5" fontWeight="600" fill="#FFFFFF">
                Profile Analysis
              </text>
            </svg>
          </div>

          {/* 4 Uniform Horizontal Chevrons + Dual "= 100%" Bordered Summary Pills */}
          <div className="space-y-6 pb-3">
            <svg viewBox="0 0 600 138" className="w-full max-w-[590px] mx-auto" aria-label="Leadership Style Percentages">
              {/* Chevron 1: Green — Relationship-oriented */}
              <polygon points="8,8 134,8 172,69 134,130 8,130 46,69" fill="#8CC63F" />
              <text x="93" y="57" textAnchor="middle" fontSize="29" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                {relLead}%
              </text>
              <text x="93" y="84" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                Relationship-
              </text>
              <text x="93" y="100" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                oriented
              </text>

              {/* Chevron 2: Pink/Magenta — Task-oriented */}
              <polygon points="152,8 278,8 316,69 278,130 152,130 190,69" fill="#F466BF" />
              <text x="238" y="57" textAnchor="middle" fontSize="29" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                {taskLead}%
              </text>
              <text x="238" y="84" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                Task-
              </text>
              <text x="238" y="100" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                oriented
              </text>

              {/* Chevron 3: Orange — Concept-driven */}
              <polygon points="296,8 422,8 460,69 422,130 296,130 334,69" fill="#FA9A2B" />
              <text x="382" y="57" textAnchor="middle" fontSize="29" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                {conLead}%
              </text>
              <text x="382" y="84" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                Concept-
              </text>
              <text x="382" y="100" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                driven
              </text>

              {/* Chevron 4: Coral/Red — Object-driven */}
              <polygon points="440,8 566,8 598,69 566,130 440,130 478,69" fill="#F86962" />
              <text x="524" y="57" textAnchor="middle" fontSize="29" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                {objLead}%
              </text>
              <text x="524" y="84" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                Object-
              </text>
              <text x="524" y="100" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#FFFFFF" fontFamily="Georgia, serif">
                driven
              </text>
            </svg>

            {/* Two Bordered Pair-Sum Summary Cards */}
            <div className="grid grid-cols-2 gap-5 max-w-[555px] mx-auto font-sans">
              <div
                className="rounded-xl bg-white/90 px-4 py-3 text-center"
                style={{ border: '2px solid #7FB542' }}
              >
                <div className="text-[13.5px] font-bold">
                  <span style={{ color: '#6AA832' }}>Relationship</span>
                  <span className="text-[#4B5563]"> + </span>
                  <span style={{ color: '#D94B9F' }}>Task</span>
                </div>
                <div className="text-[16px] font-bold text-[#1F2937] mt-1 tabular-nums">
                  {relLead}% + {taskLead}% = 100%
                </div>
              </div>

              <div
                className="rounded-xl bg-white/90 px-4 py-3 text-center"
                style={{ border: '2px solid #E47824' }}
              >
                <div className="text-[13.5px] font-bold">
                  <span style={{ color: '#E47824' }}>Concept</span>
                  <span className="text-[#4B5563]"> + </span>
                  <span style={{ color: '#E04F45' }}>Object</span>
                </div>
                <div className="text-[16px] font-bold text-[#1F2937] mt-1 tabular-nums">
                  {conLead}% + {objLead}% = 100%
                </div>
              </div>
            </div>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 12: HOBBY SKILLS ==================== */}
      {layout.includeHobbiesAndCareers && (
      <ParchmentPage id="report-page-12" pageNumber={getPageNo('report-page-12', 12)}>
        <div className="flex-1 flex flex-col justify-between pt-1 pb-2">
          <div className="text-center">
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your Hobby Skills are
            </div>
          </div>

          <div className="space-y-8 px-4 my-6">
            {hobbyBars.map((hobby, idx) => {
              const barWidth = Math.max(44, Math.min(92, Math.round(hobby.sharePct * 3.4)));
              return (
                <div key={`${hobby.skill}-${idx}`} className="grid grid-cols-12 items-center gap-4">
                  <div className="col-span-5 text-left text-[15px] font-sans font-bold text-[#141110]">
                    {hobby.skill}
                  </div>
                  <div className="col-span-7">
                    <div
                      className="rounded-lg px-4 py-2.5 text-white text-[14px] font-sans font-bold tabular-nums shadow-sm"
                      style={{
                        backgroundColor: HOBBY_BAR_COLORS[idx % HOBBY_BAR_COLORS.length],
                        width: `${barWidth}%`,
                      }}
                    >
                      {hobby.sharePct.toFixed(1)}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Creative Thinker Illustration */}
          <div className="flex justify-center pb-2">
            <svg viewBox="0 0 220 150" className="w-[185px] h-[126px]" aria-label="Hobby Skills Illustration">
              <circle cx="110" cy="34" r="14" fill="#FBBF24" stroke="#18181B" strokeWidth="2" />
              <circle cx="62" cy="70" r="14" fill="#F59E0B" stroke="#18181B" strokeWidth="2" />
              <circle cx="154" cy="48" r="14" fill="#FBBF24" stroke="#18181B" strokeWidth="2" />
              <rect x="156" y="76" width="22" height="26" rx="3" transform="rotate(14 156 76)" fill="#F59E0B" stroke="#18181B" strokeWidth="2" />
              <circle cx="110" cy="92" r="14" fill="#F3C9A8" />
              <path d="M98 84 C104 72 126 74 126 88 C118 90 108 88 98 84 Z" fill="#18181B" />
              <path d="M56 106 L82 126 L138 126 L164 106 L146 142 L74 142 Z" fill="#27272A" />
            </svg>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 13: SUBJECTIVE SKILLS (10-ROW TABLE) ==================== */}
      {layout.includeHobbiesAndCareers && (
      <ParchmentPage id="report-page-13" pageNumber={getPageNo('report-page-13', 13)}>
        <div className="flex-1 flex flex-col pt-1">
          <div className="relative text-center mb-5">
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your Subjective Skills are
            </div>
            {/* Top-right target magnifier emblem */}
            <svg
              viewBox="0 0 70 70"
              className="w-16 h-16 absolute -top-1 right-2"
              fill="none"
              stroke="#141110"
              strokeWidth="2.8"
              aria-hidden="true"
            >
              <circle cx="30" cy="30" r="20" />
              <circle cx="30" cy="30" r="12" />
              <circle cx="30" cy="30" r="4" fill="#141110" />
              <line x1="45" y1="45" x2="60" y2="60" strokeWidth="4.5" strokeLinecap="round" />
              <line x1="30" y1="30" x2="54" y2="30" />
            </svg>
          </div>

          <table className="w-full border-collapse border border-[#1E1A18] text-[12px] font-sans">
            <thead>
              <tr style={{ backgroundColor: '#F6ECE4' }}>
                <th className="border border-[#1E1A18] px-2.5 py-2 text-left font-bold w-[28%]">
                  Skill Area
                </th>
                <th className="border border-[#1E1A18] px-2 py-2 text-center font-bold w-[14%]">
                  Rating
                </th>
                <th className="border border-[#1E1A18] px-2.5 py-2 text-left font-bold w-[58%]">
                  Description
                </th>
              </tr>
            </thead>
            <tbody>
              {displayedSubjectiveRows.map((row, idx) => (
                <tr
                  key={`${row.skillArea}-${idx}`}
                  style={{ backgroundColor: idx % 2 === 0 ? '#FAF1EC' : '#FDF8F4' }}
                >
                  <td className="border border-[#1E1A18] px-2.5 py-2 font-semibold text-[#141110] align-middle">
                    {row.skillArea}
                  </td>
                  <td className="border border-[#1E1A18] px-2 py-2 text-center font-bold text-[#141110] align-middle tabular-nums">
                    {row.rating}
                  </td>
                  <td className="border border-[#1E1A18] px-2.5 py-2 text-[#1F1A18] leading-snug align-middle">
                    {row.description}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 14: IEACS SCORE ==================== */}
      {layout.includeIeacs && (
      <ParchmentPage id="report-page-14" pageNumber={getPageNo('report-page-14', 14)}>
        <div className="flex-1 flex flex-col justify-between items-center text-center pt-1 pb-4">
          <div>
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your IEACS Score is
            </div>

            {/* 4-Quadrant Colorful Emblem */}
            <svg viewBox="0 0 180 180" className="w-[156px] h-[156px] mx-auto mt-4" aria-label="IEACS Emblem">
              <path d="M84 84 L12 84 A72 72 0 0 1 84 12 Z" fill="#F59E0B" />
              <path d="M96 84 L96 12 A72 72 0 0 1 168 84 Z" fill="#A23982" />
              <path d="M84 96 L84 168 A72 72 0 0 1 12 96 Z" fill="#E61C7B" />
              <path d="M96 96 L168 96 A72 72 0 0 1 96 168 Z" fill="#0EA5E9" />
              <circle cx="56" cy="56" r="14" fill="none" stroke="#FFFFFF" strokeWidth="3" />
              <circle cx="124" cy="56" r="14" fill="none" stroke="#FFFFFF" strokeWidth="3" />
              <circle cx="124" cy="56" r="6" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
              <rect x="44" y="114" width="22" height="24" rx="2" fill="none" stroke="#FFFFFF" strokeWidth="3" />
              <path d="M112 138 L112 122 M124 138 L124 114 M136 138 L136 126" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" />
            </svg>
          </div>

          {/* 4 Pastel Cards with Dotted Trails & Centered Ranking */}
          <div className="w-full max-w-[540px] mx-auto">
            <div className="grid grid-cols-11 items-center">
              <div className="col-span-5 rounded-[18px] p-5 min-h-[175px] border border-[#D4D2F0] flex flex-col justify-center" style={{ backgroundColor: '#E5E3FA' }}>
                <div className="text-[16px] font-bold text-[#141110] tabular-nums">
                  ES: {esPct.toFixed(1)}%
                </div>
                <p className="mt-2.5 text-[14px] leading-relaxed text-[#221C1B]">
                  Emotional strength. You understand people, stay calm and care for others.
                </p>
              </div>
              <div className="col-span-1 flex justify-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E5E3FA] border border-[#C7C4EA]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#E5E3FA] border border-[#C7C4EA]" />
              </div>
              <div className="col-span-5 rounded-[18px] p-5 min-h-[175px] border border-[#DCB8C3] flex flex-col justify-center" style={{ backgroundColor: '#EAD0D7' }}>
                <div className="text-[16px] font-bold text-[#141110] tabular-nums">
                  IS: {isPct.toFixed(1)}%
                </div>
                <p className="mt-2.5 text-[14px] leading-relaxed text-[#221C1B]">
                  Intellectual strength. You think clearly, analyse deeply and learn from structure and evidence.
                </p>
              </div>
            </div>

            {/* Center Ranking Row */}
            <div className="grid grid-cols-11 items-center py-3">
              <div className="col-span-3 flex flex-col items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DCFCE7] border border-[#A7DFB8]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#DCFCE7] border border-[#A7DFB8]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#DCFCE7] border border-[#A7DFB8]" />
              </div>
              <div className="col-span-5 text-center">
                <div className="text-[17px] font-bold text-[#141110]">Your</div>
                <div className="text-[18px] font-bold text-[#141110] mt-0.5 tracking-wide">
                  {ieacsRanking}
                </div>
              </div>
              <div className="col-span-3 flex flex-col items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EAD0D7] border border-[#D4ACB8]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#EAD0D7] border border-[#D4ACB8]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#EAD0D7] border border-[#D4ACB8]" />
              </div>
            </div>

            <div className="grid grid-cols-11 items-center">
              <div className="col-span-5 rounded-[18px] p-5 min-h-[175px] border border-[#BFE6C9] flex flex-col justify-center" style={{ backgroundColor: '#E3F8E3' }}>
                <div className="text-[16px] font-bold text-[#141110] tabular-nums">
                  CS: {csPct.toFixed(1)}%
                </div>
                <p className="mt-2.5 text-[14px] leading-relaxed text-[#221C1B]">
                  Creative strength. Fresh angles and new approaches give your thinking room to grow.
                </p>
              </div>
              <div className="col-span-1 flex justify-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DCF0FE] border border-[#B3D8F5]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#DCF0FE] border border-[#B3D8F5]" />
              </div>
              <div className="col-span-5 rounded-[18px] p-5 min-h-[175px] border border-[#BFE0F8] flex flex-col justify-center" style={{ backgroundColor: '#DCF0FE' }}>
                <div className="text-[16px] font-bold text-[#141110] tabular-nums">
                  AS: {asPct.toFixed(1)}%
                </div>
                <p className="mt-2.5 text-[14px] leading-relaxed text-[#221C1B]">
                  Adversity strength. You stay steady in tough times and keep going.
                </p>
              </div>
            </div>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 15: HANDWRITING ANALYSIS ==================== */}
      {effectiveShowHandwriting && (
      <ParchmentPage id="report-page-15" pageNumber={getPageNo('report-page-15', 15)}>
        <div className="flex-1 flex flex-col justify-between items-center text-center pt-1 pb-4">
          <div className="w-full">
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your Handwriting Analysis
            </div>

            <div className="mt-4">
              <GoldFiligreeDivider />
              <div className="relative my-3 min-h-[168px] max-h-[210px] flex items-center justify-center">
                {handwritingPhotoUrl ? (
                  <img
                    src={handwritingPhotoUrl}
                    alt={`${assessment.clientName} handwriting sample`}
                    className="max-h-[195px] max-w-[460px] object-contain rounded mix-blend-multiply"
                  />
                ) : (
                  <div className="border border-dashed border-[#C9A24B] rounded-lg px-8 py-10 text-xs text-slate-500">
                    Handwriting sample will appear here once uploaded.
                  </div>
                )}
                {onQuickUploadMedia && (
                  <label className="no-print absolute top-1 right-4 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1E3A5F] text-white text-[10px] font-sans font-medium cursor-pointer shadow">
                    <Upload className="w-3 h-3" />
                    <span>{handwritingPhotoUrl ? 'Replace' : 'Upload Sample'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void onQuickUploadMedia('handwriting', f);
                      }}
                    />
                  </label>
                )}
              </div>
              <GoldFiligreeDivider />
            </div>
          </div>

          {/* Sky-Blue Graphology Summary Card */}
          <div
            className="w-full max-w-[540px] rounded-[34px] px-10 py-12 text-center space-y-6 text-[16px] leading-[1.68] text-[#141110] mb-4"
            style={{ backgroundColor: '#DFF0FE' }}
          >
            <p>{phrasing.handwritingParagraph}</p>
            <p>
              This writing pattern harmonizes with your{' '}
              <strong>{formatBirdPairLabel(primaryBird, secondaryBird)}</strong> personality and{' '}
              <strong>{coreData.handwritingSignalSummary.emotionalOrientation}</strong>. Your
              growth path is to pair this natural steadiness with open, confident expression so
              people appreciate both your clarity and warmth.
            </p>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 16: ASTROLOGICAL AWARENESS (DASHA TABLE) ==================== */}
      {effectiveShowAstrology && (
      <ParchmentPage id="report-page-16" pageNumber={getPageNo('report-page-16', 16)}>
        <div className="flex-1 flex flex-col items-center pt-1">
          <div className="text-center">
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your Astrological Awareness is
            </div>

            {/* Zodiac Wheel Emblem */}
            <svg viewBox="0 0 180 180" className="w-[152px] h-[152px] mx-auto mt-3" aria-label="Zodiac Wheel">
              <circle cx="90" cy="90" r="82" fill="#F9EBC8" stroke="#2C2422" strokeWidth="1.8" />
              <circle cx="90" cy="90" r="60" fill="#FDF8EE" stroke="#2C2422" strokeWidth="1.5" />
              <circle cx="90" cy="90" r="36" fill="#1E293B" stroke="#C9A24B" strokeWidth="2" />
              {Array.from({ length: 12 }).map((_, i) => {
                const a = (i * 30 * Math.PI) / 180;
                return (
                  <line
                    key={i}
                    x1={90 + Math.cos(a) * 36}
                    y1={90 + Math.sin(a) * 36}
                    x2={90 + Math.cos(a) * 82}
                    y2={90 + Math.sin(a) * 82}
                    stroke="#2C2422"
                    strokeWidth="1.2"
                  />
                );
              })}
              <circle cx="80" cy="90" r="14" fill="#FACC15" />
              <circle cx="96" cy="84" r="11" fill="#93C5FD" />
              <circle cx="101" cy="82" r="8" fill="#1E293B" />
            </svg>

            <h3 className="text-[20px] font-bold text-[#141110] mt-2 mb-4">Dasha Awareness</h3>
          </div>

          <div className="w-full space-y-2.5 text-[13.5px]">
            {/* Header Row */}
            <div className="grid grid-cols-12 gap-2 text-center font-bold text-[#141110]">
              <div className="col-span-2 py-4 px-2 flex items-center justify-center" style={{ backgroundColor: '#E5E3FA' }}>
                Period
              </div>
              <div className="col-span-3 py-4 px-2 flex items-center justify-center" style={{ backgroundColor: '#E5E3FA' }}>
                Mahadasha
              </div>
              <div className="col-span-3 py-4 px-2 flex items-center justify-center" style={{ backgroundColor: '#E5E3FA' }}>
                Key Theme
              </div>
              <div className="col-span-4 py-4 px-2 flex items-center justify-center" style={{ backgroundColor: '#E5E3FA' }}>
                EKASA Growth Focus
              </div>
            </div>

            {dashas.map((d, idx) => (
              <div key={`${d.planet}-${idx}`} className="grid grid-cols-12 gap-2 text-center">
                <div className="col-span-2 py-4 px-2 flex items-center justify-center font-sans text-[12.5px] font-medium tabular-nums" style={{ backgroundColor: '#E5E3FA' }}>
                  {d.startYear} – {d.endYear}
                </div>
                <div className="col-span-3 py-4 px-2 flex items-center justify-center font-medium" style={{ backgroundColor: '#E2C3A8' }}>
                  {d.planet}
                </div>
                <div className="col-span-3 py-4 px-2 flex items-center justify-center leading-snug" style={{ backgroundColor: '#E2C3A8' }}>
                  {d.theme}
                </div>
                <div className="col-span-4 py-4 px-3 flex items-center justify-center leading-snug text-[13px]" style={{ backgroundColor: '#E2C3A8' }}>
                  {d.focusGuidance}
                </div>
              </div>
            ))}
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 17: CURRENT ASTROLOGICAL PHASE ==================== */}
      {effectiveShowAstrology && (
      <ParchmentPage id="report-page-17" pageNumber={getPageNo('report-page-17', 17)}>
        <div className="flex-1 flex flex-col justify-between pt-1 pb-3">
          <div className="text-center">
            <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[26px] font-bold mt-1" style={{ color: '#8A1219' }}>
              Your Current Astrological Phase
            </div>

            <div className="mt-4 text-[14.5px] font-sans font-bold text-[#141110] leading-relaxed">
              <div>
                Moon in {coreData.astrologySummary.moonSign}
                {moonDegStr ? ` (about ${moonDegStr})` : ''}, {coreData.astrologySummary.nakshatra}{' '}
                Nakshatra, Pada {coreData.astrologySummary.nakshatraPada || 1}
              </div>
              <div>
                Current period:{' '}
                {activeDasha ? `${activeDasha.planet} Mahadasha` : 'Active Mahadasha'}
                {activeAntardasha ? `, ${activeAntardasha.planet} Antardasha` : ''}
              </div>
            </div>
          </div>

          <div className="space-y-5 mt-4">
            {/* Characteristics Sky-Blue Card */}
            <div className="rounded-[22px] px-8 py-6" style={{ backgroundColor: '#DFF0FE' }}>
              <h3 className="text-center text-[18px] font-bold mb-3" style={{ color: '#8A1219' }}>
                Characteristics
              </h3>
              <ul className="list-disc pl-5 space-y-2.5 text-[14px] font-sans leading-relaxed text-[#141110]">
                <li>
                  <strong>Nakshatra reflection:</strong> {coreData.astrologySummary.nakshatra}{' '}
                  symbolism invites awareness of your deeper inner rhythm, purpose and curiosity.
                </li>
                <li>
                  <strong>Lunar &amp; Rising balance:</strong> Moon in{' '}
                  {coreData.astrologySummary.moonSign} with {coreData.astrologySummary.ascendantSign}{' '}
                  Ascendant and Sun in {coreData.astrologySummary.sunSign} blends intuitive clarity
                  with purposeful outward expression.
                </li>
                <li>
                  <strong>Structure with insight:</strong> Numerology {num.birthNumber}/
                  {num.lifePathNumber} ({num.coreArchetype}) adds a symbolic theme of steady growth
                  paired with authentic communication.
                </li>
                <li>
                  <strong>Balance in action:</strong> Set clear priorities, honour your{' '}
                  {primaryName} strengths alongside trusted counsel, and make space for rest and
                  enrichment.
                </li>
              </ul>
            </div>

            {/* Mahadasha Awareness Blush Card */}
            <div
              className="rounded-[22px] px-8 py-7 text-center"
              style={{ backgroundColor: '#EBD3CA' }}
            >
              <h3 className="text-[18px] font-bold mb-3" style={{ color: '#8A1219' }}>
                Mahadasha Awareness
              </h3>
              <div className="text-[14px] font-sans leading-relaxed text-[#141110] space-y-1.5 max-w-[500px] mx-auto">
                <div className="font-semibold">
                  {activeDasha ? `${activeDasha.planet} Mahadasha` : 'Current Life Cycle'}
                </div>
                {activeDasha && (
                  <div>
                    Approximately {activeDasha.startYear} to {activeDasha.endYear}
                  </div>
                )}
                <p className="pt-1">
                  Traditionally associated with{' '}
                  <strong>{activeDasha?.theme || 'purposeful inner growth'}</strong>. A constructive
                  focus is to {activeDasha?.focusGuidance?.toLowerCase() || 'align daily action with clarity and wellbeing'}.
                </p>
                {activeDasha && activeAntardasha && (
                  <div className="pt-1.5">
                    <div>
                      Current Antardasha: {activeDasha.planet} / {activeAntardasha.planet}
                    </div>
                    <div>{activeAntardasha.rangeLabel}</div>
                  </div>
                )}
              </div>
            </div>

            {/* Deep Crimson Quote Banner */}
            <div
              className="rounded-[22px] px-8 py-7 text-center text-white"
              style={{ backgroundColor: '#8A1219' }}
            >
              <div className="text-[18px] font-bold">EKASA Awareness for the Current Phase</div>
              <p className="mt-2.5 text-[15px] italic text-[#FDF8EE]">
                &ldquo;{primaryMeta.quote}&rdquo;
              </p>
            </div>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 18: PSYCHIC NUMBER / DESTINY NUMBER ==================== */}
      {effectiveShowAstrology && (
      <ParchmentPage id="report-page-18" pageNumber={getPageNo('report-page-18', 18)}>
        <div className="flex-1 flex flex-col justify-between items-center pt-1 pb-1">
          <div className="text-center">
            <h2 className="text-[25px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[24px] font-bold mt-0.5" style={{ color: '#8A1219' }}>
              Your Psychic Number / Destiny Number is
            </div>

            <div
              className="text-[58px] font-sans font-bold leading-none mt-3 tabular-nums"
              style={{ color: '#8A1219' }}
            >
              {num.birthNumber} / {num.lifePathNumber}
            </div>

            <div className="text-[17px] font-bold text-[#141110] mt-3 mb-2">{num.coreArchetype}</div>
          </div>

          <table
            className="w-full border-collapse border border-[#1E1A18] text-[13px] my-3"
            style={{ backgroundColor: '#F6E89F' }}
          >
            <thead>
              <tr>
                <th className="border border-[#1E1A18] px-3 py-2.5 text-center font-bold w-[28%]">
                  Aspect
                </th>
                <th className="border border-[#1E1A18] px-3 py-2.5 text-center font-bold w-[72%]">
                  Description
                </th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Traits', traits12.slice(0, 5).join(', ')],
                ['Key Strengths', num.strengths.join(', ')],
                ['Challenges', num.challenges.join(', ')],
                ['Lucky Numbers', num.luckyNumbers.join(', ')],
                ['Lucky Alphabets', num.luckyAlphabets.join(', ')],
                ['Lucky Color', num.luckyColors.join(', ')],
                ['Lucky Days', num.luckyDays.join(', ')],
                ['Behaviour', `${primaryMeta.coreTraits[0]}, ${primaryMeta.coreTraits[1]}`],
                ['Work Style', topCareerNames || 'Planning, Guiding, Designing, Communicating'],
              ].map(([aspect, desc]) => (
                <tr key={aspect}>
                  <td className="border border-[#1E1A18] px-3 py-2.5 text-center font-bold text-[#141110]">
                    {aspect}
                  </td>
                  <td className="border border-[#1E1A18] px-3 py-2.5 text-center text-[#1F1A18]">
                    {desc}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Bottom Bracketed Crimson Quote */}
          <div className="relative border-[2px] border-[#141110] px-8 py-3 my-1 max-w-[330px] text-center">
            <span className="absolute -top-4 left-2 bg-[#FDF8EE] px-1 text-[24px] font-serif leading-none">
              “
            </span>
            <p className="text-[13px] italic font-bold" style={{ color: '#8A1219' }}>
              &ldquo;{primaryMeta.quote}&rdquo;
            </p>
            <span className="absolute -bottom-5 right-2 bg-[#FDF8EE] px-1 text-[24px] font-serif leading-none">
              ”
            </span>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 19: 7 CHAKRAS ASSESSMENT (AUTO-INCLUDED WHEN CHAKRA SCREENSHOT OR DETAILS EXIST) ==================== */}
      {effectiveIncludeChakras && (
      <ParchmentPage id="report-page-19" pageNumber={getPageNo('report-page-19', 19)}>
        <div className="flex-1 flex flex-col justify-between items-center pt-1 pb-2">
          <div className="text-center">
            <h2 className="text-[25px] font-bold" style={{ color: '#8A1219' }}>
              {firstName}
            </h2>
            <div className="text-[24px] font-bold mt-0.5" style={{ color: '#8A1219' }}>
              Your 7 Chakras Assessment
            </div>

            {geniusInsightsPhotoUrl && chakraProvided ? (
              <div className="mt-2 flex items-center justify-center gap-4">
                <div
                  className="text-[44px] leading-none font-serif select-none"
                  style={{ color: '#EA722C' }}
                >
                  ॐ
                </div>
                <div className="text-left">
                  <div className="text-[12px] font-sans uppercase tracking-wider text-[#6B5A4E]">
                    Total Chakra Energy
                  </div>
                  <div className="text-[22px] font-bold text-[#141110] tabular-nums leading-tight">
                    {totalChakraEnergy}%
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="text-[64px] leading-none font-serif mt-2 select-none"
                  style={{ color: '#EA722C' }}
                >
                  ॐ
                </div>
                {totalChakraEnergy !== null && (
                  <div className="mt-1.5 text-[20px] font-bold text-[#141110] tabular-nums">
                    Total Energy: {totalChakraEnergy}%
                  </div>
                )}
              </>
            )}
          </div>

          {/* Case 1: Uploaded Chakra Screenshot (Genius Insights scan) */}
          {geniusInsightsPhotoUrl && (
            <div className={`w-full flex flex-col items-center ${chakraProvided ? 'my-2' : 'my-4 flex-1 justify-center'}`}>
              <div className="w-full max-w-[560px] rounded-xl border-2 border-[#C9A24B] bg-white/85 p-2.5 shadow-xs">
                <img
                  src={geniusInsightsPhotoUrl}
                  alt={`${firstName} — 7 Chakras Scan`}
                  className={`w-full object-contain mx-auto rounded-lg ${
                    chakraProvided ? 'max-h-[215px]' : 'max-h-[470px]'
                  }`}
                />
              </div>
              <div className="mt-1.5 text-[11px] font-sans uppercase tracking-wider text-[#6B5A4E]">
                Genius Insights Chakra Scan
              </div>
            </div>
          )}

          {/* Case 2: 7 Chakra Numeric Details (Compact when paired with screenshot, Classic Full Diagram when details-only) */}
          {chakraProvided && geniusInsightsPhotoUrl ? (
            <div className="w-full max-w-[560px] space-y-1.5 mt-1">
              {chakraLayout.map((c) => {
                const measured = chakraCenters[c.idx];
                return (
                  <div
                    key={c.sanskrit}
                    className="grid grid-cols-12 items-center gap-2 px-3 py-1.5 rounded-lg bg-white/75 border border-[#E5D5AE]"
                  >
                    <div className="col-span-1 flex justify-center">
                      <span
                        className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-[12px] font-bold text-[#1F2937]"
                        style={{
                          backgroundColor: `${c.color}33`,
                          boxShadow: `0 0 0 2px ${c.color}`,
                        }}
                      >
                        {c.glyph}
                      </span>
                    </div>
                    <div className="col-span-4 leading-tight">
                      <div className="text-[11.5px] font-bold text-[#141110]">{c.eng.replace(/[()]/g, '')}</div>
                      <div className="text-[10px] tracking-wide text-[#5C4B42]">{c.sanskrit}</div>
                    </div>
                    <div className="col-span-2 text-right font-sans text-[12px] font-bold tabular-nums" style={{ color: c.color }}>
                      {measured ? `${measured.balanceScore}%` : '—'}
                    </div>
                    <div className="col-span-5 text-[11.5px] font-sans text-[#2C2422] leading-snug">
                      {measured?.state || 'Balanced'}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : !geniusInsightsPhotoUrl ? (
            /* Seated Meditating Silhouette + 7 Chakra Medallions */
            <div className="relative w-full max-w-[540px] mx-auto my-2 py-2">
              {/* Subtle gray meditating figure behind central spine */}
              <svg
                viewBox="0 0 360 440"
                className="w-[340px] h-[420px] mx-auto opacity-30 pointer-events-none select-none"
                aria-hidden="true"
              >
                <circle cx="180" cy="68" r="46" fill="#9CA3AF" />
                <path
                  d="M116 140 C135 124 225 124 244 140 L264 268 C264 290 248 308 228 312 L132 312 C112 308 96 290 96 268 Z"
                  fill="#9CA3AF"
                />
                <path
                  d="M96 312 C48 330 34 388 76 410 L284 410 C326 388 312 330 264 312 Z"
                  fill="#9CA3AF"
                />
              </svg>

              {/* 7 Stacked Chakras aligned vertically over silhouette */}
              <div className="absolute inset-0 flex flex-col justify-between py-2">
                {chakraLayout.map((c) => {
                  const measured = chakraProvided ? chakraCenters[c.idx] : undefined;
                  return (
                    <div key={c.sanskrit} className="grid grid-cols-11 items-center">
                      {/* Left Callout */}
                      <div className="col-span-5 pr-2">
                        {c.side === 'left' && (
                          <div>
                            <div className="flex items-baseline justify-between border-b border-[#3B3330] pb-0.5 text-[12px]">
                              <span className="tracking-wide text-[#4B4440]">{c.sanskrit}</span>
                              <span className="font-semibold text-[#141110]">{c.eng}</span>
                            </div>
                            <div className="text-[11.5px] font-sans mt-0.5">
                              <span style={{ color: c.color }} className="font-bold">
                                Balance: {measured ? `${measured.balanceScore}%` : '__%'}
                              </span>
                              <div className="text-[#2C2422]">
                                {measured ? measured.state : 'To be added.'}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Center Colored Chakra Medallion */}
                      <div className="col-span-1 flex justify-center">
                        <div
                          className="w-[46px] h-[46px] rounded-full border-[3px] border-white shadow flex items-center justify-center text-[17px] font-bold text-[#1F2937]"
                          style={{
                            backgroundColor: `${c.color}33`,
                            boxShadow: `0 0 0 3px ${c.color}`,
                          }}
                        >
                          {c.glyph}
                        </div>
                      </div>

                      {/* Right Callout */}
                      <div className="col-span-5 pl-2">
                        {c.side === 'right' && (
                          <div className="text-right">
                            <div className="flex items-baseline justify-between border-b border-[#3B3330] pb-0.5 text-[12px]">
                              <span className="font-semibold text-[#141110]">{c.eng}</span>
                              <span className="tracking-wide text-[#4B4440]">{c.sanskrit}</span>
                            </div>
                            <div className="text-[11.5px] font-sans mt-0.5">
                              <span style={{ color: c.color }} className="font-bold">
                                Balance: {measured ? `${measured.balanceScore}%` : '__%'}
                              </span>
                              <div className="text-[#2C2422]">
                                {measured ? measured.state : 'To be added.'}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Screenshot-only mode: clean EKASA Chakra summary narrative underneath without empty placeholders */
            <div className="w-full max-w-[540px] rounded-xl bg-white/75 border border-[#E5D5AE] px-5 py-3.5 text-center">
              <p className="text-[13.5px] leading-[1.65] text-[#221C1B]">
                {phrasing.chakraNarrative ||
                  'Your Chakra energy scan above highlights how your seven subtle energy centres are currently balancing vitality, emotional calm, expression, and clarity.'}
              </p>
            </div>
          )}
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 20: EKASA GROWTH MESSAGE ==================== */}
      {layout.includeGrowthAndLifeStory && (
      <ParchmentPage id="report-page-20" pageNumber={getPageNo('report-page-20', 20)}>
        <div className="flex-1 flex flex-col justify-between items-center text-center py-4">
          <div className="max-w-[530px]">
            <h2 className="text-[25px] font-bold" style={{ color: '#8A1219' }}>
              EKASA Growth Message
            </h2>
            <p className="mt-4 text-[16.5px] leading-[1.68] text-[#141110]">
              Your greatest strengths are {BIRD_ARCHETYPE_PROFILES[primaryBird].coreStrengths.toLowerCase()}.{' '}
              Focus on {primaryMeta.growthAreas[0].toLowerCase()},{' '}
              {primaryMeta.growthAreas[1].toLowerCase()}, and sharing your ideas openly. As you
              harmonise your {primaryName} clarity with your {secondaryName} influence, you will
              grow into a trusted leader who builds lasting impact and quiet confidence.
            </p>
          </div>

          <div className="max-w-[520px]">
            <h3 className="text-[25px] font-bold" style={{ color: '#8A1219' }}>
              EKASA Growth Direction for {firstName}
            </h3>
            <div className="mt-3 space-y-1.5 text-[16px] leading-[1.6] text-[#141110]">
              <div>-{primaryMeta.growthAreas[0]}.</div>
              <div>-Share your ideas early in every discussion.</div>
              <div>-{primaryMeta.growthAreas[1]}.</div>
              <div>-Make time for {hobbyNamesText || 'creative learning and renewal'}.</div>
              <div>-Review your goals every week.</div>
            </div>
          </div>

          {/* Upward Growth Staircase Illustration */}
          <svg viewBox="0 0 220 130" className="w-[180px] h-[110px]" aria-label="Growth Illustration">
            <path
              d="M36 108 L108 108 L108 72 L166 72 L166 36"
              stroke="#6366F1"
              strokeWidth="12"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polygon points="166,18 182,42 150,42" fill="#6366F1" />
            <circle cx="80" cy="48" r="9" fill="#FDF8EE" stroke="#18181B" strokeWidth="2" />
            <path d="M80 57 L74 82 M80 62 L94 42 M74 82 L60 98 M74 82 L90 96" stroke="#18181B" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="136" cy="28" r="9" fill="#FDF8EE" stroke="#18181B" strokeWidth="2" />
            <path d="M136 37 L130 62 M136 42 L152 34 M130 62 L114 74 M130 62 L148 72" stroke="#18181B" strokeWidth="2.2" strokeLinecap="round" />
          </svg>

          <div className="max-w-[510px]">
            <h3 className="text-[25px] font-bold" style={{ color: '#8A1219' }}>
              One-Line EKASA Future
            </h3>
            <p className="mt-2.5 text-[16px] leading-relaxed text-[#141110]">
              {primaryMeta.affirmation}
            </p>
          </div>

          <div>
            <h3 className="text-[25px] font-bold" style={{ color: '#8A1219' }}>
              Core Life Theme
            </h3>
            <div className="mt-2 text-[17px] text-[#141110]">{primaryMeta.coreLifeTheme}</div>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 21: CAREER & WORK DIRECTION + RELATIONSHIPS ==================== */}
      {layout.includeGrowthAndLifeStory && (
      <ParchmentPage id="report-page-21" pageNumber={getPageNo('report-page-21', 21)}>
        <div className="flex-1 flex flex-col justify-between py-6">
          {/* Top Block: Career & Work Direction */}
          <div className="grid grid-cols-12 items-center gap-4">
            <div className="col-span-8 space-y-5">
              <h2 className="text-[23px] font-bold uppercase tracking-wide" style={{ color: '#8A1219' }}>
                CAREER &amp; WORK DIRECTION
              </h2>
              <ul className="list-disc pl-5 space-y-5 text-[16px] leading-[1.65] text-[#141110]">
                <li>{primaryMeta.careerHeadline}</li>
                <li>
                  Career Direction: you may do well in {topCareerNames || primaryMeta.bestSuitedFor.join(' ')}.
                </li>
              </ul>
            </div>
            <div className="col-span-4 flex justify-center">
              <svg viewBox="0 0 180 150" className="w-[165px] h-[140px]" aria-label="Career Growth Illustration">
                {[
                  { x: 18, h: 28, c: '#334155' },
                  { x: 58, h: 40, c: '#1D4ED8' },
                  { x: 102, h: 26, c: '#475569' },
                  { x: 138, h: 24, c: '#B91C1C' },
                ].map((p, i) => (
                  <g key={i}>
                    <rect x={p.x} y={136 - p.h} width="26" height={p.h} rx="2" fill="#EA580C" />
                    <circle cx={p.x + 13} cy={136 - p.h - 32} r="7" fill="#F3C9A8" />
                    <rect x={p.x + 5} y={136 - p.h - 24} width="16" height="24" rx="4" fill={p.c} />
                  </g>
                ))}
                <path d="M126 32 L152 20 L164 42 L138 54 Z" fill="#991B1B" />
                <line x1="126" y1="42" x2="106" y2="56" stroke="#991B1B" strokeWidth="4" />
              </svg>
            </div>
          </div>

          {/* Bottom Block: Relationships & Life Skills */}
          <div className="grid grid-cols-12 items-center gap-4 pb-4">
            <div className="col-span-5 flex justify-center">
              <svg viewBox="0 0 210 175" className="w-[190px] h-[160px]" aria-label="Relationships Illustration">
                <ellipse cx="44" cy="36" rx="22" ry="14" fill="#F9A8D4" stroke="#18181B" strokeWidth="2" />
                <ellipse cx="105" cy="26" rx="22" ry="14" fill="#F9A8D4" stroke="#18181B" strokeWidth="2" />
                <ellipse cx="166" cy="36" rx="22" ry="14" fill="#F9A8D4" stroke="#18181B" strokeWidth="2" />
                <circle cx="52" cy="76" r="14" fill="#F3C9A8" stroke="#18181B" strokeWidth="2" />
                <circle cx="105" cy="68" r="14" fill="#F3C9A8" stroke="#18181B" strokeWidth="2" />
                <circle cx="158" cy="76" r="14" fill="#F3C9A8" stroke="#18181B" strokeWidth="2" />
                <rect x="44" y="92" width="122" height="12" rx="3" fill="#B47B3D" stroke="#18181B" strokeWidth="2" />
                <rect x="96" y="104" width="18" height="52" fill="#B47B3D" stroke="#18181B" strokeWidth="2" />
                <path d="M36 92 C32 122 52 130 68 130" stroke="#DC2626" strokeWidth="18" strokeLinecap="round" fill="none" />
                <path d="M174 92 C178 122 158 130 142 130" stroke="#2563EB" strokeWidth="18" strokeLinecap="round" fill="none" />
              </svg>
            </div>
            <div className="col-span-7 space-y-4">
              <h2 className="text-[22px] font-bold uppercase tracking-wide" style={{ color: '#8A1219' }}>
                RELATIONSHIPS &amp; LIFE SKILLS
              </h2>

              <div>
                <div className="text-[16px] font-semibold text-[#141110]">Relationship Style</div>
                <ul className="list-disc pl-5 mt-1.5 space-y-1.5 text-[15.5px] leading-snug text-[#141110]">
                  {primaryMeta.relationshipStyle.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-1">
                <div className="text-[16px] font-semibold text-[#141110]">Life Skills</div>
                <ul className="list-disc pl-5 mt-1.5 space-y-1.5 text-[15.5px] leading-snug text-[#141110]">
                  <li>{primaryMeta.coreTraits[1]}.</li>
                  <li>{primaryMeta.lifeSkillsExtra}</li>
                  <li>Enjoys {hobbyNamesText || 'focused learning and meaningful pursuits'}.</li>
                  <li>Grows by deciding with confidence.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== PAGE 22: WORD PICTURE & LIFE STORY ==================== */}
      {layout.includeGrowthAndLifeStory && (
      <ParchmentPage id="report-page-22" pageNumber={getPageNo('report-page-22', 22)}>
        <div className="flex-1 flex flex-col justify-between items-center py-3">
          <div className="w-full space-y-6">
            <h2 className="text-center text-[25px] font-bold" style={{ color: '#8A1219' }}>
              Word Picture &amp; Life Story
            </h2>

            <div
              className="mx-auto max-w-[490px] py-4 px-6 text-center italic text-[40px] font-serif text-[#141110]"
              style={{ backgroundColor: '#E5E3FA' }}
            >
              {firstName}
            </div>

            <div className="max-w-[530px] mx-auto space-y-4 text-[16px] leading-[1.68] text-[#141110] text-justify">
              <p>
                {firstName}, you are a{' '}
                {traits12
                  .slice(0, 3)
                  .map((t) => t.toLowerCase())
                  .join(', ')}{' '}
                person who brings {primaryMeta.coreTraits[0].toLowerCase()} energy to everything
                you do. As a{' '}
                <strong>{formatBirdPairLabel(primaryBird, secondaryBird)}</strong> personality with{' '}
                <strong>{brain.dominantSide}</strong> ({brain.leftBrainPct}% Left /{' '}
                {brain.rightBrainPct}% Right), you combine{' '}
                {primaryMeta.strengths[0].toLowerCase()} with natural curiosity in{' '}
                {hobbyNamesText || 'meaningful learning'}.
              </p>
              <p>
                With the confidence to {primaryMeta.growthAreas[0].toLowerCase()} and trust your
                own decisions, you have the potential to excel in {topCareerNames || 'your chosen calling'}{' '}
                as a trusted voice and builder of lasting impact.
              </p>
            </div>

            <div className="text-center pt-4 max-w-[500px] mx-auto">
              <div className="text-[16px] font-bold italic text-[#141110]">Daily Affirmation</div>
              <p className="mt-1.5 text-[16px] font-bold italic text-[#141110] leading-relaxed">
                {primaryMeta.affirmation}
              </p>
            </div>
          </div>

          {/* Lavender Gratitude & Best Wishes Card */}
          <div
            className="w-full max-w-[540px] rounded-[28px] px-10 py-8 text-center mb-3"
            style={{ backgroundColor: '#DFDCFA' }}
          >
            <h3 className="text-[20px] font-bold" style={{ color: '#8A1219' }}>
              {tpl.gratitudeTitle}
            </h3>
            <p className="mt-3 text-[16px] leading-[1.62] text-[#141110]">
              {tpl.gratitudeBody}
            </p>
            {tpl.closingHindiLine.trim().length > 0 && (
              <div className="mt-5 text-[19px] font-bold text-[#141110]">
                {tpl.closingHindiLine}
              </div>
            )}
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== OPTIONAL ADD-ON SKILL MODELS PAGE (ONLY IF CUSTOM MODELS EXIST) ==================== */}
      {customSkillOutputs.length > 0 && (
        <ParchmentPage id="report-page-addons" pageNumber={getPageNo('report-page-addons', 23)}>
          <div className="flex-1 flex flex-col pt-2 space-y-5">
            <div className="text-center">
              <h2 className="text-[25px] font-bold" style={{ color: '#8A1219' }}>
                {firstName}
              </h2>
              <div className="text-[22px] font-bold mt-1" style={{ color: '#8A1219' }}>
                Additional Skill Model Observations
              </div>
            </div>
            <div className="space-y-4">
              {customSkillOutputs.map((custom) => (
                <div
                  key={custom.skillId}
                  className="rounded-xl border border-[#D8B665] bg-white/75 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[15px] font-bold text-[#8A1219]">
                      {custom.reportSectionTitle || custom.skillTitle}
                    </div>
                    <div className="text-[12px] font-sans font-semibold text-[#1E3A5F]">
                      {formatBirdName(custom.signalBird)} · {custom.confidenceScore}/100 · Weight{' '}
                      {custom.weightPct}%
                    </div>
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[#221C1B]">
                    {custom.outputSummary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </ParchmentPage>
      )}

      {/* ==================== DYNAMIC CUSTOM PAGES ADDED IN ASSESSMENT PORTAL ==================== */}
      {(layout.customPages || []).map((customPage) => {
        const anchorId = `report-page-custom-${customPage.id}`;
        return (
          <ParchmentPage
            key={customPage.id}
            id={anchorId}
            pageNumber={getPageNo(anchorId, 23)}
          >
            <div className="flex-1 flex flex-col pt-2 px-3 space-y-5">
              <div className="text-center">
                <h2 className="text-[26px] font-bold" style={{ color: '#8A1219' }}>
                  {customPage.title}
                </h2>
                {customPage.subtitle?.trim() && (
                  <div className="text-[15px] text-[#5C4B42] mt-1 font-medium">
                    {customPage.subtitle}
                  </div>
                )}
              </div>
              <GoldFiligreeDivider />
              <div className="flex-1 rounded-xl bg-white/75 border border-[#DEC998] p-6 text-[14.5px] leading-[1.85] text-[#221C1B] whitespace-pre-line">
                {customPage.body}
              </div>
              <div className="text-center text-[11px] font-sans text-[#6B5A4E]">
                Prepared exclusively for {assessment.clientName} · {assessment.clientCode} · EKASA Global
              </div>
            </div>
          </ParchmentPage>
        );
      })}

      {/* ==================== PAGE 23: NOTES ==================== */}
      {effectiveShowNotes && (
      <ParchmentPage id="report-page-23" pageNumber={getPageNo('report-page-23', 23)}>
        <div className="flex-1 flex flex-col pt-2 px-3">
          <h2 className="text-center text-[28px] font-bold mb-6" style={{ color: '#8A1219' }}>
            Notes
          </h2>

          {assessment.counsellingNotes && assessment.counsellingNotes.trim().length > 0 && (
            <div className="mb-4 p-4 rounded-lg bg-[#F7F1E3] border border-[#DEC998] text-[13.5px] leading-relaxed text-[#2C2422]">
              <div className="text-[11px] font-sans font-bold uppercase tracking-wide text-[#8A1219] mb-1">
                Counsellor Notes
              </div>
              <p className="whitespace-pre-line">{assessment.counsellingNotes}</p>
            </div>
          )}

          <div className="flex-1 flex flex-col justify-between py-2">
            {Array.from({ length: assessment.counsellingNotes?.trim() ? 12 : 17 }).map((_, idx) => (
              <div key={idx} className="w-full border-b-[1.6px] border-[#261F1D] h-8" />
            ))}
          </div>
        </div>
      </ParchmentPage>
      )}

      {/* ==================== BACK COVER: CRIMSON ARCH POINT WELLNESS ==================== */}
      {effectiveShowBackCover && (
        <section
          id="report-page-24"
          className="ekasa-page relative overflow-hidden"
          style={{ backgroundColor: '#72080E' }}
        >
          <img
            src={effectiveOverrides.pageBackgrounds?.['report-page-24'] || '/assets/ekasa-seed/page-24.jpg'}
            alt="EKASA Back Cover — Arch Point Wellness Jaipur"
            data-ek-page-bg="true"
            className="w-full h-full object-cover select-none"
          />
          {/* Editable official contact bar on back cover */}
          <div
            className="absolute inset-x-[12mm] bottom-[10mm] py-2.5 px-4 flex flex-col items-center justify-center gap-1.5 text-white font-sans text-[13px] z-10"
            style={{
              background:
                'linear-gradient(180deg, rgba(108,10,16,0.92) 0%, #6C0A10 20%, #6C0A10 100%)',
            }}
          >
            {tpl.backCoverAddress.trim().length > 0 && (
              <div className="flex items-center justify-center gap-1.5 text-center leading-tight">
                <MapPin className="w-3.5 h-3.5 text-white shrink-0" />
                <span>{tpl.backCoverAddress}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-5 leading-tight">
              {tpl.backCoverWebsite.trim().length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-white shrink-0" />
                  <span>{tpl.backCoverWebsite}</span>
                </span>
              )}
              {tpl.backCoverEmail.trim().length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-white shrink-0" />
                  <span>{tpl.backCoverEmail}</span>
                </span>
              )}
              {tpl.backCoverPhone.trim().length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-white shrink-0" />
                  <span>{tpl.backCoverPhone}</span>
                </span>
              )}
            </div>
          </div>
          <ReportPageCanvasOverlay
            pageId="report-page-24"
            pageLabel={pageLabelMap.get('report-page-24') || 'Back Cover'}
            editMode={visualEditMode}
            overrides={effectiveOverrides}
            onChangeOverrides={onChangeVisualOverrides}
            selectedElementId={selectedElementId}
            onSelectElement={setSelectedElementId}
            onNotify={onVisualNotify}
          />
        </section>
      )}
      </OrderedReportPages>
    </div>
    </VisualBookContext.Provider>
    </ShowPageNumbersContext.Provider>
  );
}

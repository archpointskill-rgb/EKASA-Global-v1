export type BirdType = 'Eagle' | 'Owl' | 'Dove' | 'Peacock';

export type AssessmentStage =
  | 'intake'
  | 'skill_verification'
  | 'core_locked'
  | 'finalized';

export type SkillId =
  | 'face'
  | 'palm'
  | 'handwriting'
  | 'astrology'
  | 'voice'
  | 'chakra';

export type SkillStatus = 'pending' | 'draft' | 'confirmed';

export type TeamRole = 'admin' | 'lead_practitioner' | 'counsellor';
export type MemberStatus = 'pending' | 'active' | 'suspended';

export const VOLUMETRIC_LIMITS = {
  CLIENT_CODE_MAX: 32,
  CLIENT_NAME_MAX: 100,
  BIRTH_PLACE_MAX: 120,
  VERIFIED_NOTES_MAX: 2000,
  DISPLAY_NAME_MAX: 100,
  SPECIALTY_MAX: 120,
  AUDIT_DETAIL_MAX: 500,
} as const;

export interface TeamMember {
  uid: string;
  displayName: string;
  email: string;
  role: TeamRole;
  status: MemberStatus;
  specialty?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClientAssessment {
  id: string;
  clientCode: string;
  clientName: string;
  gender: 'female' | 'male' | 'other';
  birthDate: string; // YYYY-MM-DD
  birthTime: string; // HH:MM
  birthPlace: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
  stage: AssessmentStage;
  ownerUid: string;
  ownerName: string;
  assignedCounsellorUid: string;
  skillsConfirmedCount: number;
  coreHash: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FaceReadingData {
  upperZone: 'broad_expansive' | 'balanced_smooth' | 'compact_focused';
  middleZone: 'prominent_cheekbones' | 'harmonious_bridge' | 'refined_delicate';
  lowerZone: 'strong_jawline' | 'rounded_empathetic' | 'tapered_expressive';
  eyeExpression: 'calm_receptive' | 'piercing_analytical' | 'warm_radiant' | 'steady_observant';
  foreheadClarity: 'clear_open' | 'lined_contemplative' | 'high_imaginative';
  primaryTemperamentSignal: BirdType;
}

export interface PalmReadingData {
  handElement: 'Earth' | 'Air' | 'Fire' | 'Water';
  heartLine: 'deep_curved_warm' | 'straight_measured' | 'chained_sensitive';
  headLine: 'long_sloping_creative' | 'straight_practical' | 'forked_versatile';
  lifeLine: 'wide_sweeping_vital' | 'close_steady_cautious' | 'chained_adaptive';
  fateLine: 'clear_anchored' | 'branching_multi_path' | 'subtle_self_directed';
  dominantMount: 'Jupiter' | 'Saturn' | 'Apollo' | 'Mercury' | 'Venus' | 'Luna';
  primaryTemperamentSignal: BirdType;
}

export interface HandwritingData {
  topMargin: 'narrow' | 'balanced' | 'wide';
  penPressure: 'light' | 'medium' | 'heavy';
  baselineAngle: 'ascending' | 'level' | 'descending';
  letterSize: 'small' | 'medium' | 'large';
  lineSpacing: 'tight' | 'balanced' | 'wide';
  wordSpacing: 'close' | 'balanced' | 'wide';
  slantAngle: 'left_reclined' | 'vertical' | 'right_inclined';
  graphologyTraits: string[];
  primaryTemperamentSignal: BirdType;
}

export interface DashaPeriod {
  planet: string;
  startAge: number;
  endAge: number;
  startYear: number;
  endYear: number;
  theme: string;
  focusGuidance: string;
}

export interface NumerologyProfile {
  birthNumber: number;
  lifePathNumber: number;
  strengths: string[];
  challenges: string[];
  luckyNumbers: number[];
  luckyAlphabets: string[];
  luckyColors: string[];
  luckyDays: string[];
  coreArchetype: string;
}

export interface AstrologyData {
  sunSign: string;
  moonSign: string;
  ascendantSign: string;
  nakshatra: string;
  nakshatraPada: number;
  planetaryPositions: Array<{
    body: string;
    sign: string;
    degree: number;
  }>;
  dashaTimeline: DashaPeriod[];
  numerology: NumerologyProfile;
  primaryTemperamentSignal: BirdType;
}

export interface VoiceAcousticData {
  durationSeconds: number;
  pitchHzMean: number;
  pitchHzStd: number;
  pitchHzMin: number;
  pitchHzMax: number;
  energyRms: number;
  pauseRatio: number;
  onsetRatePerSec: number;
  spectralCentroidHz: number;
  vocalProfileLabel: string;
  primaryTemperamentSignal: BirdType;
}

export interface ChakraData {
  provided: boolean;
  notes: string;
  centers?: Array<{
    name: string;
    balanceScore: number;
    state: 'Balanced' | 'Overactive' | 'Underactive';
  }>;
}

export interface SkillVerificationRecord<T = Record<string, unknown>> {
  skillId: SkillId;
  status: SkillStatus;
  structuredData: T;
  verifiedNotes: string;
  confirmedByUid: string;
  confirmedByName: string;
  updatedAt?: unknown;
}

export interface LeadershipBreakdown {
  relationshipOriented: number;
  conceptDriven: number;
  taskOriented: number;
  objectDriven: number;
}

export interface IaceqScores {
  iq: number;
  aq: number;
  cq: number;
  eq: number;
}

export interface LockedCoreData {
  engineVersion: string;
  calculatedAtIso: string;
  innerBird: BirdType;
  outerBird: BirdType;
  birdCombinationLabel: string;
  personalityTraits: string[];
  leadership: LeadershipBreakdown;
  iaceq: IaceqScores;
  dashaTimeline: DashaPeriod[];
  numerology: NumerologyProfile;
  hobbySkills: string[];
  careerDomains: Array<{
    domain: string;
    alignmentScore: number;
    skillBasis: string;
  }>;
  handwritingSignalSummary: {
    traits: string[];
    pressureStyle: string;
    socialSpacing: string;
    emotionalOrientation: string;
  };
  astrologySummary: {
    sunSign: string;
    moonSign: string;
    ascendantSign: string;
    nakshatra: string;
  };
  voiceSummary: {
    vocalProfileLabel: string;
    pitchHzMean: number;
    pauseRatio: number;
    onsetRatePerSec: number;
  };
  chakraProvided: boolean;
  chakraCenters?: ChakraData['centers'];
}

export interface PhrasedReportSections {
  leadershipSummary: string;
  iaceqExplanations: {
    iq: string;
    aq: string;
    cq: string;
    eq: string;
  };
  numerologyBehavior: string;
  handwritingParagraph: string;
  careerRationales: Array<{
    domain: string;
    rationale: string;
  }>;
  chakraNarrative: string;
  phrasedAtIso: string;
  modelUsed: string;
}

export interface LockedReportDocument {
  reportId: 'current';
  status: 'core_locked' | 'finalized';
  integrityHash: string;
  coreData: LockedCoreData;
  phrasing: PhrasedReportSections;
  lockedByUid: string;
  lockedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogEntry {
  id?: string;
  action: string;
  detail: string;
  actorUid: string;
  actorName: string;
  createdAt?: unknown;
}

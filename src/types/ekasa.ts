export type BirdType = 'Eagle' | 'Owl' | 'Dove' | 'Peacock';

export interface BirdArchetypeProfile {
  bird: BirdType;
  displayName: string;
  discRole: string;
  coreStrengths: string;
  blindSpots: string;
  bestFitAtWork: string;
}

export const BIRD_ARCHETYPE_PROFILES: Record<BirdType, BirdArchetypeProfile> = {
  Eagle: {
    bird: 'Eagle',
    displayName: 'Eagle',
    discRole: 'D (Dominance)',
    coreStrengths: 'Decisive, direct, competitive, results-driven, pushes momentum',
    blindSpots: 'Blunt, impatient, stubborn, can overlook feelings or nuance',
    bestFitAtWork: 'Setting priorities, tough calls, unblocking stalled projects',
  },
  Peacock: {
    bird: 'Peacock',
    displayName: 'Peacock',
    discRole: 'I (Influence)',
    coreStrengths: 'Enthusiastic, expressive, persuasive, optimistic, energizes rooms',
    blindSpots: 'Talks too much, loses interest in follow-through, weak time-control',
    bestFitAtWork: 'Brainstorming, pitches, stakeholder buy-in, workshops',
  },
  Dove: {
    bird: 'Dove',
    displayName: 'Dove',
    discRole: 'S (Steadiness)',
    coreStrengths: 'Empathetic, loyal, patient, collaborative, protects team trust',
    blindSpots: 'Avoids conflict, resists sudden change, under-assertive',
    bestFitAtWork: 'Onboarding, mediation, customer care, steady execution',
  },
  Owl: {
    bird: 'Owl',
    displayName: 'Kingfisher',
    discRole: 'C (Compliant)',
    coreStrengths: 'Analytical, sharp-eyed, methodical, accurate, loves clear systems',
    blindSpots: 'Perfectionist, slow to decide, inflexible when rules shift',
    bestFitAtWork: 'QA, architecture, research, financial/data review',
  },
};

export function formatBirdName(bird: BirdType | string | undefined): string {
  if (!bird) return 'Dove';
  if (bird === 'Owl' || bird.toLowerCase() === 'owl') return 'Kingfisher';
  if (bird === 'Peacock / Parrot') return 'Peacock';
  return bird;
}

export function formatBirdPairLabel(inner: BirdType, outer: BirdType): string {
  return `${formatBirdName(inner)} – ${formatBirdName(outer)}`;
}

export interface SkillWeightConfig {
  personality: {
    face: number;
    handwriting: number;
    astrology: number;
    adizesPaei: number;
    palm: number;
    voice: number;
  };
  brainDominance: {
    palm: number;
    handwriting: number;
    face: number;
    astrology: number;
    voice: number;
  };
}

/**
 * EKASA Methodology Default Skill Weights:
 * - Personality Type comes inclusively from Face Reading (35%), Handwriting (35%), and Horoscope (30%),
 *   with Ichak Adizes (PAEI Add-On), Palmistry, and Voice fully editable via ratio sliders.
 * - Brain Dominance comes from Palmistry (100% default), with Handwriting, Face, Horoscope, and Voice
 *   all editable via ratio sliders so results dynamically reflect custom ratios.
 */
export const DEFAULT_SKILL_WEIGHTS: SkillWeightConfig = {
  personality: {
    face: 35,
    handwriting: 35,
    astrology: 30,
    adizesPaei: 0,
    palm: 0,
    voice: 0,
  },
  brainDominance: {
    palm: 100,
    handwriting: 0,
    face: 0,
    astrology: 0,
    voice: 0,
  },
};

export type AssessmentStage =
  | 'client_submitted'
  | 'onboarding_verified'
  | 'intake'
  | 'skill_verification'
  | 'core_locked'
  | 'finalized';

export type CoreSkillId =
  | 'personality'
  | 'face'
  | 'palm'
  | 'handwriting'
  | 'astrology'
  | 'voice'
  | 'chakra';

export const CORE_SKILL_IDS: readonly CoreSkillId[] = [
  'personality',
  'face',
  'palm',
  'handwriting',
  'astrology',
  'voice',
  'chakra',
] as const;

export type SkillId = CoreSkillId | (string & {});

export type SkillStatus = 'pending' | 'draft' | 'confirmed';

export type TeamRole =
  | 'super_admin'
  | 'admin'
  | 'employee'
  | 'it_processor'
  | 'counsellor'
  | 'client';

export type StaffRole = Exclude<TeamRole, 'client'>;
export type MemberStatus = 'pending' | 'active' | 'suspended';
export type PaymentStatus = 'pending' | 'paid' | 'verified';
export type DeliveryStatus = 'not_sent' | 'emailed' | 'counselled';

export type FeaturePermission =
  | 'onboarding_desk'
  | 'batch_upload'
  | 'it_workbench'
  | 'counselling_portal'
  | 'report_export_delivery'
  | 'notifications_birthdays'
  | 'skills_zip_editor'
  | 'team_admin_panel'
  | 'client_portal_access';

export interface FeaturePermissionDescriptor {
  key: FeaturePermission;
  label: string;
  description: string;
  moduleGroup: 'Onboarding' | 'Processing' | 'Counselling' | 'Governance';
}

export const FEATURE_PERMISSION_CATALOG: FeaturePermissionDescriptor[] = [
  {
    key: 'onboarding_desk',
    label: 'Onboarding & Payment Verification Desk',
    description: 'Review new client registrations, issue Client IDs, verify payments, and assign counsellors.',
    moduleGroup: 'Onboarding',
  },
  {
    key: 'batch_upload',
    label: 'Upload All Inputs (Batch Intake)',
    description: 'Upload all client birth, face, palm, handwriting, and optional Genius Insights Chakra files in one step.',
    moduleGroup: 'Onboarding',
  },
  {
    key: 'it_workbench',
    label: 'IT Workbench & Report Generation',
    description: 'Access IT client dossiers, verify M2–M9 tests, run narrative synthesis, and generate EKASA Global Reports.',
    moduleGroup: 'Processing',
  },
  {
    key: 'skills_zip_editor',
    label: 'Skills Studio & ZIP Rulebook Upgrade',
    description: 'Edit skill rulebook specifications, bump versions, and upload enhanced .ZIP skill bundles.',
    moduleGroup: 'Processing',
  },
  {
    key: 'counselling_portal',
    label: 'Counselling Portal & Google Meet',
    description: 'View finalized client reports, schedule Google Meet sessions, record counselling notes, and mark done.',
    moduleGroup: 'Counselling',
  },
  {
    key: 'report_export_delivery',
    label: 'A4 Report Export, Canva Bundle & Email Share',
    description: 'Export A4 PDF/HTML reports, copy Canva/Antigravity design bundles, and email reports to clients.',
    moduleGroup: 'Counselling',
  },
  {
    key: 'notifications_birthdays',
    label: 'Alerts, Schedule & Birthday/Anniversary Center',
    description: 'View client birthday & anniversary reminders with pre-written wishes and upcoming Meet schedules.',
    moduleGroup: 'Counselling',
  },
  {
    key: 'team_admin_panel',
    label: 'Admin Team & Role Governance Portal',
    description: 'Manage team member approvals, inspect staff CVs, and review dossier audit trails.',
    moduleGroup: 'Governance',
  },
  {
    key: 'client_portal_access',
    label: 'Client Self-Registration Portal',
    description: 'Access or preview the isolated Client Self-Onboarding & Intake portal.',
    moduleGroup: 'Governance',
  },
];

export const ALL_FEATURE_PERMISSIONS: FeaturePermission[] = FEATURE_PERMISSION_CATALOG.map(
  (item) => item.key
);

export const DEFAULT_ROLE_PERMISSIONS: Record<TeamRole, FeaturePermission[]> = {
  super_admin: ALL_FEATURE_PERMISSIONS,
  admin: [
    'onboarding_desk',
    'batch_upload',
    'it_workbench',
    'counselling_portal',
    'report_export_delivery',
    'notifications_birthdays',
    'skills_zip_editor',
    'team_admin_panel',
  ],
  employee: ['onboarding_desk', 'batch_upload', 'notifications_birthdays'],
  it_processor: [
    'batch_upload',
    'it_workbench',
    'report_export_delivery',
    'notifications_birthdays',
    'skills_zip_editor',
  ],
  counsellor: ['counselling_portal', 'report_export_delivery', 'notifications_birthdays'],
  client: ['client_portal_access'],
};

export function getEffectivePermissions(
  member: TeamMember | null | undefined
): Set<FeaturePermission> {
  if (!member) return new Set<FeaturePermission>();
  if (member.role === 'super_admin') {
    return new Set<FeaturePermission>(ALL_FEATURE_PERMISSIONS);
  }
  if (Array.isArray(member.featurePermissions)) {
    return new Set<FeaturePermission>(member.featurePermissions);
  }
  return new Set<FeaturePermission>(DEFAULT_ROLE_PERMISSIONS[member.role] || []);
}

export const VOLUMETRIC_LIMITS = {
  CLIENT_CODE_MAX: 32,
  CLIENT_NAME_MAX: 100,
  CLIENT_EMAIL_MAX: 180,
  CLIENT_PHONE_MAX: 30,
  BIRTH_PLACE_MAX: 120,
  PAYMENT_REF_MAX: 120,
  VERIFIED_NOTES_MAX: 2000,
  DISPLAY_NAME_MAX: 100,
  SPECIALTY_MAX: 120,
  DESIGNATION_MAX: 120,
  QUALIFICATIONS_MAX: 300,
  BIO_MAX: 1000,
  CV_FILE_NAME_MAX: 160,
  CV_SUMMARY_MAX: 12000,
  AUDIT_DETAIL_MAX: 500,
  REPORT_NOTES_MAX: 4000,
} as const;

export interface ModuleSpec {
  code: 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7' | 'M8' | 'M9';
  name: string;
  scope: string;
  skillMapping: SkillId | 'intake';
}

export const EKASA_MODULES_M1_TO_M9: ModuleSpec[] = [
  { code: 'M1', name: 'Client Data Processing', scope: 'Registration, onboarding, payment verification & client ID', skillMapping: 'intake' },
  { code: 'M2', name: 'DOB Analysis', scope: 'Birth & Life Path numerology, strengths, lucky attributes', skillMapping: 'astrology' },
  { code: 'M3', name: 'POB Analysis', scope: 'Automatic geocoding, timezone offset & sidereal meridian', skillMapping: 'astrology' },
  { code: 'M4', name: 'TOB Analysis', scope: 'Local Sidereal Time Ascendant & planetary degrees', skillMapping: 'astrology' },
  { code: 'M5', name: 'Horoscope & Dasha Model', scope: '0–80 year Vimshottari Dasha timeline synthesis', skillMapping: 'astrology' },
  { code: 'M6', name: 'Face Physiognomy', scope: 'Mianxiang Upper/Middle/Lower zone classification', skillMapping: 'face' },
  { code: 'M7', name: 'Palm Chiromancy', scope: 'Hand element, 4 major lines, and planetary mounts', skillMapping: 'palm' },
  { code: 'M8', name: 'Handwriting Graphology', scope: '7-feature extraction merged into cohesive narrative', skillMapping: 'handwriting' },
  { code: 'M9', name: 'Voice & Genius Insights Chakra', scope: 'Voice acoustic extraction & Genius Insights Chakra matrix', skillMapping: 'voice' },
];

export interface TeamMember {
  uid: string;
  displayName: string;
  email: string;
  role: TeamRole;
  status: MemberStatus;
  featurePermissions?: FeaturePermission[];
  specialty?: string;
  phone?: string;
  designation?: string;
  qualifications?: string;
  bio?: string;
  experienceYears?: number;
  cvFileName?: string;
  provisionedByInviteId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type UserInvitationStatus = 'pending_claim' | 'claimed' | 'revoked';

export interface UserInvitation {
  inviteId: string;
  displayName: string;
  email: string;
  emailLower: string;
  role: TeamRole;
  initialStatus: 'active' | 'pending';
  featurePermissions: FeaturePermission[];
  designation?: string;
  specialty?: string;
  phone?: string;
  status: UserInvitationStatus;
  createdByUid: string;
  createdByName: string;
  claimedByUid?: string;
  claimedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminAuditLogEntry {
  id?: string;
  action: string;
  detail: string;
  actorUid: string;
  actorName: string;
  createdAt?: unknown;
}

export interface TeamMemberCV {
  uid: string;
  fileName: string;
  mimeType?: string;
  summaryText: string;
  updatedAt?: unknown;
}

export interface StaffDirectoryEntry {
  uid: string;
  displayName: string;
  role: StaffRole;
  status: MemberStatus;
  specialty?: string;
  updatedAt?: unknown;
}

export interface CounsellingSessionInfo {
  title: string;
  scheduledStartIso: string;
  scheduledEndIso: string;
  meetLink: string;
  calendarEventId?: string;
  scheduledByUid: string;
  scheduledByName: string;
  status: 'scheduled' | 'completed';
}

export type ClientLeadStatus =
  | 'new_lead'
  | 'contacted'
  | 'link_sent'
  | 'converted'
  | 'lost';

export type ClientLeadSource =
  | 'referral'
  | 'whatsapp'
  | 'instagram'
  | 'website'
  | 'workshop'
  | 'walk_in'
  | 'corporate'
  | 'other';

export type PrRelationshipStatus =
  | 'onboarding'
  | 'active_nurture'
  | 'testimonial_asked'
  | 'vip_advocate'
  | 'referral_partner'
  | 'reactivate';

export type NurtureStep =
  | 'not_started'
  | 'day_3_checkin'
  | 'day_14_progress'
  | 'day_30_review'
  | 'day_90_referral'
  | 'annual_care';

export interface NurtureCadenceStepMeta {
  step: NurtureStep;
  shortLabel: string;
  title: string;
  dayOffset: number;
  objective: string;
  nextStep: NurtureStep;
  nextOffsetDays: number;
}

export const NURTURE_CADENCE_STEPS: NurtureCadenceStepMeta[] = [
  {
    step: 'day_3_checkin',
    shortLabel: 'Day 3',
    title: 'Post-Report Warm Check-In',
    dayOffset: 3,
    objective: 'Confirm client received report cleanly and answer any initial questions.',
    nextStep: 'day_14_progress',
    nextOffsetDays: 11,
  },
  {
    step: 'day_14_progress',
    shortLabel: 'Day 14',
    title: 'Habit & Action Plan Check',
    dayOffset: 14,
    objective: 'Support 30-day action implementation and reinforce strengths.',
    nextStep: 'day_30_review',
    nextOffsetDays: 16,
  },
  {
    step: 'day_30_review',
    shortLabel: 'Day 30',
    title: '30-Day Progress & Feedback',
    dayOffset: 30,
    objective: 'Capture client experience, feedback, and written/video testimonial.',
    nextStep: 'day_90_referral',
    nextOffsetDays: 60,
  },
  {
    step: 'day_90_referral',
    shortLabel: 'Day 90',
    title: 'Family & Referral Invitation',
    dayOffset: 90,
    objective: 'Invite family/colleague assessments and nurture brand advocacy.',
    nextStep: 'annual_care',
    nextOffsetDays: 275,
  },
  {
    step: 'annual_care',
    shortLabel: 'Annual',
    title: 'Annual Cycle & Milestone Care',
    dayOffset: 365,
    objective: 'Stay top-of-mind on birthdays, anniversaries, and annual Dasha reviews.',
    nextStep: 'annual_care',
    nextOffsetDays: 365,
  },
];

export interface ClientLead {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
  city?: string;
  source: ClientLeadSource;
  interestPackage?: string;
  status: ClientLeadStatus;
  nextFollowUpDate?: string;
  notes?: string;
  assignedOwnerUid: string;
  assignedOwnerName: string;
  convertedAssessmentId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReportChecklistItemState {
  checked: boolean;
  checkedByUid?: string;
  checkedByName?: string;
  checkedAtIso?: string;
}

export interface ReportChecklistState {
  items: Record<string, ReportChecklistItemState>;
  qaNotes?: string;
  updatedByUid?: string;
  updatedByName?: string;
  updatedAtIso?: string;
}

export interface ClientAssessment {
  id: string;
  clientCode: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  gender: 'female' | 'male' | 'other';
  birthDate: string; // YYYY-MM-DD
  anniversaryDate?: string; // YYYY-MM-DD
  birthTime: string; // HH:MM
  birthPlace: string;
  latitude: number;
  longitude: number;
  altitude?: number;
  timezoneOffset: number;
  stage: AssessmentStage;
  paymentStatus?: PaymentStatus;
  paymentRef?: string;
  onboardingVerified?: boolean;
  deliveryStatus?: DeliveryStatus;
  ownerUid: string;
  ownerName: string;
  assignedCounsellorUid: string;
  skillsConfirmedCount: number;
  coreHash: string;
  reportNotes?: string;
  counsellingNotes?: string;
  counsellingSession?: CounsellingSessionInfo;
  counsellingCompletedAt?: string;
  reportGeneratedAt?: string;
  reportChecklist?: ReportChecklistState;
  inviteToken?: string;
  statusToken?: string;
  leadSource?: ClientLeadSource;
  prStatus?: PrRelationshipStatus;
  nurtureStep?: NurtureStep;
  nextFollowUpDate?: string;
  lastTouchpointAt?: string;
  testimonialReceived?: boolean;
  referralCount?: number;
  prNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AssessmentMediaId =
  | 'face'
  | 'palm_front'
  | 'palm_secondary'
  | 'handwriting'
  | 'genius_insights';

export interface AssessmentMediaRecord {
  mediaId: AssessmentMediaId;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  uploadedAt?: unknown;
}

export interface ClientFormInvite {
  token: string;
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  status: 'active' | 'submitted' | 'revoked';
  createdByUid: string;
  createdByName: string;
  expiresAtMs: number;
  createdAt?: unknown;
  expiresAt?: unknown;
  submittedAssessmentId?: string;
  submittedByUid?: string;
  submittedAt?: unknown;
}

export interface ClientStatusLink {
  token: string;
  clientCode: string;
  clientName: string;
  stage: AssessmentStage;
  paymentStatus: PaymentStatus;
  onboardingVerified: boolean;
  deliveryStatus: DeliveryStatus;
  meetScheduledLabel?: string;
  clientDownloadEnabled?: boolean;
  updatedAt?: unknown;
}

export interface FaceReadingData {
  upperZone: 'broad_expansive' | 'balanced_smooth' | 'compact_focused';
  middleZone: 'prominent_cheekbones' | 'harmonious_bridge' | 'refined_delicate';
  lowerZone: 'strong_jawline' | 'rounded_empathetic' | 'tapered_expressive';
  eyeExpression: 'calm_receptive' | 'piercing_analytical' | 'warm_radiant' | 'steady_observant';
  foreheadClarity: 'clear_open' | 'lined_contemplative' | 'high_imaginative';
  primaryTemperamentSignal: BirdType;
  ambiguityFlag?: string;
}

export interface PalmReadingData {
  handElement: 'Earth' | 'Air' | 'Fire' | 'Water';
  heartLine: 'deep_curved_warm' | 'straight_measured' | 'chained_sensitive';
  headLine: 'long_sloping_creative' | 'straight_practical' | 'forked_versatile';
  lifeLine: 'wide_sweeping_vital' | 'close_steady_cautious' | 'chained_adaptive';
  fateLine: 'clear_anchored' | 'branching_multi_path' | 'subtle_self_directed';
  dominantMount: 'Jupiter' | 'Saturn' | 'Apollo' | 'Mercury' | 'Venus' | 'Luna';
  primaryTemperamentSignal: BirdType;
  ambiguityFlag?: string;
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
  ambiguityFlag?: string;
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
  geniusInsightsFileName?: string;
}

export interface ChakraData {
  provided: boolean;
  notes: string;
  sourceFileName?: string;
  centers?: Array<{
    name: string;
    balanceScore: number;
    state: 'Balanced' | 'Overactive' | 'Underactive';
  }>;
}

export interface CustomSkillParameter {
  key: string;
  label: string;
  type: 'scale' | 'select' | 'text';
  options?: string[];
  defaultValue?: string | number;
}

export interface CustomSkillInputData {
  primaryTemperamentSignal: BirdType;
  score: number; // 0-100 deterministic model index
  leftBrainBias: number; // 0-100 (% Left-brain vs Right-brain)
  vakBias: 'Visual' | 'Auditory' | 'Kinesthetic' | 'Balanced';
  learningBias: 'Cognitive' | 'Affective' | 'Reflective' | 'Integrative';
  findings: string;
  fieldValues: Record<string, string | number>;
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

export interface SkillVersionRecord {
  id: SkillId;
  title: string;
  methodology: string;
  version: string;
  sourceFramework: string;
  mandatoryChecks: string[];
  outputContract: string[];
  markdownRulebook: string;
  isCustom?: boolean;
  weight?: number;
  reportSectionTitle?: string;
  customFields?: CustomSkillParameter[];
  updatedByUid: string;
  updatedByName: string;
  updatedAt?: unknown;
}

export interface LeadershipBreakdown {
  relationshipOriented: number;
  conceptDriven: number;
  taskOriented: number;
  objectDriven: number;
}

export interface LeadershipPairedBreakdown {
  /** Relationship-Oriented % + Task-Oriented % = 100% */
  relationshipPct: number;
  taskPct: number;
  /** Object-Driven % + Concept-Driven % = 100% */
  objectDrivenPct: number;
  conceptDrivenPct: number;
  peopleVsTaskLabel: string;
  objectVsConceptLabel: string;
}

export interface BrainDominanceProfile {
  leftBrainPct: number;
  rightBrainPct: number;
  dominantSide: 'Left-Brain Dominant' | 'Right-Brain Dominant' | 'Whole-Brain Balanced';
  leftBrainStrengths: string[];
  rightBrainStrengths: string[];
  summary: string;
}

export interface LearningTypeProfile {
  cognitivePct: number;
  affectivePct: number;
  reflectivePct: number;
  integrativePct: number;
  primaryStyle: 'Cognitive Learner' | 'Affective Learner' | 'Reflective Learner' | 'Integrative Learner';
  secondaryStyle: 'Cognitive Learner' | 'Affective Learner' | 'Reflective Learner' | 'Integrative Learner';
  summary: string;
}

export interface KnowledgeAcquiringProfile {
  visualPct: number;
  auditoryPct: number;
  kinestheticPct: number;
  primaryChannel: 'Visual' | 'Auditory' | 'Kinesthetic';
  secondaryChannel: 'Visual' | 'Auditory' | 'Kinesthetic';
  recommendations: string[];
}

export interface SkillModelOutputSummary {
  skillId: string;
  skillTitle: string;
  version: string;
  isCustom: boolean;
  signalBird: BirdType;
  weightPct: number;
  confidenceScore: number;
  leftBrainPct: number;
  rightBrainPct: number;
  keyMetrics: Array<{ label: string; value: string }>;
  outputSummary: string;
  reportSectionTitle?: string;
}

export interface HobbySkillEntry {
  skill: string;
  fitPct: number;
  category: string;
}

export interface SubjectiveSkillEntry {
  skill: string;
  scorePct: number;
  category: string;
  basis: string;
}

export interface IaceqScores {
  iq: number;
  aq: number;
  cq: number;
  eq: number;
}

export interface PaeiProfileReportOutput {
  ageGroup: 'adult' | 'student_under_18';
  questionSetVersion: 'adults_v1' | 'students_v1';
  consentObtained: boolean;
  guardianConsentObtained: boolean;
  assessedDate?: string;
  counsellorName?: string;
  scores: Record<BirdType, number>; // 6..30 each
  letterCode: string; // e.g. PaE-
  tiers: Record<BirdType, 'strong' | 'adequate' | 'gap'>;
  primaryBird: BirdType;
  secondaryBird: BirdType;
  gap: number;
  patternStatus:
    | 'single'
    | 'mixed'
    | 'tie_breaker_needed'
    | 'tie_breaker_resolved'
    | 'no_clear_preference';
  allHighWarning: boolean;
  tieBreakerChoice?: BirdType | '';
  combinationLabel: string;
  combinationStrength: string;
  combinationGrowsFurtherBy: string;
  reportSummaryWording: string;
  confirmedTraits: Array<{ trait: string; cue: string; bird: BirdType }>;
  realLifeExamples?: {
    eagle?: string;
    kingfisher?: string;
    peacock?: string;
    dove?: string;
    leastLikeMe?: string;
  };
  outerComparison?: {
    raterRole: string;
    scores: Record<BirdType, number>;
    letterCode: string;
    primaryBird: BirdType;
    secondaryBird: BirdType;
    combinationLabel: string;
  };
  reflectionTalkingPoint?: {
    innerBird: BirdType;
    outerBird: BirdType;
    label: string;
  };
}

export interface SkillAttributionRow {
  skillId: string;
  skillLabel: string;
  isAddOn?: boolean;
  active: boolean;
  rawWeight: number;
  ratioPct: number;
  signalSummary: string;
  detectedBird?: BirdType;
  leftBrainPct?: number;
  rightBrainPct?: number;
}

export interface ReportSectionAttribution {
  resultArea: string;
  primaryOutput: string;
  sources: Array<{ skillLabel: string; ratioPct: number }>;
}

export interface SkillAttributionSummary {
  personalitySources: SkillAttributionRow[];
  brainSources: SkillAttributionRow[];
  sectionMap: ReportSectionAttribution[];
}

export interface DynamicCustomReportPage {
  id: string;
  title: string;
  subtitle?: string;
  body: string;
}

export interface DynamicReportPageConfig {
  includeBrandPages: boolean;
  includePersonality: boolean;
  includePaeiAddOn: boolean;
  includeBrainDominance: boolean;
  includeLearningAndVak: boolean;
  includeLeadership: boolean;
  includeHobbiesAndCareers: boolean;
  showAllTenCareers: boolean;
  includeIeacs: boolean;
  includeHandwriting: boolean;
  includeAstrologyAndNumerology: boolean;
  includeChakras: boolean;
  includeGrowthAndLifeStory: boolean;
  includeNotes: boolean;
  customPages?: DynamicCustomReportPage[];
}

export const DEFAULT_REPORT_PAGE_CONFIG: DynamicReportPageConfig = {
  includeBrandPages: true,
  includePersonality: true,
  includePaeiAddOn: true,
  includeBrainDominance: true,
  includeLearningAndVak: true,
  includeLeadership: true,
  includeHobbiesAndCareers: true,
  showAllTenCareers: true,
  includeIeacs: true,
  includeHandwriting: true,
  includeAstrologyAndNumerology: true,
  includeChakras: false,
  includeGrowthAndLifeStory: true,
  includeNotes: true,
  customPages: [],
};

export interface LockedCoreData {
  engineVersion: string;
  calculatedAtIso: string;
  innerBird: BirdType;
  outerBird: BirdType;
  birdCombinationLabel: string;
  birdDistribution?: Record<BirdType, number>;
  weightsUsed?: SkillWeightConfig;
  reportLayout?: DynamicReportPageConfig;
  paeiProfile?: PaeiProfileReportOutput;
  skillAttribution?: SkillAttributionSummary;
  parameterAudit?: Array<{
    skill: string;
    parameter: string;
    observedValue: string;
    birdImpact: string;
    brainImpact: string;
  }>;
  personalityTraits: string[];
  brainDominance?: BrainDominanceProfile;
  learningProfile?: LearningTypeProfile;
  knowledgeAcquiring?: KnowledgeAcquiringProfile;
  leadership: LeadershipBreakdown;
  leadershipPairs?: LeadershipPairedBreakdown;
  iaceq: IaceqScores;
  dashaTimeline: DashaPeriod[];
  numerology: NumerologyProfile;
  hobbySkills: string[];
  hobbySkillScores?: HobbySkillEntry[];
  subjectiveSkills?: SubjectiveSkillEntry[];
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
    nakshatraPada?: number;
    planetaryPositions?: Array<{
      body: string;
      sign: string;
      degree: number;
    }>;
  };
  voiceSummary: {
    vocalProfileLabel: string;
    pitchHzMean: number;
    pauseRatio: number;
    onsetRatePerSec: number;
  };
  chakraProvided: boolean;
  chakraCenters?: ChakraData['centers'];
  skillModelOutputs?: SkillModelOutputSummary[];
  /** Optional per-report visual edits (inline text changes, image swaps, backgrounds, drag-and-drop blocks & page order) */
  visualOverrides?: ReportVisualOverrides;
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

export interface ReportVersionRecord {
  versionId: string;
  versionNumber: number;
  label: string;
  status: 'core_locked' | 'finalized';
  integrityHash: string;
  coreData: LockedCoreData;
  phrasing: PhrasedReportSections;
  lockedByUid: string;
  lockedByName: string;
  createdAt?: unknown;
}

export interface ReportBrandTestimonial {
  quote: string;
  author: string;
  role: string;
}

export type ChakraPageMode = 'auto_when_provided' | 'always_off' | 'always_on';

export type ReportCanvasElementType = 'text' | 'heading' | 'image' | 'badge';

export interface ReportCanvasElement {
  id: string;
  pageId: string;
  type: ReportCanvasElementType;
  /** Coordinates and width stored as percentage (0–100) of the A4 sheet so screen & A4 PDF print match 1:1 */
  xPct: number;
  yPct: number;
  widthPct: number;
  text?: string;
  imageDataUrl?: string;
  fontSize?: number;
  fontWeight?: 'normal' | 'semibold' | 'bold';
  textAlign?: 'left' | 'center' | 'right';
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderRadius?: number;
  opacity?: number;
  zIndex?: number;
}

export interface ReportVisualOverrides {
  /** Full-page template background images keyed by pageId (e.g. 'report-page-01') or 'default_interior' */
  pageBackgrounds?: Record<string, string>;
  /** Hide default gold corner flourishes on parchment pages when custom full-page template background is used */
  hideDefaultCorners?: boolean;
  /** Drag-and-drop custom page sequence (array of page anchorIds) */
  pageOrder?: string[];
  /** Hidden page anchorIds toggled off in the visual editor */
  hiddenPageIds?: string[];
  /** Direct inline text edits keyed by `${pageId}::${slotIndex}` */
  inlineTextEdits?: Record<string, string>;
  /** Direct image replacements keyed by `${pageId}::${imgIndex}` */
  imageOverrides?: Record<string, string>;
  /** Freeform drag-and-drop elements placed on top of any A4 report page */
  canvasElements?: ReportCanvasElement[];
}

export function mergeVisualOverrides(
  templateOverrides?: ReportVisualOverrides | null,
  reportOverrides?: ReportVisualOverrides | null
): ReportVisualOverrides {
  const t = templateOverrides || {};
  const r = reportOverrides || {};
  const tElements = Array.isArray(t.canvasElements) ? t.canvasElements : [];
  const rElements = Array.isArray(r.canvasElements) ? r.canvasElements : [];
  // Deduplicate by id (per-report element overrides template element with same id)
  const elemMap = new Map<string, ReportCanvasElement>();
  for (const el of tElements) {
    if (el && el.id) elemMap.set(el.id, el);
  }
  for (const el of rElements) {
    if (el && el.id) elemMap.set(el.id, el);
  }

  return {
    pageBackgrounds: {
      ...(t.pageBackgrounds || {}),
      ...(r.pageBackgrounds || {}),
    },
    hideDefaultCorners:
      typeof r.hideDefaultCorners === 'boolean'
        ? r.hideDefaultCorners
        : Boolean(t.hideDefaultCorners),
    pageOrder:
      Array.isArray(r.pageOrder) && r.pageOrder.length > 0
        ? r.pageOrder
        : Array.isArray(t.pageOrder) && t.pageOrder.length > 0
          ? t.pageOrder
          : undefined,
    hiddenPageIds: Array.from(
      new Set([...(t.hiddenPageIds || []), ...(r.hiddenPageIds || [])])
    ),
    inlineTextEdits: {
      ...(t.inlineTextEdits || {}),
      ...(r.inlineTextEdits || {}),
    },
    imageOverrides: {
      ...(t.imageOverrides || {}),
      ...(r.imageOverrides || {}),
    },
    canvasElements: Array.from(elemMap.values()),
  };
}

export interface ReportTemplateConfig {
  /** Whether to show the "Date & Place of Assessment" title and date/city line on Page 5 (default: false) */
  showAssessmentDatePlace: boolean;
  /** Controls the 7 Chakras page: auto-include when screenshot or 7-chakra details exist, always off, or always on */
  chakraPageMode: ChakraPageMode;
  /** Show Cover & Welcome pages (Pages 1-3) */
  showCoverAndWelcome: boolean;
  /** Show Founder's Message page (Page 4) */
  showFoundersPage: boolean;
  /** Show Client DOB & Birth Place lines on Page 5 */
  showClientDobAndBirthPlace: boolean;
  /** Show the warm profile tagline on Page 5 ("Smile brightly! ...") */
  showProfileTagline: boolean;
  /** Show Vision block on Page 5 */
  showVisionBlock: boolean;
  /** Show Disclaimer block on Page 5 */
  showDisclaimerBlock: boolean;
  /** Show Handwriting Analysis page */
  showHandwritingPage: boolean;
  /** Show Vedic Astrology & Numerology pages */
  showAstrologyAndNumerology: boolean;
  /** Show lined Notes page near the end */
  showNotesPage: boolean;
  /** Show maroon Back Cover page */
  showBackCover: boolean;
  /** Show footer page numbers */
  showPageNumbers: boolean;
  /** Editable copy blocks (defaults match the official EKASA Global 23-page PDF) */
  welcomeHeading: string;
  welcomeSubtitle: string;
  welcomeIntro: string;
  congratsSubtitle: string;
  congratsLead: string;
  congratsQuote: string;
  profileTagline: string;
  visionTitle: string;
  visionBody: string;
  disclaimerTitle: string;
  disclaimerBody: string;
  gratitudeTitle: string;
  gratitudeBody: string;
  closingHindiLine: string;
  backCoverQuote: string;
  backCoverAddress: string;
  backCoverWebsite: string;
  backCoverEmail: string;
  backCoverPhone: string;
  /** Global full-page backgrounds, page ordering, inline copy overrides, and drag-and-drop template blocks */
  visualOverrides?: ReportVisualOverrides;
}

export const DEFAULT_REPORT_TEMPLATE_CONFIG: ReportTemplateConfig = {
  showAssessmentDatePlace: false,
  chakraPageMode: 'auto_when_provided',
  showCoverAndWelcome: true,
  showFoundersPage: true,
  showClientDobAndBirthPlace: true,
  showProfileTagline: true,
  showVisionBlock: true,
  showDisclaimerBlock: true,
  showHandwritingPage: true,
  showAstrologyAndNumerology: true,
  showNotesPage: true,
  showBackCover: true,
  showPageNumbers: true,
  welcomeHeading: 'Welcomes you to',
  welcomeSubtitle: 'Emotional, Knowledge, Aptitude & Strength Awareness',
  welcomeIntro:
    'EKASA is a comprehensive and transformative self-discovery solution that helps individuals gain a deeper understanding of themselves. EKASA reconnects you with your inner strengths, identifies your unique abilities, and guides you toward a clearer path to fulfillment. Through scientific assessments such as personality, handwriting awareness and much more, it reveals your personality type, key traits, natural learning style, and dominant brain side, enabling you to make better decisions, and work in a way that feels more natural, confident, and effective.',
  congratsSubtitle: 'Your Dream is our mission...',
  congratsLead:
    "On taking this empowering step with EKASA! Your report is more than just insights, it's a guide to help you discover your strengths, potential, and the path that truly aligns with your unique abilities.",
  congratsQuote:
    '"The path to self-discovery begins with clarity. Trust your journey, embrace your strengths, and let your potential shine."',
  profileTagline: 'Smile brightly! Something fantastic is on its way',
  visionTitle: 'Vision',
  visionBody:
    'Arch Point Wellness is a structured wellness and life-clarity platform that helps individuals transform confusion into clarity at every stage of life. Through a holistic yet scientific approach, we empower people with self-awareness, balance, and actionable insights, enabling confident decisions, healthier lifestyles, and purposeful growth across education, career, relationships, and life.',
  disclaimerTitle: 'Disclaimer',
  disclaimerBody:
    'This report is confidential & prepared under the EKASA framework. It provides a comprehensive profile of the individual across the four EKASA axes: Emotion, Knowledge, Aptitude & Strength.',
  gratitudeTitle: 'Gratitude & Best Wishes',
  gratitudeBody:
    'Thank you for trusting EKASA in your journey of self-discovery. May these insights guide you toward clarity, confident choices, and steady growth as you move forward on your unique path.',
  closingHindiLine: 'सबका अपना पथ, सबकी अपनी मंजिल',
  backCoverQuote: '"Unlocking your path isn’t magic- it’s EKASA: Science, Soul & Self in Harmony"',
  backCoverAddress: 'Plot No. 92/ 64, Patel Marg, Sector 9, Mansarovar Jaipur, Rajasthan, 302020',
  backCoverWebsite: 'www.ekasa.life',
  backCoverEmail: 'contact@ekasa.in',
  backCoverPhone: '9694300555',
  visualOverrides: {},
};

export function resolveReportTemplateConfig(
  brandConfig?: ReportBrandConfig | null
): ReportTemplateConfig {
  const raw = brandConfig?.templateConfig;
  if (!raw) return DEFAULT_REPORT_TEMPLATE_CONFIG;
  return {
    ...DEFAULT_REPORT_TEMPLATE_CONFIG,
    ...raw,
    chakraPageMode:
      raw.chakraPageMode === 'always_off' ||
      raw.chakraPageMode === 'always_on' ||
      raw.chakraPageMode === 'auto_when_provided'
        ? raw.chakraPageMode
        : DEFAULT_REPORT_TEMPLATE_CONFIG.chakraPageMode,
    visualOverrides: raw.visualOverrides || {},
  };
}

export interface ReportBrandConfig {
  settingId: 'reportBrand';
  companyName: string;
  reportSubtitle: string;
  tagline: string;
  logoDataUrl?: string;
  founderName: string;
  founderTitle: string;
  founderMessage: string;
  aboutParagraph: string;
  testimonials: ReportBrandTestimonial[];
  counsellorName: string;
  counsellorTitle: string;
  counsellorSignatureDataUrl?: string;
  footerContact: string;
  templateConfig?: ReportTemplateConfig;
  updatedByUid?: string;
  updatedByName?: string;
  updatedAt?: unknown;
}

export const DEFAULT_REPORT_BRAND_CONFIG: ReportBrandConfig = {
  settingId: 'reportBrand',
  companyName: 'Arch Point Wellness Pvt. Ltd.',
  reportSubtitle: 'EKASA SEED · Personality & Life Potential Report',
  tagline: 'Integrated Multi-Modal Personal Discovery & Strategic Counselling',
  founderName: 'Founders & Advisory Board',
  founderTitle: 'Arch Point Wellness Pvt. Ltd. · EKASA Global',
  founderMessage:
    'Every individual carries a distinct blueprint of innate potential, temperament, and timing. At Arch Point Wellness Pvt. Ltd., EKASA Global synthesizes time-tested observational sciences into clear, practical guidance so you can make confident decisions across education, career, leadership, and personal well-being.',
  aboutParagraph:
    'EKASA Global combines Face Physiognomy, Palm Chiromancy, Handwriting Graphology, Vedic Astrology & Numerology, and optional Chakra insights through structured specialist verification to deliver an actionable lifelong companion report.',
  testimonials: [
    {
      quote:
        'The clarity on our leadership style and learning channels helped us align career decisions with complete confidence.',
      author: 'R. Mehta',
      role: 'Senior Operations Lead, Mumbai',
    },
    {
      quote:
        'Every section felt grounded, accurate, and immediately practical during our 1-on-1 EKASA counselling session.',
      author: 'S. Kulkarni',
      role: 'Parent & Educator, Pune',
    },
    {
      quote:
        'Seeing the four-bird temperament alongside the Dasha timeline gave me a calm roadmap for the next five years.',
      author: 'A. Sharma',
      role: 'Founder & Consultant, Jaipur',
    },
  ],
  counsellorName: 'Senior EKASA Counsellor',
  counsellorTitle: 'Certified EKASA Global Practitioner · Arch Point Wellness Pvt. Ltd.',
  footerContact: 'Arch Point Wellness Pvt. Ltd. · EKASA Global · Confidential Client Report',
  templateConfig: DEFAULT_REPORT_TEMPLATE_CONFIG,
};

export interface ClientFinalReportSnapshot {
  docId: 'current';
  token: string;
  clientSummary: {
    id: string;
    clientCode: string;
    clientName: string;
    gender: 'female' | 'male' | 'other';
    birthDate: string;
    birthTime: string;
    birthPlace: string;
    reportGeneratedAt?: string;
  };
  report: LockedReportDocument;
  facePhotoDataUrl?: string;
  handwritingPhotoDataUrl?: string;
  geniusInsightsPhotoDataUrl?: string;
  updatedAt?: unknown;
}


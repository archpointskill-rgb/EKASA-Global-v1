import type { BirdType } from '../src/types/ekasa';

export type PaeiAgeGroup = 'adult' | 'student_under_18';
export type PaeiQuestionSetVersion = 'adults_v1' | 'students_v1';
export type PaeiPatternStatus =
  | 'single'
  | 'mixed'
  | 'tie_breaker_needed'
  | 'tie_breaker_resolved'
  | 'no_clear_preference';

export interface PaeiQuestionItem {
  id: string;
  bird: BirdType;
  roleLetter: 'P' | 'A' | 'E' | 'I';
  indexInBird: number; // 1..6
  text: string;
}

export interface PaeiTraitEntry {
  trait: string;
  cue: string;
  bird: BirdType;
}

export interface PaeiCombinationSpec {
  primary: BirdType;
  secondary: BirdType;
  label: string;
  strength: string;
  growsFurtherBy: string;
}

export interface PaeiRoleGuide {
  bird: BirdType;
  displayName: string;
  letter: 'P' | 'A' | 'E' | 'I';
  roleName: string;
  job: string;
  makesOrg: string;
  timeHorizon: string;
  asks: string;
  strengths: string;
  whenOverdone: string;
  doTips: string;
  avoidTips: string;
  talkPaceAndFocus: string;
  talkClues: string;
  discussionTactic: string;
  counsellorPrompt: string;
  seesOthers: Record<BirdType, string>;
}

/**
 * PAEI Four-Bird Role Metadata (from EKASA Personality & Four Birds Framework v2)
 * Internal BirdType key 'Owl' represents Kingfisher (A - Administrator).
 */
export const PAEI_ROLE_ORDER: BirdType[] = ['Eagle', 'Owl', 'Peacock', 'Dove'];

export const PAEI_ROLE_GUIDES: Record<BirdType, PaeiRoleGuide> = {
  Eagle: {
    bird: 'Eagle',
    displayName: 'Eagle',
    letter: 'P',
    roleName: 'Producer',
    job: 'Deliver what clients need',
    makesOrg: 'Effective',
    timeHorizon: 'Short run',
    asks: 'What?',
    strengths: 'Productive, practical, quick',
    whenOverdone: 'Short-sighted, domineering, over-pushing',
    doTips: 'Start with the goal, short deadlines, exact results, praise effort',
    avoidTips: 'Small talk, vagueness',
    talkPaceAndFocus: 'Fast, task, local',
    talkClues: 'Short action talk, impatient with process',
    discussionTactic: 'Give the conclusion first, details later',
    counsellorPrompt: 'Tell me about something you finished when others gave up.',
    seesOthers: {
      Eagle: 'Values them if hardworking',
      Owl: 'Paperwork that slows things',
      Peacock: 'Respects their vision',
      Dove: 'Ignores as gossip and politics',
    },
  },
  Owl: {
    bird: 'Owl',
    displayName: 'Kingfisher',
    letter: 'A',
    roleName: 'Administrator',
    job: 'Systems and order',
    makesOrg: 'Efficient',
    timeHorizon: 'Short run',
    asks: 'How?',
    strengths: 'Steady, thorough, careful',
    whenOverdone: 'Inflexible, indecisive, nitpicker',
    doTips: 'Send details early, show data and past success, plan for risk, give time',
    avoidTips: "Pushing for a fast yes. Early 'no' often means 'I don't know yet'",
    talkPaceAndFocus: 'Slow, structured, detail',
    talkClues: 'Reopens points others think are closed; asks how',
    discussionTactic: 'Fix time and agenda early, follow the order, agree what and why before how',
    counsellorPrompt: 'Tell me about a mistake you caught before it mattered.',
    seesOthers: {
      Eagle: 'Careless with detail',
      Owl: 'Appreciates',
      Peacock: 'Unpredictable, risky',
      Dove: 'Suspicious of motives',
    },
  },
  Peacock: {
    bird: 'Peacock',
    displayName: 'Peacock',
    letter: 'E',
    roleName: 'Entrepreneur',
    job: 'See and create the future',
    makesOrg: 'Effective',
    timeHorizon: 'Long run',
    asks: 'Why? When?',
    strengths: 'Insightful, clever, ingenious',
    whenOverdone: 'Unrealistic, arrogant, scattered',
    doTips: 'Big picture, offer options, confirm decisions in writing within 24 hours',
    avoidTips: 'Public disagreement, early detail, acting without consent',
    talkPaceAndFocus: 'Fast, big picture, unstructured',
    talkClues: 'Talks to develop ideas; leaves when stuck in detail',
    discussionTactic: 'Bring an open idea, not a finished answer; frame problems as opportunities',
    counsellorPrompt: 'Tell me about an idea you started.',
    seesOthers: {
      Eagle: 'Useful for getting it done',
      Owl: 'Boring',
      Peacock: 'Competes',
      Dove: 'Uses to hear what people think',
    },
  },
  Dove: {
    bird: 'Dove',
    displayName: 'Dove',
    letter: 'I',
    roleName: 'Integrator',
    job: 'Build the team',
    makesOrg: 'Efficient',
    timeHorizon: 'Long run',
    asks: 'Who?',
    strengths: 'Understanding, caring, loyal',
    whenOverdone: 'Wishy-washy, conflict-avoidant, political',
    doTips: 'Warm up, consult key people first, listen actively, stay in touch',
    avoidTips: 'Rushing, telling different people different stories',
    talkPaceAndFocus: 'Slow, global, people',
    talkClues: 'Mostly listens; reads mood and politics',
    discussionTactic: 'Build agreement with key people before the meeting',
    counsellorPrompt: 'Tell me about a disagreement you helped settle.',
    seesOthers: {
      Eagle: 'Fine if no conflict',
      Owl: 'Fine if no conflict',
      Peacock: 'Likes, especially if leading',
      Dove: 'Watchful if they have more influence',
    },
  },
};

export const PAEI_TIE_BREAKER_QUESTION =
  'When a new task lands on you, what do you do first: start (Eagle), plan (Kingfisher), imagine (Peacock) or ask who is involved (Dove)?';

export const PAEI_ALL_COUNSELLOR_PROMPT =
  'Which of these words feels least like you, and why?';

/**
 * Exact 12-trait bank per bird from Section 3.3 (ordered left column first, then right column,
 * so indices 0..5 are the exact "first six of each bird" used for mixed combinations).
 */
export const PAEI_TRAIT_BANK: Record<BirdType, PaeiTraitEntry[]> = {
  Eagle: [
    { trait: 'Bold', cue: 'takes on the hard task first', bird: 'Eagle' },
    { trait: 'Decisive', cue: 'chooses without long delay', bird: 'Eagle' },
    { trait: 'Confident', cue: 'speaks up for own view', bird: 'Eagle' },
    { trait: 'Focused', cue: 'stays on the target', bird: 'Eagle' },
    { trait: 'Practical', cue: 'picks what works', bird: 'Eagle' },
    { trait: 'Driven', cue: 'pushes work to the finish', bird: 'Eagle' },
    { trait: 'Ambitious', cue: 'sets high goals', bird: 'Eagle' },
    { trait: 'Independent', cue: 'acts without being told', bird: 'Eagle' },
    { trait: 'Determined', cue: 'continues after setbacks', bird: 'Eagle' },
    { trait: 'Direct', cue: 'says things plainly', bird: 'Eagle' },
    { trait: 'Energetic', cue: 'keeps a fast pace', bird: 'Eagle' },
    { trait: 'Goal-minded', cue: 'asks what result is needed', bird: 'Eagle' },
  ],
  Dove: [
    { trait: 'Loyal', cue: 'stands by people', bird: 'Dove' },
    { trait: 'Patient', cue: 'waits and hears out', bird: 'Dove' },
    { trait: 'Caring', cue: "notices others' needs", bird: 'Dove' },
    { trait: 'Supportive', cue: 'helps without being asked', bird: 'Dove' },
    { trait: 'Steady', cue: 'behaves the same under pressure', bird: 'Dove' },
    { trait: 'Reliable', cue: 'keeps promises', bird: 'Dove' },
    { trait: 'Kind', cue: 'is gentle with mistakes', bird: 'Dove' },
    { trait: 'Friendly', cue: 'makes others comfortable', bird: 'Dove' },
    { trait: 'Generous', cue: 'shares time and credit', bird: 'Dove' },
    { trait: 'Calm', cue: 'lowers the heat in a quarrel', bird: 'Dove' },
    { trait: 'Humble', cue: 'lets others shine', bird: 'Dove' },
    { trait: 'Warm', cue: 'remembers personal details', bird: 'Dove' },
  ],
  Peacock: [
    { trait: 'Expressive', cue: 'shares ideas openly', bird: 'Peacock' },
    { trait: 'Enthusiastic', cue: 'shows visible excitement', bird: 'Peacock' },
    { trait: 'Friendly', cue: 'connects quickly', bird: 'Peacock' },
    { trait: 'Persuasive', cue: 'wins people to an idea', bird: 'Peacock' },
    { trait: 'Optimistic', cue: 'sees the opportunity', bird: 'Peacock' },
    { trait: 'Creative', cue: 'offers new ways', bird: 'Peacock' },
    { trait: 'Lively', cue: 'brings energy to a group', bird: 'Peacock' },
    { trait: 'Sociable', cue: 'enjoys meeting people', bird: 'Peacock' },
    { trait: 'Inspiring', cue: 'makes others want to join', bird: 'Peacock' },
    { trait: 'Spontaneous', cue: 'tries things on the spot', bird: 'Peacock' },
    { trait: 'Warm', cue: 'welcomes people in', bird: 'Peacock' },
    { trait: 'Imaginative', cue: 'pictures the future', bird: 'Peacock' },
  ],
  Owl: [
    { trait: 'Analytical', cue: 'breaks a problem into parts', bird: 'Owl' },
    { trait: 'Precise', cue: 'gets figures exact', bird: 'Owl' },
    { trait: 'Logical', cue: 'reasons step by step', bird: 'Owl' },
    { trait: 'Organised', cue: 'keeps things in place', bird: 'Owl' },
    { trait: 'Thoughtful', cue: 'thinks before answering', bird: 'Owl' },
    { trait: 'Careful', cue: 'checks for risk', bird: 'Owl' },
    { trait: 'Methodical', cue: 'follows a set sequence', bird: 'Owl' },
    { trait: 'Detail-minded', cue: 'spots small errors', bird: 'Owl' },
    { trait: 'Disciplined', cue: 'keeps to the routine', bird: 'Owl' },
    { trait: 'Accurate', cue: 'verifies before sharing', bird: 'Owl' },
    { trait: 'Systematic', cue: 'builds a repeatable way', bird: 'Owl' },
    { trait: 'Reserved', cue: 'listens more than shows', bird: 'Owl' },
  ],
};

/**
 * Exact 16 Bird Combinations table from Section 4
 */
export const PAEI_16_COMBINATIONS: Record<string, PaeiCombinationSpec> = {
  'Eagle-Eagle': {
    primary: 'Eagle',
    secondary: 'Eagle',
    label: 'Eagle–Eagle',
    strength: 'Strong action and results',
    growsFurtherBy: 'Sharing work and listening',
  },
  'Eagle-Owl': {
    primary: 'Eagle',
    secondary: 'Owl',
    label: 'Eagle–Kingfisher',
    strength: 'Delivers with control and quality',
    growsFurtherBy: "Leaving room for others' ways",
  },
  'Eagle-Peacock': {
    primary: 'Eagle',
    secondary: 'Peacock',
    label: 'Eagle–Peacock',
    strength: 'Turns ideas into action fast',
    growsFurtherBy: 'Finishing before starting anew',
  },
  'Eagle-Dove': {
    primary: 'Eagle',
    secondary: 'Dove',
    label: 'Eagle–Dove',
    strength: 'Gets results through people',
    growsFurtherBy: 'Holding a firm line when needed',
  },
  'Owl-Owl': {
    primary: 'Owl',
    secondary: 'Owl',
    label: 'Kingfisher–Kingfisher',
    strength: 'Order, accuracy and dependability',
    growsFurtherBy: 'Acting before every detail is known',
  },
  'Owl-Eagle': {
    primary: 'Owl',
    secondary: 'Eagle',
    label: 'Kingfisher–Eagle',
    strength: 'Well planned work that gets finished',
    growsFurtherBy: 'Explaining the reason, not only the rule',
  },
  'Owl-Peacock': {
    primary: 'Owl',
    secondary: 'Peacock',
    label: 'Kingfisher–Peacock',
    strength: 'Builds systems for new ideas',
    growsFurtherBy: 'Choosing between safety and trial',
  },
  'Owl-Dove': {
    primary: 'Owl',
    secondary: 'Dove',
    label: 'Kingfisher–Dove',
    strength: 'Careful and considerate support',
    growsFurtherBy: 'Saying a clear no',
  },
  'Peacock-Peacock': {
    primary: 'Peacock',
    secondary: 'Peacock',
    label: 'Peacock–Peacock',
    strength: 'Vision, creativity and energy',
    growsFurtherBy: 'Follow-through and detail',
  },
  'Peacock-Eagle': {
    primary: 'Peacock',
    secondary: 'Eagle',
    label: 'Peacock–Eagle',
    strength: 'Starts ventures and drives them',
    growsFurtherBy: 'Patience with slower colleagues',
  },
  'Peacock-Owl': {
    primary: 'Peacock',
    secondary: 'Owl',
    label: 'Peacock–Kingfisher',
    strength: 'Creative ideas with structure',
    growsFurtherBy: 'Sharing ideas early, before they are perfect',
  },
  'Peacock-Dove': {
    primary: 'Peacock',
    secondary: 'Dove',
    label: 'Peacock–Dove',
    strength: 'Inspires and unites people',
    growsFurtherBy: 'Deciding when not everyone agrees',
  },
  'Dove-Dove': {
    primary: 'Dove',
    secondary: 'Dove',
    label: 'Dove–Dove',
    strength: 'Harmony, trust and patience',
    growsFurtherBy: 'Voicing own view and deciding',
  },
  'Dove-Eagle': {
    primary: 'Dove',
    secondary: 'Eagle',
    label: 'Dove–Eagle',
    strength: 'Supportive coach who delivers',
    growsFurtherBy: 'Balancing care with deadlines',
  },
  'Dove-Owl': {
    primary: 'Dove',
    secondary: 'Owl',
    label: 'Dove–Kingfisher',
    strength: 'Steady, orderly team support',
    growsFurtherBy: 'Welcoming change',
  },
  'Dove-Peacock': {
    primary: 'Dove',
    secondary: 'Peacock',
    label: 'Dove–Peacock',
    strength: 'Warm connector with fresh ideas',
    growsFurtherBy: 'Turning talk into a dated plan',
  },
};

/**
 * Exact 24-question sets (Section 5.1 Adults & Professionals, Section 5.2 Students / EKASA Seed)
 */
const ADULTS_QUESTIONS_GROUPED: PaeiQuestionItem[] = [
  // Eagle (P)
  { id: 'P1', bird: 'Eagle', roleLetter: 'P', indexInBird: 1, text: 'I finish tasks before moving to new ones.' },
  { id: 'P2', bird: 'Eagle', roleLetter: 'P', indexInBird: 2, text: 'I act quickly when work is pending.' },
  { id: 'P3', bird: 'Eagle', roleLetter: 'P', indexInBird: 3, text: 'I measure my day by results delivered.' },
  { id: 'P4', bird: 'Eagle', roleLetter: 'P', indexInBird: 4, text: 'I step in myself to get urgent work done.' },
  { id: 'P5', bird: 'Eagle', roleLetter: 'P', indexInBird: 5, text: 'I prefer a clear target over a long discussion.' },
  { id: 'P6', bird: 'Eagle', roleLetter: 'P', indexInBird: 6, text: 'People can count on me to deliver.' },
  // Kingfisher (A)
  { id: 'A1', bird: 'Owl', roleLetter: 'A', indexInBird: 1, text: 'I plan the steps before starting.' },
  { id: 'A2', bird: 'Owl', roleLetter: 'A', indexInBird: 2, text: 'I keep records and files in order.' },
  { id: 'A3', bird: 'Owl', roleLetter: 'A', indexInBird: 3, text: 'I check details others miss.' },
  { id: 'A4', bird: 'Owl', roleLetter: 'A', indexInBird: 4, text: 'I follow the agreed process.' },
  { id: 'A5', bird: 'Owl', roleLetter: 'A', indexInBird: 5, text: 'I ask for facts before deciding.' },
  { id: 'A6', bird: 'Owl', roleLetter: 'A', indexInBird: 6, text: 'I improve how routine work is done.' },
  // Peacock (E)
  { id: 'E1', bird: 'Peacock', roleLetter: 'E', indexInBird: 1, text: 'I often think of new services or ideas.' },
  { id: 'E2', bird: 'Peacock', roleLetter: 'E', indexInBird: 2, text: 'I enjoy starting something uncertain.' },
  { id: 'E3', bird: 'Peacock', roleLetter: 'E', indexInBird: 3, text: 'I look two or three years ahead.' },
  { id: 'E4', bird: 'Peacock', roleLetter: 'E', indexInBird: 4, text: 'I question why we do things the old way.' },
  { id: 'E5', bird: 'Peacock', roleLetter: 'E', indexInBird: 5, text: 'I am willing to take a calculated risk.' },
  { id: 'E6', bird: 'Peacock', roleLetter: 'E', indexInBird: 6, text: 'My ideas excite others to join.' },
  // Dove (I)
  { id: 'I1', bird: 'Dove', roleLetter: 'I', indexInBird: 1, text: 'I notice when a teammate is uneasy.' },
  { id: 'I2', bird: 'Dove', roleLetter: 'I', indexInBird: 2, text: 'I help people who disagree find common ground.' },
  { id: 'I3', bird: 'Dove', roleLetter: 'I', indexInBird: 3, text: 'I listen fully before giving my view.' },
  { id: 'I4', bird: 'Dove', roleLetter: 'I', indexInBird: 4, text: 'I ask who needs to be involved.' },
  { id: 'I5', bird: 'Dove', roleLetter: 'I', indexInBird: 5, text: 'I share credit with the team.' },
  { id: 'I6', bird: 'Dove', roleLetter: 'I', indexInBird: 6, text: 'I help the team work well even without me.' },
];

const STUDENTS_QUESTIONS_GROUPED: PaeiQuestionItem[] = [
  // Eagle (P)
  { id: 'P1', bird: 'Eagle', roleLetter: 'P', indexInBird: 1, text: 'I finish my homework before starting something else.' },
  { id: 'P2', bird: 'Eagle', roleLetter: 'P', indexInBird: 2, text: 'I start work quickly when it is pending.' },
  { id: 'P3', bird: 'Eagle', roleLetter: 'P', indexInBird: 3, text: 'I like to see what I completed each day.' },
  { id: 'P4', bird: 'Eagle', roleLetter: 'P', indexInBird: 4, text: 'I take charge when something must be done.' },
  { id: 'P5', bird: 'Eagle', roleLetter: 'P', indexInBird: 5, text: 'I like a clear goal.' },
  { id: 'P6', bird: 'Eagle', roleLetter: 'P', indexInBird: 6, text: 'Friends can count on me to complete my part.' },
  // Kingfisher (A)
  { id: 'A1', bird: 'Owl', roleLetter: 'A', indexInBird: 1, text: 'I plan before I start.' },
  { id: 'A2', bird: 'Owl', roleLetter: 'A', indexInBird: 2, text: 'I keep my books and notes in order.' },
  { id: 'A3', bird: 'Owl', roleLetter: 'A', indexInBird: 3, text: 'I notice small mistakes.' },
  { id: 'A4', bird: 'Owl', roleLetter: 'A', indexInBird: 4, text: 'I follow instructions step by step.' },
  { id: 'A5', bird: 'Owl', roleLetter: 'A', indexInBird: 5, text: 'I want facts before I decide.' },
  { id: 'A6', bird: 'Owl', roleLetter: 'A', indexInBird: 6, text: 'I find better ways to do my daily routine.' },
  // Peacock (E)
  { id: 'E1', bird: 'Peacock', roleLetter: 'E', indexInBird: 1, text: 'I often come up with new ideas.' },
  { id: 'E2', bird: 'Peacock', roleLetter: 'E', indexInBird: 2, text: 'I enjoy trying something for the first time.' },
  { id: 'E3', bird: 'Peacock', roleLetter: 'E', indexInBird: 3, text: 'I imagine what I want to become.' },
  { id: 'E4', bird: 'Peacock', roleLetter: 'E', indexInBird: 4, text: 'I ask why things are done a certain way.' },
  { id: 'E5', bird: 'Peacock', roleLetter: 'E', indexInBird: 5, text: 'I try even when I may not succeed.' },
  { id: 'E6', bird: 'Peacock', roleLetter: 'E', indexInBird: 6, text: 'My ideas make friends want to join.' },
  // Dove (I)
  { id: 'I1', bird: 'Dove', roleLetter: 'I', indexInBird: 1, text: 'I notice when a friend is upset.' },
  { id: 'I2', bird: 'Dove', roleLetter: 'I', indexInBird: 2, text: 'I help friends make up after a quarrel.' },
  { id: 'I3', bird: 'Dove', roleLetter: 'I', indexInBird: 3, text: 'I listen fully before I speak.' },
  { id: 'I4', bird: 'Dove', roleLetter: 'I', indexInBird: 4, text: 'I make sure no one is left out.' },
  { id: 'I5', bird: 'Dove', roleLetter: 'I', indexInBird: 5, text: 'I share credit with my group.' },
  { id: 'I6', bird: 'Dove', roleLetter: 'I', indexInBird: 6, text: 'I help my group work well together.' },
];

// Deterministic interleaved shuffle order so no two consecutive questions belong to the same bird
const SHUFFLED_QUESTION_IDS: string[] = [
  'P1', 'A1', 'E1', 'I1',
  'E2', 'I2', 'P2', 'A2',
  'P3', 'I3', 'A3', 'E3',
  'I4', 'A4', 'P4', 'E4',
  'A5', 'P5', 'I5', 'E5',
  'P6', 'E6', 'A6', 'I6',
];

export function getPaeiQuestions(
  version: PaeiQuestionSetVersion,
  shuffled = true
): PaeiQuestionItem[] {
  const source = version === 'students_v1' ? STUDENTS_QUESTIONS_GROUPED : ADULTS_QUESTIONS_GROUPED;
  if (!shuffled) return source;
  const byId = new Map(source.map((q) => [q.id, q]));
  return SHUFFLED_QUESTION_IDS.map((id) => byId.get(id)!).filter(Boolean);
}

export interface PaeiRawAnswers {
  [questionId: string]: number; // 1..5
}

export interface PaeiPersonalityData {
  ageGroup: PaeiAgeGroup;
  questionSetVersion: PaeiQuestionSetVersion;
  consentObtained: boolean;
  guardianConsentObtained: boolean;
  answers: PaeiRawAnswers; // Natural (inner): 24 items, 1..5
  outerEnabled?: boolean;
  outerRaterRole?: 'parent' | 'teacher' | 'manager' | 'peer';
  outerAnswers?: PaeiRawAnswers; // Current (outer): optional 24 items
  tieBreakerChoice?: BirdType | '';
  traitsKept?: string[]; // 12 trait names (counsellor may swap within same bird)
  realLifeExamples?: {
    eagle?: string;
    kingfisher?: string;
    peacock?: string;
    dove?: string;
    leastLikeMe?: string;
  };
  assessedDate?: string;
  counsellorName?: string;
}

export interface PaeiScoreEvaluation {
  answeredCount: number;
  isComplete: boolean;
  scores: Record<BirdType, number>; // 6..30 each
  letterCode: string; // e.g. 'PaE-'
  tiers: Record<BirdType, 'strong' | 'adequate' | 'gap'>;
  primaryBird: BirdType;
  secondaryBird: BirdType;
  gap: number;
  patternStatus: PaeiPatternStatus;
  allHighWarning: boolean;
  combinationSpec: PaeiCombinationSpec;
  defaultTraits: PaeiTraitEntry[];
  confirmedTraits: PaeiTraitEntry[];
  reportSummaryWording: string;
}

function letterForScore(letter: 'P' | 'A' | 'E' | 'I', score: number): string {
  if (score >= 23) return letter;
  if (score >= 14) return letter.toLowerCase();
  return '-';
}

function tierForScore(score: number): 'strong' | 'adequate' | 'gap' {
  if (score >= 23) return 'strong';
  if (score >= 14) return 'adequate';
  return 'gap';
}

export function lookupTraitEntry(traitName: string, preferredBirds?: BirdType[]): PaeiTraitEntry {
  const searchOrder: BirdType[] = preferredBirds
    ? [...preferredBirds, ...PAEI_ROLE_ORDER.filter((b) => !preferredBirds.includes(b))]
    : PAEI_ROLE_ORDER;
  for (const bird of searchOrder) {
    const found = PAEI_TRAIT_BANK[bird].find(
      (t) => t.trait.toLowerCase() === traitName.trim().toLowerCase()
    );
    if (found) return found;
  }
  return { trait: traitName, cue: 'observed in counselling conversation', bird: searchOrder[0] || 'Eagle' };
}

/**
 * Exact Section 6.2 & Section 3.2 Scoring Logic from EKASA Personality & Four Birds Framework v2
 */
export function evaluatePaeiAnswers(
  answers: PaeiRawAnswers,
  options?: {
    tieBreakerChoice?: BirdType | '';
    traitsKept?: string[];
  }
): PaeiScoreEvaluation {
  const scores: Record<BirdType, number> = {
    Eagle: 0,
    Owl: 0,
    Peacock: 0,
    Dove: 0,
  };

  let answeredCount = 0;
  for (const q of ADULTS_QUESTIONS_GROUPED) {
    const raw = Number(answers[q.id]);
    if (Number.isFinite(raw) && raw >= 1 && raw <= 5) {
      scores[q.bird] += Math.round(raw);
      answeredCount += 1;
    }
  }

  const isComplete = answeredCount === 24;

  // PAEI letter code in P, A, E, I order
  const letterCode =
    letterForScore('P', scores.Eagle) +
    letterForScore('A', scores.Owl) +
    letterForScore('E', scores.Peacock) +
    letterForScore('I', scores.Dove);

  const tiers: Record<BirdType, 'strong' | 'adequate' | 'gap'> = {
    Eagle: tierForScore(scores.Eagle),
    Owl: tierForScore(scores.Owl),
    Peacock: tierForScore(scores.Peacock),
    Dove: tierForScore(scores.Dove),
  };

  const ranked = [...PAEI_ROLE_ORDER].sort((a, b) => scores[b] - scores[a]);
  const topBird = ranked[0];
  const secondBird = ranked[1];
  const maxScore = scores[topBird];
  const minScore = scores[ranked[3]];
  const gap = scores[topBird] - scores[secondBird];
  const allHighWarning = isComplete && minScore >= 23;

  let primaryBird: BirdType = topBird;
  let secondaryBird: BirdType = secondBird;
  let patternStatus: PaeiPatternStatus;

  if (maxScore < 14) {
    patternStatus = 'no_clear_preference';
    secondaryBird = primaryBird;
  } else if (gap >= 6) {
    patternStatus = 'single';
    secondaryBird = primaryBird;
  } else if (gap >= 2) {
    patternStatus = 'mixed';
  } else {
    // Gap is 0 or 1: Near tie -> counsellor tie-breaker
    const tb = options?.tieBreakerChoice;
    if (tb && (tb === topBird || tb === secondBird || PAEI_ROLE_ORDER.includes(tb))) {
      patternStatus = 'tie_breaker_resolved';
      primaryBird = tb;
      secondaryBird = tb === topBird ? secondBird : topBird;
    } else {
      patternStatus = 'tie_breaker_needed';
    }
  }

  const comboKey = `${primaryBird}-${secondaryBird}`;
  const combinationSpec =
    PAEI_16_COMBINATIONS[comboKey] || PAEI_16_COMBINATIONS[`${primaryBird}-${primaryBird}`];

  // Default 12 traits: all 12 of primary if single; first 6 of primary + first 6 of secondary if mixed
  const defaultTraits: PaeiTraitEntry[] =
    primaryBird === secondaryBird
      ? [...PAEI_TRAIT_BANK[primaryBird]]
      : [...PAEI_TRAIT_BANK[primaryBird].slice(0, 6), ...PAEI_TRAIT_BANK[secondaryBird].slice(0, 6)];

  const confirmedTraits: PaeiTraitEntry[] =
    options?.traitsKept && options.traitsKept.length === 12
      ? options.traitsKept.map((name, idx) =>
          lookupTraitEntry(
            name,
            primaryBird === secondaryBird
              ? [primaryBird]
              : idx < 6
                ? [primaryBird, secondaryBird]
                : [secondaryBird, primaryBird]
          )
        )
      : defaultTraits;

  const reportSummaryWording =
    patternStatus === 'no_clear_preference'
      ? 'No clear behavioural preference emerged yet (all four scores below 14). Counsel gently and retake when ready.'
      : `Your natural strength is ${combinationSpec.strength.toLowerCase()} (${combinationSpec.label} · ${letterCode}). You grow further by ${combinationSpec.growsFurtherBy.toLowerCase()}.`;

  return {
    answeredCount,
    isComplete,
    scores,
    letterCode,
    tiers,
    primaryBird,
    secondaryBird,
    gap,
    patternStatus,
    allHighWarning,
    combinationSpec,
    defaultTraits,
    confirmedTraits,
    reportSummaryWording,
  };
}

export function createEmptyPaeiPersonalityData(ageGroup: PaeiAgeGroup = 'adult'): PaeiPersonalityData {
  return {
    ageGroup,
    questionSetVersion: ageGroup === 'student_under_18' ? 'students_v1' : 'adults_v1',
    consentObtained: false,
    guardianConsentObtained: false,
    answers: {},
    outerEnabled: false,
    outerRaterRole: ageGroup === 'student_under_18' ? 'parent' : 'manager',
    outerAnswers: {},
    tieBreakerChoice: '',
    traitsKept: [],
    realLifeExamples: {
      eagle: '',
      kingfisher: '',
      peacock: '',
      dove: '',
      leastLikeMe: '',
    },
    assessedDate: new Date().toISOString().slice(0, 10),
  };
}

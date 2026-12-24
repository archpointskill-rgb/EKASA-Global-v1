import type { ClientAssessment, LockedReportDocument } from '../types/ekasa';

/**
 * Clean representative sample client profile rendered inside the Report Template Studio
 * so administrators can visually edit the full 22+ page A4 report template directly on canvas.
 */
export const SAMPLE_TEMPLATE_ASSESSMENT: Pick<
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
> = {
  id: 'template_preview_sample',
  clientCode: 'EK-TEMPLATE-01',
  clientName: 'Arjun Agarwal',
  gender: 'male',
  birthDate: '1996-03-06',
  birthTime: '09:30',
  birthPlace: 'Shahjahanpur',
  reportGeneratedAt: '2026-12-23T10:00:00.000Z',
  counsellingNotes: '',
  reportNotes: '',
};

export const SAMPLE_TEMPLATE_REPORT: LockedReportDocument = {
  reportId: 'current',
  status: 'finalized',
  integrityHash: 'ekasa_template_studio_preview_hash_0001',
  lockedByUid: 'template_studio',
  lockedByName: 'EKASA Template Studio',
  coreData: {
    engineVersion: 'EKASA-SEED-v2',
    calculatedAtIso: '2026-12-23T10:00:00.000Z',
    innerBird: 'Eagle',
    outerBird: 'Dove',
    birdCombinationLabel: 'Eagle–Dove',
    birdDistribution: { Eagle: 36, Dove: 28, Owl: 20, Peacock: 16 },
    personalityTraits: [
      'Decisive',
      'Visionary',
      'Empathetic',
      'Focused',
      'Driven',
      'Calm',
      'Independent',
      'Strategic',
      'Loyal',
      'Bold',
      'Resourceful',
      'Supportive',
    ],
    brainDominance: {
      leftBrainPct: 47,
      rightBrainPct: 53,
      dominantSide: 'Right-Brain Dominant',
      leftBrainStrengths: [
        'Analytical, logical thinking with a step-by-step approach.',
        'Clear expression, discipline, and structured execution.',
      ],
      rightBrainStrengths: [
        'Creative, intuitive mind that sees the whole picture.',
        'Fresh ideas, imagination, and natural emotional empathy.',
      ],
      summary:
        'A creative, intuitive mind balanced by clear structured logic and steady follow-through.',
    },
    learningProfile: {
      cognitivePct: 21.0,
      affectivePct: 36.6,
      integrativePct: 35.4,
      reflectivePct: 28.0,
      primaryStyle: 'Affective Learner',
      secondaryStyle: 'Integrative Learner',
      summary:
        'A respectful, supportive setting and connecting theory with real-life examples keep you motivated and engaged.',
    },
    knowledgeAcquiring: {
      kinestheticPct: 38,
      visualPct: 33,
      auditoryPct: 29,
      primaryChannel: 'Kinesthetic',
      secondaryChannel: 'Visual',
      recommendations: [
        'Hands-on practice and movement help you turn ideas into action.',
        'Mind maps, diagrams and flowcharts help you see the whole picture.',
        'You learn best by listening and talking it through.',
      ],
    },
    leadership: {
      relationshipOriented: 55,
      taskOriented: 45,
      conceptDriven: 60,
      objectDriven: 40,
    },
    leadershipPairs: {
      relationshipPct: 55,
      taskPct: 45,
      conceptDrivenPct: 60,
      objectDrivenPct: 40,
      peopleVsTaskLabel: 'Relationship-Led',
      objectVsConceptLabel: 'Concept-Driven',
    },
    iaceq: {
      iq: 24.9,
      aq: 24.3,
      cq: 22.7,
      eq: 28.1,
    },
    dashaTimeline: [
      {
        planet: 'Sun',
        startAge: 0,
        endAge: 3,
        startYear: 1996,
        endYear: 1999,
        theme: 'Purpose & Recognition',
        focusGuidance: 'Confidence, responsibility and a clearer sense of identity.',
      },
      {
        planet: 'Moon',
        startAge: 3,
        endAge: 13,
        startYear: 1999,
        endYear: 2009,
        theme: 'Care & Emotions',
        focusGuidance: 'Emotional depth, home, intuition and inner balance.',
      },
      {
        planet: 'Mars',
        startAge: 13,
        endAge: 20,
        startYear: 2009,
        endYear: 2016,
        theme: 'Energy & Action',
        focusGuidance: 'Courage, drive and building strength through effort.',
      },
      {
        planet: 'Rahu',
        startAge: 20,
        endAge: 38,
        startYear: 2016,
        endYear: 2034,
        theme: 'Ambition & Exploration',
        focusGuidance: 'New paths, bold learning and finding your own direction.',
      },
      {
        planet: 'Jupiter',
        startAge: 38,
        endAge: 54,
        startYear: 2034,
        endYear: 2050,
        theme: 'Wisdom & Growth',
        focusGuidance: 'Learning, guidance, teaching and a wider view of life.',
      },
      {
        planet: 'Saturn',
        startAge: 54,
        endAge: 73,
        startYear: 2050,
        endYear: 2069,
        theme: 'Discipline & Maturity',
        focusGuidance: 'Patience, steady effort and building lasting foundations.',
      },
    ],
    numerology: {
      birthNumber: 6,
      lifePathNumber: 7,
      coreArchetype: 'The Nurturer / The Seeker',
      luckyNumbers: [6, 7],
      luckyAlphabets: ['F', 'G', 'O', 'P', 'X', 'Y'],
      luckyColors: ['Pink', 'Indigo', 'Cream'],
      luckyDays: ['Friday', 'Monday'],
      strengths: ['Warm leadership', 'Sense of beauty', 'Deep thinking', 'Dependable'],
      challenges: ['Taking on too much', 'Over-analysing', 'Perfectionism'],
    },
    hobbySkills: [
      'Endurance Athletics & Martial Arts Training',
      'Competitive Strategy Games & Case Challenges',
      'Venture Market Analysis & Portfolio Investing',
      'Reflective Journaling & Narrative Writing',
      'Acoustic Music, Vocal Harmony & Classical Arts',
    ],
    hobbySkillScores: [
      { skill: 'Endurance Athletics & Martial Arts Training', fitPct: 92, category: 'Active' },
      { skill: 'Competitive Strategy Games & Case Challenges', fitPct: 89, category: 'Strategic' },
      { skill: 'Venture Market Analysis & Portfolio Investing', fitPct: 86, category: 'Analytical' },
      { skill: 'Reflective Journaling & Narrative Writing', fitPct: 83, category: 'Reflective' },
      { skill: 'Acoustic Music, Vocal Harmony & Classical Arts', fitPct: 80, category: 'Creative' },
    ],
    subjectiveSkills: [
      {
        skill: 'Executive Leadership & Venture Operations',
        scorePct: 95,
        category: 'Leadership',
        basis: 'Takes bold ownership, decides quickly and builds ventures with accountability.',
      },
      {
        skill: 'Management Consulting & Turnaround Strategy',
        scorePct: 93,
        category: 'Strategy',
        basis: 'Spots bottlenecks fast and drives clear milestones to fix them.',
      },
      {
        skill: 'Enterprise Sales Leadership & Strategic Partnerships',
        scorePct: 91,
        category: 'Commercial',
        basis: 'Persuades directly, owns targets and builds lasting partnerships.',
      },
      {
        skill: 'Product Management & Commercial Growth Strategy',
        scorePct: 90,
        category: 'Product',
        basis: 'Prioritises market impact and guides teams to deliver across functions.',
      },
      {
        skill: 'Counseling Psychology & Holistic Wellness Coaching',
        scorePct: 89,
        category: 'People',
        basis: 'Listens with warmth and offers steady, non-judgmental support.',
      },
      {
        skill: 'Human Resources, People Culture & Talent Retention',
        scorePct: 88,
        category: 'People',
        basis: 'Mediates conflict and builds trust across teams.',
      },
    ],
    careerDomains: [
      {
        domain: 'Executive Leadership & Venture Operations',
        alignmentScore: 95,
        skillBasis: 'Takes bold ownership, decides quickly and builds ventures with accountability.',
      },
      {
        domain: 'Management Consulting & Turnaround Strategy',
        alignmentScore: 93,
        skillBasis: 'Spots bottlenecks fast and drives clear milestones to fix them.',
      },
      {
        domain: 'Enterprise Sales Leadership & Strategic Partnerships',
        alignmentScore: 91,
        skillBasis: 'Persuades directly, owns targets and builds lasting partnerships.',
      },
      {
        domain: 'Product Management & Commercial Growth Strategy',
        alignmentScore: 90,
        skillBasis: 'Prioritises market impact and guides teams to deliver across functions.',
      },
      {
        domain: 'Counseling Psychology & Holistic Wellness Coaching',
        alignmentScore: 89,
        skillBasis: 'Listens with warmth and offers steady, non-judgmental support.',
      },
      {
        domain: 'Human Resources, People Culture & Talent Retention',
        alignmentScore: 88,
        skillBasis: 'Mediates conflict and builds trust across teams.',
      },
    ],
    handwritingSignalSummary: {
      traits: ['Quick decisive strokes', 'Forward lean', 'Clear open spacing'],
      pressureStyle: 'Medium steady pressure',
      socialSpacing: 'Openly spaced words and clear line gaps',
      emotionalOrientation: 'Direct, grounded and structured',
    },
    astrologySummary: {
      sunSign: 'Aquarius',
      moonSign: 'Virgo',
      ascendantSign: 'Aries',
      nakshatra: 'Uttara Phalguni',
      nakshatraPada: 2,
      planetaryPositions: [{ body: 'Moon', sign: 'Virgo', degree: 1.6 }],
    },
    voiceSummary: {
      vocalProfileLabel: 'Balanced Resonance',
      pitchHzMean: 138,
      pauseRatio: 0.18,
      onsetRatePerSec: 3.6,
    },
    chakraProvided: false,
  },
  phrasing: {
    leadershipSummary: 'Decisive visionary leadership balanced with steady relational empathy.',
    iaceqExplanations: {
      iq: 'Intellectual strength. You think clearly, analyse deeply and learn from structure and evidence.',
      aq: 'Adversity strength. You stay steady in tough times and keep going.',
      cq: 'Creative strength. Fresh angles and new approaches give your thinking room to grow.',
      eq: 'Emotional strength. You understand people, stay calm and care for others.',
    },
    numerologyBehavior: 'Goal-driven, Bold, Focused, Independent',
    handwritingParagraph:
      'Your writing is medium in size and flows in connected, quick strokes with a slight forward lean. Words are spaced openly, lines are set apart with clear gaps, and the baseline rises gently. This points to a quick, decisive mind that likes to keep moving, thinks ahead and values clear structure.',
    careerRationales: [
      {
        domain: 'Executive Leadership & Venture Operations',
        rationale: 'Takes bold ownership, decides quickly and builds ventures with accountability.',
      },
      {
        domain: 'Management Consulting & Turnaround Strategy',
        rationale: 'Spots bottlenecks fast and drives clear milestones to fix them.',
      },
      {
        domain: 'Enterprise Sales Leadership & Strategic Partnerships',
        rationale: 'Persuades directly, owns targets and builds lasting partnerships.',
      },
      {
        domain: 'Product Management & Commercial Growth Strategy',
        rationale: 'Prioritises market impact and guides teams to deliver across functions.',
      },
      {
        domain: 'Counseling Psychology & Holistic Wellness Coaching',
        rationale: 'Listens with warmth and offers steady, non-judgmental support.',
      },
      {
        domain: 'Human Resources, People Culture & Talent Retention',
        rationale: 'Mediates conflict and builds trust across teams.',
      },
    ],
    chakraNarrative: '',
    phrasedAtIso: '2026-12-23T10:00:00.000Z',
    modelUsed: 'ekasa-template-sample',
  },
};

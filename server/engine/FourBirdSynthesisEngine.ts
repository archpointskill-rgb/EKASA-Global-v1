import crypto from 'node:crypto';
import {
  BIRD_ARCHETYPE_PROFILES,
  DEFAULT_SKILL_WEIGHTS,
  formatBirdName,
  formatBirdPairLabel,
  type AstrologyData,
  type BirdType,
  type BrainDominanceProfile,
  type ChakraData,
  type CustomSkillInputData,
  type FaceReadingData,
  type HandwritingData,
  type HobbySkillEntry,
  type KnowledgeAcquiringProfile,
  type LeadershipPairedBreakdown,
  type LearningTypeProfile,
  type LockedCoreData,
  type PaeiProfileReportOutput,
  type PalmReadingData,
  type SkillAttributionSummary,
  type SkillModelOutputSummary,
  type SkillWeightConfig,
  type SubjectiveSkillEntry,
  type VoiceAcousticData,
} from '../../src/types/ekasa.ts';
import {
  evaluatePaeiAnswers,
  PAEI_ROLE_GUIDES,
  type PaeiPersonalityData,
} from '../../shared/paeiPersonalityModel.ts';
import { EKASA_SKILL_DEFINITIONS } from '../skills/skillDefinitions.ts';
import { HandwritingEngine } from './HandwritingEngine.ts';
import { VoiceAcousticEngine } from './VoiceAcousticEngine.ts';

interface BirdProfileCatalogEntry {
  traits: string[];
  hobbies: Array<{ skill: string; category: string }>;
  subjectiveSkills: Array<{ skill: string; category: string; basis: string }>;
  careers: Array<{ domain: string; skillBasis: string }>;
}

const BIRD_PROFILE_CATALOG: Record<BirdType, BirdProfileCatalogEntry> = {
  Dove: {
    traits: [
      'Deeply empathetic and emotionally observant',
      'Calm under interpersonal friction; builds authentic trust',
      'Loyal, patient listener who stabilizes team relationships',
      'Gentle yet steady in values-driven commitments',
      'Attuned to unspoken interpersonal dynamics and morale',
      'Naturally cooperative and protective of group harmony',
      'Reflective thinker who prefers clarity over rushed decisions',
      'Warm, approachable presence that puts people at ease',
      'Dependable steward of promises and long-term relationships',
      'Prefers meaningful depth over superficial social breadth',
      'Steady, grounding anchor during organizational transitions',
      'Supportive mentor who draws out quiet team contributors',
      'Consistent, reliable follow-through on care-centered work',
    ],
    hobbies: [
      { skill: 'Reflective Journaling & Narrative Writing', category: 'Reflective Arts' },
      { skill: 'Acoustic Music, Vocal Harmony & Classical Arts', category: 'Auditory & Expressive' },
      { skill: 'Botanical Care, Gardening & Nature Photography', category: 'Restorative Focus' },
      { skill: 'Culinary Craft & Hosting Intimate Gatherings', category: 'Relational Craft' },
      { skill: 'Community Volunteering & Peer Mentoring', category: 'Social Impact' },
    ],
    subjectiveSkills: [
      { skill: 'Empathetic Listening & Emotional Attunement', category: 'Interpersonal', basis: 'Dove steadiness and heart-line warmth' },
      { skill: 'Conflict Mediation & Trust Stewardship', category: 'Leadership', basis: 'Balanced interpersonal diplomacy' },
      { skill: 'Client Onboarding & Relationship Retention', category: 'Operations', basis: 'Consistent care and high-trust follow-through' },
      { skill: 'Patient Coaching & Instructional Support', category: 'Mentoring', basis: 'Affective-reflective communication pacing' },
      { skill: 'Team Cohesion & Morale Stabilization', category: 'Culture', basis: 'Calm composure under group stress' },
      { skill: 'Human-Centered Needs Discovery', category: 'Advisory', basis: 'Observing subtle emotional and social cues' },
    ],
    careers: [
      { domain: 'Counseling Psychology & Holistic Wellness Coaching', skillBasis: 'High emotional attunement and non-judgmental listening' },
      { domain: 'Human Resources, People Culture & Talent Retention', skillBasis: 'Conflict mediation and relational trust stewardship' },
      { domain: 'Integrative Education & Learning Experience Design', skillBasis: 'Patient encouragement and adaptive instructional empathy' },
      { domain: 'Healthcare Patient Advocacy & Care Coordination', skillBasis: 'Composed bedside reassurance and detail care' },
      { domain: 'Client Relationship Management & Boutique Advisory', skillBasis: 'Long-term rapport continuity and high-touch service' },
      { domain: 'UX Research & Human-Centered Service Design', skillBasis: 'Observing unspoken user needs and behavioral nuance' },
      { domain: 'Non-Profit Program Stewardship & Community Outreach', skillBasis: 'Values-anchored collaboration and stakeholder care' },
      { domain: 'Editorial Curation, Storytelling & Brand Voice Strategy', skillBasis: 'Warm, resonant phrasing and human-first framing' },
      { domain: 'Mediation, Ombuds & Organizational Harmony Consulting', skillBasis: 'De-escalation poise and fair multi-party listening' },
      { domain: 'Hospitality Experience & Retreat Curation', skillBasis: 'Creating restorative, thoughtfully paced environments' },
    ],
  },
  Eagle: {
    traits: [
      'Decisive, direct, and results-driven under pressure',
      'Pushes momentum and clears stalled operational bottlenecks',
      'Energized by ambitious targets and measurable outcomes',
      'Natural crisis leader who stabilizes high-stakes decisions',
      'Independent thinker comfortable challenging slow conventions',
      'Action-biased planner converting goals into clear milestones',
      'High competitive stamina and resilience during volatility',
      'Values competence, candor, and crisp accountability',
      'Quickly prioritizes high-leverage levers over minor noise',
      'Confident decision-maker in time-sensitive scenarios',
      'Protective of team mission and performance standards',
      'Learns rapidly through ownership and real-world execution',
      'Commands clear authority in executive discussions',
    ],
    hobbies: [
      { skill: 'Endurance Athletics & Martial Arts Training', category: 'Kinesthetic Grit' },
      { skill: 'Competitive Strategy Games & Case Challenges', category: 'Strategic Play' },
      { skill: 'Venture Market Analysis & Portfolio Investing', category: 'Analytical Action' },
      { skill: 'Mountain Trekking & Outdoor Expeditions', category: 'Goal-Driven Outdoors' },
      { skill: 'Executive Debate & Leadership Forums', category: 'Persuasive Presence' },
    ],
    subjectiveSkills: [
      { skill: 'Rapid Decision-Making & Priority Setting', category: 'Executive', basis: 'Eagle dominance and decisive cadence' },
      { skill: 'Bottleneck Diagnosis & Project Unblocking', category: 'Execution', basis: 'Direct task-oriented momentum' },
      { skill: 'High-Stakes Negotiation & Commercial Closing', category: 'Commercial', basis: 'Assertive authority and clear conviction' },
      { skill: 'Crisis Command & Accountability Framing', category: 'Leadership', basis: 'High adversity resilience under pressure' },
      { skill: 'KPI Governance & Target Delivery', category: 'Operations', basis: 'Measurable outcome orientation' },
      { skill: 'Strategic Initiative & Venture Ownership', category: 'Entrepreneurial', basis: 'Self-directed drive and action bias' },
    ],
    careers: [
      { domain: 'Executive Leadership & Venture Operations', skillBasis: 'High-conviction decision velocity and accountability' },
      { domain: 'Management Consulting & Turnaround Strategy', skillBasis: 'Rapid bottleneck diagnosis and milestone execution' },
      { domain: 'Enterprise Sales Leadership & Strategic Partnerships', skillBasis: 'Direct persuasion and target ownership' },
      { domain: 'Product Management & Commercial Growth Strategy', skillBasis: 'Prioritizing market impact and cross-functional delivery' },
      { domain: 'Corporate Law, Arbitration & High-Stakes Negotiation', skillBasis: 'Assertive advocacy and structured persuasion' },
      { domain: 'Investment Banking, Private Equity & Capital Allocation', skillBasis: 'Decisive risk-reward judgment under pressure' },
      { domain: 'Operations Directorship & Supply Chain Command', skillBasis: 'Systemic execution discipline and KPI rigor' },
      { domain: 'Entrepreneurship & Independent Practice Founding', skillBasis: 'Self-directed initiative and commercial resilience' },
      { domain: 'Crisis Management & Public Affairs Leadership', skillBasis: 'Steadiness and authoritative clarity during volatility' },
      { domain: 'Sports Management & High-Performance Coaching', skillBasis: 'Goal conditioning and competitive grit' },
    ],
  },
  Owl: {
    traits: [
      'Methodical, analytical, and deeply committed to accuracy',
      'Evaluates decisions through verifiable evidence and logic',
      'Calm, composed observer who spots subtle systemic risks',
      'Structured planner who anticipates edge cases early',
      'Values intellectual integrity, depth, and technical rigor',
      'Measured communicator who speaks with factual precision',
      'Self-disciplined and dependable on complex solo projects',
      'Prefers clear rules, documented standards, and transparent metrics',
      'Patient researcher who validates facts before committing',
      'Steady and focused under analytical complexity',
      'Protective of quality, compliance, and long-term durability',
      'Continuous learner driven by deep domain mastery',
      'Balances careful risk awareness with reliable execution',
    ],
    hobbies: [
      { skill: 'Quantitative Puzzles, Chess & Logic Systems', category: 'Analytical Play' },
      { skill: 'Technical Reading, Astronomy & Archival Research', category: 'Deep Study' },
      { skill: 'Precision Craft, Horology & Scale Modeling', category: 'Structured Craft' },
      { skill: 'Data Modeling & Personal Knowledge Systems', category: 'Systems Building' },
      { skill: 'Classical Instrumental Study & Acoustic Precision', category: 'Structured Arts' },
    ],
    subjectiveSkills: [
      { skill: 'Systems Architecture & Structural Analysis', category: 'Analytical', basis: 'Kingfisher compliance and left-brain logic' },
      { skill: 'Quality Assurance & Risk Auditing', category: 'Verification', basis: 'Accuracy-first error detection' },
      { skill: 'Quantitative Modeling & Evidence Review', category: 'Data', basis: 'Methodical pattern verification' },
      { skill: 'Process Documentation & Standards Design', category: 'Governance', basis: 'Clear rule-based organization' },
      { skill: 'Deep Research & Root-Cause Investigation', category: 'Research', basis: 'Sustained focus and reflective discipline' },
      { skill: 'Financial & Compliance Precision', category: 'Control', basis: 'Risk-aware structured evaluation' },
    ],
    careers: [
      { domain: 'Systems Architecture & Software Engineering', skillBasis: 'Rigorous structural logic and edge-case foresight' },
      { domain: 'Financial Auditing, Risk Compliance & Actuarial Science', skillBasis: 'Zero-gap verification and quantitative discipline' },
      { domain: 'Data Science, Quantitative Research & Econometrics', skillBasis: 'Evidence-grounded modeling and pattern validation' },
      { domain: 'Clinical Diagnostics, Pathology & Biomedical Research', skillBasis: 'Patient precision and protocol adherence' },
      { domain: 'Cybersecurity Engineering & Governance Frameworks', skillBasis: 'Threat-model scrutiny and defensive rigor' },
      { domain: 'Patent Law, Regulatory Policy & Technical Compliance', skillBasis: 'Methodical interpretation of formal rulesets' },
      { domain: 'Quality Assurance Engineering & Process Optimization', skillBasis: 'Systematic defect prevention and repeatability' },
      { domain: 'Academic Research & Scientific Writing', skillBasis: 'Deep domain mastery and citation discipline' },
      { domain: 'Supply Chain Analytics & Precision Logistics', skillBasis: 'Deterministic forecasting and variance control' },
      { domain: 'Architectural Engineering & Structural Design', skillBasis: 'Exact tolerances and enduring structural planning' },
    ],
  },
  Peacock: {
    traits: [
      'Enthusiastic, expressive, and naturally persuasive communicator',
      'Energizes rooms with creative ideation and optimistic vision',
      'Builds rapid rapport across diverse stakeholder groups',
      'Sparks momentum in workshops, pitches, and brainstorming',
      'Imaginative synthesizer connecting fresh visual and verbal concepts',
      'Socially agile and observant of audience engagement',
      'Thrives in dynamic, expressive, people-facing environments',
      'Generous with encouragement, visibility, and recognition',
      'Adapts messaging fluidly to win stakeholder buy-in',
      'Brings warmth, color, and vitality into structured teams',
      'Prefers creative variety, storytelling, and visible impact',
      'Turns abstract concepts into memorable narratives',
      'Balances playful curiosity with genuine human connection',
    ],
    hobbies: [
      { skill: 'Public Speaking, Theater & Expressive Storytelling', category: 'Stage & Voice' },
      { skill: 'Visual Design, Photography & Film Direction', category: 'Visual Arts' },
      { skill: 'Cultural Hosting, Travel & Event Curation', category: 'Social Experience' },
      { skill: 'Podcasting, Music Production & Vocal Arts', category: 'Auditory Creative' },
      { skill: 'Design Thinking & Ideation Workshops', category: 'Creative Concept' },
    ],
    subjectiveSkills: [
      { skill: 'Persuasive Pitching & Stakeholder Buy-In', category: 'Influence', basis: 'Peacock expressive charisma and vocal energy' },
      { skill: 'Creative Brainstorming & Concept Ideation', category: 'Innovation', basis: 'Right-brain conceptual fluency' },
      { skill: 'Workshop Facilitation & Audience Engagement', category: 'Communication', basis: 'High interpersonal energy and rapport' },
      { skill: 'Brand Storytelling & Narrative Framing', category: 'Creative', basis: 'Translating ideas into resonant visuals and stories' },
      { skill: 'Network Building & Partnership Catalysis', category: 'Relationships', basis: 'Natural social agility and optimism' },
      { skill: 'Visual & Experiential Presentation Design', category: 'Design', basis: 'Strong aesthetic and expressive instinct' },
    ],
    careers: [
      { domain: 'Brand Strategy, Creative Direction & Marketing Leadership', skillBasis: 'Compelling narrative framing and aesthetic instinct' },
      { domain: 'Public Relations, Media Hosting & Communications Advisory', skillBasis: 'Charismatic audience engagement and poise' },
      { domain: 'Keynote Facilitation, Corporate Training & L&D', skillBasis: 'Energetic delivery and rapid group rapport' },
      { domain: 'Experiential Event Architecture & Luxury Hospitality', skillBasis: 'Sensory curation and memorable social design' },
      { domain: 'Creative Entrepreneurship & Lifestyle Brand Founding', skillBasis: 'Visionary storytelling and community magnetism' },
      { domain: 'Talent Acquisition, Executive Recruiting & Culture Evangelism', skillBasis: 'Enthusiastic persuasion and interpersonal warmth' },
      { domain: 'Product Marketing & Go-To-Market Storytelling', skillBasis: 'Translating technical features into human resonance' },
      { domain: 'Interior Design, Fashion Curation & Visual Merchandising', skillBasis: 'Expressive taste and trend synthesis' },
      { domain: 'Digital Media Production & Documentary Storytelling', skillBasis: 'Narrative pacing and emotional engagement' },
      { domain: 'Partnership Development & Community Ecosystem Building', skillBasis: 'Natural networking energy and relationship momentum' },
    ],
  },
};

export interface CustomSkillSubmission {
  skillId: string;
  title: string;
  version: string;
  weight: number;
  reportSectionTitle?: string;
  data: CustomSkillInputData;
}

export interface SynthesisInputs {
  face: FaceReadingData;
  palm: PalmReadingData;
  handwriting: HandwritingData;
  astrology: AstrologyData;
  voice?: VoiceAcousticData;
  chakra: ChakraData;
  personality?: PaeiPersonalityData;
  weights?: SkillWeightConfig;
  customSkills?: CustomSkillSubmission[];
}

function normalizePercentages<K extends string>(raw: Record<K, number>, keys: K[]): Record<K, number> {
  const safeVals = keys.map((k) => Math.max(1, raw[k] || 0));
  const total = safeVals.reduce((acc, v) => acc + v, 0);
  const rounded = safeVals.map((v) => Math.round((v / total) * 100));
  const diff = 100 - rounded.reduce((a, b) => a + b, 0);
  // Adjust largest bucket so total is strictly 100%
  let maxIdx = 0;
  for (let i = 1; i < rounded.length; i++) {
    if (rounded[i] > rounded[maxIdx]) maxIdx = i;
  }
  rounded[maxIdx] = Math.max(1, rounded[maxIdx] + diff);
  const result = {} as Record<K, number>;
  keys.forEach((k, i) => {
    result[k] = rounded[i];
  });
  return result;
}

function normalizePair(a: number, b: number): [number, number] {
  const safeA = Math.max(1, a);
  const safeB = Math.max(1, b);
  const pctA = Math.max(15, Math.min(85, Math.round((safeA / (safeA + safeB)) * 100)));
  return [pctA, 100 - pctA];
}

export class FourBirdSynthesisEngine {
  public static compileLockedCore(inputs: SynthesisInputs): {
    coreData: LockedCoreData;
    integrityHash: string;
  } {
    const hwEval = HandwritingEngine.evaluate(inputs.handwriting);
    const voiceActive = Boolean(inputs.voice && Number(inputs.voice.durationSeconds) > 0);
    const voiceEval =
      voiceActive && inputs.voice ? VoiceAcousticEngine.evaluate(inputs.voice) : null;

    // =========================================================================
    // 1. INDIVIDUAL SKILL MODELS (Each skill runs as a standalone numeric model)
    // =========================================================================
    const skillModelOutputs: SkillModelOutputSummary[] = [];

    // --- Model 1: Face Reading (Husen 1935) ---
    let faceRel = 0; let faceCon = 0; let faceTsk = 0; let faceObj = 0;
    let faceIq = 0; let faceAq = 0; let faceCq = 0; let faceEq = 0;
    let faceLeft = 50; let faceRight = 50;
    let faceVis = 38; let faceAud = 28; let faceKin = 34;

    if (inputs.face.upperZone === 'broad_expansive') {
      faceCon += 4; faceObj += 2; faceIq += 3; faceCq += 2;
      faceLeft += 6; faceRight += 4; faceVis += 8;
    } else if (inputs.face.upperZone === 'balanced_smooth') {
      faceRel += 3; faceEq += 2; faceRight += 4; faceVis += 4; faceAud += 4;
    } else {
      faceTsk += 4; faceAq += 2; faceLeft += 8; faceKin += 8;
    }

    if (inputs.face.middleZone === 'prominent_cheekbones') {
      faceTsk += 4; faceAq += 3; faceLeft += 4; faceKin += 8;
    } else if (inputs.face.middleZone === 'harmonious_bridge') {
      faceRel += 4; faceEq += 3; faceRight += 6; faceAud += 6;
    } else {
      faceObj += 3; faceIq += 2; faceLeft += 6; faceVis += 6;
    }

    if (inputs.face.lowerZone === 'strong_jawline') {
      faceTsk += 4; faceAq += 3; faceLeft += 6; faceKin += 10;
    } else if (inputs.face.lowerZone === 'rounded_empathetic') {
      faceRel += 4; faceEq += 3; faceRight += 8; faceAud += 6;
    } else {
      faceCon += 3; faceCq += 2; faceRight += 6; faceVis += 6;
    }

    if (inputs.face.eyeExpression === 'calm_receptive') {
      faceRel += 6; faceEq += 4; faceRight += 6; faceAud += 6;
    } else if (inputs.face.eyeExpression === 'piercing_analytical') {
      faceTsk += 4; faceObj += 3; faceAq += 3; faceIq += 2; faceLeft += 10; faceVis += 10;
    } else if (inputs.face.eyeExpression === 'warm_radiant') {
      faceCon += 4; faceRel += 4; faceCq += 3; faceEq += 2; faceRight += 10; faceVis += 6; faceAud += 4;
    } else {
      faceObj += 6; faceIq += 4; faceLeft += 8; faceVis += 8;
    }

    if (inputs.face.upperZone === 'broad_expansive' && inputs.face.lowerZone === 'strong_jawline') {
      faceIq += 2; faceAq += 2;
    }

    const [faceLeftPct, faceRightPct] = normalizePair(faceLeft, faceRight);
    skillModelOutputs.push({
      skillId: 'face',
      skillTitle: EKASA_SKILL_DEFINITIONS.face?.title || 'Face Reading Model',
      version: EKASA_SKILL_DEFINITIONS.face?.version || '3.0.0',
      isCustom: false,
      signalBird: inputs.face.primaryTemperamentSignal,
      weightPct: 25,
      confidenceScore: Math.min(95, 76 + faceIq + faceEq),
      leftBrainPct: faceLeftPct,
      rightBrainPct: faceRightPct,
      keyMetrics: [
        { label: 'Constitutional Upper Zone', value: (inputs.face.upperZone || 'balanced_smooth').replace(/_/g, ' ') },
        { label: 'Eye Expression Priority', value: (inputs.face.eyeExpression || 'steady_focused').replace(/_/g, ' ') },
        { label: 'Bird Signal', value: BIRD_ARCHETYPE_PROFILES[inputs.face.primaryTemperamentSignal].displayName },
        { label: 'Brain Split', value: `${faceLeftPct}% L / ${faceRightPct}% R` },
      ],
      outputSummary: `Face model classifies primary outer expression as ${inputs.face.primaryTemperamentSignal} (${BIRD_ARCHETYPE_PROFILES[inputs.face.primaryTemperamentSignal].discRole}) with ${faceLeftPct}% analytical / ${faceRightPct}% intuitive hemisphere weighting.`,
    });

    // --- Model 2: Palm Reading (Cheiro 9th Ed.) ---
    let palmRel = 0; let palmCon = 0; let palmTsk = 0; let palmObj = 0;
    let palmIq = 0; let palmAq = 0; let palmCq = 0; let palmEq = 0;
    let palmLeft = 50; let palmRight = 50;
    let palmVis = 33; let palmAud = 33; let palmKin = 34;

    if (inputs.palm.handElement === 'Water') { palmRel += 8; palmEq += 3; palmCq += 1; palmRight += 14; palmAud += 8; }
    if (inputs.palm.handElement === 'Fire') { palmTsk += 5; palmCon += 5; palmAq += 3; palmCq += 2; palmRight += 6; palmKin += 14; }
    if (inputs.palm.handElement === 'Earth') { palmTsk += 6; palmObj += 5; palmAq += 2; palmLeft += 12; palmKin += 14; }
    if (inputs.palm.handElement === 'Air') { palmCon += 6; palmObj += 5; palmIq += 3; palmLeft += 10; palmVis += 12; }

    if (inputs.palm.heartLine === 'deep_curved_warm') { palmRel += 4; palmEq += 3; palmRight += 8; }
    else if (inputs.palm.heartLine === 'straight_measured') { palmObj += 3; palmIq += 2; palmLeft += 8; }
    else { palmRel += 2; palmCq += 2; palmRight += 6; }

    if (inputs.palm.headLine === 'long_sloping_creative') { palmCon += 4; palmCq += 3; palmRight += 12; palmVis += 8; }
    else if (inputs.palm.headLine === 'straight_practical') { palmTsk += 4; palmObj += 2; palmIq += 3; palmLeft += 12; palmKin += 6; }
    else { palmCon += 3; palmIq += 2; palmCq += 2; palmLeft += 5; palmRight += 5; palmVis += 6; }

    if (inputs.palm.lifeLine === 'wide_sweeping_vital') { palmTsk += 3; palmAq += 2; palmKin += 8; }
    if (inputs.palm.fateLine === 'clear_anchored') { palmTsk += 3; palmObj += 2; palmAq += 2; palmLeft += 6; }
    else if (inputs.palm.fateLine === 'branching_multi_path') { palmCon += 3; palmCq += 2; palmRight += 6; }

    switch (inputs.palm.dominantMount) {
      case 'Jupiter': palmTsk += 4; palmAq += 2; palmLeft += 4; break;
      case 'Saturn': palmObj += 4; palmIq += 2; palmLeft += 10; break;
      case 'Apollo': palmCon += 4; palmCq += 3; palmRight += 10; palmVis += 8; break;
      case 'Mercury': palmCon += 3; palmObj += 2; palmIq += 2; palmLeft += 6; palmAud += 8; break;
      case 'Venus': palmRel += 4; palmEq += 3; palmRight += 8; palmKin += 6; break;
      case 'Luna': palmCon += 3; palmRel += 2; palmCq += 2; palmRight += 12; palmVis += 6; break;
    }

    const [palmLeftPct, palmRightPct] = normalizePair(palmLeft, palmRight);
    skillModelOutputs.push({
      skillId: 'palm',
      skillTitle: EKASA_SKILL_DEFINITIONS.palm?.title || 'Palm Reading Model',
      version: EKASA_SKILL_DEFINITIONS.palm?.version || '3.0.0',
      isCustom: false,
      signalBird: inputs.palm.primaryTemperamentSignal,
      weightPct: 30,
      confidenceScore: Math.min(96, 78 + palmIq + palmEq),
      leftBrainPct: palmLeftPct,
      rightBrainPct: palmRightPct,
      keyMetrics: [
        { label: 'Hand Element', value: inputs.palm.handElement },
        { label: 'Dominant Mount', value: inputs.palm.dominantMount },
        { label: 'Head / Heart Line', value: `${(inputs.palm.headLine || 'balanced_clear').split('_')[0]} / ${(inputs.palm.heartLine || 'balanced_curved').split('_')[0]}` },
        { label: 'Brain Split', value: `${palmLeftPct}% L / ${palmRightPct}% R` },
      ],
      outputSummary: `Palm model identifies ${inputs.palm.handElement} element hand with Mount of ${inputs.palm.dominantMount}, mapping innate temperament to ${inputs.palm.primaryTemperamentSignal} (${palmLeftPct}% Left / ${palmRightPct}% Right brain).`,
    });

    // --- Model 3: Handwriting (Amend & Ruiz 1980) ---
    let hwLeft = 50; let hwRight = 50;
    let hwVis = 34; let hwAud = 30; let hwKin = 36;

    if (inputs.handwriting.slantAngle === 'vertical') { hwLeft += 12; hwVis += 6; }
    else if (inputs.handwriting.slantAngle === 'right_inclined') { hwRight += 12; hwAud += 6; }
    else { hwLeft += 6; hwRight += 4; }

    if (inputs.handwriting.letterSize === 'small') { hwLeft += 10; hwVis += 10; }
    else if (inputs.handwriting.letterSize === 'large') { hwRight += 10; hwKin += 8; }

    if (inputs.handwriting.penPressure === 'heavy') { hwKin += 14; hwLeft += 4; }
    else if (inputs.handwriting.penPressure === 'light') { hwRight += 8; hwVis += 8; }

    if (inputs.handwriting.lineSpacing === 'wide') { hwVis += 8; hwRight += 4; }
    if (inputs.handwriting.baselineAngle === 'level') { hwLeft += 6; }

    const [hwLeftPct, hwRightPct] = normalizePair(hwLeft, hwRight);
    skillModelOutputs.push({
      skillId: 'handwriting',
      skillTitle: EKASA_SKILL_DEFINITIONS.handwriting?.title || 'Handwriting Model',
      version: EKASA_SKILL_DEFINITIONS.handwriting?.version || '3.0.0',
      isCustom: false,
      signalBird: hwEval.signalBird,
      weightPct: 30,
      confidenceScore: Math.min(95, 76 + Math.round((hwEval.scores.iqDelta + hwEval.scores.eqDelta) / 2)),
      leftBrainPct: hwLeftPct,
      rightBrainPct: hwRightPct,
      keyMetrics: [
        { label: 'Primary Signal', value: BIRD_ARCHETYPE_PROFILES[hwEval.signalBird].displayName },
        { label: 'Stroke Weight', value: inputs.handwriting.penPressure },
        { label: 'Slant / Size', value: `${(inputs.handwriting.slantAngle || 'vertical_objective').replace(/_/g, ' ')} · ${inputs.handwriting.letterSize || 'medium'}` },
        { label: 'Brain Split', value: `${hwLeftPct}% L / ${hwRightPct}% R` },
      ],
      outputSummary: `Handwriting model extracts ${hwEval.traits.slice(0, 3).join(', ')} with ${hwLeftPct}% Left / ${hwRightPct}% Right hemisphere inclination.`,
    });

    // --- Model 4: Voice Acoustics (Disabled when omitted / unused) ---
    let voiceLeft = 50; let voiceRight = 50;
    let voiceVis = 26; let voiceAud = 46; let voiceKin = 28;
    if (voiceActive && inputs.voice && voiceEval) {
      if (inputs.voice.pitchHzStd > 30) { voiceRight += 12; voiceAud += 12; }
      else if (inputs.voice.pitchHzStd < 18) { voiceLeft += 10; voiceAud += 6; }
      if (inputs.voice.onsetRatePerSec >= 3.8) { voiceKin += 10; voiceLeft += 4; }
      else { voiceAud += 8; voiceRight += 4; }
    }

    const [voiceLeftPct, voiceRightPct] = normalizePair(voiceLeft, voiceRight);
    if (voiceActive && inputs.voice && voiceEval) {
      skillModelOutputs.push({
        skillId: 'voice',
        skillTitle: EKASA_SKILL_DEFINITIONS.voice?.title || 'Voice Acoustic Model',
        version: EKASA_SKILL_DEFINITIONS.voice?.version || '2.0.0',
        isCustom: false,
        signalBird: voiceEval.signalBird,
        weightPct: 20,
        confidenceScore: voiceEval.composureScore,
        leftBrainPct: voiceLeftPct,
        rightBrainPct: voiceRightPct,
        keyMetrics: [
          { label: 'Mean Pitch', value: `${inputs.voice.pitchHzMean} Hz (σ ${inputs.voice.pitchHzStd})` },
          { label: 'Syllabic Pace', value: `${inputs.voice.onsetRatePerSec} /sec` },
          { label: 'Pause Ratio', value: `${Math.round(inputs.voice.pauseRatio * 100)}%` },
          { label: 'Composure Index', value: `${voiceEval.composureScore}/100` },
        ],
        outputSummary: `Voice model measures ${voiceEval.vocalProfileLabel.toLowerCase()} (${voiceEval.composureScore}/100 composure, ${voiceEval.expressiveRangeScore}/100 expressive range) pointing toward ${voiceEval.signalBird}.`,
      });
    }

    // --- Model 5: Astrology & Numerology ---
    const astroBird = inputs.astrology.primaryTemperamentSignal;
    const astroLeftPct = astroBird === 'Owl' ? 62 : astroBird === 'Eagle' ? 56 : astroBird === 'Dove' ? 42 : 38;
    const astroRightPct = 100 - astroLeftPct;
    skillModelOutputs.push({
      skillId: 'astrology',
      skillTitle: EKASA_SKILL_DEFINITIONS.astrology?.title || 'Astrology & Numerology Model',
      version: EKASA_SKILL_DEFINITIONS.astrology?.version || '3.0.0',
      isCustom: false,
      signalBird: astroBird,
      weightPct: 15,
      confidenceScore: 92,
      leftBrainPct: astroLeftPct,
      rightBrainPct: astroRightPct,
      keyMetrics: [
        { label: 'Sun / Moon / Asc', value: `${inputs.astrology.sunSign} / ${inputs.astrology.moonSign} / ${inputs.astrology.ascendantSign}` },
        { label: 'Nakshatra', value: `${inputs.astrology.nakshatra} (Pada ${inputs.astrology.nakshatraPada})` },
        { label: 'Birth / Life Path', value: `#${inputs.astrology.numerology.birthNumber} / #${inputs.astrology.numerology.lifePathNumber}` },
        { label: 'Archetype', value: inputs.astrology.numerology.coreArchetype },
      ],
      outputSummary: `Ephemeris & Numerology model locks ${inputs.astrology.sunSign} Sun, ${inputs.astrology.moonSign} Moon, ${inputs.astrology.ascendantSign} Ascendant (${inputs.astrology.nakshatra}), and Birth #${inputs.astrology.numerology.birthNumber} / Life Path #${inputs.astrology.numerology.lifePathNumber}.`,
    });

    // --- Model 6: Chakra (Optional Bio-Scan) ---
    if (inputs.chakra.provided && inputs.chakra.centers && inputs.chakra.centers.length > 0) {
      const avgChakra = Math.round(
        inputs.chakra.centers.reduce((sum, c) => sum + c.balanceScore, 0) / inputs.chakra.centers.length
      );
      const balancedCount = inputs.chakra.centers.filter((c) => c.state === 'Balanced').length;
      skillModelOutputs.push({
        skillId: 'chakra',
        skillTitle: EKASA_SKILL_DEFINITIONS.chakra?.title || 'Chakra Bio-Scan Model',
        version: EKASA_SKILL_DEFINITIONS.chakra?.version || '1.0.0',
        isCustom: false,
        signalBird: avgChakra >= 78 ? 'Dove' : 'Owl',
        weightPct: 10,
        confidenceScore: avgChakra,
        leftBrainPct: 48,
        rightBrainPct: 52,
        keyMetrics: [
          { label: 'Average Balance', value: `${avgChakra}/100` },
          { label: 'Balanced Centers', value: `${balancedCount}/7` },
          { label: 'Source File', value: inputs.chakra.sourceFileName || 'Manual Bio-Scan' },
        ],
        outputSummary: `Chakra model verified ${balancedCount}/7 balanced energy centers with a composite energetic score of ${avgChakra}/100.`,
      });
    }

    // =========================================================================
    // 1B. WEIGHTED MULTI-SKILL PERSONALITY & BRAIN DOMINANCE ENGINE
    // Default Methodology:
    //   Personality Type: Face (35%) + Handwriting (30%) + Horoscope (25%) + Palm (5%) + Voice (5%)
    //   Brain Dominance:  Palmistry (50%) + Handwriting (20%) + Face (15%) + Horoscope (10%) + Voice (5%)
    // =========================================================================
    // 1B. EVALUATE OPTIONAL ICHAK ADIZES (PAEI ADD-ON) & RESOLVE EDITABLE RATIOS
    // =========================================================================
    const paeiEval =
      inputs.personality && inputs.personality.answers
        ? evaluatePaeiAnswers(inputs.personality.answers, {
            tieBreakerChoice: inputs.personality.tieBreakerChoice,
            traitsKept: inputs.personality.traitsKept,
          })
        : null;
    const adizesActive = Boolean(
      paeiEval && paeiEval.isComplete && paeiEval.patternStatus !== 'no_clear_preference'
    );

    const rawWeights: SkillWeightConfig = {
      personality: {
        ...DEFAULT_SKILL_WEIGHTS.personality,
        ...(inputs.weights?.personality || {}),
      },
      brainDominance: {
        ...DEFAULT_SKILL_WEIGHTS.brainDominance,
        ...(inputs.weights?.brainDominance || {}),
      },
    };

    const rawAdizesWeight = adizesActive ? Math.max(0, Number(rawWeights.personality.adizesPaei) || 0) : 0;
    const rawPFace = Math.max(0, Number(rawWeights.personality.face) || 0);
    const rawPHw = Math.max(0, Number(rawWeights.personality.handwriting) || 0);
    const rawPAstro = Math.max(0, Number(rawWeights.personality.astrology) || 0);
    const rawPPalm = Math.max(0, Number(rawWeights.personality.palm) || 0);
    const rawPVoice = voiceActive ? Math.max(0, Number(rawWeights.personality.voice) || 0) : 0;

    const pRawSum = rawPFace + rawPHw + rawPAstro + rawAdizesWeight + rawPPalm + rawPVoice;
    const useFallbackP = pRawSum <= 0;
    const effPFace = useFallbackP ? 35 : rawPFace;
    const effPHw = useFallbackP ? 35 : rawPHw;
    const effPAstro = useFallbackP ? 30 : rawPAstro;
    const effPAdizes = useFallbackP ? 0 : rawAdizesWeight;
    const effPPalm = useFallbackP ? 0 : rawPPalm;
    const effPVoice = useFallbackP ? 0 : rawPVoice;
    const pSum = Math.max(1, effPFace + effPHw + effPAstro + effPAdizes + effPPalm + effPVoice);

    const pW = {
      face: (effPFace / pSum) * 100,
      handwriting: (effPHw / pSum) * 100,
      astrology: (effPAstro / pSum) * 100,
      adizesPaei: (effPAdizes / pSum) * 100,
      palm: (effPPalm / pSum) * 100,
      voice: (effPVoice / pSum) * 100,
    };

    const rawBPalm = Math.max(0, Number(rawWeights.brainDominance.palm) || 0);
    const rawBHw = Math.max(0, Number(rawWeights.brainDominance.handwriting) || 0);
    const rawBFace = Math.max(0, Number(rawWeights.brainDominance.face) || 0);
    const rawBAstro = Math.max(0, Number(rawWeights.brainDominance.astrology) || 0);
    const rawBVoice = voiceActive ? Math.max(0, Number(rawWeights.brainDominance.voice) || 0) : 0;
    const bRawSum = rawBPalm + rawBHw + rawBFace + rawBAstro + rawBVoice;
    const useFallbackB = bRawSum <= 0;
    const effBPalm = useFallbackB ? 100 : rawBPalm;
    const effBHw = useFallbackB ? 0 : rawBHw;
    const effBFace = useFallbackB ? 0 : rawBFace;
    const effBAstro = useFallbackB ? 0 : rawBAstro;
    const effBVoice = useFallbackB ? 0 : rawBVoice;
    const bSum = Math.max(1, effBPalm + effBHw + effBFace + effBAstro + effBVoice);

    const bW = {
      palm: effBPalm / bSum,
      handwriting: effBHw / bSum,
      face: effBFace / bSum,
      astrology: effBAstro / bSum,
      voice: effBVoice / bSum,
    };

    const weightsUsed: SkillWeightConfig = {
      personality: {
        face: Math.round(pW.face),
        handwriting: Math.round(pW.handwriting),
        astrology: Math.round(pW.astrology),
        adizesPaei: Math.round(pW.adizesPaei),
        palm: Math.round(pW.palm),
        voice: Math.round(pW.voice),
      },
      brainDominance: {
        palm: Math.round(bW.palm * 100),
        handwriting: Math.round(bW.handwriting * 100),
        face: Math.round(bW.face * 100),
        astrology: Math.round(bW.astrology * 100),
        voice: Math.round(bW.voice * 100),
      },
    };

    const addVec = (
      target: Record<BirdType, number>,
      vec: Record<BirdType, number>,
      weight: number
    ) => {
      if (weight <= 0) return;
      const s = Math.max(1, vec.Eagle + vec.Peacock + vec.Dove + vec.Owl);
      target.Eagle += (vec.Eagle / s) * weight;
      target.Peacock += (vec.Peacock / s) * weight;
      target.Dove += (vec.Dove / s) * weight;
      target.Owl += (vec.Owl / s) * weight;
    };

    // --- Face Photo Parameter Vector (Anatomical Zones 45% + Practitioner Confirmed Signal 55%) ---
    const faceVec: Record<BirdType, number> = { Eagle: 0, Peacock: 0, Dove: 0, Owl: 0 };
    if (inputs.face.upperZone === 'broad_expansive') { faceVec.Owl += 12; faceVec.Peacock += 8; }
    else if (inputs.face.upperZone === 'balanced_smooth') { faceVec.Dove += 18; }
    else { faceVec.Eagle += 18; }

    if (inputs.face.middleZone === 'prominent_cheekbones') { faceVec.Eagle += 16; faceVec.Peacock += 6; }
    else if (inputs.face.middleZone === 'harmonious_bridge') { faceVec.Dove += 18; }
    else { faceVec.Owl += 12; faceVec.Dove += 8; }

    if (inputs.face.lowerZone === 'strong_jawline') { faceVec.Eagle += 20; }
    else if (inputs.face.lowerZone === 'rounded_empathetic') { faceVec.Dove += 20; }
    else { faceVec.Peacock += 16; faceVec.Owl += 6; }

    if (inputs.face.eyeExpression === 'calm_receptive') faceVec.Dove += 22;
    else if (inputs.face.eyeExpression === 'piercing_analytical') faceVec.Eagle += 22;
    else if (inputs.face.eyeExpression === 'warm_radiant') faceVec.Peacock += 22;
    else faceVec.Owl += 22;

    if (inputs.face.primaryTemperamentSignal) {
      faceVec[inputs.face.primaryTemperamentSignal] += 95;
    }

    // --- Handwriting Parameter Vector (7-Feature Graphology 50% + Practitioner Signal 50%) ---
    const hwVec: Record<BirdType, number> = {
      Eagle: Math.max(2, hwEval.scores.task),
      Peacock: Math.max(2, hwEval.scores.concept),
      Dove: Math.max(2, hwEval.scores.relationship),
      Owl: Math.max(2, hwEval.scores.object),
    };
    const hwTotalStruct = hwVec.Eagle + hwVec.Peacock + hwVec.Dove + hwVec.Owl;
    const hwSignal = inputs.handwriting.primaryTemperamentSignal || hwEval.signalBird;
    hwVec[hwSignal] += hwTotalStruct;

    // --- Horoscope / Vedic Astrology Parameter Vector (Sun + Moon + Ascendant Signs 55% + Signal 45%) ---
    const astroVec: Record<BirdType, number> = { Eagle: 0, Peacock: 0, Dove: 0, Owl: 0 };
    const scoreZodiacSign = (sign: string, mult: number) => {
      const s = (sign || '').trim();
      if (s === 'Aries' || s === 'Leo' || s === 'Sagittarius') {
        astroVec.Eagle += 14 * mult;
        astroVec.Peacock += 8 * mult;
      } else if (s === 'Cancer' || s === 'Scorpio' || s === 'Pisces') {
        astroVec.Dove += 18 * mult;
        astroVec.Owl += 4 * mult;
      } else if (s === 'Gemini' || s === 'Libra' || s === 'Aquarius') {
        astroVec.Peacock += 12 * mult;
        astroVec.Owl += 10 * mult;
      } else {
        // Taurus, Virgo, Capricorn (Earth)
        astroVec.Owl += 12 * mult;
        astroVec.Eagle += 10 * mult;
      }
    };
    scoreZodiacSign(inputs.astrology.moonSign, 1.4);
    scoreZodiacSign(inputs.astrology.ascendantSign, 1.2);
    scoreZodiacSign(inputs.astrology.sunSign, 1.0);
    if (inputs.astrology.primaryTemperamentSignal) {
      astroVec[inputs.astrology.primaryTemperamentSignal] += 55;
    }

    // --- Palmistry & Voice Supporting Personality Vectors ---
    const palmVec: Record<BirdType, number> = {
      Eagle: Math.max(2, palmTsk),
      Peacock: Math.max(2, palmCon),
      Dove: Math.max(2, palmRel),
      Owl: Math.max(2, palmObj),
    };
    if (inputs.palm.primaryTemperamentSignal) {
      palmVec[inputs.palm.primaryTemperamentSignal] += 24;
    }

    const voiceVec: Record<BirdType, number> = voiceEval
      ? {
          Eagle: Math.max(2, voiceEval.scores.task) + (voiceEval.signalBird === 'Eagle' ? 20 : 0),
          Peacock: Math.max(2, voiceEval.scores.concept) + (voiceEval.signalBird === 'Peacock' ? 20 : 0),
          Dove: Math.max(2, voiceEval.scores.relationship) + (voiceEval.signalBird === 'Dove' ? 20 : 0),
          Owl: Math.max(2, voiceEval.scores.object) + (voiceEval.signalBird === 'Owl' ? 20 : 0),
        }
      : { Eagle: 1, Peacock: 1, Dove: 1, Owl: 1 };

    const adizesVec: Record<BirdType, number> = adizesActive && paeiEval
      ? {
          Eagle: Math.max(1, paeiEval.scores.Eagle),
          Owl: Math.max(1, paeiEval.scores.Owl),
          Peacock: Math.max(1, paeiEval.scores.Peacock),
          Dove: Math.max(1, paeiEval.scores.Dove),
        }
      : { Eagle: 1, Owl: 1, Peacock: 1, Dove: 1 };

    // Combine weighted Personality Scores inclusively across Face, Handwriting, Horoscope (+ editable Ichak Adizes PAEI Add-On, Palm, Voice)
    const totalVotes: Record<BirdType, number> = { Eagle: 0, Owl: 0, Dove: 0, Peacock: 0 };
    const innerVotes: Record<BirdType, number> = { Eagle: 0, Owl: 0, Dove: 0, Peacock: 0 };
    const outerVotes: Record<BirdType, number> = { Eagle: 0, Owl: 0, Dove: 0, Peacock: 0 };

    // Also compute pure Face + Handwriting + Horoscope reflection reference for comparison
    const coreThreeVotes: Record<BirdType, number> = { Eagle: 0, Owl: 0, Dove: 0, Peacock: 0 };
    addVec(coreThreeVotes, faceVec, 35);
    addVec(coreThreeVotes, hwVec, 35);
    addVec(coreThreeVotes, astroVec, 30);

    addVec(totalVotes, faceVec, pW.face);
    addVec(totalVotes, hwVec, pW.handwriting);
    addVec(totalVotes, astroVec, pW.astrology);
    addVec(totalVotes, adizesVec, pW.adizesPaei);
    addVec(totalVotes, palmVec, pW.palm);
    addVec(totalVotes, voiceVec, pW.voice);

    // Inner Nature vs Outer Expression
    addVec(innerVotes, astroVec, pW.astrology * 1.15);
    addVec(innerVotes, hwVec, pW.handwriting * 1.05);
    addVec(innerVotes, faceVec, pW.face * 0.9);
    addVec(innerVotes, adizesVec, pW.adizesPaei);
    addVec(innerVotes, palmVec, pW.palm);

    addVec(outerVotes, faceVec, pW.face * 1.15);
    addVec(outerVotes, hwVec, pW.handwriting * 0.95);
    addVec(outerVotes, astroVec, pW.astrology * 0.8);
    addVec(outerVotes, adizesVec, pW.adizesPaei);
    addVec(outerVotes, voiceVec, pW.voice * 1.3);

    let customLeftSum = 0;
    let customRightSum = 0;
    let customVisDelta = 0;
    let customAudDelta = 0;
    let customKinDelta = 0;
    let customCogDelta = 0;
    let customAffDelta = 0;
    let customRefDelta = 0;
    let customIntDelta = 0;
    let customWeightTotal = 0;

    for (const cs of inputs.customSkills || []) {
      const w = Math.max(5, Math.min(30, Number(cs.weight) || 15));
      const cScore = Math.max(20, Math.min(100, Math.round(Number(cs.data.score) || 75)));
      const cLeft = Math.max(10, Math.min(90, Math.round(Number(cs.data.leftBrainBias) || 50)));
      const cRight = 100 - cLeft;

      totalVotes[cs.data.primaryTemperamentSignal] += w * 0.5;
      innerVotes[cs.data.primaryTemperamentSignal] += w * 0.5;
      outerVotes[cs.data.primaryTemperamentSignal] += w * 0.4;
      customLeftSum += cLeft * (w / 100);
      customRightSum += cRight * (w / 100);
      customWeightTotal += w / 100;

      if (cs.data.vakBias === 'Visual') customVisDelta += 10;
      else if (cs.data.vakBias === 'Auditory') customAudDelta += 10;
      else if (cs.data.vakBias === 'Kinesthetic') customKinDelta += 10;

      if (cs.data.learningBias === 'Cognitive') customCogDelta += 10;
      else if (cs.data.learningBias === 'Affective') customAffDelta += 10;
      else if (cs.data.learningBias === 'Reflective') customRefDelta += 10;
      else customIntDelta += 10;

      const fieldMetrics = Object.entries(cs.data.fieldValues || {})
        .slice(0, 4)
        .map(([k, v]) => ({
          label: k.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase()),
          value: String(v),
        }));

      const signalBird: BirdType =
        cs.data.primaryTemperamentSignal && BIRD_ARCHETYPE_PROFILES[cs.data.primaryTemperamentSignal]
          ? cs.data.primaryTemperamentSignal
          : 'Dove';
      const vakBias = cs.data.vakBias || 'Visual';
      const learningBias = cs.data.learningBias || 'Integrative';
      const findingsText = typeof cs.data.findings === 'string' ? cs.data.findings.trim() : '';

      skillModelOutputs.push({
        skillId: cs.skillId,
        skillTitle: cs.title,
        version: cs.version || '1.0.0',
        isCustom: true,
        signalBird,
        weightPct: w,
        confidenceScore: cScore,
        leftBrainPct: cLeft,
        rightBrainPct: cRight,
        keyMetrics: [
          { label: 'Model Score', value: `${cScore}/100` },
          { label: 'Personality Signal', value: BIRD_ARCHETYPE_PROFILES[signalBird].displayName },
          { label: 'Brain Split', value: `${cLeft}% L / ${cRight}% R` },
          { label: 'VAK / Learning', value: `${vakBias} · ${learningBias}` },
          ...fieldMetrics,
        ],
        outputSummary:
          findingsText ||
          `${cs.title} recorded a deterministic index of ${cScore}/100 aligned with ${formatBirdName(signalBird)} (${cLeft}% Left / ${cRight}% Right brain, ${vakBias} channel, ${learningBias} learning).`,
        reportSectionTitle: cs.reportSectionTitle || `${cs.title} — Add-On Skill Report`,
      });
    }

    // =========================================================================
    // 2. FOUR-BIRD PERSONALITY TYPE + DISTRIBUTION % (100%)
    // =========================================================================
    const rankedCoreThree = (['Eagle', 'Peacock', 'Dove', 'Owl'] as BirdType[]).sort((a, b) => {
      const diff = coreThreeVotes[b] - coreThreeVotes[a];
      if (Math.abs(diff) > 0.01) return diff;
      return (faceVec[b] + hwVec[b]) - (faceVec[a] + hwVec[a]);
    });
    const coreThreeInner = rankedCoreThree[0];
    const coreThreeOuter =
      coreThreeVotes[rankedCoreThree[1]] >= coreThreeVotes[coreThreeInner] * 0.6
        ? rankedCoreThree[1]
        : coreThreeInner;
    const coreThreeLabel = formatBirdPairLabel(coreThreeInner, coreThreeOuter);

    const rankedTotal = (['Eagle', 'Peacock', 'Dove', 'Owl'] as BirdType[]).sort((a, b) => {
      const diff = totalVotes[b] - totalVotes[a];
      if (Math.abs(diff) > 0.01) return diff;
      return (faceVec[b] + hwVec[b]) - (faceVec[a] + hwVec[a]);
    });

    let innerBird: BirdType = rankedTotal[0];
    const runnerUp = rankedTotal[1];
    let outerBird: BirdType =
      totalVotes[runnerUp] >= totalVotes[innerBird] * 0.6
        ? runnerUp
        : outerVotes[runnerUp] > outerVotes[innerBird] * 0.92
          ? runnerUp
          : innerBird;
    let birdCombinationLabel = formatBirdPairLabel(innerBird, outerBird);

    const combinedBirdRaw: Record<BirdType, number> = {
      Eagle: Math.max(4, Math.round(totalVotes.Eagle)),
      Peacock: Math.max(4, Math.round(totalVotes.Peacock)),
      Dove: Math.max(4, Math.round(totalVotes.Dove)),
      Owl: Math.max(4, Math.round(totalVotes.Owl)),
    };
    let birdDistribution = normalizePercentages(combinedBirdRaw, ['Eagle', 'Peacock', 'Dove', 'Owl']);

    // --- Add-On Skill: Ichak Adizes (PAEI 24-Question Four-Bird Questionnaire) ---
    let paeiProfile: PaeiProfileReportOutput | undefined;
    if (inputs.personality && paeiEval && paeiEval.isComplete) {
      let outerComparison: PaeiProfileReportOutput['outerComparison'];
      if (inputs.personality.outerEnabled && inputs.personality.outerAnswers) {
        const outerEval = evaluatePaeiAnswers(inputs.personality.outerAnswers);
        if (outerEval.isComplete) {
          outerComparison = {
            raterRole: inputs.personality.outerRaterRole || 'observer',
            scores: outerEval.scores,
            letterCode: outerEval.letterCode,
            primaryBird: outerEval.primaryBird,
            secondaryBird: outerEval.secondaryBird,
            combinationLabel: outerEval.combinationSpec.label,
          };
        }
      }

      paeiProfile = {
        ageGroup: inputs.personality.ageGroup || 'adult',
        questionSetVersion: inputs.personality.questionSetVersion || 'adults_v1',
        consentObtained: Boolean(inputs.personality.consentObtained),
        guardianConsentObtained: Boolean(inputs.personality.guardianConsentObtained),
        assessedDate: inputs.personality.assessedDate,
        counsellorName: inputs.personality.counsellorName,
        scores: paeiEval.scores,
        letterCode: paeiEval.letterCode,
        tiers: paeiEval.tiers,
        primaryBird: paeiEval.primaryBird,
        secondaryBird: paeiEval.secondaryBird,
        gap: paeiEval.gap,
        patternStatus: paeiEval.patternStatus,
        allHighWarning: paeiEval.allHighWarning,
        tieBreakerChoice: inputs.personality.tieBreakerChoice,
        combinationLabel: paeiEval.combinationSpec.label,
        combinationStrength: paeiEval.combinationSpec.strength,
        combinationGrowsFurtherBy: paeiEval.combinationSpec.growsFurtherBy,
        reportSummaryWording: paeiEval.reportSummaryWording,
        confirmedTraits: paeiEval.confirmedTraits,
        realLifeExamples: inputs.personality.realLifeExamples,
        ...(outerComparison ? { outerComparison } : {}),
        reflectionTalkingPoint: {
          innerBird: coreThreeInner,
          outerBird: coreThreeOuter,
          label: coreThreeLabel,
        },
      };

      // If practitioner explicitly sets Ichak Adizes PAEI ratio to 100%, honor pure PAEI pattern rules
      if (pW.adizesPaei >= 99.5 && paeiEval.patternStatus !== 'no_clear_preference') {
        innerBird = paeiEval.primaryBird;
        outerBird = paeiEval.secondaryBird;
        birdCombinationLabel = paeiEval.combinationSpec.label;
        birdDistribution = normalizePercentages(
          {
            Eagle: Math.max(1, paeiEval.scores.Eagle),
            Peacock: Math.max(1, paeiEval.scores.Peacock),
            Dove: Math.max(1, paeiEval.scores.Dove),
            Owl: Math.max(1, paeiEval.scores.Owl),
          },
          ['Eagle', 'Peacock', 'Dove', 'Owl']
        );
      }

      const paeiDef = EKASA_SKILL_DEFINITIONS.personality;
      skillModelOutputs.push({
        skillId: 'personality',
        skillTitle: paeiDef?.title || 'Ichak Adizes — PAEI Four-Bird Add-On',
        version: paeiDef?.version || '2.1.0',
        isCustom: false,
        signalBird: paeiEval.primaryBird,
        weightPct: weightsUsed.personality.adizesPaei,
        confidenceScore: paeiEval.patternStatus === 'no_clear_preference' ? 50 : 96,
        leftBrainPct: 50,
        rightBrainPct: 50,
        keyMetrics: [
          { label: 'PAEI Code', value: paeiEval.letterCode },
          { label: 'Combination', value: paeiEval.combinationSpec.label },
          {
            label: 'P / A / E / I',
            value: `${paeiEval.scores.Eagle} / ${paeiEval.scores.Owl} / ${paeiEval.scores.Peacock} / ${paeiEval.scores.Dove}`,
          },
          { label: 'Personality Ratio', value: `${weightsUsed.personality.adizesPaei}%` },
        ],
        outputSummary: paeiEval.reportSummaryWording,
        reportSectionTitle: 'Ichak Adizes PAEI Scorecard & Style Guide (Add-On)',
      });
    }

    const topOfVec = (v: Record<BirdType, number>): BirdType =>
      (['Eagle', 'Peacock', 'Dove', 'Owl'] as BirdType[]).sort((a, b) => v[b] - v[a])[0];

    const faceDetectedBird = topOfVec(faceVec);
    const hwDetectedBird = topOfVec(hwVec);
    const astroDetectedBird = topOfVec(astroVec);
    const palmDetectedBird = topOfVec(palmVec);

    const parameterAudit: LockedCoreData['parameterAudit'] = [
      {
        skill: `Face Photo (${weightsUsed.personality.face}% Personality / ${weightsUsed.brainDominance.face}% Brain)`,
        parameter: 'Mianxiang Zones & Eyes',
        observedValue: `${(inputs.face.upperZone || '').replace(/_/g, ' ')}, ${(inputs.face.lowerZone || '').replace(/_/g, ' ')}, ${(inputs.face.eyeExpression || '').replace(/_/g, ' ')}`,
        birdImpact: `${formatBirdName(faceDetectedBird)} (${weightsUsed.personality.face}% ratio)`,
        brainImpact: `${faceLeftPct}% Left / ${faceRightPct}% Right (${weightsUsed.brainDominance.face}% ratio)`,
      },
      {
        skill: `Handwriting (${weightsUsed.personality.handwriting}% Personality / ${weightsUsed.brainDominance.handwriting}% Brain)`,
        parameter: '7-Feature Graphology',
        observedValue: `${(inputs.handwriting.slantAngle || '').replace(/_/g, ' ')} slant · ${inputs.handwriting.penPressure || 'medium'} pressure · ${inputs.handwriting.baselineAngle || 'level'} baseline`,
        birdImpact: `${formatBirdName(hwDetectedBird)} (${weightsUsed.personality.handwriting}% ratio)`,
        brainImpact: `${hwLeftPct}% Left / ${hwRightPct}% Right (${weightsUsed.brainDominance.handwriting}% ratio)`,
      },
      {
        skill: `Horoscope (${weightsUsed.personality.astrology}% Personality / ${weightsUsed.brainDominance.astrology}% Brain)`,
        parameter: 'Sun / Moon / Ascendant',
        observedValue: `Sun ${inputs.astrology.sunSign} · Moon ${inputs.astrology.moonSign} · Lagna ${inputs.astrology.ascendantSign}`,
        birdImpact: `${formatBirdName(astroDetectedBird)} (${weightsUsed.personality.astrology}% ratio)`,
        brainImpact: `${astroLeftPct}% Left / ${astroRightPct}% Right (${weightsUsed.brainDominance.astrology}% ratio)`,
      },
      {
        skill: `Palmistry (${weightsUsed.personality.palm}% Personality / ${weightsUsed.brainDominance.palm}% Brain — Brain Driver)`,
        parameter: 'Hand Element, Head & Heart Lines',
        observedValue: `${inputs.palm.handElement} hand · ${(inputs.palm.headLine || '').replace(/_/g, ' ')} head line · Mount of ${inputs.palm.dominantMount}`,
        birdImpact: `${formatBirdName(palmDetectedBird)} (${weightsUsed.personality.palm}% ratio)`,
        brainImpact: `${palmLeftPct}% Left / ${palmRightPct}% Right (${weightsUsed.brainDominance.palm}% ratio)`,
      },
      ...(voiceActive && voiceEval
        ? [
            {
              skill: `Voice Acoustics (${weightsUsed.personality.voice}% Personality / ${weightsUsed.brainDominance.voice}% Brain)`,
              parameter: 'Pitch, Tempo & Cadence',
              observedValue: voiceEval.vocalProfileLabel,
              birdImpact: `${formatBirdName(voiceEval.signalBird)} (${weightsUsed.personality.voice}% ratio)`,
              brainImpact: `${voiceLeftPct}% Left / ${voiceRightPct}% Right (${weightsUsed.brainDominance.voice}% ratio)`,
            },
          ]
        : []),
      ...(paeiProfile
        ? [
            {
              skill: `Ichak Adizes PAEI Add-On (${weightsUsed.personality.adizesPaei}% Personality / 0% Brain)`,
              parameter: `24-Question ${paeiProfile.questionSetVersion === 'students_v1' ? 'EKASA Seed Student' : 'Adult'} Set · Code ${paeiProfile.letterCode}`,
              observedValue: `P(Eagle)=${paeiProfile.scores.Eagle}, A(Kingfisher)=${paeiProfile.scores.Owl}, E(Peacock)=${paeiProfile.scores.Peacock}, I(Dove)=${paeiProfile.scores.Dove}`,
              birdImpact: `${paeiProfile.combinationLabel} (${weightsUsed.personality.adizesPaei}% ratio)`,
              brainImpact: 'Add-On pages 07A & 07B included raw',
            },
          ]
        : []),
    ];

    // =========================================================================
    // 3. LEADERSHIP STYLE — BOTH 4-WAY AND DUAL PAIRED 100% AXES
    // =========================================================================
    let rel = 20 + hwEval.scores.relationship + (voiceEval?.scores.relationship ?? 0) + faceRel + palmRel;
    let con = 20 + hwEval.scores.concept + (voiceEval?.scores.concept ?? 0) + faceCon + palmCon;
    let tsk = 20 + hwEval.scores.task + (voiceEval?.scores.task ?? 0) + faceTsk + palmTsk;
    let obj = 20 + hwEval.scores.object + (voiceEval?.scores.object ?? 0) + faceObj + palmObj;

    const addBirdWeights = (bird: BirdType, weight: number) => {
      if (bird === 'Dove') {
        rel += 18 * weight; con += 6 * weight; tsk += 5 * weight; obj += 3 * weight;
      } else if (bird === 'Peacock') {
        con += 16 * weight; rel += 12 * weight; tsk += 3 * weight; obj += 2 * weight;
      } else if (bird === 'Eagle') {
        tsk += 18 * weight; con += 8 * weight; obj += 5 * weight; rel += 2 * weight;
      } else {
        obj += 18 * weight; tsk += 10 * weight; con += 4 * weight; rel += 2 * weight;
      }
    };
    addBirdWeights(innerBird, 1.1);
    addBirdWeights(outerBird, 0.9);

    // 4-way combined breakdown (legacy compatibility — guaranteed exact 100% sum)
    const leadDist = normalizePercentages(
      { rel, con, tsk, obj },
      ['rel', 'con', 'tsk', 'obj']
    );
    const relationshipOriented = leadDist.rel;
    const conceptDriven = leadDist.con;
    const taskOriented = leadDist.tsk;
    const objectDriven = leadDist.obj;

    // Dual 100% Paired Axes requested by user:
    // Axis A: Relationship-Oriented % + Task-Oriented % = 100%
    // Axis B: Object-Driven % + Concept-Driven % = 100%
    const [relationshipPct, taskPct] = normalizePair(rel, tsk);
    const [objectDrivenPct, conceptDrivenPct] = normalizePair(obj, con);

    const leadershipPairs: LeadershipPairedBreakdown = {
      relationshipPct,
      taskPct,
      objectDrivenPct,
      conceptDrivenPct,
      peopleVsTaskLabel:
        Math.abs(relationshipPct - taskPct) <= 6
          ? 'Balanced People & Task Leader'
          : relationshipPct > taskPct
            ? 'Relationship-Oriented Leader'
            : 'Task-Oriented Leader',
      objectVsConceptLabel:
        Math.abs(objectDrivenPct - conceptDrivenPct) <= 6
          ? 'Balanced Systems & Concept Strategist'
          : conceptDrivenPct > objectDrivenPct
            ? 'Concept-Driven Strategist'
            : 'Object-Driven Systems Builder',
    };

    // =========================================================================
    // 4. BRAIN DOMINANCE (PALMISTRY-PRIMARY 100% DEFAULT; STRICTLY FOLLOWS EDITABLE RATIOS)
    // =========================================================================
    const leftRaw =
      palmLeftPct * bW.palm +
      hwLeftPct * bW.handwriting +
      faceLeftPct * bW.face +
      astroLeftPct * bW.astrology +
      voiceLeftPct * bW.voice +
      (customWeightTotal > 0 ? (customLeftSum / customWeightTotal) * 0.08 : 0);
    const rightRaw =
      palmRightPct * bW.palm +
      hwRightPct * bW.handwriting +
      faceRightPct * bW.face +
      astroRightPct * bW.astrology +
      voiceRightPct * bW.voice +
      (customWeightTotal > 0 ? (customRightSum / customWeightTotal) * 0.08 : 0);

    const [leftBrainPct, rightBrainPct] = normalizePair(Math.max(15, leftRaw), Math.max(15, rightRaw));
    const dominantSide: BrainDominanceProfile['dominantSide'] =
      Math.abs(leftBrainPct - rightBrainPct) <= 2
        ? 'Whole-Brain Balanced'
        : leftBrainPct > rightBrainPct
          ? 'Left-Brain Dominant'
          : 'Right-Brain Dominant';

    const brainDominance: BrainDominanceProfile = {
      leftBrainPct,
      rightBrainPct,
      dominantSide,
      leftBrainStrengths: [
        'Sequential reasoning, numbers, and structured planning',
        'Objective verification, rules, and factual recall',
        'Step-by-step problem decomposition and precision',
      ],
      rightBrainStrengths: [
        'Holistic pattern recognition, imagination, and storytelling',
        'Emotional empathy, visual intuition, and big-picture flow',
        'Creative synthesis and adaptive interpersonal reading',
      ],
      summary:
        dominantSide === 'Left-Brain Dominant'
          ? `Left-Brain preference (${leftBrainPct}% Left vs ${rightBrainPct}% Right) favors structured analysis, sequential planning, measurable criteria, and methodical problem solving.`
          : dominantSide === 'Right-Brain Dominant'
            ? `Right-Brain preference (${rightBrainPct}% Right vs ${leftBrainPct}% Left) favors holistic pattern synthesis, emotional intuition, creative ideation, and relational storytelling.`
            : `Balanced Whole-Brain integration (${leftBrainPct}% Left / ${rightBrainPct}% Right) allows smooth switching between analytical verification and creative, human-centered synthesis.`,
    };

    // =========================================================================
    // 5. LEARNING TYPE (Cognitive / Affective / Reflective / Integrative = 100%)
    // =========================================================================
    let cognitiveRaw = 18 + (leftBrainPct - 40) * 0.6 + (inputs.face.upperZone === 'broad_expansive' ? 8 : 0) + customCogDelta;
    let affectiveRaw = 18 + (rightBrainPct - 40) * 0.55 + (inputs.palm.heartLine === 'deep_curved_warm' ? 10 : 0) + (inputs.handwriting.slantAngle === 'right_inclined' ? 8 : 0) + customAffDelta;
    const voiceReflectiveBoost = voiceActive && inputs.voice ? (inputs.voice.pauseRatio >= 0.22 ? 10 : 3) : (inputs.face.eyeExpression === 'calm_receptive' || inputs.face.eyeExpression === 'steady_observant' ? 7 : 3);
    let reflectiveRaw = 18 + voiceReflectiveBoost + (inputs.handwriting.lineSpacing === 'wide' ? 6 : 0) + (inputs.palm.handElement === 'Water' || inputs.palm.handElement === 'Air' ? 6 : 0) + customRefDelta;
    let integrativeRaw = 18 + (Math.abs(leftBrainPct - rightBrainPct) <= 10 ? 12 : 5) + (inputs.palm.headLine === 'forked_versatile' ? 10 : 4) + customIntDelta;

    const addLearningBird = (b: BirdType, mult: number) => {
      if (b === 'Owl') { cognitiveRaw += 14 * mult; reflectiveRaw += 10 * mult; }
      else if (b === 'Dove') { affectiveRaw += 14 * mult; reflectiveRaw += 10 * mult; }
      else if (b === 'Peacock') { affectiveRaw += 10 * mult; integrativeRaw += 12 * mult; }
      else { cognitiveRaw += 10 * mult; integrativeRaw += 12 * mult; }
    };
    addLearningBird(innerBird, 1.0);
    addLearningBird(outerBird, 0.7);

    const learningDist = normalizePercentages(
      {
        cognitive: cognitiveRaw,
        affective: affectiveRaw,
        reflective: reflectiveRaw,
        integrative: integrativeRaw,
      },
      ['cognitive', 'affective', 'reflective', 'integrative']
    );

    const learningEntries: Array<{
      label: LearningTypeProfile['primaryStyle'];
      pct: number;
    }> = [
      { label: 'Cognitive Learner', pct: learningDist.cognitive },
      { label: 'Affective Learner', pct: learningDist.affective },
      { label: 'Reflective Learner', pct: learningDist.reflective },
      { label: 'Integrative Learner', pct: learningDist.integrative },
    ];
    learningEntries.sort((a, b) => b.pct - a.pct);

    const learningProfile: LearningTypeProfile = {
      cognitivePct: learningDist.cognitive,
      affectivePct: learningDist.affective,
      reflectivePct: learningDist.reflective,
      integrativePct: learningDist.integrative,
      primaryStyle: learningEntries[0].label,
      secondaryStyle: learningEntries[1].label,
      summary: `Primary ${learningEntries[0].label} (${learningEntries[0].pct}%) supported by ${learningEntries[1].label} (${learningEntries[1].pct}%). Absorbs new mastery fastest when material connects structured logic, personal meaning, and applied reflection.`,
    };

    // =========================================================================
    // 6. KNOWLEDGE ACQUIRING METHODS — VAK (Visual / Auditory / Kinesthetic = 100%)
    // =========================================================================
    let visualRaw = voiceActive
      ? faceVis * 0.3 + palmVis * 0.25 + hwVis * 0.25 + voiceVis * 0.2 + customVisDelta
      : faceVis * 0.38 + palmVis * 0.31 + hwVis * 0.31 + customVisDelta;
    let auditoryRaw = voiceActive
      ? faceAud * 0.25 + palmAud * 0.2 + hwAud * 0.2 + voiceAud * 0.35 + customAudDelta
      : faceAud * 0.38 + palmAud * 0.31 + hwAud * 0.31 + customAudDelta;
    let kinestheticRaw = voiceActive
      ? faceKin * 0.25 + palmKin * 0.35 + hwKin * 0.25 + voiceKin * 0.15 + customKinDelta
      : faceKin * 0.3 + palmKin * 0.41 + hwKin * 0.29 + customKinDelta;

    if (innerBird === 'Owl') { visualRaw += 10; }
    if (innerBird === 'Peacock') { auditoryRaw += 9; visualRaw += 6; }
    if (innerBird === 'Dove') { auditoryRaw += 8; kinestheticRaw += 5; }
    if (innerBird === 'Eagle') { kinestheticRaw += 11; visualRaw += 5; }

    const vakDist = normalizePercentages(
      { visual: visualRaw, auditory: auditoryRaw, kinesthetic: kinestheticRaw },
      ['visual', 'auditory', 'kinesthetic']
    );

    const vakOrdered: Array<{ channel: 'Visual' | 'Auditory' | 'Kinesthetic'; pct: number }> = [
      { channel: 'Visual', pct: vakDist.visual },
      { channel: 'Auditory', pct: vakDist.auditory },
      { channel: 'Kinesthetic', pct: vakDist.kinesthetic },
    ];
    vakOrdered.sort((a, b) => b.pct - a.pct);

    const vakTips: Record<'Visual' | 'Auditory' | 'Kinesthetic', string[]> = {
      Visual: [
        'Use color-coded mind maps, architecture diagrams, and scoreboards when studying complex topics.',
        'Convert long text notes into structured comparison tables, flowcharts, and visual timelines.',
      ],
      Auditory: [
        'Reinforce concepts through live discussions, structured verbal summaries, and recorded voice notes.',
        'Explain newly learned ideas out loud to peers or mentors to lock in rapid recall.',
      ],
      Kinesthetic: [
        'Learn directly through hands-on prototypes, role-plays, case simulations, and live project execution.',
        'Pair study blocks with movement, active note-writing, and short milestone sprints.',
      ],
    };

    const knowledgeAcquiring: KnowledgeAcquiringProfile = {
      visualPct: vakDist.visual,
      auditoryPct: vakDist.auditory,
      kinestheticPct: vakDist.kinesthetic,
      primaryChannel: vakOrdered[0].channel,
      secondaryChannel: vakOrdered[1].channel,
      recommendations: [
        ...vakTips[vakOrdered[0].channel],
        vakTips[vakOrdered[1].channel][0],
      ],
    };

    // =========================================================================
    // 7. IACEQ INTELLIGENCE QUOTIENTS (58-96 calibrated deterministic range)
    // =========================================================================
    const clampScore = (v: number) => Math.max(58, Math.min(96, Math.round(v)));
    let iqBase = 64 + hwEval.scores.iqDelta + (voiceEval?.scores.iqDelta ?? 0) + faceIq + palmIq;
    let aqBase = 64 + hwEval.scores.aqDelta + (voiceEval?.scores.aqDelta ?? 0) + faceAq + palmAq;
    let cqBase = 64 + hwEval.scores.cqDelta + (voiceEval?.scores.cqDelta ?? 0) + faceCq + palmCq;
    let eqBase = 64 + hwEval.scores.eqDelta + (voiceEval?.scores.eqDelta ?? 0) + faceEq + palmEq;

    if (innerBird === 'Dove' || outerBird === 'Dove') { eqBase += 7; cqBase += 2; }
    if (innerBird === 'Owl' || outerBird === 'Owl') { iqBase += 7; aqBase += 2; }
    if (innerBird === 'Eagle' || outerBird === 'Eagle') { aqBase += 7; iqBase += 3; }
    if (innerBird === 'Peacock' || outerBird === 'Peacock') { cqBase += 7; eqBase += 3; }

    const iaceq = {
      iq: clampScore(iqBase),
      aq: clampScore(aqBase),
      cq: clampScore(cqBase),
      eq: clampScore(eqBase),
    };

    // =========================================================================
    // 8. PERSONALITY TRAITS, HOBBY SKILLS, SUBJECTIVE SKILLS & CAREER DOMAINS
    // =========================================================================
    const primaryCatalog = BIRD_PROFILE_CATALOG[innerBird];
    const secondaryCatalog = BIRD_PROFILE_CATALOG[outerBird];

    const personalityTraits =
      paeiProfile && pW.adizesPaei >= 50 && paeiProfile.patternStatus !== 'no_clear_preference'
        ? paeiProfile.confirmedTraits.map((t) => `${t.trait} — ${t.cue}`)
        : innerBird === outerBird
          ? primaryCatalog.traits.slice(0, 13)
          : Array.from(
              new Set([
                ...primaryCatalog.traits.slice(0, 8),
                ...secondaryCatalog.traits.slice(0, 6),
              ])
            ).slice(0, 13);

    const rawHobbies =
      innerBird === outerBird
        ? primaryCatalog.hobbies.slice(0, 5)
        : [...primaryCatalog.hobbies.slice(0, 3), ...secondaryCatalog.hobbies.slice(0, 2)];

    const hobbySkillScores: HobbySkillEntry[] = rawHobbies.map((h, idx) => ({
      skill: h.skill,
      category: h.category,
      fitPct: Math.max(76, Math.min(97, Math.round(94 - idx * 3 + (rightBrainPct > 52 ? 1 : 0)))),
    }));
    const hobbySkills = hobbySkillScores.map((h) => h.skill);

    const rawSubjective =
      innerBird === outerBird
        ? primaryCatalog.subjectiveSkills
        : [...primaryCatalog.subjectiveSkills.slice(0, 4), ...secondaryCatalog.subjectiveSkills.slice(0, 4)];

    const iaceqAvg = (iaceq.iq + iaceq.aq + iaceq.cq + iaceq.eq) / 4;
    const subjectiveSkills: SubjectiveSkillEntry[] = rawSubjective
      .slice(0, 8)
      .map((s, idx) => {
        const text = `${s.skill} ${s.category}`.toLowerCase();
        let boost = 0;
        if (/analyt|system|data|research|audit|quant|control/.test(text)) boost += (iaceq.iq - 75) * 0.4;
        if (/execut|crisis|negotiat|decision|operat/.test(text)) boost += (iaceq.aq - 75) * 0.4;
        if (/creativ|design|brand|innovat|story|pitch/.test(text)) boost += (iaceq.cq - 75) * 0.4;
        if (/empath|listen|mediat|coach|relation|culture|comm/.test(text)) boost += (iaceq.eq - 75) * 0.4;
        return {
          skill: s.skill,
          category: s.category,
          basis: s.basis,
          scorePct: Math.max(74, Math.min(97, Math.round(iaceqAvg + 10 - idx * 1.4 + boost))),
        };
      })
      .sort((a, b) => b.scorePct - a.scorePct);

    const rawCareers =
      innerBird === outerBird
        ? primaryCatalog.careers
        : [...primaryCatalog.careers.slice(0, 6), ...secondaryCatalog.careers.slice(0, 4)];

    const careerDomains = rawCareers
      .slice(0, 10)
      .map((c, idx) => {
        const domainText = `${c.domain} ${c.skillBasis}`.toLowerCase();
        let affinity = 0;
        if (/strateg|analyt|data|research|architect|engineer|finance|audit|system/.test(domainText)) {
          affinity += (iaceq.iq - 75) * 0.45;
        }
        if (/lead|execut|operat|venture|crisis|negotiat|turnaround|consult/.test(domainText)) {
          affinity += (iaceq.aq - 75) * 0.45;
        }
        if (/design|brand|media|creative|innovat|story|art|product|content/.test(domainText)) {
          affinity += (iaceq.cq - 75) * 0.45;
        }
        if (/counsel|coach|hr|people|educat|well|therap|health|diplom|communit/.test(domainText)) {
          affinity += (iaceq.eq - 75) * 0.45;
        }
        const rawScore = Math.round(
          Math.max(76, Math.min(97, iaceqAvg + 12 - idx * 1.6 + affinity))
        );
        return {
          domain: c.domain,
          alignmentScore: rawScore,
          skillBasis: c.skillBasis,
        };
      })
      .sort((a, b) => b.alignmentScore - a.alignmentScore);

    // Build explicit Skill Attribution & Ratio Map for Pre-Report Verification & Final Report
    const personalitySources: SkillAttributionSummary['personalitySources'] = [
      {
        skillId: 'face',
        skillLabel: 'Face Reading (Mianxiang)',
        active: true,
        rawWeight: rawPFace,
        ratioPct: weightsUsed.personality.face,
        detectedBird: faceDetectedBird,
        signalSummary: `${formatBirdName(faceDetectedBird)} (${(inputs.face.eyeExpression || '').replace(/_/g, ' ')})`,
      },
      {
        skillId: 'handwriting',
        skillLabel: 'Handwriting (Graphology)',
        active: true,
        rawWeight: rawPHw,
        ratioPct: weightsUsed.personality.handwriting,
        detectedBird: hwDetectedBird,
        signalSummary: `${formatBirdName(hwDetectedBird)} (${(inputs.handwriting.slantAngle || '').replace(/_/g, ' ')} slant)`,
      },
      {
        skillId: 'astrology',
        skillLabel: 'Horoscope (Vedic Astrology)',
        active: true,
        rawWeight: rawPAstro,
        ratioPct: weightsUsed.personality.astrology,
        detectedBird: astroDetectedBird,
        signalSummary: `${formatBirdName(astroDetectedBird)} (Moon ${inputs.astrology.moonSign} / Lagna ${inputs.astrology.ascendantSign})`,
      },
      {
        skillId: 'personality',
        skillLabel: 'Ichak Adizes (PAEI Add-On)',
        isAddOn: true,
        active: adizesActive,
        rawWeight: Math.max(0, Number(rawWeights.personality.adizesPaei) || 0),
        ratioPct: weightsUsed.personality.adizesPaei,
        detectedBird: paeiProfile?.primaryBird,
        signalSummary: paeiProfile
          ? `${paeiProfile.combinationLabel} · Code ${paeiProfile.letterCode} (P:${paeiProfile.scores.Eagle} A:${paeiProfile.scores.Owl} E:${paeiProfile.scores.Peacock} I:${paeiProfile.scores.Dove})`
          : 'Not filled yet (complete 24-Q Add-On to activate)',
      },
      {
        skillId: 'palm',
        skillLabel: 'Palmistry (Chiromancy)',
        active: true,
        rawWeight: rawPPalm,
        ratioPct: weightsUsed.personality.palm,
        detectedBird: palmDetectedBird,
        signalSummary: `${formatBirdName(palmDetectedBird)} (${inputs.palm.handElement} hand · Mount of ${inputs.palm.dominantMount})`,
      },
      ...(voiceActive && voiceEval
        ? [
            {
              skillId: 'voice',
              skillLabel: 'Voice Acoustics',
              active: true,
              rawWeight: rawPVoice,
              ratioPct: weightsUsed.personality.voice,
              detectedBird: voiceEval.signalBird,
              signalSummary: `${formatBirdName(voiceEval.signalBird)} (${voiceEval.vocalProfileLabel})`,
            },
          ]
        : []),
    ];

    const brainSources: SkillAttributionSummary['brainSources'] = [
      {
        skillId: 'palm',
        skillLabel: 'Palmistry (Lines & Mounts)',
        active: true,
        rawWeight: rawBPalm,
        ratioPct: weightsUsed.brainDominance.palm,
        leftBrainPct: palmLeftPct,
        rightBrainPct: palmRightPct,
        signalSummary: `L ${palmLeftPct}% / R ${palmRightPct}% (${inputs.palm.handElement} hand · ${(inputs.palm.headLine || '').replace(/_/g, ' ')} head line)`,
      },
      {
        skillId: 'handwriting',
        skillLabel: 'Handwriting (Graphology)',
        active: true,
        rawWeight: rawBHw,
        ratioPct: weightsUsed.brainDominance.handwriting,
        leftBrainPct: hwLeftPct,
        rightBrainPct: hwRightPct,
        signalSummary: `L ${hwLeftPct}% / R ${hwRightPct}%`,
      },
      {
        skillId: 'face',
        skillLabel: 'Face Reading (Mianxiang)',
        active: true,
        rawWeight: rawBFace,
        ratioPct: weightsUsed.brainDominance.face,
        leftBrainPct: faceLeftPct,
        rightBrainPct: faceRightPct,
        signalSummary: `L ${faceLeftPct}% / R ${faceRightPct}%`,
      },
      {
        skillId: 'astrology',
        skillLabel: 'Horoscope (Vedic Astrology)',
        active: true,
        rawWeight: rawBAstro,
        ratioPct: weightsUsed.brainDominance.astrology,
        leftBrainPct: astroLeftPct,
        rightBrainPct: astroRightPct,
        signalSummary: `L ${astroLeftPct}% / R ${astroRightPct}%`,
      },
      ...(voiceActive && voiceEval
        ? [
            {
              skillId: 'voice',
              skillLabel: 'Voice Acoustics',
              active: true,
              rawWeight: rawBVoice,
              ratioPct: weightsUsed.brainDominance.voice,
              leftBrainPct: voiceLeftPct,
              rightBrainPct: voiceRightPct,
              signalSummary: `L ${voiceLeftPct}% / R ${voiceRightPct}%`,
            },
          ]
        : []),
    ];

    const activePersonalityRatioList = personalitySources
      .filter((s) => s.active && s.ratioPct > 0)
      .map((s) => ({ skillLabel: s.skillLabel, ratioPct: s.ratioPct }));
    const activeBrainRatioList = brainSources
      .filter((s) => s.active && s.ratioPct > 0)
      .map((s) => ({ skillLabel: s.skillLabel, ratioPct: s.ratioPct }));

    const skillAttribution: SkillAttributionSummary = {
      personalitySources,
      brainSources,
      sectionMap: [
        {
          resultArea: 'Personality Type (Four-Bird & 12 Traits)',
          primaryOutput: `${birdCombinationLabel} (Eagle ${birdDistribution.Eagle}% · Kingfisher ${birdDistribution.Owl}% · Peacock ${birdDistribution.Peacock}% · Dove ${birdDistribution.Dove}%)`,
          sources: activePersonalityRatioList,
        },
        {
          resultArea: 'Brain Dominance (Left vs Right Hemisphere)',
          primaryOutput: `${dominantSide} (Left ${leftBrainPct}% · Right ${rightBrainPct}%)`,
          sources: activeBrainRatioList,
        },
        {
          resultArea: 'Learning Type & VAK Knowledge Channel',
          primaryOutput: `${learningProfile.primaryStyle} · ${knowledgeAcquiring.primaryChannel} (${knowledgeAcquiring.visualPct}% V / ${knowledgeAcquiring.auditoryPct}% A / ${knowledgeAcquiring.kinestheticPct}% K)`,
          sources: voiceActive
            ? [
                { skillLabel: 'Face Reading', ratioPct: 30 },
                { skillLabel: 'Palmistry', ratioPct: 30 },
                { skillLabel: 'Handwriting', ratioPct: 20 },
                { skillLabel: 'Voice Acoustics', ratioPct: 20 },
              ]
            : [
                { skillLabel: 'Face Reading', ratioPct: 38 },
                { skillLabel: 'Palmistry', ratioPct: 31 },
                { skillLabel: 'Handwriting', ratioPct: 31 },
              ],
        },
        {
          resultArea: 'Leadership Style & IEACS Quotients',
          primaryOutput: `${leadershipPairs.peopleVsTaskLabel} (${leadershipPairs.relationshipPct}% Rel / ${leadershipPairs.taskPct}% Task) · IQ ${iaceq.iq} / AQ ${iaceq.aq} / CQ ${iaceq.cq} / EQ ${iaceq.eq}`,
          sources: voiceActive
            ? [
                { skillLabel: 'Handwriting', ratioPct: 30 },
                { skillLabel: 'Face Reading', ratioPct: 25 },
                { skillLabel: 'Palmistry', ratioPct: 25 },
                { skillLabel: 'Voice Acoustics', ratioPct: 20 },
              ]
            : [
                { skillLabel: 'Handwriting', ratioPct: 36 },
                { skillLabel: 'Face Reading', ratioPct: 32 },
                { skillLabel: 'Palmistry', ratioPct: 32 },
              ],
        },
        {
          resultArea: 'Astrology, 0–80 Dasha & Numerology',
          primaryOutput: `Moon ${inputs.astrology.moonSign} (${inputs.astrology.nakshatra}) · Psychic #${inputs.astrology.numerology.birthNumber} / Destiny #${inputs.astrology.numerology.lifePathNumber}`,
          sources: [{ skillLabel: 'Horoscope (Birth Ephemeris)', ratioPct: 100 }],
        },
        {
          resultArea: 'Ichak Adizes PAEI Add-On Pages (07A & 07B)',
          primaryOutput: paeiProfile
            ? `Included Raw · ${paeiProfile.combinationLabel} (${paeiProfile.letterCode}) · P:${paeiProfile.scores.Eagle} A:${paeiProfile.scores.Owl} E:${paeiProfile.scores.Peacock} I:${paeiProfile.scores.Dove}`
            : 'Optional Add-On not filled (07A & 07B omitted)',
          sources: [
            {
              skillLabel: 'Ichak Adizes (PAEI Add-On)',
              ratioPct: paeiProfile ? 100 : 0,
            },
          ],
        },
      ],
    };

    const coreData: LockedCoreData = {
      engineVersion: 'EKASA-SkillModel-4.4.0',
      calculatedAtIso: new Date().toISOString(),
      innerBird,
      outerBird,
      birdCombinationLabel,
      birdDistribution,
      weightsUsed,
      ...(paeiProfile ? { paeiProfile } : {}),
      skillAttribution,
      parameterAudit,
      personalityTraits,
      brainDominance,
      learningProfile,
      knowledgeAcquiring,
      leadership: {
        relationshipOriented,
        conceptDriven,
        taskOriented,
        objectDriven,
      },
      leadershipPairs,
      iaceq,
      dashaTimeline: inputs.astrology.dashaTimeline,
      numerology: inputs.astrology.numerology,
      hobbySkills,
      hobbySkillScores,
      subjectiveSkills,
      careerDomains,
      handwritingSignalSummary: {
        traits: hwEval.traits,
        pressureStyle: hwEval.pressureStyle,
        socialSpacing: hwEval.socialSpacing,
        emotionalOrientation: hwEval.emotionalOrientation,
      },
      astrologySummary: {
        sunSign: inputs.astrology.sunSign,
        moonSign: inputs.astrology.moonSign,
        ascendantSign: inputs.astrology.ascendantSign,
        nakshatra: inputs.astrology.nakshatra,
        nakshatraPada: inputs.astrology.nakshatraPada,
        planetaryPositions: inputs.astrology.planetaryPositions,
      },
      voiceSummary:
        voiceActive && inputs.voice && voiceEval
          ? {
              vocalProfileLabel: voiceEval.vocalProfileLabel,
              pitchHzMean: inputs.voice.pitchHzMean,
              pauseRatio: inputs.voice.pauseRatio,
              onsetRatePerSec: inputs.voice.onsetRatePerSec,
            }
          : {
              vocalProfileLabel: 'Voice vibration not used in this edition',
              pitchHzMean: 0,
              pauseRatio: 0,
              onsetRatePerSec: 0,
            },
      chakraProvided: inputs.chakra.provided,
      ...(inputs.chakra.provided && inputs.chakra.centers
        ? { chakraCenters: inputs.chakra.centers }
        : {}),
      skillModelOutputs,
    };

    const canonical = JSON.stringify({
      innerBird: coreData.innerBird,
      outerBird: coreData.outerBird,
      birdDistribution: coreData.birdDistribution,
      weightsUsed: coreData.weightsUsed,
      paeiCode: coreData.paeiProfile?.letterCode || null,
      paeiScores: coreData.paeiProfile?.scores || null,
      brainDominance: coreData.brainDominance,
      learningProfile: coreData.learningProfile,
      knowledgeAcquiring: coreData.knowledgeAcquiring,
      leadershipPairs: coreData.leadershipPairs,
      iaceq: coreData.iaceq,
      numerology: coreData.numerology,
      careerDomains: coreData.careerDomains.map((d) => d.domain),
      customSkillIds: (inputs.customSkills || []).map((c) => `${c.skillId}:${c.data.score}`),
    });

    const integrityHash = crypto.createHash('sha256').update(canonical).digest('hex');

    return { coreData, integrityHash };
  }
}

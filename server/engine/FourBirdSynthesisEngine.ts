import crypto from 'node:crypto';
import type {
  AstrologyData,
  BirdType,
  ChakraData,
  FaceReadingData,
  HandwritingData,
  LockedCoreData,
  PalmReadingData,
  VoiceAcousticData,
} from '../../src/types/ekasa.ts';
import { HandwritingEngine } from './HandwritingEngine.ts';
import { VoiceAcousticEngine } from './VoiceAcousticEngine.ts';

interface BirdProfileCatalogEntry {
  traits: string[];
  hobbies: string[];
  careers: Array<{ domain: string; skillBasis: string }>;
}

const BIRD_PROFILE_CATALOG: Record<BirdType, BirdProfileCatalogEntry> = {
  Dove: {
    traits: [
      'Deeply empathetic and emotionally observant',
      'Calm under interpersonal friction; seeks authentic peace',
      'Loyal, patient listener who builds high-trust spaces',
      'Gentle yet persistent in values-driven commitments',
      'Intuitively attuned to unspoken emotional dynamics',
      'Naturally cooperative and supportive of team harmony',
      'Reflective processor who prefers thoughtful clarity over haste',
      'Warm, approachable presence that puts people at ease',
      'Sensitive to harsh criticism; thrives in encouraging cultures',
      'Conscientious steward of promises and relationships',
      'Prefers meaningful depth over superficial social breadth',
      'Creative when anchored in emotional safety and purpose',
      'Steady, grounding anchor during personal or team transitions',
    ],
    hobbies: [
      'Mindful Journaling & Reflective Creative Writing',
      'Acoustic Music, Vocal Harmony, or Classical Arts',
      'Botanical Care, Nature Photography & Restorative Walks',
      'Culinary Craft & Hosting Intimate Gatherings',
      'Community Volunteering & Guided Mentoring',
    ],
    careers: [
      { domain: 'Counseling Psychology & Holistic Wellness Coaching', skillBasis: 'High emotional attunement and non-judgmental listening' },
      { domain: 'Human Resources, People Culture & Talent Retention', skillBasis: 'Conflict mediation and relational trust stewardship' },
      { domain: 'Early Childhood or Integrative Education & Learning Design', skillBasis: 'Patient encouragement and adaptive instructional empathy' },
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
      'Decisive, results-focused, and comfortable taking ownership',
      'Direct communicator who values clarity and momentum',
      'Energized by ambitious targets and measurable breakthroughs',
      'Natural crisis leader who stabilizes uncertain situations',
      'Independent thinker willing to challenge stalled conventions',
      'Action-biased planner who turns vision into execution milestones',
      'High competitive stamina and resilience under pressure',
      'Respects competence, candor, and accountability',
      'Quickly prioritizes high-leverage levers over minor distractions',
      'Confident decision-maker in time-sensitive scenarios',
      'Protective of team mission and operational standards',
      'Learns fastest through real-world execution and ownership',
      'Commands natural authority in executive rooms',
    ],
    hobbies: [
      'Strategic Endurance Sports & Martial Disciplines',
      'Competitive Strategy Games & Executive Case Challenges',
      'Angel / Venture Market Analysis & Portfolio Modeling',
      'Mountain Trekking & Outdoor Expedition Planning',
      'Public Debate & Keynote Leadership Forums',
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
      'Calm, composed observer who notices subtle systemic flaws',
      'Structured planner who anticipates edge cases early',
      'Values intellectual integrity, depth, and technical rigor',
      'Measured communicator who speaks with precision',
      'Self-disciplined and dependable on complex solo projects',
      'Prefers clear rules, documented standards, and transparent metrics',
      'Patient researcher who verifies facts before committing',
      'Unflappable under analytical complexity',
      'Protective of quality, compliance, and long-term durability',
      'Continuous learner driven by mastery of craft',
      'Balances cautious risk assessment with steady execution',
    ],
    hobbies: [
      'Quantitative Puzzles, Chess & Logic Architecture',
      'Archival Research, Astronomy & Technical Reading',
      'Precision Horology, Woodworking or Scale Modeling',
      'Algorithmic Data Exploration & Personal Knowledge Systems',
      'Classical Instrumental Practice & Acoustic Engineering',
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
      'Charismatic, expressive, and naturally persuasive communicator',
      'Energized by creative ideation, storytelling, and collaboration',
      'Quickly builds rapport across diverse personality types',
      'Optimistic catalyst who inspires momentum in groups',
      'Imaginative synthesizer connecting unexpected concepts',
      'Socially agile and observant of audience energy',
      'Thrives in dynamic, expressive, people-facing environments',
      'Generous with encouragement and public recognition',
      'Adapts messaging effortlessly to inspire buy-in',
      'Brings warmth, color, and vitality into structured teams',
      'Prefers variety, visibility, and creative autonomy',
      'Turns abstract ideas into engaging narratives',
      'Balances playful curiosity with heartfelt social connection',
    ],
    hobbies: [
      'Public Speaking, Theater & Expressive Storytelling',
      'Visual Brand Design, Photography & Film Curation',
      'Social Hosting, Cultural Festivals & Travel Journaling',
      'Podcasting, Music Production & Vocal Performance',
      'Creative Ideation Workshops & Trend Curation',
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

export interface SynthesisInputs {
  face: FaceReadingData;
  palm: PalmReadingData;
  handwriting: HandwritingData;
  astrology: AstrologyData;
  voice: VoiceAcousticData;
  chakra: ChakraData;
}

export class FourBirdSynthesisEngine {
  public static compileLockedCore(inputs: SynthesisInputs): {
    coreData: LockedCoreData;
    integrityHash: string;
  } {
    const hwEval = HandwritingEngine.evaluate(inputs.handwriting);
    const voiceEval = VoiceAcousticEngine.evaluate(inputs.voice);

    // Weighted Bird Votes across the 5 verified modalities:
    // Inner Personality weighted heavily by Astrology (Moon/Ascendant), Palm (innate lines), and Handwriting
    // Outer Personality weighted heavily by Face (expression), Voice (delivery), and active Palm/Handwriting
    const innerVotes: Record<BirdType, number> = { Eagle: 0, Owl: 0, Dove: 0, Peacock: 0 };
    const outerVotes: Record<BirdType, number> = { Eagle: 0, Owl: 0, Dove: 0, Peacock: 0 };

    innerVotes[inputs.astrology.primaryTemperamentSignal] += 35;
    innerVotes[inputs.palm.primaryTemperamentSignal] += 30;
    innerVotes[hwEval.signalBird] += 25;
    innerVotes[inputs.face.primaryTemperamentSignal] += 10;

    outerVotes[inputs.face.primaryTemperamentSignal] += 35;
    outerVotes[voiceEval.signalBird] += 30;
    outerVotes[hwEval.signalBird] += 20;
    outerVotes[inputs.palm.primaryTemperamentSignal] += 15;

    const pickTopBird = (votes: Record<BirdType, number>): BirdType => {
      const order: BirdType[] = ['Dove', 'Owl', 'Eagle', 'Peacock'];
      return order.reduce((best, curr) => (votes[curr] > votes[best] ? curr : best), order[0]);
    };

    const innerBird = pickTopBird(innerVotes);
    const outerBird = pickTopBird(outerVotes);
    const birdCombinationLabel = `${innerBird} – ${outerBird}`;

    // Leadership 4-Axis Deterministic Scoring
    let rel = 20 + hwEval.scores.relationship + voiceEval.scores.relationship;
    let con = 20 + hwEval.scores.concept + voiceEval.scores.concept;
    let tsk = 20 + hwEval.scores.task + voiceEval.scores.task;
    let obj = 20 + hwEval.scores.object + voiceEval.scores.object;

    const addBirdWeights = (bird: BirdType, weight: number) => {
      if (bird === 'Dove') {
        rel += 18 * weight;
        con += 6 * weight;
        tsk += 5 * weight;
        obj += 3 * weight;
      } else if (bird === 'Peacock') {
        con += 16 * weight;
        rel += 12 * weight;
        tsk += 3 * weight;
        obj += 2 * weight;
      } else if (bird === 'Eagle') {
        tsk += 18 * weight;
        con += 8 * weight;
        obj += 5 * weight;
        rel += 2 * weight;
      } else {
        obj += 18 * weight;
        tsk += 10 * weight;
        con += 4 * weight;
        rel += 2 * weight;
      }
    };

    addBirdWeights(innerBird, 1.1);
    addBirdWeights(outerBird, 0.9);

    if (inputs.palm.handElement === 'Water') rel += 8;
    if (inputs.palm.handElement === 'Fire') { tsk += 5; con += 5; }
    if (inputs.palm.handElement === 'Earth') { tsk += 6; obj += 5; }
    if (inputs.palm.handElement === 'Air') { con += 6; obj += 5; }

    const totalLead = rel + con + tsk + obj;
    const relationshipOriented = Math.round((rel / totalLead) * 100);
    const conceptDriven = Math.round((con / totalLead) * 100);
    const taskOriented = Math.round((tsk / totalLead) * 100);
    const objectDriven = Math.max(1, 100 - relationshipOriented - conceptDriven - taskOriented);

    // IACEQ Scores (60-96 calibrated clinical range)
    const clampScore = (v: number) => Math.max(58, Math.min(96, Math.round(v)));
    let iqBase = 72 + hwEval.scores.iqDelta + voiceEval.scores.iqDelta;
    let aqBase = 70 + hwEval.scores.aqDelta + voiceEval.scores.aqDelta;
    let cqBase = 71 + hwEval.scores.cqDelta + voiceEval.scores.cqDelta;
    let eqBase = 72 + hwEval.scores.eqDelta + voiceEval.scores.eqDelta;

    if (innerBird === 'Dove' || outerBird === 'Dove') { eqBase += 9; cqBase += 3; }
    if (innerBird === 'Owl' || outerBird === 'Owl') { iqBase += 9; aqBase += 3; }
    if (innerBird === 'Eagle' || outerBird === 'Eagle') { aqBase += 9; iqBase += 4; }
    if (innerBird === 'Peacock' || outerBird === 'Peacock') { cqBase += 9; eqBase += 4; }

    const iaceq = {
      iq: clampScore(iqBase),
      aq: clampScore(aqBase),
      cq: clampScore(cqBase),
      eq: clampScore(eqBase),
    };

    // Strict Bird Isolation Rule:
    // If innerBird === outerBird (e.g., Dove – Dove), draw traits, hobbies, and careers
    // exclusively from that bird's catalog so ungrounded bird influences are NEVER leaked!
    const primaryCatalog = BIRD_PROFILE_CATALOG[innerBird];
    const secondaryCatalog = BIRD_PROFILE_CATALOG[outerBird];

    const personalityTraits =
      innerBird === outerBird
        ? primaryCatalog.traits.slice(0, 13)
        : Array.from(
            new Set([
              ...primaryCatalog.traits.slice(0, 8),
              ...secondaryCatalog.traits.slice(0, 6),
            ])
          ).slice(0, 13);

    const hobbySkills =
      innerBird === outerBird
        ? primaryCatalog.hobbies.slice(0, 5)
        : Array.from(
            new Set([
              ...primaryCatalog.hobbies.slice(0, 3),
              ...secondaryCatalog.hobbies.slice(0, 3),
            ])
          ).slice(0, 5);

    const rawCareers =
      innerBird === outerBird
        ? primaryCatalog.careers
        : [...primaryCatalog.careers.slice(0, 6), ...secondaryCatalog.careers.slice(0, 4)];

    const careerDomains = rawCareers.slice(0, 10).map((c, idx) => ({
      domain: c.domain,
      alignmentScore: Math.max(78, 95 - idx * 2),
      skillBasis: c.skillBasis,
    }));

    const coreData: LockedCoreData = {
      engineVersion: 'EKASA-Core-2.0.0',
      calculatedAtIso: new Date().toISOString(),
      innerBird,
      outerBird,
      birdCombinationLabel,
      personalityTraits,
      leadership: {
        relationshipOriented,
        conceptDriven,
        taskOriented,
        objectDriven,
      },
      iaceq,
      dashaTimeline: inputs.astrology.dashaTimeline,
      numerology: inputs.astrology.numerology,
      hobbySkills,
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
      },
      voiceSummary: {
        vocalProfileLabel: voiceEval.vocalProfileLabel,
        pitchHzMean: inputs.voice.pitchHzMean,
        pauseRatio: inputs.voice.pauseRatio,
        onsetRatePerSec: inputs.voice.onsetRatePerSec,
      },
      chakraProvided: inputs.chakra.provided,
      ...(inputs.chakra.provided && inputs.chakra.centers
        ? { chakraCenters: inputs.chakra.centers }
        : {}),
    };

    const canonical = JSON.stringify({
      innerBird: coreData.innerBird,
      outerBird: coreData.outerBird,
      leadership: coreData.leadership,
      iaceq: coreData.iaceq,
      numerology: coreData.numerology,
      personalityTraits: coreData.personalityTraits,
      careerDomains: coreData.careerDomains.map((d) => d.domain),
    });

    const integrityHash = crypto.createHash('sha256').update(canonical).digest('hex');

    return { coreData, integrityHash };
  }
}

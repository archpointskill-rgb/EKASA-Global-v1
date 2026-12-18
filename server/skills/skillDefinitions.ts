import type { SkillId } from '../../src/types/ekasa.ts';

export interface SkillRuleDefinition {
  id: SkillId;
  title: string;
  methodology: string;
  version: string;
  sourceFramework: string;
  mandatoryChecks: string[];
  outputContract: string[];
  markdownRulebook: string;
}

export function updateRuntimeSkillDefinition(
  skillId: SkillId,
  patch: Partial<SkillRuleDefinition>
): SkillRuleDefinition {
  const existing = EKASA_SKILL_DEFINITIONS[skillId];
  const updated: SkillRuleDefinition = {
    ...existing,
    ...patch,
    id: skillId,
  };
  EKASA_SKILL_DEFINITIONS[skillId] = updated;
  return updated;
}

export const EKASA_SKILL_DEFINITIONS: Record<SkillId, SkillRuleDefinition> = {
  face: {
    id: 'face',
    title: 'Face Reading (Mianxiang)',
    methodology: 'Traditional Chinese Physiognomy — Three-Zone Structural Mapping',
    version: '2.0.0',
    sourceFramework: 'EKASA Mianxiang Rulebook (Upper / Middle / Lower Zones)',
    mandatoryChecks: [
      'Evaluate Upper Zone (forehead breadth & clarity) for analytical vs conceptual orientation.',
      'Evaluate Middle Zone (cheekbone prominence, eye warmth, nose bridge) for interpersonal authority and empathy.',
      'Evaluate Lower Zone (jawline structure & chin contour) for execution stamina and emotional grounding.',
      'Map overall facial harmony to one primary Four-Bird temperament signal without inventing unsupported traits.'
    ],
    outputContract: [
      'upperZone',
      'middleZone',
      'lowerZone',
      'eyeExpression',
      'foreheadClarity',
      'primaryTemperamentSignal'
    ],
    markdownRulebook: `# SKILL: Face Reading (Mianxiang Physiognomy)

## Scope & Guardrails
- Analyze only observable structural ratios across the Upper (early-life intellect), Middle (willpower & relational poise), and Lower (execution & resilience) facial zones.
- Never extrapolate medical diagnoses or unverified biographical events.

## Zone Mapping Rules
1. **Upper Zone**: Broad/expansive -> Concept-Driven / Eagle-Owl clarity; Balanced/smooth -> Dove composure; Compact/focused -> Task discipline.
2. **Middle Zone**: Harmonious/warm eyes -> Dove relational resonance; Prominent cheekbones -> Eagle/Peacock drive; Steady observant eyes -> Owl scrutiny.
3. **Lower Zone**: Strong jawline -> Eagle/Task persistence; Rounded empathetic -> Dove nurturing; Tapered expressive -> Peacock communication.`
  },
  palm: {
    id: 'palm',
    title: 'Palm Reading (Chiromancy)',
    methodology: 'Four-Element Hand Typing, Major Lines & Planetary Mounts',
    version: '2.0.0',
    sourceFramework: 'EKASA Chiromancy Full Ruleset (Hardened)',
    mandatoryChecks: [
      'Classify hand morphology into Earth, Air, Fire, or Water element.',
      'Inspect Heart Line, Head Line, Life Line, and Fate Line curvature and continuity.',
      'Identify the Dominant Planetary Mount (Jupiter, Saturn, Apollo, Mercury, Venus, or Luna).',
      'Confirm both left (innate disposition) and right (active manifestation) hand consistency.'
    ],
    outputContract: [
      'handElement',
      'heartLine',
      'headLine',
      'lifeLine',
      'fateLine',
      'dominantMount',
      'primaryTemperamentSignal'
    ],
    markdownRulebook: `# SKILL: Palm Reading (Chiromancy Ruleset)

## Elemental Hand Classification
- **Earth** (Square palm, short fingers): Grounded, dependable, practical execution (Task/Object orientation).
- **Air** (Square palm, long fingers): Analytical, communicative, structured curiosity (Owl/Peacock).
- **Fire** (Rectangular palm, short fingers): Charismatic, decisive, visionary initiative (Eagle/Peacock).
- **Water** (Rectangular palm, long fingers): Empathetic, intuitive, diplomatic harmony (Dove).

## Major Line Rules
- **Heart Line**: Deep/curved indicates relational warmth; straight/measured indicates boundary clarity.
- **Head Line**: Long/sloping indicates imaginative synthesis; straight indicates concrete logic.
- **Life Line**: Sweeping arc reflects steady vitality; close arc reflects cautious pacing.
- **Fate Line**: Anchored line reflects linear career commitment; branching reflects multi-domain adaptability.`
  },
  handwriting: {
    id: 'handwriting',
    title: 'Handwriting Analysis (Graphology)',
    methodology: '7-Feature Quantitative Graphology Extraction',
    version: '2.0.0',
    sourceFramework: 'EKASA 7-Feature Graphology Engine',
    mandatoryChecks: [
      'Extract all 7 core features: Top Margin, Pen Pressure, Baseline Angle, Letter Size, Line Spacing, Word Spacing, Slant Angle.',
      'Map 7 features deterministically to core behavioral traits.',
      'STRICT REPORT RULE: Section 9 output must be a single cohesive paragraph blending Four-Bird traits with handwriting traits — never bulleted slant/margin breakdowns.'
    ],
    outputContract: [
      'topMargin',
      'penPressure',
      'baselineAngle',
      'letterSize',
      'lineSpacing',
      'wordSpacing',
      'slantAngle',
      'graphologyTraits',
      'primaryTemperamentSignal'
    ],
    markdownRulebook: `# SKILL: Handwriting Analysis (7-Feature Graphology)

## Mandatory 7 Features
1. **Top Margin**: Narrow (immediacy), Balanced (protocol & respect), Wide (detachment/formality).
2. **Pen Pressure**: Light (sensitivity/adaptability), Medium (balanced stamina), Heavy (intensity/conviction).
3. **Baseline Angle**: Ascending (optimism/ambition), Level (emotional poise), Descending (fatigue/caution).
4. **Letter Size**: Small (concentration/detail), Medium (adaptable focus), Large (expressiveness/confidence).
5. **Line Spacing**: Tight (immersion), Balanced (clarity), Wide (need for mental breathing room).
6. **Word Spacing**: Close (relational closeness), Balanced (measured boundaries), Wide (autonomy).
7. **Slant Angle**: Left-reclined (reserved reflection), Vertical (objective control), Right-inclined (empathetic outreach).

## Report Presentation Constraint
Section 9 MUST merge the client's verified Four-Bird synthesis with these traits into ONE cohesive prose paragraph without listing raw technical labels.`
  },
  astrology: {
    id: 'astrology',
    title: 'Vedic Astrology & Numerology',
    methodology: 'Deterministic Ephemeris, Vimshottari Dasha (0–80 yrs) & Numerology',
    version: '2.0.0',
    sourceFramework: 'EKASA Deterministic Ephemeris Engine',
    mandatoryChecks: [
      'Compute Sun, Moon, Ascendant, and Nakshatra deterministically from Date, Time, Latitude, Longitude, and Timezone.',
      'Never invent or guess planetary degrees; use deterministic Julian Day ephemeris math only.',
      'Generate complete 0–80 year Vimshottari Dasha timeline and Birth/Life Path Numerology.'
    ],
    outputContract: [
      'sunSign',
      'moonSign',
      'ascendantSign',
      'nakshatra',
      'dashaTimeline',
      'numerology',
      'primaryTemperamentSignal'
    ],
    markdownRulebook: `# SKILL: Deterministic Astrology & Numerology

## Non-Negotiable Ephemeris Rules
- All planetary longitudes, Lahiri Ayanamsa adjustments, Nakshatra padas, and Vimshottari Dasha cycles (0–80 years) MUST be calculated mathematically from exact birth coordinates and timestamp.
- LLMs are strictly prohibited from estimating zodiac signs or Dasha years.

## Numerology Specification
- **Birth Number**: Reduced day of birth (1–9).
- **Life Path Number**: Reduced sum of YYYY + MM + DD (preserving master alignment notes where applicable).
- Outputs deterministic Strengths, Challenges, Lucky Numbers, Lucky Alphabets, Lucky Colors, and Lucky Days.`
  },
  voice: {
    id: 'voice',
    title: 'Voice Acoustic Analysis',
    methodology: 'YIN Pitch Tracking, Energy RMS, Pause Ratio & Spectral Centroid',
    version: '2.0.0',
    sourceFramework: 'EKASA Web Audio / Librosa-Compatible Acoustic Extractor',
    mandatoryChecks: [
      'Measure pitch_hz (mean, std, min, max), energy_rms, pause_ratio, onset_rate_per_sec, and spectral_centroid_hz.',
      'Record sustained speech or vowel sample (>= 5 seconds recommended) or verify imported acoustic JSON.',
      'Derive vocal composure, articulation pacing, and emotional steadiness deterministically.'
    ],
    outputContract: [
      'durationSeconds',
      'pitchHzMean',
      'pitchHzStd',
      'energyRms',
      'pauseRatio',
      'onsetRatePerSec',
      'spectralCentroidHz',
      'primaryTemperamentSignal'
    ],
    markdownRulebook: `# SKILL: Voice Acoustic Profiling

## Extracted Acoustic Parameters
- **pitchHzMean / Std**: Vocal pitch center and tonal variability (low std = steady poise; high std = expressive range).
- **energyRms**: Vocal projection and assertion amplitude.
- **pauseRatio**: Reflective cadence vs rapid verbal momentum.
- **onsetRatePerSec**: Syllabic pace and cognitive fluency.
- **spectralCentroidHz**: Vocal brightness and tonal resonance.`
  },
  chakra: {
    id: 'chakra',
    title: 'Chakra Analysis (Optional Module)',
    methodology: '7-Center Energetic Balance Matrix / Pending Placeholder Protocol',
    version: '1.0.0',
    sourceFramework: 'EKASA Wellness Chakra Integration',
    mandatoryChecks: [
      'If Chakra bio-scan data is not provided, explicitly preserve Section 10 as a clean practitioner placeholder.',
      'Never fabricate Chakra balance percentages when no scan input is uploaded.'
    ],
    outputContract: ['provided', 'notes', 'centers'],
    markdownRulebook: `# SKILL: Chakra Analysis (Section 10)

## Placeholder Protocol
- When client Chakra scan measurements are unavailable, Section 10 displays an explicit clinical placeholder awaiting Chakra assessment data.
- When Chakra center scores (Root through Crown, 0–100) are supplied and confirmed, Section 10 renders the verified energetic balance summary.`
  }
};

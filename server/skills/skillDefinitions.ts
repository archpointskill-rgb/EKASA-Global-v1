import fs from 'node:fs';
import path from 'node:path';
import type { CoreSkillId, CustomSkillParameter, SkillId } from '../../src/types/ekasa.ts';

export interface SkillRuleDefinition {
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
}

function loadBundledSkillRule(fileName: string, fallback: string): string {
  try {
    const filePath = path.resolve(process.cwd(), 'server', 'skills', 'rules', fileName);
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf8').trim();
      if (content.length > 0) return content;
    }
  } catch {
    // Fallback to embedded summary if rule file is unavailable
  }
  return fallback;
}

export const EKASA_SKILL_DEFINITIONS: Record<string, SkillRuleDefinition> = {
  personality: {
    id: 'personality',
    title: 'Ichak Adizes — PAEI Four-Bird Add-On',
    methodology: '24-Question Behavioural PAEI Questionnaire (Ichak Adizes Four Roles Add-On)',
    version: '2.1.0',
    sourceFramework: 'Ichak Adizes PAEI Method · EKASA Four Birds Framework v2 (Add-On)',
    isCustom: false,
    weight: 25,
    reportSectionTitle: 'Ichak Adizes PAEI Scorecard & Style Guide (Add-On)',
    mandatoryChecks: [
      'Obtain client consent before starting (verifiable parent or guardian consent required for Under-18 / EKASA Seed).',
      'Administer all 24 shuffled behavioural questions (1 Never to 5 Always) with bird names hidden; sum 6 items per bird (6 to 30).',
      'Apply PAEI cut-offs in P-A-E-I order: 23-30 = capital (Strong), 14-22 = small (Adequate), 6-13 = dash (Gap).',
      'Pattern rules: gap >= 6 = Single Bird (12 traits); gap 2-5 = Mixed Bird (6 + 6 traits); gap 0-1 = Counsellor tie-breaker; max < 14 = No clear preference.',
      'Confirm traits with real-life examples in counselling; keep Face, Handwriting, Palm, and Astrology strictly as reflection talking points.',
    ],
    outputContract: [
      'ageGroup',
      'questionSetVersion',
      'consentObtained',
      'guardianConsentObtained',
      'answers',
      'scores',
      'letterCode',
      'primaryBird',
      'secondaryBird',
      'confirmedTraits',
      'realLifeExamples',
    ],
    markdownRulebook: `# SKILL: Personality & Four-Bird PAEI Analysis (v2.0)

## Role Mapping
- **Eagle = (P) Producer**: delivers results, effective in the short run (*What?*)
- **Kingfisher = (A) Administrator**: brings order and systems, efficient in the short run (*How?*)
- **Peacock = (E) Entrepreneur**: sees and creates the future, effective in the long run (*Why? When?*)
- **Dove = (I) Integrator**: builds and unites the team, efficient in the long run (*Who?*)

## Six Steps
1. **Consent**: Explain purpose; capture parent/guardian consent for under-18 clients (DPDP Rules 2025).
2. **Answer**: 24 shuffled statements rated 1 (Never) to 5 (Always) with bird labels hidden (~7 minutes). Adults & Students (EKASA Seed) sets supported, plus optional Parent/Teacher/Manager Outer Observer check.
3. **Score**: Sum 6 answers per bird (6–30). Letter code in P, A, E, I order: \`23–30\` = Capital (Strong), \`14–22\` = lowercase (Adequate), \`6–13\` = \`-\` (Gap).
4. **Pick Pattern**:
   - All four below 14 → *No clear preference* (counsel and retake).
   - Gap >= 6 → *Single Bird* (e.g., Eagle–Eagle, all 12 traits of primary).
   - Gap 2 to 5 → *Mixed Bird* (e.g., Eagle–Peacock, first 6 of primary + first 6 of secondary).
   - Gap 0 or 1 → *Near tie* (ask counsellor tie-breaker question).
   - All four >= 23 → Flag to verify with concrete examples.
5. **Confirm**: Ask for real-life examples per trait; swap any unconfirmed trait within the same bird's 12-trait bank.
6. **Raw Report Output**: Drives Report Pages 5–7 and inserts dedicated PAEI Behavioural Scorecard & Working Style Guide pages directly from verified questionnaire data.`,
  },
  face: {
    id: 'face',
    title: 'Face Reading & Physiognomy (Husen 1935)',
    methodology: 'Constitutional Types (Mental/Motive/Vital), Eyes Priority & 15-Feature Harmony',
    version: '3.0.0',
    sourceFramework: 'Can You Read Him? — Mahfuze Husen (1935)',
    isCustom: false,
    weight: 25,
    mandatoryChecks: [
      'Never judge from a single feature: identify the predominant constitutional type (Mental/Triangle, Motive/Rectangle, or Vital/Circle) first.',
      'Prioritize the Eyes ("windows of the soul"): evaluate spacing, depth/prominence, openness, eyelids, and expression with elevated weight.',
      'Assess feature harmony/tension combinations (e.g., strong forehead/nose + square jawline = executive balance; mismatched features = tension/irritability).',
      'Inner Bird weight: 25% · Outer Bird weight: 35% (Eyes carry highest sub-weight in Face deterministic scoring).',
    ],
    outputContract: [
      'upperZone',
      'middleZone',
      'lowerZone',
      'eyeExpression',
      'foreheadClarity',
      'primaryTemperamentSignal',
    ],
    markdownRulebook: loadBundledSkillRule(
      'face.md',
      '# Face Reading & Physiognomy (Mahfuze Husen, 1935)\nIdentify Mental/Motive/Vital constitutional type, prioritize the eyes, and evaluate harmony across combined facial features.'
    ),
  },
  palm: {
    id: 'palm',
    title: 'Palm Reading (Cheiro 9th Edition)',
    methodology: 'Cheirognomy Before Cheiromancy, Left vs. Right Hand & System of Seven',
    version: '3.0.0',
    sourceFramework: "Cheiro's Language of the Hand (9th Edition)",
    isCustom: false,
    weight: 30,
    mandatoryChecks: [
      'Apply Cheirognomy before Cheiromancy: establish hand type, thumb, fingers, nails, skin texture, and dominant mounts before reading lines.',
      'Compare Left Hand (innate hereditary disposition) vs. Right Hand (acquired character and active trajectory; reversed for left-handed clients).',
      'Corroborate across multiple lines (Life, Health, Head, Heart, Fate, Sun) and rely strictly on visible evidence.',
      'Inner Bird weight: 30% · Outer Bird weight: 15% (Element/Type, Dominant Mount, and 4 Major Lines contribute deterministic deltas).',
    ],
    outputContract: [
      'handElement',
      'heartLine',
      'headLine',
      'lifeLine',
      'fateLine',
      'dominantMount',
      'primaryTemperamentSignal',
    ],
    markdownRulebook: loadBundledSkillRule(
      'palm.md',
      "# Palm Reading (Cheiro's Language of the Hand, 9th Edition)\nCheirognomy before Cheiromancy. Compare Left vs. Right hand, corroborate across major lines, and apply System of Seven only where clear."
    ),
  },
  handwriting: {
    id: 'handwriting',
    title: 'Handwriting Analysis (Amend & Ruiz 1980)',
    methodology: 'Holistic Rhythm/Form Quality, 3 Dimensions of Movement & Self-Image Indicators',
    version: '3.0.0',
    sourceFramework: 'Handwriting Analysis: The Complete Basic Book — Amend & Ruiz (1980)',
    isCustom: false,
    weight: 30,
    mandatoryChecks: [
      'Evaluate overall Rhythm and Form Quality as the master yardstick before reading individual traits; ignore verbal content initially.',
      'Analyze the Three Dimensions of Movement (Zones, Baselines, Slant ~90°/75°/105°-135°, and visible stroke width/shading with image pressure caveat).',
      'Apply the Cluster Rule for caution signs and preserve Handwriting Summary strictly as one cohesive prose paragraph.',
      'Inner Bird weight: 30% · Outer Bird weight: 20% (includes Rhythm & Form Quality balance bonus).',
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
      'primaryTemperamentSignal',
    ],
    markdownRulebook: loadBundledSkillRule(
      'handwriting.md',
      '# Handwriting Analysis (Amend & Ruiz, 1980)\nHolistic synthesis anchored by Rhythm & Form Quality, Zones, Baselines, Slant, and visible stroke shading with image-pressure caveats.'
    ),
  },
  astrology: {
    id: 'astrology',
    title: 'Vedic Astrology & Numerology (BPHS Vol. I)',
    methodology: 'Deterministic Ephemeris, Vimshottari Dasha Calendar & Birth/Life Path Numerology',
    version: '3.0.0',
    sourceFramework: 'Brihat Parāśara Horā Śāstra Vol. I (R. Santhanam)',
    isCustom: false,
    weight: 15,
    mandatoryChecks: [
      'Validate birth date, exact time, timezone, birthplace, Ayanāṃśa, and planetary longitudes before interpretation.',
      'Present planetary degrees, Nakshatra, Pada, 0–80 year Vimshottari Dasha calendar, and Numerology profiles cleanly with numbers.',
      'Keep astrological symbolism calibrated to 15% Inner Bird context without inflating clinical IACEQ scores.',
      'Maintain non-fatalistic, empowering advisory framing across all timing periods.',
    ],
    outputContract: [
      'sunSign',
      'moonSign',
      'ascendantSign',
      'nakshatra',
      'dashaTimeline',
      'numerology',
      'primaryTemperamentSignal',
    ],
    markdownRulebook: loadBundledSkillRule(
      'astrology.md',
      '# EKASA Parāśari Astrology (Brihat Parāśara Horā Śāstra Vol. I)\nNon-fatalistic, evidence-labeled traditional interpretation paired with deterministic ephemeris and numerology.'
    ),
  },
  voice: {
    id: 'voice',
    title: 'Voice Acoustic Analysis',
    methodology: 'YIN Pitch Tracking, Energy RMS, Pause Ratio & Spectral Centroid',
    version: '2.0.0',
    sourceFramework: 'EKASA Web Audio Acoustic Feature Extractor',
    isCustom: false,
    weight: 20,
    mandatoryChecks: [
      'Measure pitch_hz (mean, std, min, max), energy_rms, pause_ratio, onset_rate_per_sec, and spectral_centroid_hz.',
      'Record sustained speech sample (>= 5 seconds recommended) or verify imported acoustic metrics.',
      'Outer Bird weight: 30% (drives vocal composure, auditory channel weight, and expressive range deterministically).',
    ],
    outputContract: [
      'durationSeconds',
      'pitchHzMean',
      'pitchHzStd',
      'energyRms',
      'pauseRatio',
      'onsetRatePerSec',
      'spectralCentroidHz',
      'primaryTemperamentSignal',
    ],
    markdownRulebook: `# SKILL: Voice Acoustic Profiling

## Extracted Acoustic Parameters
- **pitchHzMean / Std**: Vocal pitch center and tonal variability (low std = steady poise; high std = expressive range).
- **energyRms**: Vocal projection and assertion amplitude.
- **pauseRatio**: Reflective cadence vs rapid verbal momentum.
- **onsetRatePerSec**: Syllabic pace and cognitive fluency.
- **spectralCentroidHz**: Vocal brightness and tonal resonance.`,
  },
  chakra: {
    id: 'chakra',
    title: 'Chakra Bio-Scan Analysis (Optional)',
    methodology: '7-Center Energetic Balance Matrix / Pending Placeholder Protocol',
    version: '1.0.0',
    sourceFramework: 'EKASA Wellness Chakra Integration',
    isCustom: false,
    weight: 10,
    mandatoryChecks: [
      'If Chakra bio-scan data is not provided, explicitly preserve the Chakra section as a clean practitioner placeholder.',
      'Never fabricate Chakra balance percentages when no scan input is uploaded.',
    ],
    outputContract: ['provided', 'notes', 'centers'],
    markdownRulebook: `# SKILL: Chakra Analysis

## Placeholder Protocol
- When client Chakra scan measurements are unavailable, the report displays an explicit notice awaiting bio-scan measurements.
- When Chakra center scores (Root through Crown, 0–100) are supplied and confirmed, the report displays the full 7-center balance matrix.`,
  },
};

const CORE_IDS = new Set<CoreSkillId>([
  'personality',
  'face',
  'palm',
  'handwriting',
  'astrology',
  'voice',
  'chakra',
]);

export function isCoreSkillId(id: string): id is CoreSkillId {
  return CORE_IDS.has(id as CoreSkillId);
}

export function updateRuntimeSkillDefinition(
  skillId: SkillId,
  patch: Partial<SkillRuleDefinition>
): SkillRuleDefinition {
  const existing = EKASA_SKILL_DEFINITIONS[skillId];
  const updated: SkillRuleDefinition = {
    id: skillId,
    title: patch.title || existing?.title || skillId,
    methodology: patch.methodology || existing?.methodology || 'Custom Deterministic Skill Model',
    version: patch.version || existing?.version || '1.0.0',
    sourceFramework: patch.sourceFramework || existing?.sourceFramework || 'EKASA Custom Skill Framework',
    mandatoryChecks:
      patch.mandatoryChecks && patch.mandatoryChecks.length > 0
        ? patch.mandatoryChecks
        : existing?.mandatoryChecks || ['Verify all quantitative inputs before locking this skill model.'],
    outputContract:
      patch.outputContract && patch.outputContract.length > 0
        ? patch.outputContract
        : existing?.outputContract || ['primaryTemperamentSignal', 'score', 'leftBrainBias', 'vakBias', 'learningBias', 'findings'],
    markdownRulebook:
      patch.markdownRulebook || existing?.markdownRulebook || `# ${patch.title || skillId}\nCustom deterministic scoring rulebook.`,
    isCustom: existing ? existing.isCustom : (patch.isCustom ?? !isCoreSkillId(skillId)),
    weight: typeof patch.weight === 'number' ? patch.weight : (existing?.weight ?? 15),
    reportSectionTitle: patch.reportSectionTitle ?? existing?.reportSectionTitle,
    customFields: patch.customFields ?? existing?.customFields,
  };
  EKASA_SKILL_DEFINITIONS[skillId] = updated;
  return updated;
}

export function deleteRuntimeCustomSkill(skillId: string): boolean {
  if (isCoreSkillId(skillId)) return false;
  if (!(skillId in EKASA_SKILL_DEFINITIONS)) return false;
  delete EKASA_SKILL_DEFINITIONS[skillId];
  return true;
}

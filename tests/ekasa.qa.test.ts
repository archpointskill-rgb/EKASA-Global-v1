import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildIsoDate,
  daysInMonth,
  formatDateDDMMYYYY,
  formatDateReadable,
  formatTime12Hour,
  parseIsoDateParts,
  parseStrictDDMMYYYY,
  parseTime24To12,
  to24HourTime,
} from '../src/utils/dateTimeFormat.ts';
import { AstrologyEngine } from '../server/engine/AstrologyEngine.ts';
import { FourBirdSynthesisEngine, type SynthesisInputs } from '../server/engine/FourBirdSynthesisEngine.ts';
import { HandwritingEngine } from '../server/engine/HandwritingEngine.ts';
import { VoiceAcousticEngine } from '../server/engine/VoiceAcousticEngine.ts';
import { DeterministicReportComposer } from '../server/engine/DeterministicReportComposer.ts';
import { GeniusInsightsParser } from '../server/services/GeniusInsightsParser.ts';
import { GeoResolverService } from '../server/services/GeoResolverService.ts';
import {
  isPrivateOrReservedIp,
  isValidIsoCalendarDate,
  isValidTime24,
  sanitizeProxyMediaMimeType,
  validatePublicUrlSyntax,
  verifyFirebaseIdToken,
} from '../server/services/ServerSecurity.ts';
import {
  evaluatePaeiAnswers,
  PAEI_ROLE_ORDER,
  getPaeiQuestions,
  createEmptyPaeiPersonalityData,
} from '../shared/paeiPersonalityModel.ts';
import {
  DEFAULT_REPORT_BRAND_CONFIG,
  mergeVisualOverrides,
  resolveReportTemplateConfig,
  type ClientAssessment,
  type LockedReportDocument,
} from '../src/types/ekasa.ts';
import { ReportExporter } from '../src/services/ReportExporter.ts';
import { computeChecklistProgress, EKASA_REPORT_CHECKLIST_ITEMS } from '../src/data/ekasaSopAndChecklist.ts';

// ---------------------------------------------------------------------------
// Shared Fixtures
// ---------------------------------------------------------------------------
function createBaselineSynthesisInputs(overrides: Partial<SynthesisInputs> = {}): SynthesisInputs {
  const astrology = AstrologyEngine.calculateChart({
    birthDate: '1996-03-06',
    birthTime: '06:30',
    latitude: 27.8804,
    longitude: 79.905,
    timezoneOffset: 5.5,
  });
  return {
    face: {
      upperZone: 'broad_expansive',
      middleZone: 'prominent_cheekbones',
      lowerZone: 'strong_jawline',
      eyeExpression: 'piercing_analytical',
      foreheadClarity: 'clear_open',
      primaryTemperamentSignal: 'Eagle',
    },
    palm: {
      handElement: 'Fire',
      heartLine: 'straight_measured',
      headLine: 'straight_practical',
      lifeLine: 'wide_sweeping_vital',
      fateLine: 'clear_anchored',
      dominantMount: 'Jupiter',
      primaryTemperamentSignal: 'Eagle',
    },
    handwriting: {
      topMargin: 'narrow',
      penPressure: 'heavy',
      baselineAngle: 'ascending',
      letterSize: 'medium',
      lineSpacing: 'balanced',
      wordSpacing: 'balanced',
      slantAngle: 'right_inclined',
      graphologyTraits: ['Decisive strokes', 'Clear forward momentum'],
      primaryTemperamentSignal: 'Eagle',
    },
    astrology,
    chakra: {
      provided: false,
      notes: '',
    },
    ...overrides,
  };
}

function createSampleAssessment(overrides: Partial<ClientAssessment> = {}): ClientAssessment {
  return {
    id: 'asm_qa_001',
    clientCode: 'EK-2026-0001',
    clientName: 'Arjun Agarwal',
    clientEmail: 'arjun@example.com',
    gender: 'male',
    birthDate: '1996-03-06',
    birthTime: '18:30',
    birthPlace: 'Shahjahanpur, Uttar Pradesh, India',
    latitude: 27.8804,
    longitude: 79.905,
    altitude: 155,
    timezoneOffset: 5.5,
    stage: 'finalized',
    ownerUid: 'uid_staff_1',
    ownerName: 'QA Counsellor',
    assignedCounsellorUid: 'uid_staff_1',
    skillsConfirmedCount: 4,
    coreHash: 'abc123def456',
    ...overrides,
  };
}

// ===========================================================================
// 1. Date & Time Formatting (DD/MM/YYYY + 12h AM/PM <-> 24h)
// ===========================================================================
test('Date utilities enforce strict DD/MM/YYYY, leap years, and reject invalid dates', () => {
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(2025, 2), 28);
  assert.equal(daysInMonth(2000, 2), 29);
  assert.equal(daysInMonth(1900, 2), 28);

  assert.equal(formatDateDDMMYYYY('1996-03-06'), '06/03/1996');
  assert.equal(formatDateReadable('1996-03-06'), '6 March 1996');
  assert.equal(parseStrictDDMMYYYY('06/03/1996'), '1996-03-06');
  assert.equal(parseStrictDDMMYYYY('6 March 1996'), '1996-03-06');
  assert.equal(parseStrictDDMMYYYY('29/02/2024'), '2024-02-29');

  // Invalid calendar dates must be rejected
  assert.equal(parseStrictDDMMYYYY('31/02/1996'), '');
  assert.equal(parseStrictDDMMYYYY('29/02/2025'), '');
  assert.equal(parseIsoDateParts('1996-02-31'), null);
  assert.equal(buildIsoDate(2025, 2, 31), '2025-02-28');
});

test('Time utilities accurately convert 12-hour AM/PM and 24-hour boundary times', () => {
  assert.equal(to24HourTime(12, 0, 'AM'), '00:00');
  assert.equal(to24HourTime(12, 30, 'AM'), '00:30');
  assert.equal(to24HourTime(12, 0, 'PM'), '12:00');
  assert.equal(to24HourTime(12, 45, 'PM'), '12:45');
  assert.equal(to24HourTime(6, 30, 'PM'), '18:30');
  assert.equal(to24HourTime(11, 59, 'PM'), '23:59');

  assert.deepEqual(parseTime24To12('00:00'), { hour12: 12, minute: 0, meridiem: 'AM' });
  assert.deepEqual(parseTime24To12('12:00'), { hour12: 12, minute: 0, meridiem: 'PM' });
  assert.deepEqual(parseTime24To12('18:30'), { hour12: 6, minute: 30, meridiem: 'PM' });
  assert.deepEqual(parseTime24To12('6:30 PM'), { hour12: 6, minute: 30, meridiem: 'PM' });

  assert.equal(formatTime12Hour('00:05'), '12:05 AM');
  assert.equal(formatTime12Hour('12:00'), '12:00 PM');
  assert.equal(formatTime12Hour('18:30'), '06:30 PM');
});

// ===========================================================================
// 2. Astrology & Numerology Engine (including regression + malformed edge cases)
// ===========================================================================
test('AstrologyEngine calculates Arjun Agarwal (6 March 1996) accurately with 6/7 numerology and 0-80 Dasha coverage', () => {
  const chart = AstrologyEngine.calculateChart({
    birthDate: '1996-03-06',
    birthTime: '06:30',
    latitude: 27.8804,
    longitude: 79.905,
    timezoneOffset: 5.5,
  });

  assert.equal(chart.numerology.birthNumber, 6);
  assert.equal(chart.numerology.lifePathNumber, 7);
  assert.ok(['Leo', 'Virgo'].includes(chart.moonSign), `Unexpected moonSign: ${chart.moonSign}`);
  assert.equal(chart.nakshatra, 'Uttara Phalguni');
  assert.ok(chart.dashaTimeline.length >= 4);
  assert.equal(chart.dashaTimeline[0].startAge, 0);
  assert.ok(chart.dashaTimeline[chart.dashaTimeline.length - 1].endAge >= 80);
  assert.ok(chart.planetaryPositions.length >= 9);
});

test('AstrologyEngine handles IST midnight UTC rollover, historical 1890 dates, and malformed input safely', () => {
  const istMidnight = AstrologyEngine.calculateChart({
    birthDate: '2000-01-01',
    birthTime: '00:15',
    latitude: 26.9124,
    longitude: 75.7873,
    timezoneOffset: 5.5,
  });
  assert.ok(istMidnight.moonSign.length > 0);
  assert.ok(istMidnight.ascendantSign.length > 0);

  // Historical date (1890) should preserve 1890 rather than silently overriding to 1995
  const historical = AstrologyEngine.calculateChart({
    birthDate: '1890-07-15',
    birthTime: '14:20',
    latitude: 28.6139,
    longitude: 77.209,
    timezoneOffset: 5.5,
  });
  assert.equal(historical.dashaTimeline[0].startYear, 1890);

  // Malformed date/time must never throw TypeError or produce NaN
  const malformedNum = AstrologyEngine.computeNumerology('not-a-date');
  assert.ok(malformedNum.birthNumber >= 1 && malformedNum.birthNumber <= 9);
  assert.ok(malformedNum.lifePathNumber >= 1 && malformedNum.lifePathNumber <= 9);

  const malformedChart = AstrologyEngine.calculateChart({
    birthDate: '1996-02-31',
    birthTime: '99:99',
    latitude: Number.NaN,
    longitude: Number.NaN,
    timezoneOffset: Number.NaN,
  });
  assert.ok(malformedChart.planetaryPositions.every((p) => Number.isFinite(p.degree)));
  assert.ok(malformedChart.dashaTimeline.length > 0);
});

// ===========================================================================
// 3. Four-Bird Synthesis Engine — 4-Core-Skill Math, 100% Invariants & Determinism
// ===========================================================================
test('FourBirdSynthesisEngine compiles 4 core skills (without voice) with exact 100% percentage invariants and SHA-256 determinism', () => {
  const inputs = createBaselineSynthesisInputs();
  const runA = FourBirdSynthesisEngine.compileLockedCore(inputs);
  const runB = FourBirdSynthesisEngine.compileLockedCore(inputs);

  // Deterministic hash stability
  assert.equal(runA.integrityHash, runB.integrityHash);
  assert.equal(runA.integrityHash.length, 64);

  const c = runA.coreData;

  // Bird distribution sums to exactly 100%
  assert.ok(c.birdDistribution);
  const birdSum =
    c.birdDistribution.Eagle +
    c.birdDistribution.Peacock +
    c.birdDistribution.Dove +
    c.birdDistribution.Owl;
  assert.equal(birdSum, 100);

  // Brain Dominance sums to exactly 100%
  assert.ok(c.brainDominance);
  assert.equal(c.brainDominance.leftBrainPct + c.brainDominance.rightBrainPct, 100);

  // Learning Type sums to exactly 100%
  assert.ok(c.learningProfile);
  assert.equal(
    c.learningProfile.cognitivePct +
      c.learningProfile.affectivePct +
      c.learningProfile.reflectivePct +
      c.learningProfile.integrativePct,
    100
  );

  // Knowledge Acquiring (VAK) sums to exactly 100%
  assert.ok(c.knowledgeAcquiring);
  assert.equal(
    c.knowledgeAcquiring.visualPct +
      c.knowledgeAcquiring.auditoryPct +
      c.knowledgeAcquiring.kinestheticPct,
    100
  );

  // 4-way leadership sums to exactly 100% (regression test for 101% rounding bug)
  assert.equal(
    c.leadership.relationshipOriented +
      c.leadership.conceptDriven +
      c.leadership.taskOriented +
      c.leadership.objectDriven,
    100
  );

  // Dual leadership axes each sum to exactly 100%
  assert.ok(c.leadershipPairs);
  assert.equal(c.leadershipPairs.relationshipPct + c.leadershipPairs.taskPct, 100);
  assert.equal(c.leadershipPairs.objectDrivenPct + c.leadershipPairs.conceptDrivenPct, 100);

  // IEACS scores stay in calibrated 58..96 band
  for (const val of [c.iaceq.iq, c.iaceq.aq, c.iaceq.cq, c.iaceq.eq]) {
    assert.ok(val >= 58 && val <= 96, `IEACS score ${val} out of expected 58..96 range`);
  }

  // Personality attribution ratios sum to 100%
  assert.ok(c.skillAttribution);
  const activeRatioSum = c.skillAttribution.personalitySources
    .filter((s) => s.active)
    .reduce((acc, s) => acc + s.ratioPct, 0);
  assert.equal(activeRatioSum, 100);
  assert.equal(c.chakraProvided, false);
});

test('FourBirdSynthesisEngine handles zero weights gracefully and blends PAEI + custom skills cleanly', () => {
  const zeroWeightInputs = createBaselineSynthesisInputs({
    weights: {
      personality: { face: 0, handwriting: 0, astrology: 0, adizesPaei: 0, palm: 0, voice: 0 },
      brainDominance: { palm: 0, handwriting: 0, face: 0, astrology: 0, voice: 0 },
    },
  });
  const zeroOut = FourBirdSynthesisEngine.compileLockedCore(zeroWeightInputs);
  const zeroBirdSum = Object.values(zeroOut.coreData.birdDistribution!).reduce((a, b) => a + b, 0);
  assert.equal(zeroBirdSum, 100);

  // Add complete PAEI questionnaire (strong Dove) + custom skill
  const paei = createEmptyPaeiPersonalityData('adult');
  for (const q of getPaeiQuestions('adults_v1')) {
    paei.answers[q.id] = q.bird === 'Dove' ? 5 : q.bird === 'Eagle' ? 3 : 2;
  }
  paei.consentObtained = true;

  const blendedOut = FourBirdSynthesisEngine.compileLockedCore(
    createBaselineSynthesisInputs({
      personality: paei,
      customSkills: [
        {
          skillId: 'custom_numerology_plus',
          title: 'Extended Numerology',
          version: '1.0.0',
          weight: 15,
          reportSectionTitle: 'Extended Numerology Synthesis',
          data: {
            primaryTemperamentSignal: 'Owl',
            leftBrainBias: 68,
            vakBias: 'Visual',
            learningBias: 'Cognitive',
            score: 84,
            findings: 'Strong structured executive pattern.',
            fieldValues: { Precision: '84%' },
          },
        },
      ],
    })
  );

  assert.ok(blendedOut.coreData.paeiProfile);
  assert.equal(blendedOut.coreData.paeiProfile.primaryBird, 'Dove');
  assert.ok(
    blendedOut.coreData.skillModelOutputs?.some((m) => m.skillId === 'custom_numerology_plus')
  );
  assert.equal(
    blendedOut.coreData.leadership.relationshipOriented +
      blendedOut.coreData.leadership.conceptDriven +
      blendedOut.coreData.leadership.taskOriented +
      blendedOut.coreData.leadership.objectDriven,
    100
  );
});

// ===========================================================================
// 4. Handwriting, Voice, PAEI, and Genius Insights Parser
// ===========================================================================
test('HandwritingEngine & VoiceAcousticEngine produce bounded, structured outputs', () => {
  const hw = HandwritingEngine.evaluate({
    topMargin: 'balanced',
    penPressure: 'medium',
    baselineAngle: 'level',
    letterSize: 'small',
    lineSpacing: 'wide',
    wordSpacing: 'balanced',
    slantAngle: 'vertical',
    graphologyTraits: ['Focused analytical concentration'],
    primaryTemperamentSignal: 'Owl',
  });
  assert.equal(hw.signalBird, 'Owl');
  assert.ok(hw.traits.length >= 5);

  const voice = VoiceAcousticEngine.evaluate({
    durationSeconds: 22,
    pitchHzMean: 172,
    pitchHzStd: 20,
    pitchHzMin: 135,
    pitchHzMax: 210,
    energyRms: 0.08,
    pauseRatio: 0.28,
    onsetRatePerSec: 3.1,
    spectralCentroidHz: 1520,
    vocalProfileLabel: 'Warm, Measured & Composed Cadence',
    primaryTemperamentSignal: 'Dove',
  });
  assert.ok(voice.composureScore >= 55 && voice.composureScore <= 96);
  assert.ok(voice.expressiveRangeScore >= 50 && voice.expressiveRangeScore <= 96);
});

test('PAEI model accurately handles single, mixed, tie-breaker, all-high warning, and no-clear-preference states', () => {
  const questions = getPaeiQuestions('adults_v1');
  assert.equal(questions.length, 24);
  assert.equal(PAEI_ROLE_ORDER.length, 4);

  // Single dominant Eagle (30 vs 12)
  const singleAnswers: Record<string, number> = {};
  for (const q of questions) singleAnswers[q.id] = q.bird === 'Eagle' ? 5 : 2;
  const singleEval = evaluatePaeiAnswers(singleAnswers);
  assert.equal(singleEval.isComplete, true);
  assert.equal(singleEval.patternStatus, 'single');
  assert.equal(singleEval.primaryBird, 'Eagle');
  assert.equal(singleEval.secondaryBird, 'Eagle');
  assert.equal(singleEval.confirmedTraits.length, 12);

  // Mixed Eagle-Dove (28 vs 24 -> gap 4)
  const mixedAnswers: Record<string, number> = {};
  for (const q of questions) {
    mixedAnswers[q.id] = q.bird === 'Eagle' ? 5 : q.bird === 'Dove' ? 4 : 2;
  }
  const mixedEval = evaluatePaeiAnswers(mixedAnswers);
  assert.equal(mixedEval.patternStatus, 'single'); // 30 - 24 = 6 -> single

  mixedAnswers[questions.find((q) => q.bird === 'Eagle')!.id] = 4; // Eagle=29, Dove=24, gap=5 -> mixed
  const trueMixedEval = evaluatePaeiAnswers(mixedAnswers);
  assert.equal(trueMixedEval.patternStatus, 'mixed');
  assert.equal(trueMixedEval.primaryBird, 'Eagle');
  assert.equal(trueMixedEval.secondaryBird, 'Dove');

  // Tie-breaker needed & resolved (Eagle=24, Dove=24)
  const tieAnswers: Record<string, number> = {};
  for (const q of questions) {
    tieAnswers[q.id] = q.bird === 'Eagle' || q.bird === 'Dove' ? 4 : 2;
  }
  const tieNeeded = evaluatePaeiAnswers(tieAnswers);
  assert.equal(tieNeeded.patternStatus, 'tie_breaker_needed');
  const tieResolved = evaluatePaeiAnswers(tieAnswers, { tieBreakerChoice: 'Dove' });
  assert.equal(tieResolved.patternStatus, 'tie_breaker_resolved');
  assert.equal(tieResolved.primaryBird, 'Dove');
  assert.equal(tieResolved.secondaryBird, 'Eagle');

  // All-high warning (every bird >= 24)
  const allHigh: Record<string, number> = {};
  for (const q of questions) allHigh[q.id] = 4;
  assert.equal(evaluatePaeiAnswers(allHigh).allHighWarning, true);

  // No clear preference (all birds = 12 < 14)
  const lowAll: Record<string, number> = {};
  for (const q of questions) lowAll[q.id] = 2;
  assert.equal(evaluatePaeiAnswers(lowAll).patternStatus, 'no_clear_preference');
});

test('GeniusInsightsParser parses JSON and CSV exports and rejects empty/corrupt inputs', async () => {
  const csvSample = `
    Root (Muladhara): 78
    Sacral (Svadhisthana): 71
    Solar Plexus (Manipura): 92
    Heart (Anahata): 84
    Throat (Vishuddha): 59
    Third Eye (Ajna): 80
    Crown (Sahasrara): 76
  `;
  const parsedCsv = await GeniusInsightsParser.parseReport({
    fileName: 'arjun_chakras.txt',
    textContent: csvSample,
  });
  assert.equal(parsedCsv.provided, true);
  assert.equal(parsedCsv.centers?.length, 7);
  assert.equal(parsedCsv.centers?.[2].state, 'Overactive');
  assert.equal(parsedCsv.centers?.[4].state, 'Underactive');

  const jsonSample = JSON.stringify({
    root: 72,
    sacral: 75,
    solar: 80,
    heart: 82,
    throat: 74,
    third_eye: 79,
    crown: 77,
  });
  const parsedJson = await GeniusInsightsParser.parseReport({
    fileName: 'arjun_chakras.json',
    textContent: jsonSample,
  });
  assert.equal(parsedJson.provided, true);
  assert.equal(parsedJson.centers?.length, 7);

  await assert.rejects(
    GeniusInsightsParser.parseReport({ fileName: 'blank.txt', textContent: 'hello world' })
  );
});

// ===========================================================================
// 5. Deterministic Report Composer & Exporter (Regression & Escaping Checks)
// ===========================================================================
test('DeterministicReportComposer never inserts disabled voice placeholder prose into leadershipSummary', () => {
  const { coreData } = FourBirdSynthesisEngine.compileLockedCore(createBaselineSynthesisInputs());
  const phrasing = DeterministicReportComposer.composeReportSections({
    clientName: 'Arjun Agarwal',
    gender: 'male',
    coreData,
  });

  assert.ok(
    !phrasing.leadershipSummary.toLowerCase().includes('not used'),
    `Broken voice placeholder leaked into narrative: ${phrasing.leadershipSummary}`
  );
  assert.ok(phrasing.leadershipSummary.includes('face, palm, and handwriting'));
});

test('ReportExporter escapes HTML/XSS payloads, formats DD/MM/YYYY + AM/PM, omits Chakra when disabled, and strips Visual Edit Mode attributes', () => {
  const { coreData, integrityHash } = FourBirdSynthesisEngine.compileLockedCore(
    createBaselineSynthesisInputs()
  );
  const phrasing = DeterministicReportComposer.composeReportSections({
    clientName: 'Arjun <img src=x onerror=alert("xss")>',
    gender: 'male',
    coreData,
  });
  const assessment = createSampleAssessment({
    clientName: `Arjun <img src=x onerror=alert('xss')>`,
  });
  const report: LockedReportDocument = {
    reportId: 'current',
    status: 'finalized',
    integrityHash,
    coreData,
    phrasing,
    lockedByUid: 'uid_staff_1',
    lockedByName: 'QA Counsellor',
  };

  const html = ReportExporter.buildStandaloneHtml(assessment, report);
  assert.ok(!html.includes('<img src=x onerror=alert'), 'Raw HTML tag must be escaped');
  assert.ok(html.includes('&lt;img src=x onerror=alert(&#39;xss&#39;)&gt;'));
  assert.ok(html.includes('6 March 1996'));
  assert.ok(html.includes('06:30 PM'));

  const md = ReportExporter.buildMarkdownReport(assessment, report);
  assert.ok(md.includes('6 March 1996'));
  assert.ok(md.includes('06:30 PM'));
  assert.ok(md.includes('## 10. Handwriting Graphology\n'));
  assert.ok(!md.includes('Chakra Bio-Scan Pending'));

  // Rendered book HTML export must strip contenteditable and editor helper classes
  const renderedBook = ReportExporter.buildRenderedBookHtml(
    assessment,
    '<div class="ek-a4-page ek-visual-edit-active"><h1 contenteditable="true">Arjun</h1><img src="/assets/logo.png" /></div>',
    'https://ekasa.example.com/'
  );
  assert.ok(!renderedBook.includes('contenteditable='));
  assert.ok(!renderedBook.includes('ek-visual-edit-active'));
  assert.ok(renderedBook.includes('src="https://ekasa.example.com/assets/logo.png"'));
});

// ===========================================================================
// 6. Template Config, Visual Overrides Merge, Checklist & Geo Resolver
// ===========================================================================
test('Template configuration, visual overrides merging, checklist math, and offline GeoResolver work reliably', async () => {
  const resolved = resolveReportTemplateConfig(DEFAULT_REPORT_BRAND_CONFIG);
  assert.equal(resolved.showAssessmentDatePlace, false);
  assert.equal(resolved.chakraPageMode, 'auto_when_provided');

  const merged = mergeVisualOverrides(
    {
      pageBackgrounds: { 'report-page-01': 'data:image/png;base64,AAA' },
      hiddenPageIds: ['report-page-22'],
      inlineTextEdits: { 'report-page-02::0': 'Global Welcome' },
      canvasElements: [
        { id: 'el_1', pageId: 'report-page-02', type: 'text', xPct: 10, yPct: 10, widthPct: 30, text: 'From Template' },
      ],
    },
    {
      inlineTextEdits: { 'report-page-02::0': 'Client Specific Welcome' },
      canvasElements: [
        { id: 'el_1', pageId: 'report-page-02', type: 'text', xPct: 20, yPct: 20, widthPct: 40, text: 'Overridden' },
        { id: 'el_2', pageId: 'report-page-05', type: 'badge', xPct: 50, yPct: 50, widthPct: 20, text: 'VIP' },
      ],
    }
  );
  assert.equal(merged.inlineTextEdits?.['report-page-02::0'], 'Client Specific Welcome');
  assert.equal(merged.pageBackgrounds?.['report-page-01'], 'data:image/png;base64,AAA');
  assert.deepEqual(merged.hiddenPageIds, ['report-page-22']);
  assert.equal(merged.canvasElements?.length, 2);
  assert.equal(merged.canvasElements?.find((e) => e.id === 'el_1')?.text, 'Overridden');

  // Checklist progress calculation
  const allChecked: Record<string, { checked: boolean }> = {};
  for (const item of EKASA_REPORT_CHECKLIST_ITEMS) allChecked[item.id] = { checked: true };
  const progress = computeChecklistProgress(
    { items: allChecked },
    { assessment: createSampleAssessment() }
  );
  assert.equal(progress.checkedCount, EKASA_REPORT_CHECKLIST_ITEMS.length);
  assert.equal(progress.percent, 100);
  assert.equal(progress.readyForRelease, true);

  // GeoResolver fallback for malformed birthDate must never throw
  const matches = await GeoResolverService.resolvePlace('Jaipur', '1996-99-99');
  assert.ok(matches.length >= 1);
  assert.ok(Number.isFinite(matches[0].latitude));
  assert.ok(Number.isFinite(matches[0].longitude));
});

// ===========================================================================
// 7. Server Security Protections (URL / IP Blocking, MIME Allowlist, Input & Token Checks)
// ===========================================================================
test('ServerSecurity blocks loopback, private, link-local metadata, IPv4-mapped IPv6, and unsafe URLs', () => {
  const blockedIps = [
    '127.0.0.1',
    '10.0.0.1',
    '172.16.0.5',
    '172.31.255.254',
    '192.168.1.10',
    '169.254.169.254',
    '0.0.0.0',
    '100.64.0.1',
    '::1',
    'fc00::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    '::ffff:169.254.169.254',
    '::ffff:a9fe:a9fe',
    '::ffff:7f00:1',
  ];
  for (const ip of blockedIps) {
    assert.equal(isPrivateOrReservedIp(ip), true, `Expected ${ip} to be blocked`);
  }

  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);
  assert.equal(isPrivateOrReservedIp('142.250.190.78'), false);

  const blockedUrls = [
    'http://169.254.169.254/latest/meta-data/',
    'http://127.0.0.1:3000/api/health',
    'http://localhost:8080/admin',
    'http://[::1]/secret',
    'http://[::ffff:127.0.0.1]/secret',
    'http://metadata.google.internal/computeMetadata/v1/',
    'file:///etc/passwd',
    'https://user:pass@example.com/photo.jpg',
    'javascript:alert(1)',
  ];
  for (const url of blockedUrls) {
    assert.throws(
      () => validatePublicUrlSyntax(url),
      `Expected ${url} to be rejected`
    );
  }

  const validUrl = validatePublicUrlSyntax('https://docs.google.com/spreadsheets/d/abc123/export?format=csv');
  assert.equal(validUrl.hostname, 'docs.google.com');
});

test('ServerSecurity enforces strict media MIME allowlist, calendar date/time validation, and rejects invalid JWTs', async () => {
  // Valid JPEG magic bytes
  const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  assert.equal(sanitizeProxyMediaMimeType('application/octet-stream', jpegBuf), 'image/jpeg');

  // Valid PNG magic bytes
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(sanitizeProxyMediaMimeType('', pngBuf), 'image/png');

  // Block dangerous active content (HTML, SVG, JS)
  const htmlBuf = Buffer.from('<!doctype html><script>alert(1)</script>');
  assert.equal(sanitizeProxyMediaMimeType('text/html', htmlBuf), null);
  const svgBuf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert.equal(sanitizeProxyMediaMimeType('image/svg+xml', svgBuf), null);
  assert.equal(sanitizeProxyMediaMimeType('application/javascript', Buffer.from('alert(1)')), null);

  // Strict ISO date & 24h time validation
  assert.equal(isValidIsoCalendarDate('1996-03-06'), true);
  assert.equal(isValidIsoCalendarDate('2024-02-29'), true);
  assert.equal(isValidIsoCalendarDate('1996-02-31'), false);
  assert.equal(isValidIsoCalendarDate('2025-02-29'), false);
  assert.equal(isValidIsoCalendarDate('1996-13-01'), false);
  assert.equal(isValidTime24('00:00'), true);
  assert.equal(isValidTime24('23:59:59'), true);
  assert.equal(isValidTime24('24:00'), false);
  assert.equal(isValidTime24('12:60'), false);

  // Malformed or unsigned Firebase JWT must be rejected
  await assert.rejects(verifyFirebaseIdToken(''));
  await assert.rejects(verifyFirebaseIdToken('not.a.jwt'));
  const fakeHeader = Buffer.from(JSON.stringify({ alg: 'none', kid: 'fake' })).toString('base64url');
  const fakePayload = Buffer.from(
    JSON.stringify({ sub: 'attacker', aud: 'wrong-project', exp: Math.floor(Date.now() / 1000) + 3600 })
  ).toString('base64url');
  await assert.rejects(verifyFirebaseIdToken(`${fakeHeader}.${fakePayload}.fakesig`));
});

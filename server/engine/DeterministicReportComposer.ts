import {
  BIRD_ARCHETYPE_PROFILES,
  formatBirdPairLabel,
  type LockedCoreData,
  type PhrasedReportSections,
} from '../../src/types/ekasa.ts';

/**
 * 100% Deterministic Rule-Based Report Composer & Skill Baseline Pre-Processor.
 * Zero external AI API calls. Every narrative section is mathematically derived
 * from the locked skill-model outputs, strict bird isolation, and verified metrics.
 */
export class DeterministicReportComposer {
  public static composeReportSections(params: {
    clientName: string;
    gender: 'female' | 'male' | 'other';
    coreData: LockedCoreData;
  }): PhrasedReportSections {
    const { clientName, coreData } = params;
    const innerProfile = BIRD_ARCHETYPE_PROFILES[coreData.innerBird];
    const outerProfile = BIRD_ARCHETYPE_PROFILES[coreData.outerBird];

    const currentYear = new Date().getFullYear();
    const activeDasha =
      coreData.dashaTimeline.find(
        (d) => currentYear >= d.startYear && currentYear <= d.endYear
      ) || coreData.dashaTimeline[0];

    const pairs = coreData.leadershipPairs ?? {
      relationshipPct: Math.round(
        (coreData.leadership.relationshipOriented /
          Math.max(1, coreData.leadership.relationshipOriented + coreData.leadership.taskOriented)) *
          100
      ),
      taskPct:
        100 -
        Math.round(
          (coreData.leadership.relationshipOriented /
            Math.max(1, coreData.leadership.relationshipOriented + coreData.leadership.taskOriented)) *
            100
        ),
      objectDrivenPct: Math.round(
        (coreData.leadership.objectDriven /
          Math.max(1, coreData.leadership.objectDriven + coreData.leadership.conceptDriven)) *
          100
      ),
      conceptDrivenPct:
        100 -
        Math.round(
          (coreData.leadership.objectDriven /
            Math.max(1, coreData.leadership.objectDriven + coreData.leadership.conceptDriven)) *
            100
        ),
      peopleVsTaskLabel: 'Balanced People & Task Leader',
      objectVsConceptLabel: 'Balanced Systems & Concept Strategist',
    };

    const brainText = coreData.brainDominance
      ? `${coreData.brainDominance.dominantSide} (${coreData.brainDominance.leftBrainPct}% Left / ${coreData.brainDominance.rightBrainPct}% Right)`
      : 'balanced analytical and intuitive processing';

    const hasActiveVoice =
      Number(coreData.voiceSummary?.pitchHzMean) > 0 &&
      !/not used/i.test(coreData.voiceSummary?.vocalProfileLabel || '');

    const leadershipSupportClause = hasActiveVoice
      ? `Supported by ${coreData.voiceSummary.vocalProfileLabel.toLowerCase()} and ${brainText}`
      : `Grounded in verified face, palm, and handwriting signals with ${brainText}`;

    const leadershipSummary = `${clientName} leads as a ${pairs.peopleVsTaskLabel} (${pairs.relationshipPct}% Relationship-Oriented vs ${pairs.taskPct}% Task-Oriented) paired with a ${pairs.objectVsConceptLabel} focus (${pairs.objectDrivenPct}% Object-Driven vs ${pairs.conceptDrivenPct}% Concept-Driven). ${leadershipSupportClause}${activeDasha ? `, while the active ${activeDasha.planet} period (${activeDasha.startYear}–${activeDasha.endYear}) highlights ${activeDasha.theme.toLowerCase()}` : ''}.`;

    const iaceqExplanations = {
      iq: `${clientName} scores ${coreData.iaceq.iq}/100 in Analytical IQ, applying ${innerProfile.displayName} clarity and ${coreData.brainDominance?.leftBrainPct ?? 50}% Left-Brain structure to break complex problems into logical, verifiable steps.`,
      aq: `${clientName} records ${coreData.iaceq.aq}/100 in Adversity Quotient, maintaining composure and steady resolve under pressure while channeling ${outerProfile.displayName} strengths toward measurable forward progress.`,
      cq: `${clientName} achieves ${coreData.iaceq.cq}/100 in Creative Quotient, combining ${coreData.brainDominance?.rightBrainPct ?? 50}% Right-Brain pattern fluency with ${coreData.knowledgeAcquiring?.primaryChannel ?? 'Visual'} intake to generate original, practical ideas.`,
      eq: `${clientName} holds ${coreData.iaceq.eq}/100 in Emotional Intelligence, demonstrating attentive interpersonal awareness, grounded communication, and dependable trust-building across personal and collaborative teams.`,
    };

    const numerologyBehavior = `With Birth Number ${coreData.numerology.birthNumber} and Life Path Number ${coreData.numerology.lifePathNumber} (${coreData.numerology.coreArchetype}), ${clientName}'s chart combines ${coreData.astrologySummary.sunSign} Sun, ${coreData.astrologySummary.moonSign} Moon, and ${coreData.astrologySummary.ascendantSign} Ascendant in ${coreData.astrologySummary.nakshatra}. Natural strengths center on ${coreData.numerology.strengths.slice(0, 2).join(' and ').toLowerCase()}, while mindful attention to ${coreData.numerology.challenges[0]?.toLowerCase() || 'steady pacing'} supports sustainable growth.`;

    const cleanBirdLabel = formatBirdPairLabel(coreData.innerBird, coreData.outerBird);
    const topHwTraits = coreData.handwritingSignalSummary.traits.slice(0, 3).join(', ').toLowerCase();
    const handwritingParagraph = `${clientName}'s writing rhythm aligns closely with a ${cleanBirdLabel} temperament, expressing ${coreData.handwritingSignalSummary.pressureStyle} alongside ${coreData.handwritingSignalSummary.socialSpacing} and ${coreData.handwritingSignalSummary.emotionalOrientation}. Verified structural signals reflect ${topHwTraits || 'consistent personal integrity and organized focus'}, reinforcing dependable communication, thoughtful judgment, and steady follow-through in both independent work and collaborative leadership settings.`;

    const careerRationales = coreData.careerDomains.map((cd) => ({
      domain: cd.domain,
      rationale: `${cd.alignmentScore}% match grounded in ${cd.skillBasis.toLowerCase()} and ${cleanBirdLabel} strengths.`,
    }));

    let chakraNarrative =
      'Chakra Bio-Scan Pending: No energetic center readings have been uploaded for this client dossier yet. Upload a Genius Insights CSV/TXT/JSON report or record verified 0–100 readings to activate this section.';
    if (coreData.chakraProvided && coreData.chakraCenters && coreData.chakraCenters.length > 0) {
      const avg = Math.round(
        coreData.chakraCenters.reduce((sum, c) => sum + c.balanceScore, 0) /
          coreData.chakraCenters.length
      );
      const balanced = coreData.chakraCenters.filter((c) => c.state === 'Balanced').length;
      const strongest = [...coreData.chakraCenters].sort((a, b) => b.balanceScore - a.balanceScore)[0];
      const attention = [...coreData.chakraCenters].sort((a, b) => a.balanceScore - b.balanceScore)[0];
      chakraNarrative = `Verified 7-center bio-scan averages ${avg}/100 with ${balanced}/7 centers in the balanced band. Highest vitality appears in ${strongest.name} (${strongest.balanceScore}/100), while ${attention.name} (${attention.balanceScore}/100 · ${attention.state}) benefits from supportive grounding routines.`;
    }

    return {
      leadershipSummary,
      iaceqExplanations,
      numerologyBehavior,
      handwritingParagraph,
      careerRationales,
      chakraNarrative,
      phrasedAtIso: new Date().toISOString(),
      modelUsed: 'EKASA-Deterministic-Rule-Composer-4.0',
    };
  }

  /**
   * Neutral structured starter pre-fill for uploaded media.
   * Zero AI APIs and zero random image-byte guessing: provides a clean editable baseline
   * so the practitioner explicitly verifies each anatomical & graphology parameter visually.
   */
  public static buildDeterministicImageBaseline(params: {
    skillId: 'face' | 'palm' | 'handwriting';
    imageBase64: string;
    mimeType: string;
  }): {
    structuredDraft: Record<string, unknown>;
    practitionerNote: string;
  } {
    const sizeKb = Math.max(1, Math.round((params.imageBase64.length * 0.75) / 1024));

    if (params.skillId === 'face') {
      return {
        structuredDraft: {
          upperZone: 'balanced_smooth',
          middleZone: 'harmonious_bridge',
          lowerZone: 'rounded_empathetic',
          eyeExpression: 'calm_receptive',
          foreheadClarity: 'clear_open',
          primaryTemperamentSignal: 'Dove',
        },
        practitionerNote: `Neutral Mianxiang starter form loaded (${sizeKb} KB photo). Drag the selection frame directly onto the client's face, inspect Forehead, Cheeks, Jawline, and Eyes visually, and confirm.`,
      };
    }

    if (params.skillId === 'palm') {
      return {
        structuredDraft: {
          handElement: 'Water',
          heartLine: 'deep_curved_warm',
          headLine: 'forked_versatile',
          lifeLine: 'wide_sweeping_vital',
          fateLine: 'clear_anchored',
          dominantMount: 'Jupiter',
          primaryTemperamentSignal: 'Dove',
        },
        practitionerNote: `Neutral Chiromancy starter form loaded (${sizeKb} KB palm scan). Palmistry drives 50% of Brain Dominance — inspect Head Line trajectory, Heart Line, Hand Element, and Mounts before confirming.`,
      };
    }

    return {
      structuredDraft: {
        topMargin: 'balanced',
        penPressure: 'medium',
        baselineAngle: 'level',
        letterSize: 'medium',
        lineSpacing: 'balanced',
        wordSpacing: 'balanced',
        slantAngle: 'right_inclined',
        graphologyTraits: ['Verify slant, baseline, pressure & spacing visually'],
        primaryTemperamentSignal: 'Dove',
      },
      practitionerNote: `Neutral Graphology starter form loaded (${sizeKb} KB handwriting scan). Drag the selection box onto the written lines and verify all 7 stroke parameters visually before confirming.`,
    };
  }
}

import { GoogleGenAI } from '@google/genai';
import type {
  BirdType,
  LockedCoreData,
  PhrasedReportSections,
} from '../../src/types/ekasa.ts';
import { EKASA_SKILL_DEFINITIONS } from '../skills/skillDefinitions.ts';

const ALL_BIRDS: BirdType[] = ['Eagle', 'Owl', 'Dove', 'Peacock'];

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export class GeminiPhrasingService {
  public static async phraseLockedReport(params: {
    clientName: string;
    gender: 'female' | 'male' | 'other';
    coreData: LockedCoreData;
  }): Promise<PhrasedReportSections> {
    const ai = getGeminiClient();
    const { clientName, gender, coreData } = params;

    const disallowedBirds = ALL_BIRDS.filter(
      (b) => b !== coreData.innerBird && b !== coreData.outerBird
    );

    const systemInstruction = `You are the EKASA Global Advisory Phrasing Engine.
CRITICAL RULES:
1. You NEVER invent scores, dates, planetary signs, birds, or personality traits. You ONLY phrase the exact locked JSON facts provided by the EKASA deterministic core.
2. Forbidden Bird Leak Rule: The client's verified Four-Bird synthesis is "${coreData.birdCombinationLabel}". You MUST NEVER mention the other bird archetypes (${disallowedBirds.join(', ')}) anywhere in your prose.
3. IACEQ Word-Count Rule: Each of the four IACEQ explanations (iq, aq, cq, eq) MUST be strictly between 25 and 30 words long, personalized to ${clientName}'s locked scores and ${coreData.birdCombinationLabel} nature.
4. Handwriting Section 9 Rule: "handwritingParagraph" MUST be a SINGLE cohesive prose paragraph (no bullet points, no numbered lists, no hyphens/dashes as list items, and DO NOT list raw technical graphology feature terms like "top margin", "slant angle", "baseline angle", "pen pressure", "letter size", "line spacing", or "word spacing"). Seamlessly weave the verified ${coreData.birdCombinationLabel} disposition with the behavioral handwriting signals.
5. Tone: Warm, clinical, executive, insightful, and grounded. Address or refer to ${clientName} respectfully (${gender}).`;

    const promptPayload = {
      clientName,
      gender,
      lockedCombination: coreData.birdCombinationLabel,
      innerBird: coreData.innerBird,
      outerBird: coreData.outerBird,
      personalityTraits: coreData.personalityTraits,
      leadershipPercentages: coreData.leadership,
      iaceqScores: coreData.iaceq,
      numerology: {
        birthNumber: coreData.numerology.birthNumber,
        lifePathNumber: coreData.numerology.lifePathNumber,
        coreArchetype: coreData.numerology.coreArchetype,
        strengths: coreData.numerology.strengths,
        challenges: coreData.numerology.challenges,
      },
      handwritingSignalSummary: coreData.handwritingSignalSummary,
      careerDomains: coreData.careerDomains.map((c) => ({
        domain: c.domain,
        skillBasis: c.skillBasis,
      })),
      chakraProvided: coreData.chakraProvided,
      chakraCenters: coreData.chakraCenters ?? null,
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: systemInstruction,
      input: `Phrase the locked EKASA Global report sections strictly from this verified JSON payload:\n${JSON.stringify(promptPayload, null, 2)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            leadershipSummary: {
              type: 'string',
              description: 'A single 40-55 word paragraph explaining the 4 locked leadership percentages.',
            },
            iaceqExplanations: {
              type: 'object',
              properties: {
                iq: { type: 'string', description: '25-30 word personalized explanation of the locked IQ score.' },
                aq: { type: 'string', description: '25-30 word personalized explanation of the locked AQ score.' },
                cq: { type: 'string', description: '25-30 word personalized explanation of the locked CQ score.' },
                eq: { type: 'string', description: '25-30 word personalized explanation of the locked EQ score.' },
              },
              required: ['iq', 'aq', 'cq', 'eq'],
            },
            numerologyBehavior: {
              type: 'string',
              description: 'A concise 40-60 word behavioral synthesis grounded in the locked Birth Number and Life Path Number.',
            },
            handwritingParagraph: {
              type: 'string',
              description: 'ONE cohesive 55-80 word prose paragraph merging the locked bird personality with handwriting traits. No bullets or technical measurement terms.',
            },
            careerRationales: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  domain: { type: 'string' },
                  rationale: { type: 'string', description: '15-22 word alignment explanation.' },
                },
                required: ['domain', 'rationale'],
              },
            },
            chakraNarrative: {
              type: 'string',
              description: 'If chakraProvided is false, return a clear clinical placeholder notice awaiting Chakra scan data; otherwise summarize the locked Chakra centers.',
            },
          },
          required: [
            'leadershipSummary',
            'iaceqExplanations',
            'numerologyBehavior',
            'handwritingParagraph',
            'careerRationales',
            'chakraNarrative',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('Gemini returned an empty phrasing response.');
    }

    const parsed = JSON.parse(rawText) as {
      leadershipSummary: string;
      iaceqExplanations: { iq: string; aq: string; cq: string; eq: string };
      numerologyBehavior: string;
      handwritingParagraph: string;
      careerRationales: Array<{ domain: string; rationale: string }>;
      chakraNarrative: string;
    };

    // Guardrail post-check: sanitize accidental bullet formatting in handwriting paragraph
    const cleanHandwriting = parsed.handwritingParagraph
      .replace(/^\s*[-*•]\s+/gm, '')
      .replace(/\n+/g, ' ')
      .trim();

    const safeChakraNarrative = coreData.chakraProvided
      ? parsed.chakraNarrative
      : 'Section 10 Placeholder: Chakra energetic scan measurements have not been uploaded for this client dossier yet. Once verified Chakra center scores are confirmed by a practitioner, this section will reflect the full energetic alignment profile.';

    return {
      leadershipSummary: parsed.leadershipSummary.trim(),
      iaceqExplanations: {
        iq: parsed.iaceqExplanations.iq.trim(),
        aq: parsed.iaceqExplanations.aq.trim(),
        cq: parsed.iaceqExplanations.cq.trim(),
        eq: parsed.iaceqExplanations.eq.trim(),
      },
      numerologyBehavior: parsed.numerologyBehavior.trim(),
      handwritingParagraph: cleanHandwriting,
      careerRationales: coreData.careerDomains.map((cd, idx) => ({
        domain: cd.domain,
        rationale: parsed.careerRationales[idx]?.rationale?.trim() || cd.skillBasis,
      })),
      chakraNarrative: safeChakraNarrative,
      phrasedAtIso: new Date().toISOString(),
      modelUsed: 'gemini-4-hydrogen',
    };
  }

  public static async extractSkillDraftFromImage(params: {
    skillId: 'face' | 'palm' | 'handwriting';
    imageBase64: string;
    mimeType: string;
  }): Promise<{
    structuredDraft: Record<string, unknown>;
    practitionerNote: string;
  }> {
    const ai = getGeminiClient();
    const skillRule = EKASA_SKILL_DEFINITIONS[params.skillId];

    const schemaMap = {
      face: {
        type: 'object',
        properties: {
          upperZone: { type: 'string', enum: ['broad_expansive', 'balanced_smooth', 'compact_focused'] },
          middleZone: { type: 'string', enum: ['prominent_cheekbones', 'harmonious_bridge', 'refined_delicate'] },
          lowerZone: { type: 'string', enum: ['strong_jawline', 'rounded_empathetic', 'tapered_expressive'] },
          eyeExpression: { type: 'string', enum: ['calm_receptive', 'piercing_analytical', 'warm_radiant', 'steady_observant'] },
          foreheadClarity: { type: 'string', enum: ['clear_open', 'lined_contemplative', 'high_imaginative'] },
          primaryTemperamentSignal: { type: 'string', enum: ['Eagle', 'Owl', 'Dove', 'Peacock'] },
          practitionerNote: { type: 'string', description: 'Concise factual observation summary for the counsellor to verify.' },
        },
        required: [
          'upperZone',
          'middleZone',
          'lowerZone',
          'eyeExpression',
          'foreheadClarity',
          'primaryTemperamentSignal',
          'practitionerNote',
        ],
      },
      palm: {
        type: 'object',
        properties: {
          handElement: { type: 'string', enum: ['Earth', 'Air', 'Fire', 'Water'] },
          heartLine: { type: 'string', enum: ['deep_curved_warm', 'straight_measured', 'chained_sensitive'] },
          headLine: { type: 'string', enum: ['long_sloping_creative', 'straight_practical', 'forked_versatile'] },
          lifeLine: { type: 'string', enum: ['wide_sweeping_vital', 'close_steady_cautious', 'chained_adaptive'] },
          fateLine: { type: 'string', enum: ['clear_anchored', 'branching_multi_path', 'subtle_self_directed'] },
          dominantMount: { type: 'string', enum: ['Jupiter', 'Saturn', 'Apollo', 'Mercury', 'Venus', 'Luna'] },
          primaryTemperamentSignal: { type: 'string', enum: ['Eagle', 'Owl', 'Dove', 'Peacock'] },
          practitionerNote: { type: 'string', description: 'Concise observable chiromancy notes for counsellor review.' },
        },
        required: [
          'handElement',
          'heartLine',
          'headLine',
          'lifeLine',
          'fateLine',
          'dominantMount',
          'primaryTemperamentSignal',
          'practitionerNote',
        ],
      },
      handwriting: {
        type: 'object',
        properties: {
          topMargin: { type: 'string', enum: ['narrow', 'balanced', 'wide'] },
          penPressure: { type: 'string', enum: ['light', 'medium', 'heavy'] },
          baselineAngle: { type: 'string', enum: ['ascending', 'level', 'descending'] },
          letterSize: { type: 'string', enum: ['small', 'medium', 'large'] },
          lineSpacing: { type: 'string', enum: ['tight', 'balanced', 'wide'] },
          wordSpacing: { type: 'string', enum: ['close', 'balanced', 'wide'] },
          slantAngle: { type: 'string', enum: ['left_reclined', 'vertical', 'right_inclined'] },
          graphologyTraits: { type: 'array', items: { type: 'string' } },
          primaryTemperamentSignal: { type: 'string', enum: ['Eagle', 'Owl', 'Dove', 'Peacock'] },
          practitionerNote: { type: 'string', description: 'Objective feature observation for counsellor verification.' },
        },
        required: [
          'topMargin',
          'penPressure',
          'baselineAngle',
          'letterSize',
          'lineSpacing',
          'wordSpacing',
          'slantAngle',
          'graphologyTraits',
          'primaryTemperamentSignal',
          'practitionerNote',
        ],
      },
    } as const;

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: `You are an EKASA Global Practitioner Assist tool. Follow this SKILL.md rulebook strictly:\n${skillRule.markdownRulebook}\nReturn ONLY observable structural classifications for the practitioner to verify. Never invent medical claims.`,
      input: [
        {
          type: 'image',
          mime_type: params.mimeType,
          data: params.imageBase64,
        },
        {
          type: 'text',
          text: `Inspect this ${params.skillId} image strictly using the ${skillRule.title} ruleset and output the structured JSON draft.`,
        },
      ],
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: schemaMap[params.skillId] as unknown as Record<string, unknown>,
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('Gemini returned an empty image inspection draft.');
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const practitionerNote =
      typeof parsed.practitionerNote === 'string' ? parsed.practitionerNote : '';
    const { practitionerNote: _omitted, ...structuredDraft } = parsed;

    return {
      structuredDraft,
      practitionerNote,
    };
  }
}

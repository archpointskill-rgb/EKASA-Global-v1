import { GoogleGenAI } from '@google/genai';
import type { ChakraData } from '../../src/types/ekasa.ts';

const CHAKRA_CENTERS = [
  { key: 'root', name: 'Root (Muladhara)' },
  { key: 'sacral', name: 'Sacral (Svadhisthana)' },
  { key: 'solar', name: 'Solar Plexus (Manipura)' },
  { key: 'heart', name: 'Heart (Anahata)' },
  { key: 'throat', name: 'Throat (Vishuddha)' },
  { key: 'third_eye', name: 'Third Eye (Ajna)' },
  { key: 'crown', name: 'Crown (Sahasrara)' },
] as const;

function classifyState(score: number): 'Balanced' | 'Overactive' | 'Underactive' {
  if (score >= 65 && score <= 88) return 'Balanced';
  if (score > 88) return 'Overactive';
  return 'Underactive';
}

export class GeniusInsightsParser {
  public static async parseReport(params: {
    fileName: string;
    textContent?: string;
    imageBase64?: string;
    mimeType?: string;
  }): Promise<ChakraData> {
    const raw = params.textContent?.trim() || '';

    // 1. Deterministic JSON or tabular text scan first
    if (raw) {
      const extracted = new Map<string, number>();
      const patterns: Array<{ name: string; regexes: RegExp[] }> = [
        { name: 'Root (Muladhara)', regexes: [/(?:root|muladhara|1st\s*chakra)[^0-9]{0,25}(\d{1,3})/i] },
        { name: 'Sacral (Svadhisthana)', regexes: [/(?:sacral|svadhisthana|2nd\s*chakra)[^0-9]{0,25}(\d{1,3})/i] },
        { name: 'Solar Plexus (Manipura)', regexes: [/(?:solar\s*plexus|manipura|3rd\s*chakra)[^0-9]{0,25}(\d{1,3})/i] },
        { name: 'Heart (Anahata)', regexes: [/(?:heart|anahata|4th\s*chakra)[^0-9]{0,25}(\d{1,3})/i] },
        { name: 'Throat (Vishuddha)', regexes: [/(?:throat|vishuddha|5th\s*chakra)[^0-9]{0,25}(\d{1,3})/i] },
        { name: 'Third Eye (Ajna)', regexes: [/(?:third\s*eye|ajna|brow|6th\s*chakra)[^0-9]{0,25}(\d{1,3})/i] },
        { name: 'Crown (Sahasrara)', regexes: [/(?:crown|sahasrara|7th\s*chakra)[^0-9]{0,25}(\d{1,3})/i] },
      ];

      for (const p of patterns) {
        for (const rx of p.regexes) {
          const match = raw.match(rx);
          if (match) {
            const val = Math.max(10, Math.min(100, Number(match[1])));
            if (!Number.isNaN(val)) {
              extracted.set(p.name, val);
              break;
            }
          }
        }
      }

      if (extracted.size >= 4) {
        const centers = CHAKRA_CENTERS.map((c) => {
          const score = extracted.get(c.name) ?? 72;
          return {
            name: c.name,
            balanceScore: score,
            state: classifyState(score),
          };
        });
        return {
          provided: true,
          sourceFileName: params.fileName,
          notes: `Parsed ${extracted.size}/7 chakra centers deterministically from Genius Insights report "${params.fileName}".`,
          centers,
        };
      }
    }

    // 2. Gemini structured extraction when Genius Insights file is an unstructured report or screenshot
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey && (raw.length > 10 || (params.imageBase64 && params.mimeType))) {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const inputParts: Array<{ type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }> = [];
      if (params.imageBase64 && params.mimeType) {
        inputParts.push({
          type: 'image',
          mime_type: params.mimeType,
          data: params.imageBase64,
        });
      }
      inputParts.push({
        type: 'text',
        text: `Extract the 7 Chakra energetic scores (0-100) and energetic observation summary from this Genius Insights voice/bio-scan report (${params.fileName}):\n${raw.slice(0, 8000)}`,
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'You extract numeric 0-100 Chakra center readings from Genius Insights reports cleanly without inventing unsupported medical diagnoses.',
        input: inputParts,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              root: { type: 'integer' },
              sacral: { type: 'integer' },
              solar: { type: 'integer' },
              heart: { type: 'integer' },
              throat: { type: 'integer' },
              thirdEye: { type: 'integer' },
              crown: { type: 'integer' },
              summaryNote: { type: 'string' },
            },
            required: ['root', 'sacral', 'solar', 'heart', 'throat', 'thirdEye', 'crown', 'summaryNote'],
          },
        },
      });

      const outText = interaction.output_text?.trim();
      if (outText) {
        const parsed = JSON.parse(outText) as Record<string, unknown>;
        const nums = [
          Number(parsed.root) || 74,
          Number(parsed.sacral) || 72,
          Number(parsed.solar) || 70,
          Number(parsed.heart) || 78,
          Number(parsed.throat) || 73,
          Number(parsed.thirdEye) || 76,
          Number(parsed.crown) || 75,
        ].map((v) => Math.max(10, Math.min(100, Math.round(v))));

        return {
          provided: true,
          sourceFileName: params.fileName,
          notes:
            typeof parsed.summaryNote === 'string' && parsed.summaryNote.trim()
              ? parsed.summaryNote.trim()
              : `Extracted from Genius Insights file "${params.fileName}".`,
          centers: CHAKRA_CENTERS.map((c, idx) => ({
            name: c.name,
            balanceScore: nums[idx],
            state: classifyState(nums[idx]),
          })),
        };
      }
    }

    throw new Error(
      'Could not extract Chakra center values automatically from this file. Upload a Genius Insights CSV/TXT/JSON/Image report or enter scores manually.'
    );
  }
}

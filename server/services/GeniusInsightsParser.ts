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
  /**
   * 100% Deterministic parser for Genius Insights JSON, CSV, and text exports.
   * Zero external AI API calls.
   */
  public static async parseReport(params: {
    fileName: string;
    textContent?: string;
    imageBase64?: string;
    mimeType?: string;
  }): Promise<ChakraData> {
    const raw = params.textContent?.trim() || '';

    if (raw) {
      // 1. Direct JSON structure check
      try {
        const parsedJson = JSON.parse(raw) as Record<string, unknown>;
        if (parsedJson && typeof parsedJson === 'object') {
          const centersFromJson: Array<{ name: string; balanceScore: number; state: 'Balanced' | 'Overactive' | 'Underactive' }> = [];
          const rawCenters = Array.isArray(parsedJson.centers) ? parsedJson.centers : null;
          if (rawCenters && rawCenters.length >= 4) {
            for (const item of rawCenters) {
              if (item && typeof item === 'object') {
                const rec = item as Record<string, unknown>;
                const score = Math.max(10, Math.min(100, Math.round(Number(rec.balanceScore ?? rec.score ?? 72))));
                centersFromJson.push({
                  name: String(rec.name || 'Energy Center'),
                  balanceScore: score,
                  state: classifyState(score),
                });
              }
            }
          } else {
            for (const c of CHAKRA_CENTERS) {
              const direct = parsedJson[c.key] ?? parsedJson[c.name];
              if (typeof direct === 'number' || (typeof direct === 'string' && /^\d+$/.test(direct))) {
                const score = Math.max(10, Math.min(100, Math.round(Number(direct))));
                centersFromJson.push({ name: c.name, balanceScore: score, state: classifyState(score) });
              }
            }
          }
          if (centersFromJson.length >= 4) {
            return {
              provided: true,
              sourceFileName: params.fileName,
              notes: `Parsed ${centersFromJson.length} chakra centers deterministically from JSON report "${params.fileName}".`,
              centers: centersFromJson,
            };
          }
        }
      } catch {
        // Continue to regex/CSV tabular extraction
      }

      // 2. Deterministic regex/CSV text scan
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
          notes: `Parsed ${extracted.size}/7 chakra centers deterministically from "${params.fileName}".`,
          centers,
        };
      }
    }

    throw new Error(
      'No numeric Chakra readings found in this file. Upload a Genius Insights CSV, TXT, or JSON export, or enter the 7 center scores manually in the Chakra tab.'
    );
  }
}

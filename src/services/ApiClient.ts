import type {
  AstrologyData,
  ChakraData,
  FaceReadingData,
  HandwritingData,
  LockedCoreData,
  PalmReadingData,
  PhrasedReportSections,
  SkillId,
  VoiceAcousticData,
} from '../types/ekasa';

export interface SkillDefinitionSummary {
  id: SkillId;
  title: string;
  methodology: string;
  version: string;
  sourceFramework: string;
  mandatoryChecks: string[];
  outputContract: string[];
  markdownRulebook: string;
}

export class ApiClient {
  public static async getSkillDefinitions(): Promise<Record<SkillId, SkillDefinitionSummary>> {
    const res = await fetch('/api/skills/definitions');
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to load skill definitions.');
    return json.definitions;
  }

  public static async calculateAstrology(input: {
    birthDate: string;
    birthTime: string;
    latitude: number;
    longitude: number;
    timezoneOffset: number;
  }): Promise<AstrologyData> {
    const res = await fetch('/api/engine/astrology', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Astrology engine error.');
    return json.astrology;
  }

  public static async compileLockedCore(inputs: {
    face: FaceReadingData;
    palm: PalmReadingData;
    handwriting: HandwritingData;
    astrology: AstrologyData;
    voice: VoiceAcousticData;
    chakra: ChakraData;
  }): Promise<{ coreData: LockedCoreData; integrityHash: string }> {
    const res = await fetch('/api/engine/compile-core', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inputs }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Core compilation error.');
    return json;
  }

  public static async phraseLockedReport(params: {
    clientName: string;
    gender: 'female' | 'male' | 'other';
    coreData: LockedCoreData;
  }): Promise<PhrasedReportSections> {
    const res = await fetch('/api/engine/phrase-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Gemini phrasing failed.');
    return json.phrasing;
  }

  public static async extractSkillDraftFromImage(params: {
    skillId: 'face' | 'palm' | 'handwriting';
    imageBase64: string;
    mimeType: string;
  }): Promise<{ structuredDraft: Record<string, unknown>; practitionerNote: string }> {
    const res = await fetch('/api/skills/assist-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Image draft assist failed.');
    return json;
  }
}

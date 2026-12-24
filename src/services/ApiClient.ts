import { auth } from './firebase';
import type {
  AstrologyData,
  ChakraData,
  CustomSkillInputData,
  CustomSkillParameter,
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
  isCustom?: boolean;
  weight?: number;
  reportSectionTitle?: string;
  customFields?: CustomSkillParameter[];
}

export interface ResolvedGeoMatch {
  placeLabel: string;
  latitude: number;
  longitude: number;
  altitude?: number;
  timezoneOffset: number;
  timezoneName: string;
  source: 'google_maps' | 'geocoding' | 'catalog';
}

export interface EnrichedGeoCoordinates {
  latitude: number;
  longitude: number;
  altitude?: number;
  timezoneOffset: number;
  timezoneName: string;
  quotaExceeded?: boolean;
  source: 'google_maps' | 'fallback';
}

export class ApiClient {
  private static async getAuthHeaders(
    extra: Record<string, string> = {}
  ): Promise<Record<string, string>> {
    const headers: Record<string, string> = { ...extra };
    try {
      const token = await auth.currentUser?.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Proceed without Authorization header if session token cannot be refreshed
    }
    return headers;
  }

  public static async getPublicAppOriginHint(): Promise<{ sharedAppUrl?: string; appUrl?: string }> {
    const res = await fetch('/api/health');
    if (!res.ok) return {};
    const json = await res.json();
    return {
      sharedAppUrl: typeof json.sharedAppUrl === 'string' ? json.sharedAppUrl : undefined,
      appUrl: typeof json.appUrl === 'string' ? json.appUrl : undefined,
    };
  }

  public static async getSkillDefinitions(): Promise<Record<SkillId, SkillDefinitionSummary>> {
    const res = await fetch('/api/skills/definitions');
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to load skill definitions.');
    return json.definitions;
  }

  public static async overrideSkillDefinition(params: {
    skillId: SkillId;
    version: string;
    title: string;
    methodology: string;
    sourceFramework?: string;
    markdownRulebook: string;
    mandatoryChecks: string[];
    outputContract?: string[];
    isCustom?: boolean;
    weight?: number;
    reportSectionTitle?: string;
    customFields?: CustomSkillParameter[];
  }): Promise<SkillDefinitionSummary> {
    const res = await fetch('/api/skills/override', {
      method: 'POST',
      headers: await this.getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to sync runtime skill version.');
    return json.definition;
  }

  public static async deleteCustomSkillDefinition(skillId: string): Promise<void> {
    const res = await fetch(`/api/skills/custom/${encodeURIComponent(skillId)}`, {
      method: 'DELETE',
      headers: await this.getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to remove custom skill model.');
  }

  public static async resolveBirthPlace(
    place: string,
    birthDate?: string
  ): Promise<{ matches: ResolvedGeoMatch[]; primary: ResolvedGeoMatch | null }> {
    const qs = new URLSearchParams({ place });
    if (birthDate) qs.set('date', birthDate);
    const res = await fetch(`/api/geo/resolve?${qs.toString()}`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Place lookup failed.');
    return json;
  }

  public static async reverseBirthLocation(
    lat: number,
    lon: number,
    birthDate?: string
  ): Promise<ResolvedGeoMatch> {
    const qs = new URLSearchParams({ lat: String(lat), lon: String(lon) });
    if (birthDate) qs.set('date', birthDate);
    const res = await fetch(`/api/geo/reverse?${qs.toString()}`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Location detection failed.');
    return json.resolved;
  }

  public static async enrichBirthCoordinates(
    lat: number,
    lon: number,
    birthDate?: string
  ): Promise<EnrichedGeoCoordinates> {
    const qs = new URLSearchParams({ lat: String(lat), lon: String(lon) });
    if (birthDate) qs.set('date', birthDate);
    const res = await fetch(`/api/geo/google-enrich?${qs.toString()}`);
    const json = await res.json();
    if (res.status === 429 || json?.enriched?.quotaExceeded) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    if (!res.ok) throw new Error(json.error || 'Coordinate enrichment failed.');
    return json.enriched;
  }

  public static async parseGeniusInsightsReport(params: {
    fileName: string;
    textContent?: string;
    imageBase64?: string;
    mimeType?: string;
  }): Promise<ChakraData> {
    const res = await fetch('/api/skills/parse-genius-insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to parse Genius Insights file.');
    return json.chakra;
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
    voice?: VoiceAcousticData;
    chakra: ChakraData;
    personality?: import('../../shared/paeiPersonalityModel').PaeiPersonalityData;
    weights?: import('../types/ekasa').SkillWeightConfig;
    customSkills?: Array<{
      skillId: string;
      title: string;
      version: string;
      weight: number;
      reportSectionTitle?: string;
      data: CustomSkillInputData;
    }>;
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

  public static async previewSynthesis(inputs: {
    face: FaceReadingData;
    palm: PalmReadingData;
    handwriting: HandwritingData;
    astrology?: AstrologyData | null;
    voice?: VoiceAcousticData;
    chakra: ChakraData;
    personality?: import('../../shared/paeiPersonalityModel').PaeiPersonalityData;
    weights?: import('../types/ekasa').SkillWeightConfig;
    customSkills?: Array<{
      skillId: string;
      title: string;
      version: string;
      weight: number;
      reportSectionTitle?: string;
      data: CustomSkillInputData;
    }>;
  }): Promise<{ coreData: LockedCoreData; astrologyPending: boolean }> {
    const res = await fetch('/api/engine/preview-synthesis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inputs: {
          ...inputs,
          astrology: inputs.astrology ?? undefined,
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Live preview error.');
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
    if (!res.ok) throw new Error(json.error || 'Narrative phrasing failed.');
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

  public static async extractBatchSkillDrafts(
    images: Partial<Record<'face' | 'palm' | 'handwriting', { imageBase64: string; mimeType: string }>>
  ): Promise<
    Record<
      string,
      { structuredDraft?: Record<string, unknown>; practitionerNote?: string; error?: string }
    >
  > {
    const res = await fetch('/api/skills/assist-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ images }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Batch image inspection failed.');
    return json.results || {};
  }

  public static async sendClientThankYouEmail(params: {
    toEmail: string;
    clientName: string;
  }): Promise<{ sent: boolean; smtpConfigured: boolean; message?: string }> {
    const res = await fetch('/api/delivery/send-thank-you', {
      method: 'POST',
      headers: await this.getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to send confirmation email.');
    return json;
  }

  public static async sendFormInviteEmail(params: {
    toEmail: string;
    clientName?: string;
    inviteUrl: string;
  }): Promise<{ sent: boolean; smtpConfigured: boolean; message?: string }> {
    const res = await fetch('/api/delivery/send-invite-email', {
      method: 'POST',
      headers: await this.getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to send invite email.');
    return json;
  }

  public static async sendReportEmail(params: {
    toEmail: string;
    clientName: string;
    clientCode: string;
    htmlContent: string;
    markdownContent: string;
    warmMessage?: string;
  }): Promise<{ sent: boolean; smtpConfigured: boolean; message?: string; messageId?: string }> {
    const res = await fetch('/api/delivery/send-email', {
      method: 'POST',
      headers: await this.getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(params),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Email delivery failed.');
    return json;
  }

  public static async proxyFetchExternalMedia(url: string): Promise<{
    base64: string;
    mimeType: string;
    fileName: string;
  }> {
    const res = await fetch('/api/media/proxy-fetch', {
      method: 'POST',
      headers: await this.getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ url }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to download external file URL.');
    return json;
  }

  public static async proxyFetchExternalBlob(url: string): Promise<{
    blob: Blob;
    mimeType: string;
    fileName: string;
  }> {
    const res = await fetch(`/api/media/proxy-binary?url=${encodeURIComponent(url)}`, {
      headers: await this.getAuthHeaders(),
    });
    if (!res.ok) {
      let msg = `Failed to download external file (${res.status}).`;
      try {
        const json = await res.json();
        if (json?.error) msg = json.error;
      } catch {
        // Ignore JSON parse errors on error response
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    const mimeType = (res.headers.get('content-type') || blob.type || 'image/jpeg').split(';')[0].trim().toLowerCase();
    const rawHeaderName = res.headers.get('x-ekasa-filename') || '';
    let fileName = 'sheet-attachment.jpg';
    if (rawHeaderName) {
      try {
        fileName = decodeURIComponent(rawHeaderName);
      } catch {
        fileName = rawHeaderName;
      }
    }
    return { blob, mimeType, fileName };
  }

  public static async fetchPublicSheetCsv(url: string): Promise<{
    csvText: string;
    resolvedUrl: string;
  }> {
    const res = await fetch('/api/sheets/fetch-public-csv', {
      method: 'POST',
      headers: await this.getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ url }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to fetch live Google Sheet CSV.');
    return json;
  }
}

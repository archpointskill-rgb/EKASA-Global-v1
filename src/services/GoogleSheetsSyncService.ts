import { getCachedWorkspaceAccessToken, signInWithGoogleWorkspace } from './firebase';
import { ApiClient } from './ApiClient';
import { AudioAnalyzer } from './AudioAnalyzer';
import { AssessmentRepository } from './AssessmentRepository';
import { compressImageFile } from '../utils/imageCompression';
import {
  parseStrictDDMMYYYY,
  parseTime24To12,
  to24HourTime,
} from '../utils/dateTimeFormat';
import type {
  AssessmentMediaRecord,
  BirdType,
  ChakraData,
  ClientAssessment,
  FaceReadingData,
  HandwritingData,
  PalmReadingData,
  PaymentStatus,
  SkillVerificationRecord,
  TeamMember,
  VoiceAcousticData,
} from '../types/ekasa';

export interface SpreadsheetListItem {
  id: string;
  name: string;
  modifiedTime?: string;
}

export type SheetMappedField =
  | 'submissionId'
  | 'submittedAt'
  | 'clientName'
  | 'clientEmail'
  | 'clientPhone'
  | 'gender'
  | 'birthDate'
  | 'birthTime'
  | 'birthPlace'
  | 'anniversaryDate'
  | 'paymentStatus'
  | 'paymentRef'
  | 'faceUrl'
  | 'palmFrontUrl'
  | 'palmSecondaryUrl'
  | 'handwritingUrl'
  | 'voiceUrl'
  | 'geniusInsightsUrl';

export type SheetColumnMapping = Partial<Record<SheetMappedField, number>>;

export interface ParsedSheetClientRow {
  rowNumber: number;
  rowKey: string;
  submissionId: string;
  submittedAt: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  gender: 'female' | 'male' | 'other';
  birthDate: string;
  birthTime: string;
  birthPlace: string;
  anniversaryDate: string;
  paymentStatus: PaymentStatus;
  paymentRef: string;
  faceUrl: string;
  palmFrontUrl: string;
  palmSecondaryUrl: string;
  handwritingUrl: string;
  voiceUrl: string;
  geniusInsightsUrl: string;
  rawValues: string[];
}

export const EKASA_INTAKE_FORM_TEMPLATE_NAME = 'Arch Point Wellness — EKASA Client Intake Form';

export const EKASA_INTAKE_FORM_TEMPLATE_HEADERS: string[] = [
  'Submission ID',
  'Respondent ID',
  'Submitted at',
  'Client Full Name',
  'Email Address',
  'Phone / WhatsApp Number',
  'Gender',
  'Date of Birth',
  'Time of Birth',
  'Place of Birth',
  'Face Photo (front-facing clear portrait in natural light)',
  'Right Palm Photo',
  'Left Palm Photo',
  'Handwriting Sample (unlined paper, natural handwriting)',
  'Voice Recording (15–30 second natural speech clip)',
  'Payment Status',
  'Payment Ref / UTR (UPI Transaction ID / Reference Number)',
];

export const SHEET_FIELD_LABELS: Array<{ key: SheetMappedField; label: string; required?: boolean }> = [
  { key: 'submissionId', label: 'Submission ID' },
  { key: 'submittedAt', label: 'Submitted At' },
  { key: 'clientName', label: 'Client Full Name', required: true },
  { key: 'clientEmail', label: 'Email Address' },
  { key: 'clientPhone', label: 'Phone / WhatsApp' },
  { key: 'gender', label: 'Gender' },
  { key: 'birthDate', label: 'Date of Birth (DOB)' },
  { key: 'birthTime', label: 'Time of Birth (TOB)' },
  { key: 'birthPlace', label: 'Place of Birth (City/State/Country)' },
  { key: 'anniversaryDate', label: 'Anniversary Date' },
  { key: 'paymentStatus', label: 'Payment Status' },
  { key: 'paymentRef', label: 'Payment Ref / UTR' },
  { key: 'faceUrl', label: 'Face Portrait Image URL' },
  { key: 'palmFrontUrl', label: 'Right / Primary Palm Image URL' },
  { key: 'palmSecondaryUrl', label: 'Left / Secondary Palm Image URL' },
  { key: 'handwritingUrl', label: 'Handwriting Sample Image URL' },
  { key: 'voiceUrl', label: 'Voice Audio URL' },
  { key: 'geniusInsightsUrl', label: 'Genius Insights / Chakra URL' },
];

export function parseCsvText(csvText: string): { headers: string[]; rows: string[][] } {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let currentField = '';
  let currentRow: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      records.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      records.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    records.push(currentRow);
  }

  const nonEmpty = records.filter((row) => row.some((cell) => cell.trim().length > 0));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [] };
  }
  const headers = nonEmpty[0].map((cell) => cell.trim());
  const rows = nonEmpty.slice(1).map((r) => headers.map((_, idx) => String(r[idx] ?? '').trim()));
  return { headers, rows };
}

export function findBestMatchingEkasaSheet(files: SpreadsheetListItem[]): SpreadsheetListItem | null {
  if (files.length === 0) return null;
  const patterns: Array<{ score: number; regex: RegExp }> = [
    { score: 110, regex: /ekasa\s*global/i },
    { score: 100, regex: /arch\s*point.*ekasa/i },
    { score: 90, regex: /ekasa.*client\s*intake/i },
    { score: 80, regex: /arch\s*point\s*wellness/i },
    { score: 70, regex: /ekasa.*intake/i },
    { score: 60, regex: /client\s*intake\s*form/i },
    { score: 50, regex: /\bekasa\b/i },
    { score: 40, regex: /intake\s*form/i },
  ];

  let best: { item: SpreadsheetListItem; score: number } | null = null;
  for (const item of files) {
    const name = item.name || '';
    for (const p of patterns) {
      if (p.regex.test(name)) {
        if (!best || p.score > best.score) {
          best = { item, score: p.score };
        }
        break;
      }
    }
  }
  return best?.item || null;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  const cleanId = trimmed.replace(/[^a-zA-Z0-9-_]/g, '');
  return cleanId.length >= 16 ? cleanId : '';
}

export function extractMediaRefs(cellValue: string): string[] {
  if (!cellValue || !cellValue.trim()) return [];
  // Split only on newlines OR commas that precede another http(s)/data URL so filenames with commas stay intact
  const parts = cellValue
    .split(/(?:[\n\r]+|,\s*(?=https?:\/\/|data:image\/))/g)
    .map((p) => p.trim())
    .filter((p) => /^https?:\/\//i.test(p) || /^data:image\//i.test(p));
  return parts;
}

export function extractDriveFileId(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  // Strictly match Google Drive / Google Docs URLs only — never hijack Tally, S3, Dropbox, or CDN URLs!
  if (!/(?:^https?:\/\/)?(?:drive|docs)\.google\.com\b/i.test(trimmed)) {
    return null;
  }
  const patterns = [
    /[?&]id=([a-zA-Z0-9_-]{15,})/,
    /\/file\/d\/([a-zA-Z0-9_-]{15,})/,
    /\/d\/([a-zA-Z0-9_-]{15,})/,
    /uc\?.*id=([a-zA-Z0-9_-]{15,})/,
  ];
  for (const regex of patterns) {
    const m = trimmed.match(regex);
    if (m?.[1]) return m[1];
  }
  return null;
}

export function normalizeBirthDate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '1995-01-01';
  const strict = parseStrictDDMMYYYY(trimmed);
  if (strict) return strict;
  // Support Google Sheets numeric serial dates (days since 1899-12-30)
  if (/^\d{4,5}(\.\d+)?$/.test(trimmed)) {
    const serial = Math.floor(Number(trimmed));
    if (serial > 1000 && serial < 100000) {
      const utcMs = Date.UTC(1899, 11, 30) + serial * 86400000;
      const d = new Date(utcMs);
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
  }
  return '1995-01-01';
}

export function normalizeBirthTime(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '09:00';
  // Support AM/PM and 24-hour time formats
  if (/^\d{1,2}:\d{2}(:\d{2})?(\s*(am|pm))?$/i.test(trimmed)) {
    const { hour12, minute, meridiem } = parseTime24To12(trimmed);
    return to24HourTime(hour12, minute, meridiem);
  }
  // Support embedded time string inside longer text
  const ampmMatch = trimmed.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)/i);
  if (ampmMatch) {
    const { hour12, minute, meridiem } = parseTime24To12(`${ampmMatch[1]}:${ampmMatch[2]} ${ampmMatch[3]}`);
    return to24HourTime(hour12, minute, meridiem);
  }
  const h24 = trimmed.match(/(\d{1,2}):(\d{2})/);
  if (h24) {
    const hh = Math.min(23, Number(h24[1]));
    const mm = Math.min(59, Number(h24[2]));
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  return '09:00';
}

export function normalizeGender(raw: string): 'female' | 'male' | 'other' {
  const v = raw.trim().toLowerCase();
  if (v === 'm' || v.startsWith('male') || v.includes('man') || v.includes('boy')) return 'male';
  if (v === 'f' || v.startsWith('female') || v.includes('woman') || v.includes('girl')) return 'female';
  return v ? 'other' : 'female';
}

export function normalizePaymentStatus(raw: string): PaymentStatus {
  const v = raw.trim().toLowerCase();
  if (v.includes('verif') || v.includes('confirm') || v.includes('approv')) return 'verified';
  if (v.includes('paid') || v.includes('done') || v.includes('yes') || v.includes('success')) return 'paid';
  return 'pending';
}

export function buildSheetRowKey(
  clientName: string,
  birthDate: string,
  clientEmail: string,
  submissionId?: string
): string {
  const subPart = (submissionId || '').trim();
  if (subPart) return `sub:${subPart}`;
  const emailPart = clientEmail.trim().toLowerCase();
  const namePart = clientName.trim().toLowerCase().replace(/\s+/g, ' ');
  return emailPart ? `${emailPart}|${birthDate}` : `${namePart}|${birthDate}`;
}

export function findExistingAssessmentInCRM(
  row: ParsedSheetClientRow,
  existingAssessments: ClientAssessment[]
): ClientAssessment | null {
  const rowEmail = row.clientEmail.trim().toLowerCase();
  const rowName = row.clientName.trim().toLowerCase().replace(/\s+/g, ' ');
  return (
    existingAssessments.find((a) => {
      const aEmail = (a.clientEmail || '').trim().toLowerCase();
      const aName = a.clientName.trim().toLowerCase().replace(/\s+/g, ' ');
      if (rowEmail && aEmail && aEmail === rowEmail && a.birthDate === row.birthDate) {
        return true;
      }
      return aName === rowName && a.birthDate === row.birthDate && a.birthTime === row.birthTime;
    }) || null
  );
}

export function isRowAlreadyInCRM(row: ParsedSheetClientRow, existingAssessments: ClientAssessment[]): boolean {
  return Boolean(findExistingAssessmentInCRM(row, existingAssessments));
}

export function autoDetectColumnMapping(headers: string[]): SheetColumnMapping {
  const mapping: SheetColumnMapping = {};
  const usedCols = new Set<number>();

  const normalized = headers.map((h) => h.trim().toLowerCase());

  const rules: Array<{ field: SheetMappedField; patterns: RegExp[] }> = [
    { field: 'submissionId', patterns: [/submission\s*id/, /^sub\s*id$/] },
    { field: 'submittedAt', patterns: [/submitted\s*at/, /timestamp/, /submission\s*date/] },
    { field: 'clientName', patterns: [/client\s*full\s*name/, /client\s*name/, /full\s*name/, /^name$/, /your\s*name/, /candidate/] },
    { field: 'clientEmail', patterns: [/email/, /e-mail/, /gmail/] },
    { field: 'clientPhone', patterns: [/whatsapp/, /phone/, /mobile/, /contact\s*num/] },
    { field: 'gender', patterns: [/gender/, /^sex$/] },
    { field: 'birthDate', patterns: [/date\s*of\s*birth/, /^dob$/, /birth\s*date/, /birthday/] },
    { field: 'birthTime', patterns: [/time\s*of\s*birth/, /^tob$/, /birth\s*time/] },
    { field: 'birthPlace', patterns: [/place\s*of\s*birth/, /^pob$/, /birth\s*place/, /birth\s*city/, /^city$/] },
    { field: 'anniversaryDate', patterns: [/anniversary/, /marriage\s*date/] },
    { field: 'paymentStatus', patterns: [/payment\s*status/, /^payment$/] },
    { field: 'paymentRef', patterns: [/payment\s*ref/, /transaction/, /\butr\b/, /upi\s*ref/, /receipt/] },
    { field: 'faceUrl', patterns: [/face/, /portrait/, /selfie/, /headshot/] },
    { field: 'palmFrontUrl', patterns: [/right\s*palm/, /front\s*palm/, /dominant\s*palm/, /^palm(\s*photo|\s*image|\s*scan)?$/] },
    { field: 'palmSecondaryUrl', patterns: [/left\s*palm/, /secondary\s*palm/, /second\s*palm/, /other\s*palm/] },
    { field: 'handwritingUrl', patterns: [/handwriting/, /writing\s*sample/, /hand\s*writing/, /signature/] },
    { field: 'voiceUrl', patterns: [/voice/, /audio/, /speech/, /recording/] },
    { field: 'geniusInsightsUrl', patterns: [/genius/, /chakra/, /bio[\s-]*scan/] },
  ];

  for (const rule of rules) {
    for (const pat of rule.patterns) {
      const idx = normalized.findIndex((h, colIdx) => !usedCols.has(colIdx) && pat.test(h));
      if (idx >= 0) {
        mapping[rule.field] = idx;
        usedCols.add(idx);
        break;
      }
    }
  }

  return mapping;
}

export function parseRowsWithMapping(
  rawRows: string[][],
  mapping: SheetColumnMapping
): ParsedSheetClientRow[] {
  const getCell = (row: string[], field: SheetMappedField): string => {
    const idx = mapping[field];
    if (idx === undefined || idx < 0) return '';
    return String(row[idx] ?? '').trim();
  };

  const results: ParsedSheetClientRow[] = [];

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || row.every((c) => !String(c ?? '').trim())) continue;

    const clientName = getCell(row, 'clientName');
    const clientEmail = getCell(row, 'clientEmail');
    if (!clientName && !clientEmail) continue;

    const birthDate = normalizeBirthDate(getCell(row, 'birthDate'));
    const birthTime = normalizeBirthTime(getCell(row, 'birthTime'));
    const birthPlace = getCell(row, 'birthPlace') || 'Jaipur, India';
    const annRaw = getCell(row, 'anniversaryDate');

    // If a Google Form palm question holds 2 comma-separated URLs and secondary palm is empty, split cleanly
    const palmFrontCell = getCell(row, 'palmFrontUrl');
    const palmSecCell = getCell(row, 'palmSecondaryUrl');
    const palmFrontRefs = extractMediaRefs(palmFrontCell);
    const palmSecRefs = extractMediaRefs(palmSecCell);

    const primaryPalm = palmFrontRefs[0] || '';
    const secondaryPalm = palmSecRefs[0] || palmFrontRefs[1] || '';

    const submissionId = getCell(row, 'submissionId');
    const submittedAt = getCell(row, 'submittedAt');
    const resolvedName = clientName || clientEmail.split('@')[0] || `Sheet Client ${i + 2}`;

    results.push({
      rowNumber: i + 2,
      rowKey: buildSheetRowKey(resolvedName, birthDate, clientEmail, submissionId),
      submissionId,
      submittedAt,
      clientName: resolvedName,
      clientEmail,
      clientPhone: getCell(row, 'clientPhone'),
      gender: normalizeGender(getCell(row, 'gender')),
      birthDate,
      birthTime,
      birthPlace,
      anniversaryDate: annRaw ? normalizeBirthDate(annRaw) : '',
      paymentStatus: normalizePaymentStatus(getCell(row, 'paymentStatus')),
      paymentRef: getCell(row, 'paymentRef'),
      faceUrl: extractMediaRefs(getCell(row, 'faceUrl'))[0] || '',
      palmFrontUrl: primaryPalm,
      palmSecondaryUrl: secondaryPalm,
      handwritingUrl: extractMediaRefs(getCell(row, 'handwritingUrl'))[0] || '',
      voiceUrl: extractMediaRefs(getCell(row, 'voiceUrl'))[0] || '',
      geniusInsightsUrl: extractMediaRefs(getCell(row, 'geniusInsightsUrl'))[0] || '',
      rawValues: row,
    });
  }

  return results;
}

async function downloadFileFromUrlOrDrive(
  url: string,
  accessToken: string,
  fallbackBaseName: string
): Promise<{ blob: Blob; fileName: string; mimeType: string } | null> {
  if (!url) return null;

  if (url.startsWith('data:')) {
    const res = await fetch(url);
    const blob = await res.blob();
    return {
      blob,
      fileName: `${fallbackBaseName}.jpg`,
      mimeType: blob.type || 'image/jpeg',
    };
  }

  const driveId = extractDriveFileId(url);
  if (driveId) {
    if (!accessToken) {
      throw new Error(
        'Connect Google Sheets & Drive to download Google Drive attachments.'
      );
    }
    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveId)}?fields=id,name,mimeType`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!metaRes.ok) {
      throw new Error(
        `Google Drive access denied for file (${metaRes.status}). Make sure you own or have view access to the uploaded Drive files.`
      );
    }
    const meta = (await metaRes.json()) as { name?: string; mimeType?: string };
    const mediaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveId)}?alt=media`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!mediaRes.ok) {
      throw new Error(`Unable to download Drive file "${meta.name || driveId}" (${mediaRes.status}).`);
    }
    const blob = await mediaRes.blob();
    return {
      blob,
      fileName: meta.name || fallbackBaseName,
      mimeType: meta.mimeType || blob.type || 'application/octet-stream',
    };
  }

  // Fast binary proxy for Tally, CDN, S3, and public HTTPS attachments (supports up to 25 MB phone photos)
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const binaryRes = await ApiClient.proxyFetchExternalBlob(url);
      if (binaryRes.blob && binaryRes.blob.size > 0) {
        return {
          blob: binaryRes.blob,
          fileName: binaryRes.fileName || fallbackBaseName,
          mimeType: binaryRes.mimeType || binaryRes.blob.type || 'image/jpeg',
        };
      }
    } catch {
      if (attempt === 1) {
        // Fallback to JSON base64 proxy on final retry
        const proxied = await ApiClient.proxyFetchExternalMedia(url);
        const byteChars = atob(proxied.base64);
        const byteArr = new Uint8Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) {
          byteArr[i] = byteChars.charCodeAt(i);
        }
        const blob = new Blob([byteArr], { type: proxied.mimeType });
        return {
          blob,
          fileName: proxied.fileName || fallbackBaseName,
          mimeType: proxied.mimeType,
        };
      }
    }
  }
  return null;
}

export class GoogleSheetsSyncService {
  public static async ensureSheetsToken(forcePrompt = false): Promise<string> {
    let token = !forcePrompt ? getCachedWorkspaceAccessToken() : null;
    if (!token) {
      const res = await signInWithGoogleWorkspace();
      token = res.accessToken;
    }
    if (!token) {
      throw new Error('Google Sheets & Drive permission is required. Click "Connect Google Sheets & Drive".');
    }
    return token;
  }

  public static async listSpreadsheets(accessToken: string): Promise<SpreadsheetListItem[]> {
    const q = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=30&fields=files(id,name,modifiedTime)`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (res.status === 401 || res.status === 403) {
      throw new Error('REAUTH_REQUIRED');
    }
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(`Unable to list Google Sheets (${res.status}): ${msg}`);
    }
    const json = (await res.json()) as { files?: SpreadsheetListItem[] };
    return json.files || [];
  }

  public static async getSpreadsheetMetadata(
    spreadsheetId: string,
    accessToken: string
  ): Promise<{ title: string; tabs: string[] }> {
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties.title`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (res.status === 401 || res.status === 403) {
      throw new Error('REAUTH_REQUIRED');
    }
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(`Unable to open spreadsheet (${res.status}): ${msg}`);
    }
    const json = (await res.json()) as {
      properties?: { title?: string };
      sheets?: Array<{ properties?: { title?: string } }>;
    };
    const tabs = (json.sheets || [])
      .map((s) => s.properties?.title || '')
      .filter(Boolean);
    return {
      title: json.properties?.title || 'Connected Google Sheet',
      tabs: tabs.length > 0 ? tabs : ['Sheet1'],
    };
  }

  public static async fetchSheetValues(
    spreadsheetId: string,
    tabName: string,
    accessToken: string
  ): Promise<{ headers: string[]; rows: string[][] }> {
    const range = `'${tabName.replace(/'/g, "''")}'!A1:Z500`;
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (res.status === 401 || res.status === 403) {
      throw new Error('REAUTH_REQUIRED');
    }
    if (!res.ok) {
      const msg = await res.text();
      throw new Error(`Failed to fetch sheet rows (${res.status}): ${msg}`);
    }
    const json = (await res.json()) as { values?: string[][] };
    const allValues = json.values || [];
    if (allValues.length === 0) {
      return { headers: [], rows: [] };
    }
    const headers = allValues[0].map((cell) => String(cell ?? '').trim());
    const rows = allValues.slice(1).map((r) => headers.map((_, idx) => String(r[idx] ?? '').trim()));
    return { headers, rows };
  }

  public static async importClientRowIntoCRM(
    row: ParsedSheetClientRow,
    actor: TeamMember,
    accessToken = '',
    options?: {
      autoOnboard?: boolean;
      autoCompileReport?: boolean;
      onProgress?: (statusText: string) => void;
    }
  ): Promise<{ assessmentId: string; clientName: string; mediaCount: number; reportReady: boolean }> {
    const report = (msg: string) => {
      if (options?.onProgress) options.onProgress(msg);
    };

    // 1. Auto-detect Place of Birth lat/lng/timezone
    report(`Resolving Place of Birth for ${row.clientName}...`);
    let resolvedPlace = {
      birthPlace: row.birthPlace || 'Jaipur, India',
      latitude: 26.9124,
      longitude: 75.7873,
      timezoneOffset: 5.5,
    };
    try {
      const geo = await ApiClient.resolveBirthPlace(resolvedPlace.birthPlace, row.birthDate);
      if (geo.primary) {
        resolvedPlace = {
          birthPlace: geo.primary.placeLabel,
          latitude: geo.primary.latitude,
          longitude: geo.primary.longitude,
          timezoneOffset: geo.primary.timezoneOffset,
        };
      }
    } catch {
      // Fallback to default coordinates if offline geocoding fails
    }

    // 2. Deterministic Astrology & Numerology
    report(`Computing horoscope & numerology for ${row.clientName}...`);
    const astrologyData = await ApiClient.calculateAstrology({
      birthDate: row.birthDate,
      birthTime: row.birthTime,
      latitude: resolvedPlace.latitude,
      longitude: resolvedPlace.longitude,
      timezoneOffset: resolvedPlace.timezoneOffset,
    });

    // 3. Download & compress all Sheet / Tally / Drive Images in parallel
    const mediaAttachments: Omit<AssessmentMediaRecord, 'uploadedAt'>[] = [];
    const imagePayload: Partial<
      Record<'face' | 'palm' | 'handwriting', { imageBase64: string; mimeType: string }>
    > = {};

    const fetchAndCompressImageSlot = async (
      url: string,
      mediaId: 'face' | 'palm_front' | 'palm_secondary' | 'handwriting',
      label: string
    ) => {
      if (!url) return null;
      report(`Downloading ${label} for ${row.clientName}...`);
      try {
        const downloaded = await downloadFileFromUrlOrDrive(url, accessToken, mediaId);
        if (!downloaded || downloaded.blob.size === 0) return null;
        const looksLikeImage =
          downloaded.mimeType.startsWith('image/') ||
          downloaded.mimeType === 'application/octet-stream' ||
          /\.(jpe?g|png|webp|gif|heic)$/i.test(downloaded.fileName) ||
          /\.(jpe?g|png|webp|gif|heic)(\?|$)/i.test(url);
        if (!looksLikeImage) return null;
        const fileObj = new File([downloaded.blob], downloaded.fileName || `${mediaId}.jpg`, {
          type: downloaded.mimeType.startsWith('image/') ? downloaded.mimeType : 'image/jpeg',
        });
        const compressed = await compressImageFile(fileObj, 920, 0.78);
        mediaAttachments.push({
          mediaId,
          fileName: compressed.fileName,
          mimeType: compressed.mimeType,
          dataUrl: compressed.dataUrl,
        });
        return compressed;
      } catch (err) {
        console.warn(`[SheetSync] Skipped ${label} for ${row.clientName}:`, err);
        return null;
      }
    };

    const [faceComp, palmFrontComp, palmSecComp, hwComp] = await Promise.all([
      fetchAndCompressImageSlot(row.faceUrl, 'face', 'Face Photo'),
      fetchAndCompressImageSlot(row.palmFrontUrl, 'palm_front', 'Right Palm'),
      fetchAndCompressImageSlot(row.palmSecondaryUrl, 'palm_secondary', 'Left Palm'),
      fetchAndCompressImageSlot(row.handwritingUrl, 'handwriting', 'Handwriting'),
    ]);

    if (faceComp) imagePayload.face = { imageBase64: faceComp.base64, mimeType: faceComp.mimeType };
    const chosenPalm = palmFrontComp || palmSecComp;
    if (chosenPalm) imagePayload.palm = { imageBase64: chosenPalm.base64, mimeType: chosenPalm.mimeType };
    if (hwComp) imagePayload.handwriting = { imageBase64: hwComp.base64, mimeType: hwComp.mimeType };

    // 4. Batch Image Inspection for M6-M8
    let batchImageResults: Record<
      string,
      { structuredDraft?: Record<string, unknown>; practitionerNote?: string; error?: string }
    > = {};
    if (Object.keys(imagePayload).length > 0) {
      report(`Inspecting uploaded photos for ${row.clientName}...`);
      try {
        batchImageResults = await ApiClient.extractBatchSkillDrafts(imagePayload);
      } catch {
        // Non-fatal fallback to baseline drafts
      }
    }

    // 5. Voice Acoustics (M9)
    let voiceData: VoiceAcousticData = {
      durationSeconds: 0,
      pitchHzMean: 185,
      pitchHzStd: 18.5,
      pitchHzMin: 145,
      pitchHzMax: 230,
      energyRms: 0.045,
      pauseRatio: 0.28,
      onsetRatePerSec: 3.1,
      spectralCentroidHz: 1420,
      vocalProfileLabel: 'Pending audio sample verification',
      primaryTemperamentSignal: astrologyData.primaryTemperamentSignal,
    };
    let voiceNote = 'Imported from Google Sheet; no voice recording link found.';
    if (row.voiceUrl) {
      report(`Analyzing Voice recording for ${row.clientName}...`);
      try {
        const dlVoice = await downloadFileFromUrlOrDrive(row.voiceUrl, accessToken, 'voice-sample.wav');
        if (dlVoice) {
          voiceData = await AudioAnalyzer.analyzeAudioBlob(dlVoice.blob);
          voiceNote = `Extracted from Drive audio "${dlVoice.fileName}" (${voiceData.durationSeconds}s, ${voiceData.pitchHzMean} Hz).`;
        }
      } catch {
        voiceNote = `Voice link referenced (${row.voiceUrl}); manual audio upload optional in Workbench.`;
      }
    }

    // 6. Genius Insights / Chakra Scan
    let chakraDraft: ChakraData = {
      provided: false,
      notes: 'Awaiting Genius Insights Chakra scan report (Section 10 placeholder).',
    };
    if (row.geniusInsightsUrl) {
      report(`Parsing Genius Insights scan for ${row.clientName}...`);
      try {
        const dlGenius = await downloadFileFromUrlOrDrive(
          row.geniusInsightsUrl,
          accessToken,
          'genius-insights'
        );
        if (dlGenius) {
          const isImg =
            dlGenius.mimeType.startsWith('image/') ||
            /\.(jpe?g|png|webp)$/i.test(dlGenius.fileName);
          if (isImg) {
            const fileObj = new File([dlGenius.blob], dlGenius.fileName, { type: dlGenius.mimeType });
            const compressed = await compressImageFile(fileObj, 960, 0.8);
            mediaAttachments.push({
              mediaId: 'genius_insights',
              fileName: compressed.fileName,
              mimeType: compressed.mimeType,
              dataUrl: compressed.dataUrl,
            });
            chakraDraft = await ApiClient.parseGeniusInsightsReport({
              fileName: compressed.fileName,
              imageBase64: compressed.base64,
              mimeType: compressed.mimeType,
            });
          } else {
            const textContent = await dlGenius.blob.text();
            chakraDraft = await ApiClient.parseGeniusInsightsReport({
              fileName: dlGenius.fileName,
              textContent: textContent.slice(0, 45000),
            });
          }
          voiceData.geniusInsightsFileName = dlGenius.fileName;
        }
      } catch {
        chakraDraft = {
          provided: false,
          notes: `Genius Insights link imported from sheet; review in Workbench.`,
        };
      }
    }

    const defaultBird: BirdType = astrologyData.primaryTemperamentSignal;

    const faceDraft: FaceReadingData =
      (batchImageResults.face?.structuredDraft as unknown as FaceReadingData) || {
        upperZone: 'balanced_smooth',
        middleZone: 'harmonious_bridge',
        lowerZone: 'rounded_empathetic',
        eyeExpression: 'calm_receptive',
        foreheadClarity: 'clear_open',
        primaryTemperamentSignal: defaultBird,
      };

    const palmDraft: PalmReadingData =
      (batchImageResults.palm?.structuredDraft as unknown as PalmReadingData) || {
        handElement: 'Water',
        heartLine: 'deep_curved_warm',
        headLine: 'long_sloping_creative',
        lifeLine: 'wide_sweeping_vital',
        fateLine: 'subtle_self_directed',
        dominantMount: 'Luna',
        primaryTemperamentSignal: defaultBird,
      };

    const hwDraft: HandwritingData =
      (batchImageResults.handwriting?.structuredDraft as unknown as HandwritingData) || {
        topMargin: 'balanced',
        penPressure: 'light',
        baselineAngle: 'level',
        letterSize: 'medium',
        lineSpacing: 'balanced',
        wordSpacing: 'balanced',
        slantAngle: 'right_inclined',
        graphologyTraits: ['Empathetic responsiveness', 'Calm relational poise'],
        primaryTemperamentSignal: defaultBird,
      };

    const drafts: SkillVerificationRecord[] = [
      {
        skillId: 'face',
        status: 'draft',
        structuredData: faceDraft as unknown as Record<string, unknown>,
        verifiedNotes: batchImageResults.face?.practitionerNote
          ? `[Sheet Draft] ${batchImageResults.face.practitionerNote}`
          : 'Imported from Google Sheet; awaiting IT verification.',
        confirmedByUid: '',
        confirmedByName: '',
      },
      {
        skillId: 'palm',
        status: 'draft',
        structuredData: palmDraft as unknown as Record<string, unknown>,
        verifiedNotes: batchImageResults.palm?.practitionerNote
          ? `[Sheet Draft] ${batchImageResults.palm.practitionerNote}`
          : 'Imported from Google Sheet; awaiting IT verification.',
        confirmedByUid: '',
        confirmedByName: '',
      },
      {
        skillId: 'handwriting',
        status: 'draft',
        structuredData: hwDraft as unknown as Record<string, unknown>,
        verifiedNotes: batchImageResults.handwriting?.practitionerNote
          ? `[Sheet Draft] ${batchImageResults.handwriting.practitionerNote}`
          : 'Imported from Google Sheet; awaiting IT verification.',
        confirmedByUid: '',
        confirmedByName: '',
      },
      {
        skillId: 'astrology',
        status: 'draft',
        structuredData: astrologyData as unknown as Record<string, unknown>,
        verifiedNotes: `Computed M2–M5 chart: Sun ${astrologyData.sunSign}, Moon ${astrologyData.moonSign}, Ascendant ${astrologyData.ascendantSign} (${astrologyData.nakshatra}).`,
        confirmedByUid: '',
        confirmedByName: '',
      },
      {
        skillId: 'voice',
        status: 'draft',
        structuredData: voiceData as unknown as Record<string, unknown>,
        verifiedNotes: voiceNote,
        confirmedByUid: '',
        confirmedByName: '',
      },
      {
        skillId: 'chakra',
        status: 'draft',
        structuredData: chakraDraft as unknown as Record<string, unknown>,
        verifiedNotes: chakraDraft.notes,
        confirmedByUid: '',
        confirmedByName: '',
      },
    ];

    report(`Saving ${row.clientName} details & ${mediaAttachments.length} images to CRM...`);
    const created = await AssessmentRepository.submitClientSelfIntake(
      {
        clientName: row.clientName,
        clientEmail: row.clientEmail,
        clientPhone: row.clientPhone,
        gender: row.gender,
        birthDate: row.birthDate,
        anniversaryDate: row.anniversaryDate,
        birthTime: row.birthTime,
        birthPlace: resolvedPlace.birthPlace,
        latitude: resolvedPlace.latitude,
        longitude: resolvedPlace.longitude,
        timezoneOffset: resolvedPlace.timezoneOffset,
      },
      drafts,
      actor,
      { mediaAttachments }
    );

    const shouldAutoCompile = options?.autoCompileReport !== false;
    const shouldAutoOnboard = Boolean(options?.autoOnboard) || shouldAutoCompile;

    if (shouldAutoOnboard || row.paymentStatus === 'verified' || row.paymentStatus === 'paid' || row.paymentRef) {
      const assignedCode = `APW-EKS-${new Date().getFullYear()}-${created.id.slice(-5).toUpperCase()}`;
      await AssessmentRepository.verifyOnboardingAndPayment(
        created.id,
        {
          clientCode: shouldAutoOnboard ? assignedCode : 'PENDING',
          paymentStatus:
            row.paymentStatus === 'verified'
              ? 'verified'
              : row.paymentStatus === 'paid'
                ? 'paid'
                : shouldAutoOnboard
                  ? 'verified'
                  : 'pending',
          paymentRef: row.paymentRef || (shouldAutoOnboard ? 'Sheet Auto-Sync' : ''),
          onboardingVerified: shouldAutoOnboard,
          assignedCounsellorUid: actor.uid,
          clientEmail: row.clientEmail,
          clientPhone: row.clientPhone,
          anniversaryDate: row.anniversaryDate,
        },
        actor
      );
    }

    let reportReady = false;
    if (shouldAutoCompile) {
      try {
        report(`Scoring all skill models & building EKASA SEED report for ${row.clientName}...`);
        const mandatoryCoreSkills: SkillVerificationRecord[] = drafts.slice(0, 5).map((d) => ({
          ...d,
          status: 'confirmed',
          confirmedByUid: actor.uid,
          confirmedByName: actor.displayName,
        }));

        for (let idx = 0; idx < mandatoryCoreSkills.length; idx++) {
          await AssessmentRepository.saveSkillVerification(
            created.id,
            mandatoryCoreSkills[idx],
            idx + 1,
            actor
          );
        }

        const compiled = await ApiClient.compileLockedCore({
          face: faceDraft,
          palm: palmDraft,
          handwriting: hwDraft,
          astrology: astrologyData,
          voice: voiceData,
          chakra: chakraDraft,
        });

        const phrasing = await ApiClient.phraseLockedReport({
          clientName: row.clientName,
          gender: row.gender,
          coreData: compiled.coreData,
        });

        await AssessmentRepository.saveLockedReport(
          created.id,
          {
            reportId: 'current',
            status: 'core_locked',
            integrityHash: compiled.integrityHash,
            coreData: compiled.coreData,
            phrasing,
            lockedByUid: actor.uid,
            lockedByName: actor.displayName,
          },
          false,
          actor
        );
        await AssessmentRepository.finalizeReport(created.id, phrasing, actor);
        reportReady = true;
      } catch (err) {
        console.warn(`[SheetSync] Auto-report build deferred for ${row.clientName}:`, err);
      }
    }

    return {
      assessmentId: created.id,
      clientName: created.clientName,
      mediaCount: mediaAttachments.length,
      reportReady,
    };
  }

  public static async updateExistingClientFromSheetRow(
    existing: ClientAssessment,
    row: ParsedSheetClientRow,
    actor: TeamMember,
    accessToken = '',
    options?: {
      onProgress?: (statusText: string) => void;
    }
  ): Promise<{ updatedFields: number; mediaAdded: number }> {
    const report = (msg: string) => {
      if (options?.onProgress) options.onProgress(msg);
    };

    report(`Checking updates & photos for ${existing.clientName}...`);
    const nextPaymentStatus: PaymentStatus =
      existing.paymentStatus === 'verified'
        ? 'verified'
        : row.paymentStatus === 'verified'
          ? 'verified'
          : row.paymentStatus === 'paid'
            ? 'paid'
            : existing.paymentStatus || 'pending';

    const nextPaymentRef = row.paymentRef || existing.paymentRef || '';
    const nextPhone = row.clientPhone || existing.clientPhone || '';
    const nextEmail = row.clientEmail || existing.clientEmail || '';
    const nextAnniversary = row.anniversaryDate || existing.anniversaryDate || '';
    const nextClientCode =
      existing.clientCode && existing.clientCode !== 'PENDING'
        ? existing.clientCode
        : `APW-EKS-${new Date().getFullYear()}-${existing.id.slice(-5).toUpperCase()}`;

    await AssessmentRepository.verifyOnboardingAndPayment(
      existing.id,
      {
        clientName: row.clientName || existing.clientName,
        clientCode: nextClientCode,
        paymentStatus: nextPaymentStatus,
        paymentRef: nextPaymentRef,
        onboardingVerified: Boolean(existing.onboardingVerified),
        assignedCounsellorUid: existing.assignedCounsellorUid || actor.uid,
        clientPhone: nextPhone,
        clientEmail: nextEmail,
        anniversaryDate: nextAnniversary,
      },
      actor
    );

    const existingMedia = await AssessmentRepository.getAssessmentMedia(existing.id);
    const slotPairs: Array<{
      url: string;
      mediaId: 'face' | 'palm_front' | 'palm_secondary' | 'handwriting' | 'genius_insights';
      label: string;
    }> = [
      { url: row.faceUrl, mediaId: 'face', label: 'Face Photo' },
      { url: row.palmFrontUrl, mediaId: 'palm_front', label: 'Right Palm' },
      { url: row.palmSecondaryUrl, mediaId: 'palm_secondary', label: 'Left Palm' },
      { url: row.handwritingUrl, mediaId: 'handwriting', label: 'Handwriting' },
      { url: row.geniusInsightsUrl, mediaId: 'genius_insights', label: 'Genius Insights' },
    ];

    let mediaAdded = 0;
    const missingSlots = slotPairs.filter((slot) => Boolean(slot.url) && !existingMedia[slot.mediaId]);

    await Promise.all(
      missingSlots.map(async (slot) => {
        report(`Downloading ${slot.label} for ${existing.clientName}...`);
        try {
          const downloaded = await downloadFileFromUrlOrDrive(slot.url, accessToken, slot.mediaId);
          if (!downloaded || downloaded.blob.size === 0) return;
          const looksLikeImage =
            downloaded.mimeType.startsWith('image/') ||
            downloaded.mimeType === 'application/octet-stream' ||
            /\.(jpe?g|png|webp|gif|heic)$/i.test(downloaded.fileName) ||
            /\.(jpe?g|png|webp|gif|heic)(\?|$)/i.test(slot.url);
          if (!looksLikeImage) return;
          const fileObj = new File([downloaded.blob], downloaded.fileName || `${slot.mediaId}.jpg`, {
            type: downloaded.mimeType.startsWith('image/') ? downloaded.mimeType : 'image/jpeg',
          });
          const compressed = await compressImageFile(fileObj, 920, 0.78);
          await AssessmentRepository.saveAssessmentMediaItem(existing.id, {
            mediaId: slot.mediaId,
            fileName: compressed.fileName,
            mimeType: compressed.mimeType,
            dataUrl: compressed.dataUrl,
          });
          mediaAdded += 1;
        } catch (err) {
          console.warn(`[SheetSync] Could not backfill ${slot.label} for ${existing.clientName}:`, err);
        }
      })
    );

    return { updatedFields: 1, mediaAdded };
  }
}

import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';

// ---------------------------------------------------------------------------
// Strict Calendar Date & 24-Hour Time Validation
// ---------------------------------------------------------------------------
export function isValidIsoCalendarDate(dateStr: string): boolean {
  if (typeof dateStr !== 'string') return false;
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1800 || year > 2150) return false;
  if (month < 1 || month > 12) return false;
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day >= 1 && day <= maxDay;
}

export function isValidTime24(timeStr: string): boolean {
  if (typeof timeStr !== 'string') return false;
  const match = timeStr.trim().match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return false;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] !== undefined ? Number(match[3]) : 0;
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59 && second >= 0 && second <= 59;
}

// ---------------------------------------------------------------------------
// Private / Loopback / Link-Local IP Detection (IPv4 & IPv6)
// ---------------------------------------------------------------------------
export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1 or ::ffff:169.254.169.254
  const v4Mapped = clean.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4Mapped) {
    return isPrivateOrReservedIp(v4Mapped[1]);
  }

  // Handle hex IPv4-mapped IPv6 like ::ffff:7f00:1 or ::ffff:a9fe:a9fe
  const v4MappedHex = clean.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (v4MappedHex) {
    const hi = parseInt(v4MappedHex[1], 16);
    const lo = parseInt(v4MappedHex[2], 16);
    const reconstructed = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
    return isPrivateOrReservedIp(reconstructed);
  }

  const family = net.isIP(clean);
  if (family === 4) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  if (family === 6) {
    if (clean === '::' || clean === '::1') return true;
    // fc00::/7 Unique Local, fe80::/10 Link-Local, ff00::/8 Multicast
    if (
      clean.startsWith('fc') ||
      clean.startsWith('fd') ||
      clean.startsWith('fe8') ||
      clean.startsWith('fe9') ||
      clean.startsWith('fea') ||
      clean.startsWith('feb') ||
      clean.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }

  return true;
}

export function validatePublicUrlSyntax(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http and https URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not permitted.');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    throw new Error('Private or internal network addresses are not permitted.');
  }
  if (net.isIP(host) && isPrivateOrReservedIp(host)) {
    throw new Error('Private or internal IP addresses are not permitted.');
  }
  return parsed;
}

export async function assertHostnameResolvesPublic(hostname: string): Promise<void> {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Private or internal IP addresses are not permitted.');
    }
    return;
  }
  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error('Unable to resolve destination hostname.');
  }
  if (!records || records.length === 0) {
    throw new Error('Destination hostname did not resolve to an address.');
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Destination resolves to a private or internal network address.');
    }
  }
}

export async function safeFetchPublicResource(
  rawUrl: string,
  options?: {
    maxRedirects?: number;
    maxBytes?: number;
    timeoutMs?: number;
    headers?: Record<string, string>;
  }
): Promise<{
  finalUrl: string;
  status: number;
  headers: Headers;
  buffer: Buffer;
}> {
  const maxRedirects = options?.maxRedirects ?? 4;
  const maxBytes = options?.maxBytes ?? 8 * 1024 * 1024;
  const timeoutMs = options?.timeoutMs ?? 12000;

  let currentUrl = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const parsed = validatePublicUrlSyntax(currentUrl);
    await assertHostnameResolvesPublic(parsed.hostname);

    const res = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'EKASA-Global-App/2.0',
        ...(options?.headers || {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        throw new Error(`Upstream returned redirect (${res.status}) without Location header.`);
      }
      if (hop === maxRedirects) {
        throw new Error('Too many redirects while fetching external resource.');
      }
      currentUrl = new URL(location, parsed.toString()).toString();
      continue;
    }

    const declaredLength = Number(res.headers.get('content-length') || 0);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      throw new Error(`External file exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB safety limit.`);
    }

    const reader = res.body?.getReader();
    if (!reader) {
      const ab = await res.arrayBuffer();
      if (ab.byteLength > maxBytes) {
        throw new Error(`External file exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB safety limit.`);
      }
      return {
        finalUrl: parsed.toString(),
        status: res.status,
        headers: res.headers,
        buffer: Buffer.from(ab),
      };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => undefined);
          throw new Error(`External file exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB safety limit.`);
        }
        chunks.push(value);
      }
    }

    return {
      finalUrl: parsed.toString(),
      status: res.status,
      headers: res.headers,
      buffer: Buffer.concat(chunks),
    };
  }

  throw new Error('Too many redirects while fetching external resource.');
}

// ---------------------------------------------------------------------------
// Strict Binary Media MIME Allowlist (Blocks HTML / SVG / JS Reflection)
// ---------------------------------------------------------------------------
const ALLOWED_MEDIA_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/webm',
  'audio/mp4',
  'audio/aac',
  'audio/flac',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
]);

export function sanitizeProxyMediaMimeType(rawContentType: string, buffer?: Buffer): string | null {
  let mime = (rawContentType || '').split(';')[0].trim().toLowerCase();

  // Sniff magic bytes when upstream sends generic octet-stream
  if ((!mime || mime === 'application/octet-stream') && buffer && buffer.length >= 4) {
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      mime = 'image/jpeg';
    } else if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      mime = 'image/png';
    } else if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      mime = 'image/webp';
    } else if (buffer.subarray(0, 4).toString('ascii') === '%PDF') {
      mime = 'application/pdf';
    }
  }

  if (mime === 'image/jpg') mime = 'image/jpeg';
  if (!ALLOWED_MEDIA_MIME_TYPES.has(mime)) {
    return null;
  }
  return mime;
}

// ---------------------------------------------------------------------------
// Native Firebase ID Token Verification (RS256 against Google Public Certs)
// ---------------------------------------------------------------------------
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedProjectId: string | null = null;
function getFirebaseProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  if (process.env.FIREBASE_PROJECT_ID) {
    cachedProjectId = process.env.FIREBASE_PROJECT_ID.trim();
    return cachedProjectId;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed.projectId) {
      cachedProjectId = parsed.projectId.trim();
      return cachedProjectId;
    }
  } catch {
    // Fallback below
  }
  return '';
}

let certCache: { certs: Record<string, string>; expiresAtMs: number } | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (certCache && Date.now() < certCache.expiresAtMs) {
    return certCache.certs;
  }
  const res = await fetch(FIREBASE_CERTS_URL, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) {
    throw new Error('Unable to load Firebase signing certificates.');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.max(60, Math.min(21600, Number(maxAgeMatch[1]))) : 3600;
  certCache = { certs, expiresAtMs: Date.now() + ttlSec * 1000 };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const buf = Buffer.from(padded, 'base64');
  return JSON.parse(buf.toString('utf8')) as T;
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseUser> {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase project configuration is missing on server.');
  }
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed authentication token.');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token signature algorithm.');
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    // Refresh once on key rotation
    certCache = null;
    const freshCerts = await getFirebasePublicCerts();
    if (!freshCerts[header.kid]) {
      throw new Error('Unknown token signing key.');
    }
    return verifyWithCert(headerB64, payloadB64, sigB64, freshCerts[header.kid], projectId);
  }
  return verifyWithCert(headerB64, payloadB64, sigB64, certPem, projectId);
}

function verifyWithCert(
  headerB64: string,
  payloadB64: string,
  sigB64: string,
  certPem: string,
  projectId: string
): VerifiedFirebaseUser {
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const sigBuf = Buffer.from(sigB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const valid = verifier.verify(certPem, sigBuf);
  if (!valid) {
    throw new Error('Invalid authentication token signature.');
  }

  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadB64);

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) {
    throw new Error('Authentication token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Authentication token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Authentication token subject missing.');
  }
  if (!payload.exp || payload.exp <= nowSec - 30) {
    throw new Error('Authentication token has expired.');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Authentication token issued-at timestamp is invalid.');
  }
  if (payload.email_verified !== true) {
    throw new Error('Verified Google account email is required.');
  }

  return {
    uid: payload.sub,
    email: String(payload.email || ''),
    emailVerified: true,
  };
}

export async function requireFirebaseAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    res.status(401).json({ error: 'Authentication required. Please sign in to EKASA Global.' });
    return;
  }
  try {
    const verified = await verifyFirebaseIdToken(match[1]);
    (req as Request & { authUser?: VerifiedFirebaseUser }).authUser = verified;
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Invalid or expired authentication session.',
    });
  }
}

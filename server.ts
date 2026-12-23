import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import nodemailer from 'nodemailer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AstrologyEngine } from './server/engine/AstrologyEngine.ts';
import { FourBirdSynthesisEngine, type SynthesisInputs } from './server/engine/FourBirdSynthesisEngine.ts';
import { DeterministicReportComposer } from './server/engine/DeterministicReportComposer.ts';
import { GeoResolverService } from './server/services/GeoResolverService.ts';
import { GeniusInsightsParser } from './server/services/GeniusInsightsParser.ts';
import {
  EKASA_SKILL_DEFINITIONS,
  deleteRuntimeCustomSkill,
  updateRuntimeSkillDefinition,
} from './server/skills/skillDefinitions.ts';
import type { LockedCoreData, SkillId } from './src/types/ekasa.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function createSmtpTransporter() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const from = process.env.SMTP_FROM?.trim() || user;
  if (!host || !user || !pass) return null;
  return {
    from,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    }),
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'EKASA Global Advisory Engine — Arch Point Wellness Pvt. Ltd.',
      version: '2.1.0',
      sharedAppUrl: (process.env.SHARED_APP_URL || '').trim(),
      appUrl: (process.env.APP_URL || '').trim(),
    });
  });

  app.get('/api/skills/definitions', (_req: Request, res: Response) => {
    res.json({ definitions: EKASA_SKILL_DEFINITIONS });
  });

  app.post('/api/skills/override', (req: Request, res: Response) => {
    try {
      const {
        skillId,
        version,
        title,
        methodology,
        sourceFramework,
        markdownRulebook,
        mandatoryChecks,
        outputContract,
        isCustom,
        weight,
        reportSectionTitle,
        customFields,
      } = req.body ?? {};
      if (typeof skillId !== 'string' || !/^[a-z0-9_\-]{2,48}$/.test(skillId.trim())) {
        res.status(400).json({ error: 'Valid skillId (2-48 lowercase letters, numbers, underscores, or hyphens) required.' });
        return;
      }
      const cleanId = skillId.trim() as SkillId;
      const updated = updateRuntimeSkillDefinition(cleanId, {
        ...(typeof version === 'string' && version.trim() ? { version: version.trim().slice(0, 32) } : {}),
        ...(typeof title === 'string' && title.trim() ? { title: title.trim().slice(0, 120) } : {}),
        ...(typeof methodology === 'string' && methodology.trim() ? { methodology: methodology.trim().slice(0, 200) } : {}),
        ...(typeof sourceFramework === 'string' && sourceFramework.trim() ? { sourceFramework: sourceFramework.trim().slice(0, 160) } : {}),
        ...(typeof markdownRulebook === 'string' && markdownRulebook.trim()
          ? { markdownRulebook: markdownRulebook.trim().slice(0, 25000) }
          : {}),
        ...(Array.isArray(mandatoryChecks) && mandatoryChecks.length > 0
          ? { mandatoryChecks: mandatoryChecks.map((x) => String(x)).slice(0, 25) }
          : {}),
        ...(Array.isArray(outputContract) && outputContract.length > 0
          ? { outputContract: outputContract.map((x) => String(x)).slice(0, 30) }
          : {}),
        ...(typeof isCustom === 'boolean' ? { isCustom } : {}),
        ...(typeof weight === 'number' && !Number.isNaN(weight)
          ? { weight: Math.max(5, Math.min(30, Math.round(weight))) }
          : {}),
        ...(typeof reportSectionTitle === 'string' && reportSectionTitle.trim()
          ? { reportSectionTitle: reportSectionTitle.trim().slice(0, 120) }
          : {}),
        ...(Array.isArray(customFields)
          ? { customFields: customFields.slice(0, 12) }
          : {}),
      });
      res.json({ definition: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update runtime skill.' });
    }
  });

  app.delete('/api/skills/custom/:skillId', (req: Request, res: Response) => {
    const skillId = String(req.params.skillId || '').trim();
    const deleted = deleteRuntimeCustomSkill(skillId);
    if (!deleted) {
      res.status(400).json({ error: 'Only custom add-on skills can be removed.' });
      return;
    }
    res.json({ ok: true, skillId });
  });

  app.get('/api/geo/resolve', async (req: Request, res: Response) => {
    try {
      const place = String(req.query.place || '').trim();
      const birthDate = typeof req.query.date === 'string' ? req.query.date : undefined;
      if (!place || place.length < 2) {
        res.status(400).json({ error: 'Place name query (at least 2 chars) is required.' });
        return;
      }
      const matches = await GeoResolverService.resolvePlace(place, birthDate);
      res.json({ matches, primary: matches[0] || null });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to resolve location.' });
    }
  });

  app.get('/api/geo/reverse', async (req: Request, res: Response) => {
    try {
      const lat = Number(req.query.lat);
      const lon = Number(req.query.lon);
      const birthDate = typeof req.query.date === 'string' ? req.query.date : undefined;
      if (Number.isNaN(lat) || Number.isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        res.status(400).json({ error: 'Valid lat/lon coordinates required.' });
        return;
      }
      const resolved = await GeoResolverService.reverseCoordinates(lat, lon, birthDate);
      res.json({ resolved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Reverse location lookup failed.' });
    }
  });

  app.get('/api/geo/google-enrich', async (req: Request, res: Response) => {
    try {
      const lat = Number(req.query.lat);
      const lon = Number(req.query.lon);
      const birthDate = typeof req.query.date === 'string' ? req.query.date : undefined;
      if (Number.isNaN(lat) || Number.isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        res.status(400).json({ error: 'Valid lat/lon coordinates required.' });
        return;
      }
      const enriched = await GeoResolverService.enrichCoordinatesWithGoogleMaps(lat, lon, birthDate);
      res.json({ enriched });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Coordinate enrichment failed.' });
    }
  });

  app.post('/api/skills/parse-genius-insights', async (req: Request, res: Response) => {
    try {
      const { fileName, textContent, imageBase64, mimeType } = req.body ?? {};
      if (typeof fileName !== 'string' || !fileName.trim()) {
        res.status(400).json({ error: 'fileName is required.' });
        return;
      }
      const chakra = await GeniusInsightsParser.parseReport({
        fileName: fileName.trim(),
        textContent: typeof textContent === 'string' ? textContent : undefined,
        imageBase64: typeof imageBase64 === 'string' ? imageBase64 : undefined,
        mimeType: typeof mimeType === 'string' ? mimeType : undefined,
      });
      res.json({ chakra });
    } catch (err) {
      res.status(422).json({ error: err instanceof Error ? err.message : 'Genius Insights parse failed.' });
    }
  });

  app.post('/api/engine/astrology', (req: Request, res: Response) => {
    try {
      const { birthDate, birthTime, latitude, longitude, timezoneOffset } = req.body ?? {};
      if (
        typeof birthDate !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) ||
        typeof birthTime !== 'string' ||
        !/^\d{2}:\d{2}(:\d{2})?$/.test(birthTime) ||
        typeof latitude !== 'number' ||
        latitude < -90 ||
        latitude > 90 ||
        typeof longitude !== 'number' ||
        longitude < -180 ||
        longitude > 180 ||
        typeof timezoneOffset !== 'number' ||
        timezoneOffset < -12 ||
        timezoneOffset > 14
      ) {
        res.status(400).json({ error: 'Invalid birth coordinates or date/time format.' });
        return;
      }

      const astrology = AstrologyEngine.calculateChart({
        birthDate,
        birthTime: birthTime.slice(0, 5),
        latitude,
        longitude,
        timezoneOffset,
      });

      res.json({ astrology });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Astrology calculation failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/engine/compile-core', (req: Request, res: Response) => {
    try {
      const inputs = req.body?.inputs as SynthesisInputs | undefined;
      if (
        !inputs ||
        !inputs.face ||
        !inputs.palm ||
        !inputs.handwriting ||
        !inputs.astrology ||
        !inputs.chakra
      ) {
        res.status(400).json({
          error: 'All 4 core skills (Face, Palm, Handwriting, Horoscope) plus Chakra status payload are required before compiling the locked report.',
        });
        return;
      }

      const result = FourBirdSynthesisEngine.compileLockedCore(inputs);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Core synthesis failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/engine/preview-synthesis', (req: Request, res: Response) => {
    try {
      const rawInputs = req.body?.inputs as Partial<SynthesisInputs> | undefined;
      if (!rawInputs || !rawInputs.face || !rawInputs.palm || !rawInputs.handwriting) {
        res.status(400).json({ error: 'Skill inputs are required for live synthesis preview.' });
        return;
      }
      const fallbackAstrology = rawInputs.astrology ?? {
        sunSign: 'Taurus',
        moonSign: 'Cancer',
        ascendantSign: 'Libra',
        nakshatra: 'Pending Ephemeris',
        nakshatraPada: 1,
        planetaryPositions: [],
        dashaTimeline: [],
        numerology: {
          birthNumber: 1,
          lifePathNumber: 1,
          strengths: [],
          challenges: [],
          luckyNumbers: [1],
          luckyAlphabets: ['A'],
          luckyColors: ['Gold'],
          luckyDays: ['Sunday'],
          coreArchetype: 'Pending Birth Chart',
        },
        primaryTemperamentSignal: 'Dove' as const,
      };
      const result = FourBirdSynthesisEngine.compileLockedCore({
        face: rawInputs.face,
        palm: rawInputs.palm,
        handwriting: rawInputs.handwriting,
        astrology: fallbackAstrology,
        ...(rawInputs.voice ? { voice: rawInputs.voice } : {}),
        chakra: rawInputs.chakra ?? { provided: false, notes: '' },
        personality: rawInputs.personality,
        weights: rawInputs.weights,
        customSkills: rawInputs.customSkills,
      });
      res.json({ coreData: result.coreData, astrologyPending: !rawInputs.astrology });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Live preview calculation failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/engine/phrase-report', (req: Request, res: Response) => {
    try {
      const { clientName, gender, coreData } = req.body ?? {};
      if (
        typeof clientName !== 'string' ||
        !clientName.trim() ||
        !['female', 'male', 'other'].includes(gender) ||
        !coreData ||
        typeof coreData !== 'object'
      ) {
        res.status(400).json({ error: 'Invalid locked core payload for deterministic report composition.' });
        return;
      }

      const phrasing = DeterministicReportComposer.composeReportSections({
        clientName: clientName.trim(),
        gender,
        coreData: coreData as LockedCoreData,
      });

      res.json({ phrasing });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Report composition failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/skills/assist-image', (req: Request, res: Response) => {
    try {
      const { skillId, imageBase64, mimeType } = req.body ?? {};
      if (
        !['face', 'palm', 'handwriting'].includes(skillId) ||
        typeof imageBase64 !== 'string' ||
        imageBase64.length < 32 ||
        typeof mimeType !== 'string' ||
        !['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)
      ) {
        res.status(400).json({ error: 'Valid skillId (face, palm, handwriting) and image payload required.' });
        return;
      }

      const draft = DeterministicReportComposer.buildDeterministicImageBaseline({
        skillId,
        imageBase64,
        mimeType,
      });

      res.json(draft);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Baseline extraction failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/skills/assist-batch', (req: Request, res: Response) => {
    try {
      const images = req.body?.images as
        | Partial<Record<'face' | 'palm' | 'handwriting', { imageBase64: string; mimeType: string }>>
        | undefined;

      if (!images || typeof images !== 'object') {
        res.status(400).json({ error: 'Images object is required for batch baseline preparation.' });
        return;
      }

      const targetKeys = (['face', 'palm', 'handwriting'] as const).filter((k) => {
        const item = images[k];
        return (
          item &&
          typeof item.imageBase64 === 'string' &&
          item.imageBase64.length >= 32 &&
          ['image/jpeg', 'image/png', 'image/webp'].includes(item.mimeType)
        );
      });

      const results: Record<
        string,
        { structuredDraft?: Record<string, unknown>; practitionerNote?: string; error?: string }
      > = {};

      for (const skillId of targetKeys) {
        const item = images[skillId]!;
        results[skillId] = DeterministicReportComposer.buildDeterministicImageBaseline({
          skillId,
          imageBase64: item.imageBase64,
          mimeType: item.mimeType,
        });
      }

      res.json({ results });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Batch baseline preparation failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/delivery/send-thank-you', async (req: Request, res: Response) => {
    try {
      const { toEmail, clientName } = req.body ?? {};
      if (
        typeof toEmail !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail.trim()) ||
        typeof clientName !== 'string' ||
        !clientName.trim()
      ) {
        res.status(400).json({ error: 'Valid client email and name required.' });
        return;
      }

      const smtp = createSmtpTransporter();
      const bodyText = `Dear ${clientName.trim()},\n\nThank you for taking EKASA! Your inputs have been received and are being shared with our verification and assessment team. Your report is on the way and will be ready and shared soon with you.\n\nWarm regards,\nTeam Arch Point Wellness Pvt. Ltd. (EKASA)`;

      if (!smtp) {
        res.json({
          sent: false,
          smtpConfigured: false,
          message: 'Submission logged on Firebase. Configure SMTP environment secrets to auto-send Thank You emails.',
        });
        return;
      }

      const info = await smtp.transporter.sendMail({
        from: smtp.from,
        to: toEmail.trim(),
        subject: 'Thank you for taking EKASA — Arch Point Wellness Pvt. Ltd.',
        text: bodyText,
      });

      res.json({ sent: true, smtpConfigured: true, messageId: info.messageId });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to send confirmation email.' });
    }
  });

  app.post('/api/delivery/send-invite-email', async (req: Request, res: Response) => {
    try {
      const { toEmail, clientName, inviteUrl } = req.body ?? {};
      if (
        typeof toEmail !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail.trim()) ||
        typeof inviteUrl !== 'string' ||
        !inviteUrl.startsWith('http')
      ) {
        res.status(400).json({ error: 'Valid client email and invite URL are required.' });
        return;
      }

      const smtp = createSmtpTransporter();
      const greetingName = typeof clientName === 'string' && clientName.trim() ? clientName.trim() : 'Valued Client';
      const bodyText = `Dear ${greetingName},\n\nYou are invited to complete your EKASA Global intake form with Arch Point Wellness Pvt. Ltd.\n\nPlease open your secure personal form link below (valid for 10 minutes):\n${inviteUrl}\n\nOnce you submit your details and photos, our team will immediately receive them and prepare your EKASA Global Report.\n\nWarm regards,\nTeam Arch Point Wellness Pvt. Ltd. (EKASA)`;

      if (!smtp) {
        res.json({
          sent: false,
          smtpConfigured: false,
          message: 'Connect Google Gmail above or configure SMTP secrets to send invite emails automatically.',
        });
        return;
      }

      const info = await smtp.transporter.sendMail({
        from: smtp.from,
        to: toEmail.trim(),
        subject: 'Your 10-Minute EKASA Global Client Form Link — Arch Point Wellness Pvt. Ltd.',
        text: bodyText,
      });

      res.json({ sent: true, smtpConfigured: true, messageId: info.messageId });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to send form invite email.' });
    }
  });

  app.post('/api/delivery/send-email', async (req: Request, res: Response) => {
    try {
      const { toEmail, clientName, clientCode, htmlContent, markdownContent, warmMessage } = req.body ?? {};
      if (
        typeof toEmail !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail.trim()) ||
        typeof clientName !== 'string' ||
        typeof htmlContent !== 'string'
      ) {
        res.status(400).json({ error: 'Valid recipient email, clientName, and report HTML are required.' });
        return;
      }

      const smtp = createSmtpTransporter();
      if (!smtp) {
        res.json({
          sent: false,
          smtpConfigured: false,
          message:
            'SMTP secrets are not configured; use the Portal Gmail Send button or download the HTML/Markdown bundle.',
        });
        return;
      }

      const introText =
        typeof warmMessage === 'string' && warmMessage.trim()
          ? warmMessage.trim()
          : `Dear ${clientName.trim()},\n\nPlease find your finalized EKASA Global Advisory Report attached.\n\nWarm regards,\nTeam Arch Point Wellness Pvt. Ltd. (EKASA)`;

      const info = await smtp.transporter.sendMail({
        from: smtp.from,
        to: toEmail.trim(),
        subject: `EKASA Global Advisory Report — ${clientName.trim()} (${String(clientCode || '')})`,
        text: `${introText}\n\n${typeof markdownContent === 'string' ? markdownContent : ''}`,
        html: `<p style="font-family:sans-serif;white-space:pre-line;margin-bottom:18px;">${introText.replace(/</g, '&lt;')}</p>${htmlContent}`,
        attachments: [
          {
            filename: `EKASA_${clientName.trim().replace(/[^a-zA-Z0-9]+/g, '_')}_Report.html`,
            content: htmlContent,
            contentType: 'text/html',
          },
          ...(typeof markdownContent === 'string'
            ? [
                {
                  filename: `EKASA_${clientName.trim().replace(/[^a-zA-Z0-9]+/g, '_')}_Report.md`,
                  content: markdownContent,
                  contentType: 'text/markdown',
                },
              ]
            : []),
        ],
      });

      res.json({
        sent: true,
        smtpConfigured: true,
        messageId: info.messageId,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'SMTP email delivery failed.';
      res.status(500).json({ error: message });
    }
  });

  const validateSafePublicUrl = (rawUrl: string): URL | { error: string; status: number } => {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return { error: 'Invalid URL.', status: 400 };
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { error: 'Only HTTP/HTTPS URLs are allowed.', status: 400 };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.internal') ||
      host.endsWith('.local')
    ) {
      return { error: 'Private or internal network URLs are not allowed.', status: 403 };
    }
    return parsed;
  };

  const sniffMediaMime = (buf: Buffer, headerMime: string, fileName: string): string => {
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
    if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
    if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    if (buf.length >= 4 && buf.toString('ascii', 0, 4) === 'GIF8') return 'image/gif';
    if (headerMime && headerMime !== 'application/octet-stream') return headerMime;
    if (/\.jpe?g$/i.test(fileName)) return 'image/jpeg';
    if (/\.png$/i.test(fileName)) return 'image/png';
    if (/\.webp$/i.test(fileName)) return 'image/webp';
    if (/\.mp3$/i.test(fileName)) return 'audio/mpeg';
    if (/\.wav$/i.test(fileName)) return 'audio/wav';
    if (/\.m4a$/i.test(fileName)) return 'audio/mp4';
    return headerMime || 'application/octet-stream';
  };

  const resolveProxyFileName = (parsed: URL, disposition: string, mimeType: string): string => {
    const dispMatch =
      disposition.match(/filename\*=UTF-8''([^;\n]+)/i) ||
      disposition.match(/filename="([^"]+)"/i) ||
      disposition.match(/filename=([^;\n]+)/i);
    let fileName = 'sheet-attachment';
    if (dispMatch?.[1]) {
      try {
        fileName = decodeURIComponent(dispMatch[1].trim());
      } catch {
        fileName = dispMatch[1].trim();
      }
    } else {
      const lastSeg = parsed.pathname.split('/').pop() || '';
      if (lastSeg) {
        try {
          fileName = decodeURIComponent(lastSeg);
        } catch {
          fileName = lastSeg;
        }
      }
    }
    if (!/\.[a-z0-9]{2,5}$/i.test(fileName)) {
      const extMap: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/gif': '.gif',
        'image/heic': '.heic',
        'audio/mpeg': '.mp3',
        'audio/mp3': '.mp3',
        'audio/wav': '.wav',
        'audio/x-wav': '.wav',
        'audio/mp4': '.m4a',
        'audio/webm': '.webm',
        'audio/ogg': '.ogg',
        'application/pdf': '.pdf',
      };
      if (extMap[mimeType]) fileName = `${fileName}${extMap[mimeType]}`;
    }
    return fileName || 'sheet-attachment';
  };

  app.get('/api/media/proxy-binary', async (req: Request, res: Response) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      const checked = validateSafePublicUrl(rawUrl);
      if ('error' in checked) {
        res.status(checked.status).json({ error: checked.error });
        return;
      }

      const upstream = await fetch(checked.toString(), {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; EKASA-Global-SheetSync/2.0)',
          Accept: 'image/*, audio/*, */*;q=0.8',
        },
      });
      if (!upstream.ok) {
        res.status(502).json({ error: `Unable to fetch remote file (${upstream.status}).` });
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength > 25 * 1024 * 1024) {
        res.status(413).json({ error: 'Remote file exceeds 25 MB limit.' });
        return;
      }

      const buf = Buffer.from(arrayBuf);
      const rawContentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      const prelimName = resolveProxyFileName(checked, upstream.headers.get('content-disposition') || '', rawContentType);
      const mimeType = sniffMediaMime(buf, rawContentType, prelimName);
      const fileName = resolveProxyFileName(checked, upstream.headers.get('content-disposition') || '', mimeType);

      res.setHeader('Content-Type', mimeType);
      res.setHeader('X-Ekasa-Filename', encodeURIComponent(fileName));
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.send(buf);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Binary media proxy failed.' });
    }
  });

  app.post('/api/media/proxy-fetch', async (req: Request, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      const checked = validateSafePublicUrl(rawUrl);
      if ('error' in checked) {
        res.status(checked.status).json({ error: checked.error });
        return;
      }

      const upstream = await fetch(checked.toString(), {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; EKASA-Global-SheetSync/2.0)',
          Accept: 'image/*, audio/*, */*;q=0.8',
        },
      });
      if (!upstream.ok) {
        res.status(502).json({ error: `Unable to fetch remote file (${upstream.status}).` });
        return;
      }
      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength > 25 * 1024 * 1024) {
        res.status(413).json({ error: 'Remote file exceeds 25 MB limit.' });
        return;
      }

      const buf = Buffer.from(arrayBuf);
      const rawContentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      const prelimName = resolveProxyFileName(checked, upstream.headers.get('content-disposition') || '', rawContentType);
      const mimeType = sniffMediaMime(buf, rawContentType, prelimName);
      const fileName = resolveProxyFileName(checked, upstream.headers.get('content-disposition') || '', mimeType);

      res.json({
        base64: buf.toString('base64'),
        mimeType,
        fileName,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Media proxy fetch failed.' });
    }
  });

  app.post('/api/sheets/fetch-public-csv', async (req: Request, res: Response) => {
    try {
      const rawInput = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!rawInput) {
        res.status(400).json({ error: 'Provide a Google Sheet URL, Spreadsheet ID, or CSV URL.' });
        return;
      }

      let targetUrl = rawInput;
      const sheetIdMatch = rawInput.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
      const gidMatch = rawInput.match(/[?#&]gid=(\d+)/);
      if (sheetIdMatch?.[1]) {
        const gidPart = gidMatch?.[1] ? `&gid=${gidMatch[1]}` : '';
        targetUrl = `https://docs.google.com/spreadsheets/d/${sheetIdMatch[1]}/export?format=csv${gidPart}`;
      } else if (/^[a-zA-Z0-9-_]{20,}$/.test(rawInput)) {
        targetUrl = `https://docs.google.com/spreadsheets/d/${rawInput}/export?format=csv`;
      }

      const checked = validateSafePublicUrl(targetUrl);
      if ('error' in checked) {
        res.status(checked.status).json({ error: checked.error });
        return;
      }

      const upstream = await fetch(checked.toString(), {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; EKASA-Global-SheetSync/2.0)',
          Accept: 'text/csv,text/plain,*/*;q=0.8',
        },
      });
      if (!upstream.ok) {
        res.status(502).json({
          error: `Sheet is not publicly readable (${upstream.status}). Set sharing to "Anyone with the link can view" or click "Connect Google Sheets".`,
        });
        return;
      }

      const csvText = await upstream.text();
      if (/^\s*<!doctype html/i.test(csvText) || /<html[\s>]/i.test(csvText.slice(0, 400))) {
        res.status(403).json({
          error: 'Google returned a login page instead of CSV. Share the Sheet as "Anyone with the link can view" or connect with Google OAuth.',
        });
        return;
      }

      res.json({
        csvText,
        resolvedUrl: checked.toString(),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to fetch live sheet CSV.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EKASA Global server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EKASA Global server:', err);
  process.exit(1);
});

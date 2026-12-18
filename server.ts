import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import nodemailer from 'nodemailer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AstrologyEngine } from './server/engine/AstrologyEngine.ts';
import { FourBirdSynthesisEngine, type SynthesisInputs } from './server/engine/FourBirdSynthesisEngine.ts';
import { GeminiPhrasingService } from './server/services/GeminiPhrasingService.ts';
import { GeoResolverService } from './server/services/GeoResolverService.ts';
import { GeniusInsightsParser } from './server/services/GeniusInsightsParser.ts';
import { EKASA_SKILL_DEFINITIONS, updateRuntimeSkillDefinition } from './server/skills/skillDefinitions.ts';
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
      const { skillId, version, title, methodology, markdownRulebook, mandatoryChecks } = req.body ?? {};
      if (!['face', 'palm', 'handwriting', 'astrology', 'voice', 'chakra'].includes(skillId)) {
        res.status(400).json({ error: 'Valid skillId required.' });
        return;
      }
      const updated = updateRuntimeSkillDefinition(skillId as SkillId, {
        ...(typeof version === 'string' && version.trim() ? { version: version.trim().slice(0, 32) } : {}),
        ...(typeof title === 'string' && title.trim() ? { title: title.trim().slice(0, 120) } : {}),
        ...(typeof methodology === 'string' && methodology.trim() ? { methodology: methodology.trim().slice(0, 200) } : {}),
        ...(typeof markdownRulebook === 'string' && markdownRulebook.trim()
          ? { markdownRulebook: markdownRulebook.trim().slice(0, 25000) }
          : {}),
        ...(Array.isArray(mandatoryChecks) && mandatoryChecks.length > 0
          ? { mandatoryChecks: mandatoryChecks.map((x) => String(x)).slice(0, 25) }
          : {}),
      });
      res.json({ definition: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update runtime skill.' });
    }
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
        !inputs.voice ||
        !inputs.chakra
      ) {
        res.status(400).json({
          error: 'All 5 core skills plus Chakra status payload are required before compiling the locked report.',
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

  app.post('/api/engine/phrase-report', async (req: Request, res: Response) => {
    try {
      const { clientName, gender, coreData } = req.body ?? {};
      if (
        typeof clientName !== 'string' ||
        !clientName.trim() ||
        !['female', 'male', 'other'].includes(gender) ||
        !coreData ||
        typeof coreData !== 'object'
      ) {
        res.status(400).json({ error: 'Invalid locked core payload for Gemini phrasing.' });
        return;
      }

      const phrasing = await GeminiPhrasingService.phraseLockedReport({
        clientName: clientName.trim(),
        gender,
        coreData: coreData as LockedCoreData,
      });

      res.json({ phrasing });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini phrasing failed.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/skills/assist-image', async (req: Request, res: Response) => {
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

      const draft = await GeminiPhrasingService.extractSkillDraftFromImage({
        skillId,
        imageBase64,
        mimeType,
      });

      res.json(draft);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Image draft extraction failed.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/skills/assist-batch', async (req: Request, res: Response) => {
    try {
      const images = req.body?.images as
        | Partial<Record<'face' | 'palm' | 'handwriting', { imageBase64: string; mimeType: string }>>
        | undefined;

      if (!images || typeof images !== 'object') {
        res.status(400).json({ error: 'Images object is required for batch extraction.' });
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

      await Promise.all(
        targetKeys.map(async (skillId) => {
          const item = images[skillId]!;
          try {
            const draft = await GeminiPhrasingService.extractSkillDraftFromImage({
              skillId,
              imageBase64: item.imageBase64,
              mimeType: item.mimeType,
            });
            results[skillId] = draft;
          } catch (err) {
            results[skillId] = {
              error: err instanceof Error ? err.message : 'Batch extraction failed.',
            };
          }
        })
      );

      res.json({ results });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Batch image extraction failed.';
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

  app.post('/api/media/proxy-fetch', async (req: Request, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        res.status(400).json({ error: 'Invalid media URL.' });
        return;
      }
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        res.status(400).json({ error: 'Only HTTP/HTTPS URLs are allowed.' });
        return;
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
        res.status(403).json({ error: 'Private or internal network URLs are not allowed.' });
        return;
      }

      const upstream = await fetch(parsed.toString(), {
        redirect: 'follow',
        headers: { 'User-Agent': 'EKASA-Global-SheetSync/1.0' },
      });
      if (!upstream.ok) {
        res.status(502).json({ error: `Unable to fetch remote file (${upstream.status}).` });
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength > 8 * 1024 * 1024) {
        res.status(413).json({ error: 'Remote file exceeds 8 MB limit.' });
        return;
      }
      const base64 = Buffer.from(arrayBuf).toString('base64');
      const urlName = decodeURIComponent(parsed.pathname.split('/').pop() || 'sheet-attachment');
      res.json({
        base64,
        mimeType: contentType.split(';')[0].trim(),
        fileName: urlName || 'sheet-attachment',
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Media proxy fetch failed.' });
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

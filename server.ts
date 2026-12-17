import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AstrologyEngine } from './server/engine/AstrologyEngine.ts';
import { FourBirdSynthesisEngine, type SynthesisInputs } from './server/engine/FourBirdSynthesisEngine.ts';
import { GeminiPhrasingService } from './server/services/GeminiPhrasingService.ts';
import { EKASA_SKILL_DEFINITIONS } from './server/skills/skillDefinitions.ts';
import type { LockedCoreData } from './src/types/ekasa.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'EKASA Global Advisory Engine',
      version: '2.0.0',
    });
  });

  app.get('/api/skills/definitions', (_req: Request, res: Response) => {
    res.json({ definitions: EKASA_SKILL_DEFINITIONS });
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

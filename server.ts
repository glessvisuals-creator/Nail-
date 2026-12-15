import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const SHAPE_MAP: Record<string, string> = {
  almond: 'almond',
  oval: 'oval',
  square: 'square',
  coffin: 'coffin',
  stiletto: 'stiletto',
};

const LENGTH_MAP: Record<string, string> = {
  short: 'short',
  medium: 'medium',
  long: 'long',
  'extra long': 'extra-long',
  'extra-long': 'extra-long',
};

const COLOR_MAP: Record<string, { id: string; hex: string }> = {
  nude: { id: 'nude', hex: '#DFC9B8' },
  'milky white': { id: 'milky-white', hex: '#F3EFE9' },
  'milky-white': { id: 'milky-white', hex: '#F3EFE9' },
  'soft pink': { id: 'soft-pink', hex: '#D8B7B4' },
  'soft-pink': { id: 'soft-pink', hex: '#D8B7B4' },
  chocolate: { id: 'chocolate', hex: '#3D2A26' },
  burgundy: { id: 'burgundy', hex: '#5E2429' },
  black: { id: 'black', hex: '#1E1A19' },
  'chrome silver': { id: 'chrome-silver', hex: '#C8C5BF' },
  'chrome-silver': { id: 'chrome-silver', hex: '#C8C5BF' },
};

const FINISH_MAP: Record<string, string> = {
  glossy: 'glossy',
  matte: 'matte',
  chrome: 'chrome',
  pearl: 'pearl',
  glazed: 'glazed',
  'cat-eye': 'cat-eye',
  'cat eye': 'cat-eye',
  glitter: 'glitter',
  liquid: 'liquid',
  'holographic chrome': 'holographic-chrome',
  'holographic-chrome': 'holographic-chrome',
};

const DETAIL_MAP: Record<string, string> = {
  'minimal french tips': 'minimal-french',
  'minimal french': 'minimal-french',
  'minimal-french': 'minimal-french',
  'chrome lines': 'chrome-lines',
  'chrome-lines': 'chrome-lines',
  'small crystals': 'small-crystals',
  'small-crystals': 'small-crystals',
  'abstract patterns': 'abstract-patterns',
  'abstract-patterns': 'abstract-patterns',
  '3d relief': '3d-details',
  '3d details': '3d-details',
  '3d-details': '3d-details',
};

let cachedAi: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function sanitizeLookName(value: unknown): string {
  if (typeof value !== 'string') return 'Atelier Bespoke';
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 40);
  return cleaned || 'Atelier Bespoke';
}

async function generateLookWithRetry(ai: GoogleGenAI, description: string) {
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Translate this nail design request into a cohesive luxury NAILÉ manicure: "${description}"`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are the creative director of NAILÉ, a quiet-luxury contemporary nail couture maison. Return ONLY JSON using strictly the allowed enum values for shape, length, color, finish, details, and a poetic 2 to 4 word couture lookName. Choose 0 to 3 complementary details that fit the mood cleanly without clutter.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              lookName: {
                type: Type.STRING,
                description: 'Short 2 to 4 word luxury look name.',
              },
              shape: {
                type: Type.STRING,
                enum: ['Almond', 'Oval', 'Square', 'Coffin', 'Stiletto'],
              },
              length: {
                type: Type.STRING,
                enum: ['Short', 'Medium', 'Long', 'Extra Long'],
              },
              color: {
                type: Type.STRING,
                enum: [
                  'Nude',
                  'Milky White',
                  'Soft Pink',
                  'Chocolate',
                  'Burgundy',
                  'Black',
                  'Chrome Silver',
                ],
              },
              finish: {
                type: Type.STRING,
                enum: [
                  'Glossy',
                  'Matte',
                  'Chrome',
                  'Pearl',
                  'Glazed',
                  'Cat-Eye',
                  'Glitter',
                  'Liquid',
                  'Holographic Chrome',
                ],
              },
              details: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING,
                  enum: [
                    'Minimal French Tips',
                    'Chrome Lines',
                    'Small Crystals',
                    'Abstract Patterns',
                    '3D Relief',
                  ],
                },
              },
            },
            required: ['lookName', 'shape', 'length', 'color', 'finish', 'details'],
          },
        },
      });
    } catch (err) {
      lastError = err;
      if (attempt + 1 < maxAttempts) {
        await new Promise((r) => setTimeout(r, 450));
      }
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/ai-look', async (req: Request, res: Response) => {
    const rawDescription = req.body?.description;
    if (typeof rawDescription !== 'string') {
      res.status(400).json({ error: 'Please enter a description of your dream nails.' });
      return;
    }

    const description = rawDescription.trim();
    if (!description) {
      res.status(400).json({ error: 'Please describe the nail look you have in mind.' });
      return;
    }
    if (description.length > 400) {
      res.status(400).json({ error: 'Please keep your description under 400 characters.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'The Gemini API key is not set yet. Check your API key in Settings > Secrets to enable the AI look generator.',
      });
      return;
    }

    try {
      const response = await generateLookWithRetry(ai, description);
      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Our atelier stylist returned an empty response. Please try phrasing it slightly differently.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const shape = SHAPE_MAP[normalizeToken(parsed.shape)] ?? 'almond';
      const length = LENGTH_MAP[normalizeToken(parsed.length)] ?? 'medium';
      const colorEntry = COLOR_MAP[normalizeToken(parsed.color)] ?? { id: 'nude', hex: '#DFC9B8' };
      const finish = FINISH_MAP[normalizeToken(parsed.finish)] ?? 'glossy';

      const rawDetails = Array.isArray(parsed.details) ? parsed.details : [];
      const details = Array.from(
        new Set(
          rawDetails
            .map((item) => DETAIL_MAP[normalizeToken(item)])
            .filter((val): val is string => Boolean(val))
        )
      );

      res.json({
        lookName: sanitizeLookName(parsed.lookName),
        config: {
          shape,
          length,
          colorId: colorEntry.id,
          customColor: colorEntry.hex,
          finish,
          details,
        },
      });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status: unknown }).status)
          : 500;
      const msg = err instanceof Error ? err.message : '';

      if (status === 400 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
        res.status(502).json({
          error: 'Could not authenticate with Gemini. Please verify your API key in Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
        res.status(429).json({
          error: 'The AI stylist is busy right now. Please wait a moment and try again.',
        });
        return;
      }

      res.status(502).json({
        error: 'We could not compose that look right now. Please try again in a moment.',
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
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NAILÉ server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NAILÉ server:', err);
  process.exit(1);
});

import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { extractVotersFromImage, verifyBengaliSpelling, type VerifyVoterInput } from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function extractHttpStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const anyErr = err as { status?: number; statusCode?: number; code?: number };
    if (typeof anyErr.status === 'number' && anyErr.status >= 400 && anyErr.status < 600) {
      return anyErr.status;
    }
    if (typeof anyErr.statusCode === 'number' && anyErr.statusCode >= 400 && anyErr.statusCode < 600) {
      return anyErr.statusCode;
    }
  }
  return 500;
}

function formatErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/429|quota|RESOURCE_EXHAUSTED/i.test(msg)) {
    return 'API কোটা সাময়িকভাবে পূর্ণ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
  }
  if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
    return 'Gemini API Key সঠিক নয় বা অনুমতি নেই। Secrets প্যানেল যাচাই করুন।';
  }
  return msg || 'অজানা সার্ভার ত্রুটি ঘটেছে।';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    res.json({ ok: true, ocrReady: hasKey });
  });

  app.post('/api/ocr/extract', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, pageNumber, totalPages, hintGender, hintArea } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'ছবির ডেটা (imageBase64) পাওয়া যায়নি।' });
        return;
      }

      const result = await extractVotersFromImage({
        imageBase64,
        mimeType: typeof mimeType === 'string' ? mimeType : 'image/jpeg',
        pageNumber: typeof pageNumber === 'number' ? pageNumber : undefined,
        totalPages: typeof totalPages === 'number' ? totalPages : undefined,
        hintGender: typeof hintGender === 'string' ? hintGender : undefined,
        hintArea: typeof hintArea === 'string' ? hintArea : undefined,
      });

      res.json(result);
    } catch (err) {
      const status = extractHttpStatus(err);
      console.error('OCR extract error:', err);
      res.status(status).json({ error: formatErrorMessage(err) });
    }
  });

  app.post('/api/ocr/verify', async (req: Request, res: Response) => {
    try {
      const { voters } = req.body ?? {};
      if (!Array.isArray(voters) || voters.length === 0) {
        res.status(400).json({ error: 'যাচাইয়ের জন্য ভোটার তালিকা খালি।' });
        return;
      }
      if (voters.length > 60) {
        res.status(400).json({ error: 'একবারে সর্বোচ্চ ৬০টি রেকর্ড যাচাই করা যাবে।' });
        return;
      }

      const sanitized: VerifyVoterInput[] = voters.map((v) => ({
        id: String(v?.id ?? ''),
        name: String(v?.name ?? ''),
        fatherOrHusband: String(v?.fatherOrHusband ?? ''),
        mother: String(v?.mother ?? ''),
        occupation: String(v?.occupation ?? ''),
        address: String(v?.address ?? ''),
      }));

      const result = await verifyBengaliSpelling(sanitized);
      res.json(result);
    } catch (err) {
      const status = extractHttpStatus(err);
      console.error('OCR verify error:', err);
      res.status(status).json({ error: formatErrorMessage(err) });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ImageEnhanceOptions {
  grayscale: boolean;
  contrast: number; // 0.5 .. 2.2
  brightness: number; // -60 .. 60
  threshold: number; // 0 = disabled, 100..220 = crisp binarization
}

export const DEFAULT_ENHANCE: ImageEnhanceOptions = {
  grayscale: true,
  contrast: 1.25,
  brightness: 8,
  threshold: 0,
};

export async function getPdfPageCount(file: File): Promise<number> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  try {
    const doc = await loadingTask.promise;
    return doc.numPages;
  } finally {
    await loadingTask.destroy();
  }
}

export async function renderPdfPages(
  file: File,
  pageNumbers: number[],
  scale: number,
  onProgress?: (current: number, total: number) => void
): Promise<Array<{ pageNumber: number; dataUrl: string }>> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const results: Array<{ pageNumber: number; dataUrl: string }> = [];

  try {
    const doc = await loadingTask.promise;
    for (let i = 0; i < pageNumbers.length; i++) {
      const num = pageNumbers[i];
      if (num < 1 || num > doc.numPages) continue;
      const page = await doc.getPage(num);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        // Use JPEG with high quality for fast transport & crisp Bengali glyphs
        results.push({
          pageNumber: num,
          dataUrl: canvas.toDataURL('image/jpeg', 0.92),
        });
      }
      page.cleanup();
      onProgress?.(i + 1, pageNumbers.length);
    }
  } finally {
    await loadingTask.destroy();
  }

  return results;
}

export function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Preprocess scanned page image on canvas to boost faded Bengali vowel marks,
 * conjuncts (যুক্তবর্ণ), and nukta dots (ড়/ঢ়/য়) before Gemini Vision OCR.
 */
export function enhanceImageDataUrl(
  sourceDataUrl: string,
  opts: ImageEnhanceOptions
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      // Cap maximum dimension at 2400px to keep payload crisp and fast
      const maxDim = 2400;
      let w = img.width;
      let h = img.height;
      if (Math.max(w, h) > maxDim) {
        const ratio = maxDim / Math.max(w, h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(sourceDataUrl);
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const needsPixelPass =
        opts.grayscale ||
        Math.abs(opts.contrast - 1) > 0.02 ||
        opts.brightness !== 0 ||
        opts.threshold > 0;

      if (needsPixelPass) {
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        const c = opts.contrast;
        const b = opts.brightness;
        const thresh = opts.threshold;

        for (let i = 0; i < d.length; i += 4) {
          let r = d[i];
          let g = d[i + 1];
          let bl = d[i + 2];

          if (opts.grayscale || thresh > 0) {
            const lum = 0.299 * r + 0.587 * g + 0.114 * bl;
            let v = (lum - 128) * c + 128 + b;
            v = Math.max(0, Math.min(255, v));
            if (thresh > 0) {
              v = v >= thresh ? 255 : 0;
            }
            d[i] = v;
            d[i + 1] = v;
            d[i + 2] = v;
          } else {
            d[i] = Math.max(0, Math.min(255, (r - 128) * c + 128 + b));
            d[i + 1] = Math.max(0, Math.min(255, (g - 128) * c + 128 + b));
            d[i + 2] = Math.max(0, Math.min(255, (bl - 128) * c + 128 + b));
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = () => reject(new Error('ছবি প্রসেস করতে সমস্যা হয়েছে।'));
    img.src = sourceDataUrl;
  });
}

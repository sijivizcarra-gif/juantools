import { processDocument } from './documents';
import { parseGrid, parseLines, type Found, type Word } from './schedParse';

/** Lahat ay binabasa sa phone; walang ipinapadala. */
export async function readSchedule(file: File, progress: (m: string) => void): Promise<Found[]> {
  if (file.size > 20 * 1024 * 1024) throw new Error('The file must be 20 MB or smaller.');
  let words: Word[] = [], text = '';
  if (file.type.startsWith('image/')) {
    progress('Reading the picture');
    const { createWorker } = await import('tesseract.js');
    const base = `${import.meta.env.BASE_URL}ocr`;
    const worker = await createWorker(['eng', 'fil'], 1, { workerPath: `${base}/worker.min.js`, corePath: `${base}/core`, langPath: `${base}/lang` });
    try {
      const { data } = await worker.recognize(file, {}, { text: true, blocks: true });
      text = data.text;
      words = (data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words))).map(w => ({ text: w.text, x: (w.bbox.x0 + w.bbox.x1) / 2, y: (w.bbox.y0 + w.bbox.y1) / 2 }));
    } finally { await worker.terminate(); }
  } else {
    const doc = await processDocument(file, progress, false);
    text = doc.pages.map(p => p.text).join('\n');
    if (doc.kind === 'pdf') {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs'); // naka-set na ang worker ng documents.ts
      const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
      try {
        const page = await (await task.promise).getPage(1);
        const height = page.getViewport({ scale: 1 }).height;
        words = (await page.getTextContent()).items.flatMap(i => ('str' in i && i.str.trim() ? [{ text: i.str, x: i.transform[4] + i.width / 2, y: height - i.transform[5] }] : []));
      } finally { await task.destroy(); }
    }
  }
  const grid = parseGrid(words);
  return grid.length ? grid : parseLines(text);
}

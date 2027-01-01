import { processDocument } from './documents';
import { detect, withCheck, type Reading } from './schedLayout';
import { linesFromWords, parseLines, type Found, type Line, type Word } from './schedParse';

// 300 DPI: tesseract guesses about 200 for these pictures and misses words (measured on the suite: 49 to 63 of 63 subject words).
const DPI = '300';

/** Lahat ay binabasa sa phone; walang ipinapadala. */
export async function readSchedule(file: File, progress: (m: string) => void): Promise<Found[]> {
  return (await readScheduleDetail(file, progress)).items;
}

/** Kasama ang layout na napili at ang bilang ng valid at flagged. */
export async function readScheduleDetail(file: File, progress: (m: string) => void): Promise<Reading> {
  if (file.size > 20 * 1024 * 1024) throw new Error('The file must be 20 MB or smaller.');
  let words: Word[] = [], lines: Line[] = [], text = '', sparse: Word[] = [];
  if (file.type.startsWith('image/')) {
    progress('Reading the picture');
    const { createWorker, PSM } = await import('tesseract.js');
    const base = `${import.meta.env.BASE_URL}ocr`;
    const worker = await createWorker(['eng', 'fil'], 1, { workerPath: `${base}/worker.min.js`, corePath: `${base}/core`, langPath: `${base}/lang` });
    try {
      // Buong page, kasama ang table at list: default ng Tesseract ay halos walang nababasa sa table.
      await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO, user_defined_dpi: DPI });
      const { data } = await worker.recognize(file, {}, { text: true, blocks: true });
      text = data.text;
      const all = (data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines));
      const wordsOf = (ws: typeof all[number]['words']) => ws.map(w => ({ text: w.text, x: (w.bbox.x0 + w.bbox.x1) / 2, y: (w.bbox.y0 + w.bbox.y1) / 2, x0: w.bbox.x0, x1: w.bbox.x1, h: w.bbox.y1 - w.bbox.y0 }));
      words = wordsOf(all.flatMap(l => l.words));
      // Pangalawang pasada, sparse text: lumalabas ang bawat cell ng table bilang sariling salita.
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, user_defined_dpi: DPI });
      const sparseRes = await worker.recognize(file, {}, { blocks: true });
      sparse = wordsOf((sparseRes.data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words))));
      lines = all.map(l => ({ text: l.text.trim(), x0: l.bbox.x0, x1: l.bbox.x1, y: (l.bbox.y0 + l.bbox.y1) / 2 })).filter(l => l.text);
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
        // Pagsamahin ang mga salita sa parehong linya (malapit ang y).
        const sorted = [...words].sort((a, b) => a.y - b.y || a.x - b.x);
        for (const w of sorted) {
          const last = lines[lines.length - 1];
          if (last && Math.abs(last.y - w.y) < 4) { last.text += ' ' + w.text; last.x0 = Math.min(last.x0, w.x); last.x1 = Math.max(last.x1, w.x); }
          else lines.push({ text: w.text, x0: w.x, x1: w.x, y: w.y });
        }
      } finally { await task.destroy(); }
    }
  }
  const now = new Date();
  const reading = detect(words, lines, text, now, sparse);
  // Cross-check sa larawan: ang pangalawang basa (sparse) ay dapat sumang-ayon, kundi naka-flag.
  return sparse.length ? withCheck(reading, parseLines(linesFromWords(sparse), now)) : reading;
}

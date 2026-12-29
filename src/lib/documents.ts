// Shared document engine for the quiz and flashcard tools. Everything stays on this device.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { readPptx } from './pptx';
import { cleanOcr, enhance } from './ocrText';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

// Taasan kapag nagbago ang OCR, para basahin ulit ang mga naka-cache na scan.
const OCR_VERSION = 2;
// Page na kaunti ang text ay puwedeng larawan na may header lang, kaya ino-OCR din.
const FEW_CHARS = 200;
export const LIMITS = { bytes: 20 * 1024 * 1024, pages: 100, minChars: 25, minConfidence: 60 };
export type Page = { n: number; text: string; status: 'text' | 'ocr' | 'unreadable' };
export type Doc = { hash: string; name: string; kind: 'pdf' | 'pptx'; pages: Page[]; ocr?: number };

const clean = (s: string) => s.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

// Cache by file fingerprint, so the same file is never read or OCR'd twice.
async function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open('juantools-docs', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'hash' });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction('docs', mode), r = run(tx.objectStore('docs'));
      tx.oncomplete = () => { db.close(); ok(r.result); };
      tx.onabort = () => { db.close(); no(tx.error); };
    });
  } catch { return undefined; } // storage blocked or full: work without the cache
}
export const forgetDocument = (hash: string) => store('readwrite', s => s.delete(hash));

async function readPdf(data: Uint8Array, progress: (m: string) => void): Promise<Page[]> {
  const task = pdfjs.getDocument({ data });
  let worker: import('tesseract.js').Worker | undefined;
  try {
    const pdf = await task.promise;
    if (pdf.numPages > LIMITS.pages) throw new Error(`Maximum of ${LIMITS.pages} pages only.`);
    const pages: Page[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      progress(`Reading page ${n} of ${pdf.numPages}`);
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      let text = clean(items.map(i => ('str' in i ? i.str + (i.hasEOL ? '\n' : '') : '')).join(''));
      let status: Page['status'] = 'text';
      if (text.length < FEW_CHARS) { // OCR only the pages that need it
        progress(`Running OCR on page ${n} of ${pdf.numPages}`);
        const typed = text.length >= LIMITS.minChars;
        try {
          if (!worker) {
            const { createWorker } = await import('tesseract.js');
            const base = `${import.meta.env.BASE_URL}ocr`;
            worker = await createWorker(['eng', 'fil'], 1, { workerPath: `${base}/worker.min.js`, corePath: `${base}/core`, langPath: `${base}/lang` });
          }
          const size = page.getViewport({ scale: 1 });
          // mas malaking larawan (hanggang ~300 dpi) para mabasa ang maliliit na letra
          const viewport = page.getViewport({ scale: Math.min(4, 2500 / Math.max(size.width, size.height)) });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width; canvas.height = viewport.height;
          await page.render({ canvas, viewport }).promise;
          const context = canvas.getContext('2d', { willReadFrequently: true })!;
          const original = context.getImageData(0, 0, canvas.width, canvas.height);
          let best = { text: '', confidence: 0 };
          // ikalawang subok (itim at puti) lang kapag malabo ang una
          for (const binary of [false, true]) {
            const image = new ImageData(new Uint8ClampedArray(original.data), original.width, original.height);
            enhance(image.data, binary);
            context.putImageData(image, 0, 0);
            const { data: ocr } = await worker.recognize(canvas);
            if (ocr.confidence > best.confidence) best = { text: ocr.text, confidence: ocr.confidence };
            if (best.confidence >= 80) break;
          }
          const found = clean(cleanOcr(best.text));
          const good = !!found && best.confidence >= LIMITS.minConfidence;
          if (good && found.length > text.length * 1.3) { text = found; status = 'ocr'; }
          else if (!typed) status = good ? 'ocr' : 'unreadable';
          if (status === 'ocr') text = found;
        } catch { if (!typed) status = 'unreadable'; }
      }
      pages.push({ n, text, status });
    }
    return pages;
  } finally {
    await worker?.terminate();
    await task.destroy();
  }
}

export async function processDocument(file: File, progress: (m: string) => void, save = true): Promise<Doc> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'ppt') throw new Error('Old .ppt files are not supported. Save it as .pptx first.');
  if (ext !== 'pdf' && ext !== 'pptx') throw new Error('Only PDF or PPTX files are allowed.');
  if (file.size > LIMITS.bytes) throw new Error('The file must be 20 MB or smaller.');
  const buf = await file.arrayBuffer();
  const head = new TextDecoder().decode(buf.slice(0, 1024));
  if (ext === 'pdf' ? !head.includes('%PDF-') : !head.startsWith('PK')) throw new Error('The file content does not match its extension.');
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
  const cached = await store<Doc>('readonly', s => s.get(hash));
  if (cached && (cached.ocr === OCR_VERSION || cached.pages.every(p => p.status === 'text'))) return { ...cached, name: file.name };
  const pages: Page[] = ext === 'pdf'
    ? await readPdf(new Uint8Array(buf), progress)
    : (await readPptx(buf, LIMITS.pages)).map((t, i) => ({ n: i + 1, text: clean(t), status: t.trim() ? 'text' : 'unreadable' }));
  if (!pages.some(p => p.text)) throw new Error('No readable text found in this file.');
  const doc: Doc = { hash, name: file.name, kind: ext, pages, ocr: OCR_VERSION };
  // Naka-save agad ang lesson para lumabas sa listahan ng Recall (hindi ang galing sa Math).
  if (save) await store('readwrite', s => s.put(doc));
  return doc;
}
export const listDocuments = async () => (await store<Doc[]>('readonly', s => s.getAll())) ?? [];

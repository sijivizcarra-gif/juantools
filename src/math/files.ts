import { clearCards, layout } from './card';
import { drawPage, pictures } from './draw';
import { assets, extent, newPage, newPhoto, uid, type Note, type Page, type Photo } from './model';
import { pageSvg } from './svg';
import { loadAsset, saveAsset } from './store';

/** Paper for a PNG: the page's own, white, black, or transparent (ink stays as on the page). */
export type PaperOut = 'page' | 'white' | 'black' | 'transparent';
const images = new Map<string, Promise<HTMLImageElement | undefined>>();
export function image(id: string) {
  let found = images.get(id);
  if (!found) {
    found = loadAsset(id).then(blob => blob && new Promise<HTMLImageElement>((ok, no) => {
      const img = new Image(), url = URL.createObjectURL(blob);
      img.onload = () => { URL.revokeObjectURL(url); pictures.set(id, img); ok(img); };
      img.onerror = no; img.src = url;
    })).catch(() => { images.delete(id); return undefined; });
    images.set(id, found);
  }
  return found;
}
export const forgetImage = (id: string) => { images.delete(id); pictures.delete(id); };
/** Loads the photos of a page so they can be drawn. */
export const loadPhotos = async (page: Page) => { await Promise.all(assets(page).filter(id => id !== page.bg).map(image)); };
const toBlob = (c: HTMLCanvasElement, type: string) =>
  new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('Could not create the image.'))), type, 0.9));

async function paint(page: Page, out: PaperOut = 'page') {
  const canvas = document.createElement('canvas');
  const [x1, y1, x2, y2] = extent(page);
  // Stay within the canvas size limits of phones.
  const scale = Math.min(2, 4000 / Math.max(x2 - x1, y2 - y1), Math.sqrt(16e6 / ((x2 - x1) * (y2 - y1))));
  canvas.width = Math.round((x2 - x1) * scale); canvas.height = Math.round((y2 - y1) * scale);
  const c = canvas.getContext('2d')!;
  c.setTransform(scale, 0, 0, scale, -x1 * scale, -y1 * scale);
  const bg = page.bg ? await image(page.bg) : undefined;
  if (page.bg && !bg) throw new Error('A page background could not be loaded.');
  await loadPhotos(page);
  if (page.items.some(i => i.t === 'photo' && !pictures.has(i.id))) throw new Error('A photo could not be loaded.');
  // Make sure the math fonts of the cards are ready before copying them.
  page.items.forEach(i => { if (i.t === 'problem') layout(i); });
  await document.fonts.ready;
  clearCards();
  drawPage(c, page, bg, [x1, y1, x2, y2], false, { color: out === 'page' ? undefined : out === 'transparent' ? page.color : out, fill: out !== 'transparent' });
  return canvas;
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name.replace(/[\\/:*?"<>|]/g, '-');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
export async function exportPng(page: Page, name: string, out: PaperOut = 'page') { download(await toBlob(await paint(page, out), 'image/png'), name + '.png'); }
/** The page as an SVG file. Photos are cropped and embedded, so the file needs no other files. */
export async function exportSvg(page: Page, name: string) {
  await loadPhotos(page);
  const photo = (p: Photo) => {
    const img = pictures.get(p.id);
    if (!img) return undefined;
    const [l, t, r, b] = p.crop, W = img.naturalWidth, H = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((r - l) * W)); c.height = Math.max(1, Math.round((b - t) * H));
    c.getContext('2d')!.drawImage(img, l * W, t * H, (r - l) * W, (b - t) * H, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.9);
  };
  download(new Blob([pageSvg(page, photo)], { type: 'image/svg+xml' }), name + '.svg');
}
export async function exportPdf(note: Note) {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  for (const page of note.pages) {
    const jpg = await pdf.embedJpg(await (await toBlob(await paint(page), 'image/jpeg')).arrayBuffer());
    const [x1, y1, x2, y2] = extent(page), w = (x2 - x1) * 0.75, h = (y2 - y1) * 0.75;
    pdf.addPage([w, h]).drawImage(jpg, { x: 0, y: 0, width: w, height: h });
  }
  download(new Blob([await pdf.save() as BlobPart], { type: 'application/pdf' }), note.name + '.pdf');
}
/** Turns a PDF into writable pages. */
export async function importPdf(file: File, progress: (m: string) => void): Promise<Page[]> {
  if (file.size > 20 * 1024 * 1024) throw new Error('The PDF must be 20 MB or smaller.');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 30) throw new Error('Maximum of 30 PDF pages.');
    const pages: Page[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      progress(`Adding page ${n} of ${pdf.numPages}`);
      const p = await pdf.getPage(n), size = p.getViewport({ scale: 1 });
      const viewport = p.getViewport({ scale: 1600 / size.width });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width; canvas.height = viewport.height;
      await p.render({ canvas, viewport }).promise;
      const id = uid();
      await saveAsset(id, await toBlob(canvas, 'image/jpeg'));
      pages.push({ ...newPage('blank', 800, Math.round(800 * size.height / size.width)), bg: id });
    }
    return pages;
  } finally { await task.destroy(); }
}
/** A new grid page with the photo on top. The photo is shrunk and stored on this device. */
export async function photoPage(file: File): Promise<Page> {
  if (file.size > 20 * 1024 * 1024) throw new Error('The photo must be 20 MB or smaller.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error('This photo format cannot be opened. Try a JPG or PNG.'); });
    const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * s)); canvas.height = Math.max(1, Math.round(img.naturalHeight * s));
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    const id = uid();
    await saveAsset(id, await toBlob(canvas, 'image/jpeg'));
    const photo = newPhoto(id, canvas.width, canvas.height);
    return { ...newPage('grid'), axesTop: photo.pts[1]! + photo.h, items: [photo] };
  } finally { URL.revokeObjectURL(url); }
}

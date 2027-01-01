// Runs the schedule reader on every image in suite/img and writes suite/out/<file>.json.
// Uses the SAME functions as the app (withCheck, DPI 300), so the score is the app's score.
// Usage (repo root): node --experimental-strip-types suite/run_suite.mjs
import { createWorker, PSM } from 'tesseract.js';
import { writeFileSync, readFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(here, '..');
const LIB = join(REPO, 'src/lib/');
const OCR = join(REPO, 'node_modules');
const { detect, withCheck } = await import(LIB + 'schedLayout.ts');
const { review } = await import(LIB + 'schedReview.ts');
const { parseLines, linesFromWords } = await import(LIB + 'schedParse.ts');
const DPI = '300';
const NOW = new Date(2026, 11, 31);
const OUT = join(here, 'out');
mkdirSync(OUT, { recursive: true });
const suite = JSON.parse(readFileSync(join(here, 'suite.json'), 'utf8'));
const wordsOf = ws => ws.map(w => ({ text: w.text, x: (w.bbox.x0 + w.bbox.x1) / 2, y: (w.bbox.y0 + w.bbox.y1) / 2, x0: w.bbox.x0, x1: w.bbox.x1, h: w.bbox.y1 - w.bbox.y0 }));
const LANG = join(here, '.lang');
if (!existsSync(join(LANG, 'eng.traineddata.gz'))) {
  mkdirSync(LANG, { recursive: true });
  copyFileSync(join(OCR, '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'), join(LANG, 'eng.traineddata.gz'));
  copyFileSync(join(OCR, '@tesseract.js-data/fil/4.0.0_best_int/fil.traineddata.gz'), join(LANG, 'fil.traineddata.gz'));
}
const worker = await createWorker(['eng', 'fil'], 1, {
  corePath: join(OCR, 'tesseract.js-core'), langPath: LANG, cachePath: join(here, '.ocr-cache'), logger: () => {},
});
for (const s of suite) {
  const file = resolve(here, 'img', s.file);
  await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO, user_defined_dpi: DPI });
  const { data } = await worker.recognize(file, {}, { text: true, blocks: true });
  const all = (data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines));
  const words = wordsOf(all.flatMap(l => l.words));
  const lines = all.map(l => ({ text: l.text.trim(), x0: l.bbox.x0, x1: l.bbox.x1, y: (l.bbox.y0 + l.bbox.y1) / 2 })).filter(l => l.text);
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, user_defined_dpi: DPI });
  const sp = await worker.recognize(file, {}, { blocks: true });
  const sparse = wordsOf((sp.data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words))));
  const reading = withCheck(detect(words, lines, data.text, NOW, sparse), parseLines(linesFromWords(sparse), NOW));
  const rows = reading.items.map((f, i) => ({ ...f, id: String(i), keep: true }));
  const rv = review(rows);
  writeFileSync(join(OUT, s.file + '.json'), JSON.stringify({ file: s.file, layout: reading.layout, flagged: rv.flagged, items: rows.map(r => ({ ...r, problems: rv.problems[r.id] ?? [] })), rawText: data.text, expected: s.expected }, null, 2));
  console.log(s.file, 'layout=' + reading.layout, 'found=' + rows.length, 'flagged=' + rv.flagged);
}
await worker.terminate();

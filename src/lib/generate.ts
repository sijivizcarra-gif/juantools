import type { Item } from '../../api/generate';
import type { Doc } from './documents';

const SIZE = 12_000;
/** Hinahati ang lesson para walang sobrang laking request; buo ang page numbers. */
function chunk(doc: Doc) {
  const chunks: { n: number; text: string }[][] = [];
  let used = SIZE;
  for (const p of doc.pages) for (let i = 0; i < p.text.length; i += SIZE) {
    const text = p.text.slice(i, i + SIZE);
    if (used + text.length > SIZE) { chunks.push([]); used = 0; }
    chunks[chunks.length - 1].push({ n: p.n, text }); used += text.length;
  }
  return chunks;
}

const done = new Map<string, Item[]>(); // tapos na parts, para hindi ulit bayaran sa retry

export async function generate(doc: Doc, count: number, language: string, code: string, progress: (m: string) => void) {
  const all = chunk(doc), parts = Math.min(all.length, count);
  const found = new Map<string, Item>();
  // Dagdag na rounds kapag kulang: may mga item na hindi pumapasa sa check.
  for (let round = 0; round < 3 && found.size < count; round++) {
    const need = count - found.size, calls = Math.min(parts, need);
    for (let i = 0; i < calls; i++) {
      progress(round ? `Adding ${need} more questions` : `Creating questions, part ${i + 1} of ${calls}`);
      const pages = all[(Math.floor(i * all.length / calls) + round) % all.length];
      const share = Math.floor(need / calls) + (i < need % calls ? 1 : 0);
      const key = [doc.hash, count, language, round, i].join();
      let items = done.get(key);
      if (!items) {
        const res = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json', 'x-app-code': code }, body: JSON.stringify({ pages, count: share, language, difficulty: 'Normal', avoid: [...found.keys()] }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.items) {
          if (round) return [...found.values()]; // may nakuha na, gamitin iyon
          throw new Error(data.error ?? 'Could not reach the AI server.');
        }
        items = data.items as Item[];
        done.set(key, items);
      }
      for (const x of items) if (found.size < count) found.set(x.q.toLowerCase(), x);
    }
  }
  if (!found.size) throw new Error('The lesson does not have enough content to make questions.');
  return [...found.values()];
}

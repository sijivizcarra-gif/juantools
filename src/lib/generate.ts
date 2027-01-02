import type { Item } from '../../api/generate';
import type { Doc } from './documents';
import { addFormulas } from './formulas';

const SIZE = 12_000;
/** Hinahati ang BUONG lesson sa magkakasunod na bahagi, para may tanong mula simula hanggang dulo. */
export function split(doc: Doc, count: number) {
  const pages = doc.pages.filter(p => p.text);
  const total = pages.reduce((n, p) => n + p.text.length, 0);
  const k = Math.max(1, Math.min(count, 5, pages.length, Math.max(Math.ceil(total / SIZE), Math.ceil(count / 7))));
  const parts: { n: number; text: string }[][] = Array.from({ length: k }, () => []);
  let used = 0;
  for (const p of pages) {
    parts[Math.min(k - 1, Math.floor((used + p.text.length / 2) / total * k))].push({ n: p.n, text: p.text });
    used += p.text.length;
  }
  // Kapag sobrang haba, pantay na binabawasan ang bawat page; walang page na nilalaktawan.
  return parts.filter(x => x.length).map(part => {
    const ratio = Math.min(1, SIZE / part.reduce((n, p) => n + p.text.length, 0));
    return part.map(p => ({ n: p.n, text: p.text.slice(0, Math.floor(p.text.length * ratio)) }));
  });
}

const done = new Map<string, Item[]>(); // tapos na parts, para hindi ulit bayaran sa retry

/** Isang "start" kada generate: dito binibilang ang libreng gamit ng guest. */
async function start(retried = false): Promise<string> {
  const res = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ start: true }) });
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data.pass ?? '';
  // Baka expired lang ang login: i-refresh muna.
  if (data.needLogin && !retried && (await fetch('/api/auth/refresh', { method: 'POST' })).ok) return start(true);
  if (data.needLogin) dispatchEvent(new Event('juantools-limit'));
  throw new Error(data.error ?? 'Could not reach the AI server.');
}

export async function generate(doc: Doc, count: number, language: string, progress: (m: string, done?: number) => void, kind: 'choice' | 'identification' | 'solve' | 'explain' = 'choice',
  // Used by the Math Workspace only: a problem style, questions to skip, and each batch as soon as it arrives.
  more?: { style: string; avoid: string[]; onItems: (items: Item[]) => void },
  // Recall: kung aling button ang pinindot, para sa tamang API key.
  feature: 'cards' | 'quiz' = 'quiz') {
  const pass = await start();
  const all = split(doc, count), parts = all.length;
  const found = new Map<string, Item>();
  // Dagdag na rounds kapag kulang: may mga item na hindi pumapasa sa check.
  let limited = false; // 429: huwag nang umulit, nauubos lang lalo ang limit
  for (let round = 0; round < 3 && found.size < (round ? Math.ceil(count * 0.8) : count) && !limited; round++) {
    const need = count - found.size, calls = Math.min(parts, need);
    // Flashcards show one progress bar, not parts; the lesson is still read in full behind the scenes.
    progress(round ? `Adding ${need} more ${feature === 'cards' ? 'flashcards' : 'questions'}` : feature === 'cards' ? 'Creating flashcards' : 'Reading the whole lesson and creating questions');
    let finished = 0;
    const results = await Promise.allSettled(Array.from({ length: calls }, async (_, i) => {
      const pages = all[(Math.floor(i * all.length / calls) + round) % all.length];
      const share = Math.floor(need / calls) + (i < need % calls ? 1 : 0);
      const key = [doc.hash, count, language, round, i, kind, ...(more ? [more.style, more.avoid.length] : [])].join();
      const take = (items: Item[]) => {
        if (!more) return items;
        const fresh = items.filter(x => found.size < count && !found.has(x.q.toLowerCase()) && !more.avoid.includes(x.q) && found.set(x.q.toLowerCase(), x));
        if (fresh.length) more.onItems(fresh);
        return items;
      };
      const saved = done.get(key);
      if (saved) return take(saved);
      const res = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pass, pages, count: share, language, difficulty: 'Normal', kind, feature, formulas: true, avoid: [...(more?.avoid ?? []), ...found.keys()].slice(-30), style: more?.style }) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) limited = true;
      if (!res.ok || !data.items) throw new Error(data.error ?? 'Could not reach the AI server.');
      done.set(key, data.items);
      progress(feature === 'cards' ? 'Creating flashcards' : `${++finished} of ${calls} parts done`, finished / calls);
      finished++;
      // Personal formulas are a bonus: a problem here must never stop the questions.
      try { if (Array.isArray(data.formulas)) addFormulas(data.formulas); } catch { /* skipped */ }
      return take(data.items as Item[]);
    }));
    if (!more) for (const r of results) if (r.status === 'fulfilled') for (const x of r.value) if (found.size < count) found.set(x.q.toLowerCase(), x);
    if (!found.size) { const bad = results.find(r => r.status === 'rejected'); if (bad?.status === 'rejected') throw bad.reason; }
  }
  if (!found.size) throw new Error('The lesson does not have enough content to make questions.');
  done.clear(); // pang-retry lang ito; ang bagong generate ay bagong tanong
  return [...found.values()];
}

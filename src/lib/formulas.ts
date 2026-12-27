// Personal formulas: text only, kept on this device (localStorage). The uploaded files are never stored here.
export type Incoming = { lesson: string; name: string; tex: string };
export type Formula = { id: string; name: string; tex: string; from?: string };
export type Lesson = { id: string; title: string; formulas: Formula[] };

const KEY = 'juantools-formulas';
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
/** Two ways of typing the same formula count as one. */
export const sameAs = (tex: string) => tex.replace(/\\(left|right|displaystyle)(?![a-zA-Z])|\\[,;:!]|\s|[{}]/g, '').replace(/\\[dt]frac/g, '\\frac');

/** Adds new formulas under their lesson title and skips ones already saved, even if the user has edited them. */
export function merge(lessons: Lesson[], incoming: Incoming[]): Lesson[] {
  const seen = new Set(lessons.flatMap(l => l.formulas.flatMap(f => [sameAs(f.tex), ...(f.from ? [f.from] : [])])));
  const next = lessons.map(l => ({ ...l, formulas: [...l.formulas] }));
  for (const x of incoming) {
    if (typeof x?.tex !== 'string' || typeof x.lesson !== 'string' || !x.tex.trim() || !x.lesson.trim()) continue;
    const key = sameAs(x.tex);
    if (seen.has(key)) continue;
    seen.add(key);
    let lesson = next.find(l => l.title.toLowerCase() === x.lesson.trim().toLowerCase());
    if (!lesson) next.push(lesson = { id: id(), title: x.lesson.trim(), formulas: [] });
    lesson.formulas.push({ id: id(), name: typeof x.name === 'string' ? x.name.trim() : '', tex: x.tex.trim(), from: key });
  }
  return next;
}

let cache: { raw: string | null; lessons: Lesson[]; broken: boolean } | undefined;
function read() {
  let raw: string | null = null, broken = false, lessons: Lesson[] = [];
  try { raw = localStorage.getItem(KEY); } catch { broken = true; }
  if (cache && cache.raw === raw && cache.broken === broken) return cache;
  if (raw) try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v) || !v.every(l => typeof l?.title === 'string' && Array.isArray(l.formulas))) throw new Error();
    lessons = v;
  } catch { broken = true; }
  return (cache = { raw, lessons, broken });
}
export const loadLessons = () => read().lessons;

const subs = new Set<() => void>();
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Returns false when nothing was saved. Data that cannot be read is never overwritten. */
export function saveLessons(lessons: Lesson[]): boolean {
  if (read().broken) return false;
  try { localStorage.setItem(KEY, JSON.stringify(lessons.filter(l => l.formulas.length))); } catch { return false; }
  subs.forEach(f => f());
  return true;
}
export const addFormulas = (incoming: Incoming[]) => saveLessons(merge(loadLessons(), incoming));

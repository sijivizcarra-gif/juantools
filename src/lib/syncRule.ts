/** local = nasa phone, cloud = nasa server, base = huling nagkatugma. Walang data na binubura dahil lang may kulang sa server: 'gone' (tombstone) lang ang patunay ng pagbura. */
export const GONE = 'gone';
export function decide(local?: string, cloud?: string, base?: string): 'same' | 'push' | 'pull' | 'merge' {
  if (local === cloud) return 'same';
  if (cloud === undefined) return local === undefined ? 'same' : 'push';
  if (local === undefined) return cloud === GONE ? 'same' : base === cloud ? 'push' : 'pull';
  if (base === local) return 'pull';
  if (cloud === GONE) return 'push';          // na-edit dito, binura sa iba: itatabi
  if (base === cloud) return 'push';
  return 'merge';                             // parehong nagbago (o walang base)
}

/** Bakas ng huling nagkatugma, kada item. Hash lang, hindi kopya ng data. */
export type Snap = { h: string; c?: Record<string, Snap> };
const stable = (v: any): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));
function hash(v: any): string {
  let h = 2166136261;
  for (const ch of stable(v)) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return (h >>> 0).toString(36);
}
const isObj = (v: any) => !!v && typeof v === 'object';
const itemKey = (x: any) => (x?.id !== undefined ? String(x.id) : stable(x));
const entries = (v: any): [string, any][] => (Array.isArray(v) ? v.map(x => [itemKey(x), x]) : Object.entries(v));
const tree = (v: any): Snap => (isObj(v) ? { h: hash(v), c: Object.fromEntries(entries(v).map(([k, x]) => [k, tree(x)])) } : { h: hash(v) });
export function snap(text: string): Snap | undefined {
  try { return tree(JSON.parse(text)); } catch { return undefined; }
}

function three(a: any, b: any, base?: Snap): any {
  if (stable(a) === stable(b)) return a;
  if (base && hash(a) === base.h) return b;
  if (base && hash(b) === base.h) return a;
  if (!isObj(a) || !isObj(b) || Array.isArray(a) !== Array.isArray(b)) return b;   // iisang value: account ang nananaig
  const x = new Map(entries(a)), y = new Map(entries(b)), out: [string, any][] = [];
  for (const k of new Set([...y.keys(), ...x.keys()])) {
    const p = x.get(k), q = y.get(k), old = base?.c?.[k];
    if (!x.has(k) || !y.has(k)) {
      const kept = x.has(k) ? p : q;
      if (!(old && hash(kept) === old.h)) out.push([k, kept]);       // binura sa isang side at hindi ginalaw sa kabila: burado
    } else if (Array.isArray(a) && typeof p?.text === 'string' && typeof q?.text === 'string' && p.text !== q.text && hash(p) !== old?.h && hash(q) !== old?.h) {
      out.push([k, q], [k, { ...p, id: typeof p.id === 'number' ? p.id + 0.5 : `${p.id}-copy` }]);   // parehong sinulat: itabi pareho
    } else out.push([k, three(p, q, old)]);
  }
  return Array.isArray(a) ? out.map(([, v]) => v) : Object.fromEntries(out);
}

/** 3-way merge ng dalawang JSON. Walang base = union, walang binubura. */
export function merge(local: string, cloud: string, base?: Snap): string {
  try { return JSON.stringify(three(JSON.parse(local), JSON.parse(cloud), base)); }
  catch { return cloud; /* hindi JSON */ }
}

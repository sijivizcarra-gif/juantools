// Binabasa ang schedule mula sa text o sa posisyon ng mga salita. Walang AI.
export type Found = { kind: 'class' | 'exam'; subject: string; day: number; date: string; type: string; start: string; end: string; room: string };
export type Word = { text: string; x: number; y: number };

const TIME = /(\d{1,2})(?:[:.](\d{2}))?\s*([ap]\.?m\.?)?\s*(?:-|–|—|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*([ap]\.?m\.?)?/i;
const ONE = /\b(\d{1,2})[:.](\d{2})\s*([ap]\.?m\.?)?|\b(\d{1,2})\s*([ap]\.?m\.?)/i;
const DAY: [RegExp, number[]][] = [[/\bMWF\b/i, [1, 3, 5]], [/\bT\.?TH\b/i, [2, 4]], [/\bMW\b/i, [1, 3]], [/\bmon(day)?\b|\blunes\b/i, [1]], [/\btue(s|sday)?\b|\bmartes\b/i, [2]],
  [/\bwed(nesday)?\b|\bmiyerkules\b/i, [3]], [/\bthu(r|rs|rsday)?\b|\bhuwebes\b/i, [4]], [/\bfri(day)?\b|\bbiyernes\b/i, [5]], [/\bsat(urday)?\b|\bsabado\b/i, [6]], [/\bsun(day)?\b|\blinggo\b/i, [0]]];
const ROOM = /\b(?:room|rm\.?|lab)\s*[-:#]?\s*[A-Za-z]?\d{1,4}[A-Za-z]?\b(?![:.]\d)/i;
const EXAM = /\b(prelims?|midterms?|semi[- ]?finals?|finals?|quiz|exam)\b/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** Room na walang bracket at sobrang space. */
export const cleanRoom = (s: string) => s.replace(/^[(\[{]+|[)\]}]+$/g, '').replace(/\s+/g, ' ').trim();
const two = (n: number) => String(n).padStart(2, '0');

/** Walang AM/PM: ang 7 hanggang 11 ay umaga, ang 12 hanggang 6 ay hapon. */
function clock24(h: number, m: number, ap?: string) {
  if (h > 23 || m > 59) return '';
  if (ap) h = (h % 12) + (/p/i.test(ap) ? 12 : 0); else if (h >= 1 && h <= 6) h += 12;
  return `${two(h)}:${two(m)}`;
}
const COMPACT = /\b(\d{2})(\d{2})\s*(?:-|–|—|to)\s*(\d{2})(\d{2})\b/;
export function times(s: string): [string, string] | null {
  // 0700-0930 (24-oras, walang colon). Hindi ito taon tulad ng 2024-2025.
  if (!/(19|20)\d\d\s*[-–—]\s*(19|20)\d\d/.test(s)) {
    const c = s.match(COMPACT);
    if (c) {
      const a = clock24(+c[1]!, +c[2]!), b = clock24(+c[3]!, +c[4]!);
      if (a && b && a < b) return [a, b];
    }
  }
  const m = s.match(TIME);
  if (m) {
    const end = clock24(+m[4]!, +(m[5] ?? 0), m[6]);
    let start = clock24(+m[1]!, +(m[2] ?? 0), m[3] ?? m[6]);
    if (!m[3] && start >= end) start = clock24(+m[1]!, +(m[2] ?? 0), 'am');
    return start && end ? [start, end] : null;
  }
  const o = s.match(ONE);
  const t = o ? clock24(+(o[1] ?? o[4]!), +(o[2] ?? 0), o[3] ?? o[5]) : '';
  return t ? [t, ''] : null;
}
function dateOf(s: string, now: Date): [string, string] {
  const named = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,?\s+(20\d\d))?/i);
  const num = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(20\d\d))?\b/);
  const m = named ?? num;
  if (!m) return ['', ''];
  const month = named ? MONTHS.indexOf(named[1]!.toLowerCase().slice(0, 3)) : +num![1]! - 1, day = +m[2]!;
  let year = +(m[3] ?? now.getFullYear());
  if (!m[3] && new Date(year, month, day + 1) < now) year++;
  return month < 12 && day <= 31 ? [`${year}-${two(month + 1)}-${two(day)}`, m[0]] : ['', ''];
}
const tidy = (s: string) => s.replace(/[|,;•·()[\]{}_]+/g, ' ').replace(/\s[-–—:]+(\s|$)/g, ' ').replace(/\s+/g, ' ').replace(/^[-–—:.\s]+|[-–—:.\s]+$/g, '').slice(0, 60);

/** Isang klase o exam bawat linya; ang linyang araw lang (hal. "Monday") ay para sa mga kasunod. */
export function parseLines(text: string, now = new Date()): Found[] {
  const out: Found[] = [];
  let current: number[] = [];
  for (const line of text.split(/\n+/)) {
    let rest = line;
    const [date, dateText] = dateOf(rest, now);
    rest = rest.replace(dateText, ' ');
    const room = rest.match(ROOM)?.[0] ?? '';
    rest = rest.replace(room, ' ');
    const days: number[] = [];
    for (const [re, list] of DAY) if (re.test(rest)) { days.push(...list); rest = rest.replace(new RegExp(re.source, 'gi'), ' '); }
    const t = times(rest);
    if (t) rest = rest.replace(TIME, ' ').replace(ONE, ' ');
    const type = rest.match(EXAM)?.[0] ?? '';
    const subject = tidy(rest.replace(EXAM, ' '));
    if (days.length && !t && !subject) { current = days; continue; }
    if (!subject || !/[a-z]{2}/i.test(subject) || (!t && !date)) continue;
    if (/^(day|days|time|room|subject|section|course|date)$/i.test(subject)) continue;
    const base = { subject, start: t?.[0] ?? '', end: t?.[1] ?? '', room: cleanRoom(room) };
    if (date) out.push({ ...base, kind: 'exam', day: 1, date, type: type });
    else for (const day of days.length ? days : current.length ? current : [-1]) out.push({ ...base, kind: 'class', day, date: '', type: '' });
  }
  return out;
}


export type Line = { text: string; x0: number; x1: number; y: number };
const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const dayOf = (t: string) => { const m = t.trim().toLowerCase().match(/^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?$/); return m ? DAY_NAMES.indexOf(m[1]!) : -1; };
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };

/**
 * Timetable na araw ang nasa kaliwa (row) at oras ang nasa itaas (column).
 * Bawat cell na may oras ay isang klase: subject ang nasa itaas nito, room ang nasa ibaba.
 */
export function parseTimetable(lines: Line[]): Found[] {
  const days = lines.flatMap(l => { const d = dayOf(l.text); return d >= 0 && l.text.trim().length <= 12 ? [{ ...l, day: d }] : []; }).sort((a, b) => a.y - b.y);
  if (days.length < 3) return [];
  const gap = median(days.slice(1).map((d, i) => d.y - days[i]!.y)) || 1;
  // Kung aling araw ang row ng linya; -1 kung nasa header o footer.
  const rowOf = (y: number) => {
    let best = -1, dist = Infinity;
    days.forEach((d, i) => { const k = Math.abs(d.y - y); if (k < dist) { dist = k; best = i; } });
    return dist <= gap / 2 ? best : -1;
  };
  const rest = lines.filter(l => dayOf(l.text) < 0);
  const PAD = 15;
  const out: Found[] = [];
  for (const anchor of rest) {
    const range = times(anchor.text);
    if (!range?.[1]) continue; // ang cell ay may buong oras (may end)
    const row = rowOf(anchor.y);
    if (row < 0) continue;
    const cell = rest.filter(l => rowOf(l.y) === row && l.x0 <= anchor.x1 + PAD && l.x1 >= anchor.x0 - PAD);
    const above = cell.filter(l => l.y < anchor.y - 1).sort((a, b) => a.y - b.y).map(l => l.text);
    const below = cell.filter(l => l.y > anchor.y + 1).sort((a, b) => a.y - b.y).map(l => l.text);
    const subject = above.join(' ').replace(/\s+/g, ' ').trim();
    if (!subject || !/[a-z]{2}/i.test(subject)) continue;
    const day = days[row]!.day;
    if (out.some(x => x.day === day && x.start === range[0] && x.subject === subject)) continue;
    out.push({ kind: 'class', subject, day, date: '', type: '', start: range[0], end: range[1], room: cleanRoom(below.join(' ')) });
  }
  return out;
}

/** Table na araw ang mga column at oras ang mga row. Tinutukoy ang cell gamit ang posisyon ng salita. */
export function parseGrid(words: Word[]): Found[] {
  const heads = words.flatMap(w => { const d = DAY.slice(3).find(([re]) => re.test(w.text)); return d ? [{ ...w, day: d[1][0]! }] : []; });
  if (heads.length < 3) return [];
  const top = Math.max(...heads.map(h => h.y)), xs = heads.map(h => h.x).sort((a, b) => a - b);
  const width = (xs[xs.length - 1]! - xs[0]!) / (xs.length - 1);
  const below = words.filter(w => w.y > top + 1).sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: { y: number; text: string }[] = [];
  for (const w of below.filter(w => w.x < xs[0]! - width / 2)) {
    const last = rows[rows.length - 1];
    if (last && !times(last.text)?.[1]) last.text += ' ' + w.text; else rows.push({ y: w.y, text: w.text });
  }
  const slots = rows.flatMap(r => { const t = times(r.text); return t ? [{ y: r.y, start: t[0], end: t[1] }] : []; });
  if (!slots.length) return [];
  const cells = new Map<string, string[]>();
  for (const w of below) {
    const head = heads.find(h => Math.abs(h.x - w.x) <= width / 2);
    if (!head) continue;
    let row = 0;
    slots.forEach((s, i) => { if (Math.abs(s.y - w.y) < Math.abs(slots[row]!.y - w.y)) row = i; });
    const key = `${head.day}:${row}`;
    cells.set(key, [...(cells.get(key) ?? []), w.text]);
  }
  return [...cells].flatMap(([key, list]) => {
    const [day, row] = key.split(':').map(Number) as [number, number];
    const all = list.join(' '), room = all.match(ROOM)?.[0] ?? '', subject = tidy(all.replace(room, ' '));
    return /[a-z]{2}/i.test(subject) ? [{ kind: 'class' as const, subject, day, date: '', type: '', start: slots[row]!.start, end: slots[row]!.end, room }] : [];
  });
}

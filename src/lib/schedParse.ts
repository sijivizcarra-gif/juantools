// Binabasa ang schedule mula sa text o sa posisyon ng mga salita. Walang AI.
export type Found = { kind: 'class' | 'exam'; subject: string; day: number; date: string; type: string; start: string; end: string; room: string; agree?: boolean };
export type Word = { text: string; x: number; y: number; x0?: number; x1?: number; h?: number };

const TIME = /(\d{1,2})(?:[:.](\d{2}))?\s*([ap]\.?m\.?)?\s*(?:-|–|—|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*([ap]\.?m\.?)?/i;
const ONE = /\b(\d{1,2})[:.](\d{2})\s*([ap]\.?m\.?)?|\b(\d{1,2})\s*([ap]\.?m\.?)/i;
const DAY: [RegExp, number[]][] = [[/\bM\s*[\/,]?\s*W\s*[\/,]?\s*F\b/i, [1, 3, 5]], [/\bT\s*[.\/]?\s*TH\b/i, [2, 4]], [/\bMW\b/i, [1, 3]], [/\bmon(day)?\b|\blunes\b/i, [1]], [/\btue(s|sday)?\b|\bmartes\b/i, [2]],
  [/\bwed(nesday)?\b|\bmiyerkules\b/i, [3]], [/\bthu(r|rs|rsday)?\b|\bhuwebes\b/i, [4]], [/\bfri(day)?\b|\bbiyernes\b/i, [5]], [/\bsat(urday)?\b|\bsabado\b/i, [6]], [/\bsun(day)?\b|\blinggo\b/i, [0]]];
// Room na may keyword (Room 204, Lab 2, Lab-11), code na walang keyword (CE-21, CSM-111, A101), o online.
const ROOM = /\b(?:room|rm\.?|lab)\s*[-:#]?\s*(?:[A-Za-z]{1,4}[-\s]?)?\d{1,4}[A-Za-z]?\b(?![:.]\d)|\b[A-Za-z]{1,4}-\d{2,4}[A-Za-z]?\b|\b[A-Za-z]{1,3}\d{3,4}\b|\b(?:online|vle)\b/i;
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
  const num = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(20\d\d|\d{2}))?\b/);
  const m = named ?? num;
  if (!m) return ['', ''];
  const month = named ? MONTHS.indexOf(named[1]!.toLowerCase().slice(0, 3)) : +num![1]! - 1, day = +m[2]!;
  const y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : undefined;
  let year = +(y ?? now.getFullYear());
  if (!y && new Date(year, month, day + 1) < now) year++;
  return month < 12 && day <= 31 ? [`${year}-${two(month + 1)}-${two(day)}`, m[0]] : ['', ''];
}
const tidy = (s: string) => s.replace(/[|,;•·()[\]{}_]+/g, ' ').replace(/\s[-–—:]+(\s|$)/g, ' ').replace(/\s+/g, ' ').replace(/^[-–—:.\s]+|[-–—:.\s]+$/g, '').slice(0, 60);

/** Isang klase o exam bawat linya; ang linyang araw lang (hal. "Monday") ay para sa mga kasunod. */
export function parseLines(text: string, now = new Date()): Found[] {
  const out: Found[] = [];
  let current: number[] = [];
  let pendingName = '';
  for (const line of text.split(/\n+/)) {
    let rest = line;
    const [date, dateText] = dateOf(rest, now);
    rest = rest.replace(dateText, ' ');
    const room = rest.match(ROOM)?.[0] ?? '';
    rest = rest.replace(room, ' ');
    // Header ng table na napunta sa list, hal. "Day 7:00 AM 8:00 AM ...": hindi klase.
    if (/^\s*(day|time|oras|araw)\b/i.test(line) && (line.match(/\d{1,2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?/gi)?.length ?? 0) >= 3) continue;
    const days: number[] = [];
    for (const [re, list] of DAY) if (re.test(rest)) { days.push(...list); rest = rest.replace(new RegExp(re.source, 'gi'), ' '); }
    const t = times(rest);
    if (t) rest = rest.replace(TIME, ' ').replace(ONE, ' ');
    const type = rest.match(EXAM)?.[0] ?? '';
    let subject = tidy(rest.replace(EXAM, ' ')).replace(/^\d{1,2}[.)]?\s+(?=[A-Za-z])/, '');
    if (!/[a-z]{2}/i.test(subject)) subject = ''; // simbolo lang (hal. "+"): walang pangalan
    if (days.length && !t && !subject) { current = days; continue; }
    // Two-line card: pangalan sa itaas, oras at room sa ibaba. Tanggalin ang maliit na kalat sa unahan ("on Calculus").
    if (!subject && t && pendingName) subject = pendingName.replace(/^[a-z]{1,2}\s+(?=[A-Z])/, '');
    if (t) pendingName = '';
    else if (subject && !days.length && !date && subject.split(' ').length <= 5 && !/[|,]/.test(line)) pendingName = subject; // maikling linya lang, hindi subtitle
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
/** Tinatanggal ang oras at AM/PM sa loob ng subject: ang oras ay nasa ibang field na. */
export function stripTimes(text: string): string {
  return text
    .replace(/\d{1,2}[:.]\d{2}\s*[ap]\.?m\.?/gi, ' ')
    .replace(/\d{1,2}[:.]\d{2}/g, ' ')
    .replace(/\b[ap]\.?m\.?(?=\s|$)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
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
    const subject = stripTimes(above.join(' '));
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

const DAY_WORD = (t: string) => { const m = t.trim().toLowerCase().match(/^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?$/); return m ? ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[1]!) : -1; };
const TIME_RANGE = /\(?\s*\d{1,2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\.?)?\s*(?:-|–|—|to)\s*\d{1,2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\.?)?\s*\)?/gi;

/**
 * Table na araw ang row at oras ang column, binabasa gamit ang posisyon ng bawat salita
 * (hindi ang linya, dahil pinagsasama ng OCR ang mga cell sa iisang linya).
 */
export function parseDayRowsByWords(input: Word[]): Found[] {
  const W = input.map(w => ({ ...w, x0: w.x0 ?? w.x - 1, x1: w.x1 ?? w.x + 1, cx: w.x }));
  const days = W.filter(w => DAY_WORD(w.text) >= 0).sort((a, b) => a.y - b.y);
  if (days.length < 3) return [];
  const gaps = days.slice(1).map((d, i) => d.y - days[i]!.y).sort((a, b) => a - b);
  const gap = gaps[Math.floor(gaps.length / 2)] || 1;
  const top = days[0]!.y - gap / 2, bottom = days[days.length - 1]!.y + gap / 2;
  const rowOf = (y: number) => {
    if (y < top || y > bottom) return -1;
    let best = 0;
    days.forEach((d, i) => { if (Math.abs(d.y - y) < Math.abs(days[best]!.y - y)) best = i; });
    return best;
  };
  // Mga time range, kasama ang bounding box ng bawat isa. Pinagsasama muna ang salita sa parehong linya.
  const rows: W_[][] = [];
  for (const w of [...W].sort((a, b) => a.y - b.y)) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last[0]!.y - w.y) < gap * 0.35) last.push(w); else rows.push([w]);
  }
  type Anchor = { y: number; x0: number; x1: number; start: string; end: string };
  const anchors: Anchor[] = [];
  for (const line of rows) {
    const sorted = [...line].sort((a, b) => a.x0 - b.x0);
    let text = '', owner: W_[] = [];
    for (const w of sorted) { text += w.text + ' '; for (let k = 0; k < w.text.length + 1; k++) owner.push(w); }
    for (const m of text.matchAll(TIME_RANGE)) {
      const t = times(m[0]);
      if (!t?.[1] || m.index === undefined || t[0] >= t[1]) continue; // start na lampas sa end: maling basa
      const hit = owner.slice(m.index, m.index + m[0].length);
      const y = hit.reduce((s, w) => s + w.y, 0) / hit.length;
      anchors.push({ y, x0: Math.min(...hit.map(w => w.x0)), x1: Math.max(...hit.map(w => w.x1)), start: t[0], end: t[1] });
    }
  }
  // Header = mga time sa itaas ng unang araw; sila ang mga column.
  const header = anchors.filter(a => a.y < top).sort((a, b) => (a.x0 + a.x1) - (b.x0 + b.x1));
  const centers = header.map(h => (h.x0 + h.x1) / 2);
  const diffs = centers.slice(1).map((c, i) => c - centers[i]!).sort((a, b) => a - b);
  const colW = diffs.length ? diffs[Math.floor(diffs.length / 2)]! : 0;
  const colBounds = centers.map((c, i) => [i === 0 ? c - colW / 2 : (centers[i - 1]! + c) / 2, i === centers.length - 1 ? c + colW / 2 : (c + centers[i + 1]!) / 2] as [number, number]);
  // Saklaw ng cell sa x: mula sa column kung saan nagsisimula ang teksto hanggang sa column kung saan nagtatapos.
  const spanOf = (x0: number, x1: number): [number, number] => {
    if (!colBounds.length) return [x0 - 10, x1 + 10];
    const at = (x: number) => { const i = colBounds.findIndex(([l, r]) => x >= l && x < r); return i >= 0 ? i : x < colBounds[0]![0] ? 0 : colBounds.length - 1; };
    return [colBounds[at(x0 + 1)]![0], colBounds[at(x1 - 1)]![1]];
  };
  const cellAnchors = anchors.filter(a => a.y >= top && a.y <= bottom && rowOf(a.y) >= 0);
  const out: Found[] = [];
  const seen = new Set<string>();
  const emit = (row: number, start: string, end: string, subWords: W_[], roomWords: W_[]) => {
    // Pagsunod-sunurin sa linya muna (y), tapos sa x: hindi nagkakapalit ang salita sa iisang linya.
    const order = (ws: W_[]) => [...ws].sort((a, b) => Math.round(a.y / (gap * 0.3)) - Math.round(b.y / (gap * 0.3)) || a.x0 - b.x0).map(w => w.text).join(' ');
    const sub = order(subWords);
    const room = (sub.match(ROOM)?.[0] ?? '') || (order(roomWords).match(ROOM)?.[0] ?? '');
    const subject = tidy(sub.replace(room, ' ')).replace(/^\d{1,2}[.)]?\s+(?=[A-Za-z])/, '');
    if (!subject || !/[a-z]{2}/i.test(subject)) return;
    const key = `${row}|${start}|${end}|${subject}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ kind: 'class', subject, day: DAY_WORD(days[row]!.text), date: '', type: '', start, end, room: cleanRoom(room) });
  };
  // 1) Cell na may sariling oras sa loob: subject sa itaas ng oras, room sa ibaba.
  const inSpan = (w: W_, span: [number, number]) => w.cx >= span[0] && w.cx <= span[1];
  const covered: { row: number; l: number; r: number }[] = [];
  for (const a of cellAnchors) {
    const row = rowOf(a.y), span = spanOf(a.x0, a.x1);
    const cell = W.filter(w => rowOf(w.y) === row && inSpan(w, span) && DAY_WORD(w.text) < 0);
    const isAnchor = (w: W_) => Math.abs(w.y - a.y) < gap * 0.25;
    emit(row, a.start, a.end, cell.filter(w => !isAnchor(w) && w.y < a.y), cell.filter(w => !isAnchor(w) && w.y > a.y));
    covered.push({ row, l: span[0], r: span[1] });
  }
  // 2) Cell na oras lang ang nasa header (hal. 01): bawat cell ay may oras ng column nito.
  if (header.length && colBounds.length) {
    days.forEach((_, row) => {
      colBounds.forEach(([l, r], c) => {
        // Kung may cell na may sariling oras na nag-o-overlap (merged), huwag nang gamitin ang header.
        if (covered.some(k => k.row === row && k.l < r - 2 && k.r > l + 2)) return;
        const cell = W.filter(w => rowOf(w.y) === row && w.cx >= l && w.cx <= r && DAY_WORD(w.text) < 0 && w.y > top);
        if (!cell.length) return;
        emit(row, header[c]!.start, header[c]!.end, cell, []);
      });
    });
  }
  return out;
}
type W_ = Word & { x0: number; x1: number; cx: number; h?: number };

/**
 * Table na may header (Date, Day, Time, Subject, Type, Room). Bawat salita ay nilalagay sa column
 * ayon sa x nito, at bawat row ayon sa petsa o araw sa unang column. Gamit ang sparse-text na pagbasa.
 */
export function parseColumnTable(input: Word[], now = new Date()): Found[] {
  const W: W_[] = input.map(w => ({ ...w, x0: w.x0 ?? w.x - 1, x1: w.x1 ?? w.x + 1, h: w.h ?? 16, cx: w.x }));
  if (W.length < 6) return [];
  const kindOf = (t: string) => /^date$/i.test(t) ? 'date' : /^day$/i.test(t) ? 'day' : /^time$/i.test(t) ? 'time' : /^(subject|course)$/i.test(t) ? 'subject' : /^type$/i.test(t) ? 'type' : /^room$/i.test(t) ? 'room' : '';
  const hs = [...W].sort((a, b) => a.y - b.y);
  const hh = hs.map(w => w.h ?? 16).sort((a, b) => a - b)[Math.floor(hs.length / 2)] ?? 16;
  // Hanapin ang row na may pinakamaraming header word.
  let head: W_[] = [], best = 0;
  for (const w of hs) {
    const line = hs.filter(o => Math.abs(o.y - w.y) < hh * 0.6);
    const kinds = new Set(line.map(o => kindOf(o.text)).filter(Boolean));
    if (kinds.size > best) { best = kinds.size; head = line; }
  }
  let cols: { kind: string; cx: number }[] = [];
  let headY = -Infinity;
  if (best >= 3) {
    cols = head.filter(h => kindOf(h.text)).map(h => ({ kind: kindOf(h.text), cx: (h.x0 + h.x1) / 2 })).sort((a, b) => a.cx - b.cx);
    headY = Math.max(...head.map(h => h.y));
  } else {
    // Walang header na nabasa (hal. puting teksto sa dark na banda): hulaan ang column sa laman.
    const xs = [...W].sort((a, b) => a.cx - b.cx);
    const split = Math.max(60, (xs[xs.length - 1]!.cx - xs[0]!.cx) * 0.12);
    const groups: W_[][] = [];
    for (const w of xs) { const g = groups[groups.length - 1]; if (g && w.cx - g[g.length - 1]!.cx < split) g.push(w); else groups.push([w]); }
    cols = groups.filter(g => g.length >= 2).map(g => ({ kind: kindOfColumn(g.map(w => w.text).join(' ')), cx: g.reduce((s, w) => s + w.cx, 0) / g.length }));
    if (!cols.some(c => c.kind === 'date' || c.kind === 'day')) return [];
  }
  const bounds = cols.map((c, i) => [i === 0 ? c.cx - 40 : (cols[i - 1]!.cx + c.cx) / 2, i === cols.length - 1 ? c.cx + 400 : (c.cx + cols[i + 1]!.cx) / 2] as [number, number]);
  const colOf = (cx: number) => bounds.findIndex(([l, r]) => cx >= l && cx < r);
  const body = W.filter(w => w.y > headY + hh * 0.5 && colOf(w.x) >= 0);
  // Row = bawat petsa o araw sa unang column (kung meron).
  const anchorKind = cols.some(c => c.kind === 'date') ? 'date' : cols.some(c => c.kind === 'day') ? 'day' : '';
  if (!anchorKind) return [];
  const anchorCol = colOf(cols.find(c => c.kind === anchorKind)!.cx);
  const anchors = body.filter(w => colOf(w.x) === anchorCol).sort((a, b) => a.y - b.y);
  const rowsY: number[] = [];
  for (const a of anchors) if (!rowsY.length || a.y - rowsY[rowsY.length - 1]! > hh * 0.8) rowsY.push(a.y);
  if (!rowsY.length) return [];
  const rowText = rowsY.map(() => new Map<number, W_[]>());
  for (const w of body) {
    let best = -1;
    rowsY.forEach((y, i) => { if (best < 0 || Math.abs(rowsY[best]! - w.y) > Math.abs(y - w.y)) best = i; });
    if (Math.abs(rowsY[best]! - w.y) > hh * 2.2) continue;
    const c = colOf(w.x);
    rowText[best]!.set(c, [...(rowText[best]!.get(c) ?? []), w]);
  }
  const out: Found[] = [];
  rowText.forEach(cells => {
    const val = (kind: string) => {
      const i = cols.findIndex(c => c.kind === kind);
      if (i < 0) return '';
      return [...(cells.get(i) ?? [])].sort((a, b) => Math.round(a.y / (hh * 0.6)) - Math.round(b.y / (hh * 0.6)) || a.x0 - b.x0).map(w => w.text).join(' ');
    };
    const dateText = val('date'), dayText = val('day'), timeText = val('time'), subjText = val('subject'), typeText = val('type'), roomText = val('room');
    const t = times(timeText) ?? times(subjText);
    const [date] = dateOf(dateText, now);
    const dayIdx = (dayText.match(/\b(mon|tue|wed|thu|fri|sat|sun)/i) ? ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(dayText.match(/\b(mon|tue|wed|thu|fri|sat|sun)/i)![1]!.toLowerCase()) : -1);
    const subject = tidy(subjText);
    if (!t || !subject || !/[a-z]{2}/i.test(subject)) return;
    const room = cleanRoom(roomText || (subjText.match(ROOM)?.[0] ?? ''));
    const type = typeText.match(EXAM)?.[0] ?? subjText.match(EXAM)?.[0] ?? '';
    if (date) out.push({ kind: 'exam', subject, day: 1, date, type, start: t[0], end: t[1], room });
    else out.push({ kind: 'class', subject, day: dayIdx, date: '', type, start: t[0], end: t[1], room });
  });
  return out;
}

/** Anong klase ng column ang grupo ng salita, batay sa laman. */
function kindOfColumn(joined: string): string {
  if (dateOf(joined, new Date())[0]) return 'date';
  if (/^\s*(mon|tue|wed|thu|fri|sat|sun)/i.test(joined) && !/[a-z]{4,}/i.test(joined.replace(/mon|tue|wed|thu|fri|sat|sun|day|lunes|martes|miyerkules|huwebes|biyernes/gi, ''))) return 'day';
  if (times(joined)) return 'time';
  if (EXAM.test(joined)) return 'type';
  if (ROOM.test(joined) && !/[a-z]{5,}/i.test(joined.replace(ROOM, ''))) return 'room';
  return 'subject';
}

/** Pinagsasama ang salita sa iisang y (iisang row ng table) bilang mga linya, sunod sa x. */
export function linesFromWords(input: Word[]): string {
  const W = input.filter(w => w.text.trim());
  if (!W.length) return '';
  const hs = W.map(w => w.h ?? 16).sort((a, b) => a - b);
  const tol = (hs[Math.floor(hs.length / 2)] ?? 16) * 0.6;
  const rows: Word[][] = [];
  for (const w of [...W].sort((a, b) => a.y - b.y)) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last[0]!.y - w.y) <= tol) last.push(w); else rows.push([w]);
  }
  return rows.map(r => r.sort((a, b) => (a.x0 ?? a.x) - (b.x0 ?? b.x)).map(w => w.text).join(' ')).join('\n');
}

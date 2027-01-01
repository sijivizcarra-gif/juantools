// Pipili ng layout ayon sa dami ng VALID na klase at exam. Walang AI dito.
import { linesFromWords, parseColumnTable, parseDayRowsByWords, parseGrid, parseLines, parseTimetable, type Found, type Line, type Word } from './schedParse.ts';

export type Layout = 'dayRows' | 'dayColumns' | 'list';
export type Problem = { index: number; reasons: string[] };
export type Reading = { layout: Layout; items: Found[]; valid: number; problems: Problem[] };

const HEADER = /^(day|days|time|times|room|subject|section|course|date|schedule|araw|oras)\b/i;
const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const LOW = 6 * 60, HIGH = 22 * 60;

/** Mga dahilan kung bakit may tanong ang isang item. Walang laman = valid. */
export function problems(f: Found): string[] {
  const why: string[] = [];
  const name = f.subject.trim();
  if (!name || !/[a-z]{2}/i.test(name)) why.push('no subject');
  else if (HEADER.test(name)) why.push('looks like a table header');
  if (f.kind === 'class') {
    if (f.day < 0 || f.day > 6) why.push('day not found');
    if (!f.start || !f.end) why.push('time missing');
    else if (f.end <= f.start) why.push('ends before it starts');
  } else {
    if (!f.date) why.push('date missing');
    if (!f.start) why.push('time missing');
  }
  if ([f.start, f.end].some(t => t && (mins(t) < LOW || mins(t) > HIGH))) why.push('time outside 06:00 to 22:00');
  // Subject na may oras o sobrang haba: halatang nagsama-sama ang mga cell.
  if (f.agree === false) why.push('the two OCR reads disagree on this row');
  if (/\d{1,2}:\d{2}|\b\d{1,2}\s*(?:am|pm)\b/i.test(name)) why.push('subject contains a time');
  else if (name.split(/\s+/).length > 7) why.push('subject too long, cells may be merged');
  return why;
}

const key = (f: Found) => `${f.kind}|${f.day}|${f.date}|${f.start}|${f.end}|${f.subject}`;
const dedupe = (list: Found[]) => [...new Map(list.map(f => [key(f), f])).values()];

/**
 * Sinusubukan ang lahat ng layout at pinipili ang may pinakamaraming valid na item.
 * Tie: ang mas maraming item ang nananalo, para hindi mawala ang lahat kapag puro flagged.
 */
export function detect(words: Word[], lines: Line[], text: string, now = new Date(), sparse: Word[] = []): Reading {
  const tries: [Layout, Found[]][] = [
    ['dayRows', parseTimetable(lines)],
    ['dayRows', parseDayRowsByWords(words)],
    ['dayColumns', parseGrid(words)],
    ['list', parseLines(text, now)],
    ['list', parseLines(linesFromWords(sparse), now)],
    ['list', parseColumnTable(sparse, now)],
  ];
  let best: Reading = { layout: 'list', items: [], valid: 0, problems: [] };
  for (const [layout, found] of tries) {
    const items = dedupe(found);
    const checked = items.map(problems);
    const valid = checked.filter(r => r.length === 0).length;
    if (valid > best.valid || (valid === best.valid && items.length > best.items.length)) {
      best = { layout, items, valid, problems: checked.flatMap((reasons, index) => (reasons.length ? [{ index, reasons }] : [])) };
    }
  }
  return best;
}

/** Ginagamit sa cross-check: kung ang dalawang OCR pass ay nagkakasundo sa row na ito. */
export const agreementKey = (f: Found) =>
  `${f.kind}|${f.day}|${f.date}|${f.start}|${f.end}|${(f.room || '').toLowerCase().replace(/[^a-z0-9]/g, '')}|${((f.subject || '').toLowerCase().split(/\s+/)[0]) ?? ''}`;

/**
 * Cross-check: ang row na hindi lumabas sa pangalawang basa (`second`) ay minamarkahang agree = false,
 * at ang mga problema ay kinukuwenta ulit. Walang pagbabago sa bilang ng item.
 */
export function withCheck(reading: Reading, second: Found[]): Reading {
  const keys = new Set(second.map(agreementKey));
  const items = reading.items.map(f => ({ ...f, agree: keys.has(agreementKey(f)) }));
  const checked = items.map(problems);
  return {
    ...reading,
    items,
    valid: checked.filter(r => r.length === 0).length,
    problems: checked.flatMap((reasons, index) => (reasons.length ? [{ index, reasons }] : [])),
  };
}

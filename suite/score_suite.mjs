import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const compact = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
function lev(a, b) { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
const sim = (a, b) => { const x = norm(a), y = norm(b); if (!x && !y) return 1; return 1 - lev(x, y) / Math.max(x.length, y.length, 1); };
const weekday = f => f.date ? new Date(f.date + 'T00:00').getDay() : f.day;
const rows = []; let T = { e: 0, f: 0, c: 0, m: 0, w: 0, fl: 0, s: 0 };
for (const file of readdirSync(OUT).sort()) {
  const o = JSON.parse(readFileSync(join(OUT, file), 'utf8'));
  const exp = o.expected; const found = o.items.map(i => ({ ...i, used: false }));
  let correct = 0, missing = 0, wrongField = 0, silent = 0;
  for (const e of exp) {
    let best = null, bestScore = -1;
    for (const f of found) {
      if (f.used) continue;
      const close = sim(f.subject, e.subject) >= 0.8, contains = norm(f.subject).includes(norm(e.subject));
      if (!close && !contains) continue;
      const bad = []; if (!close) bad.push('subject');
      if (e.kind === 'exam' ? f.date !== e.date : weekday(f) !== e.day) bad.push('day');
      if (f.start !== e.start) bad.push('start');
      if (e.end && f.end !== e.end) bad.push('end');
      if (e.room && compact(f.room) !== compact(e.room)) bad.push('room');
      const score = 10 - bad.length - (1 - sim(f.subject, e.subject));
      if (score > bestScore) { bestScore = score; best = { f, bad }; }
    }
    if (!best) { missing++; continue; }
    best.f.used = true;
    if (!best.bad.length) correct++; else { wrongField++; if (!best.f.problems.length) silent++; }
  }
  for (const f of found.filter(f => !f.used)) { if (!f.problems.length) silent++; }
  const wrong = wrongField + found.filter(f => !f.used).length;
  rows.push([file, exp.length, o.items.length, correct, missing, wrong, o.flagged, silent]);
  T.e += exp.length; T.f += o.items.length; T.c += correct; T.m += missing; T.w += wrong; T.fl += o.flagged; T.s += silent;
}
console.log('| Sample | Expected | Found | Correct | Missing | Wrong | Flagged | Wrong tapos walang flag |');
console.log('|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log('| ' + r.join(' | ') + ' |');
console.log(`| TOTAL | ${T.e} | ${T.f} | ${T.c} | ${T.m} | ${T.w} | ${T.fl} | ${T.s} |`);
console.log(`accuracy = ${(100 * T.c / T.e).toFixed(1)}%`);

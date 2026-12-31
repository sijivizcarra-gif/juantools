import test from 'node:test';
import assert from 'node:assert/strict';
import { times, parseLines, parseGrid } from '../src/lib/schedParse.ts';
import { detect, problems } from '../src/lib/schedLayout.ts';

const NOW = new Date(2026, 11, 31);
const w = (text, x, y) => ({ text, x, y });
const L = (text, x0, x1, y) => ({ text, x0, x1, y });

test('time formats: AM/PM, 24-hour, compact, and mixed', () => {
  assert.deepEqual(times('7:00 AM – 9:30 AM'), ['07:00', '09:30']);
  assert.deepEqual(times('7:00-9:30'), ['07:00', '09:30']);
  assert.deepEqual(times('0700-0930'), ['07:00', '09:30']);
  assert.deepEqual(times('13:00 — 14:30'), ['13:00', '14:30']);
  assert.deepEqual(times('1:00 PM to 2:00 PM'), ['13:00', '14:00']);
  assert.deepEqual(times('7 to 9:30'), ['07:00', '09:30']);
  assert.equal(times('A.Y. 2024-2025'), null);
});

test('day formats in a plain list', () => {
  const r = parseLines('Lab MWF 8:00-9:00\nThesis T.TH 1:00-2:00 PM\nEng Lunes 9:00-10:00', NOW);
  assert.deepEqual(r.map(x => x.day), [1, 3, 5, 2, 4, 1]);
});

test('exam with date and type', () => {
  const r = parseLines('Calculus 1 Prelim Jan 4 9:00 AM Room 204', NOW);
  assert.deepEqual([r[0].kind, r[0].subject, r[0].date, r[0].type, r[0].start, r[0].room], ['exam', 'Calculus 1', '2027-01-04', 'Prelim', '09:00', 'Room 204']);
});

test('header row "Day 7:00 – 10:30 AM" never becomes a class', () => {
  const r = parseLines('Day 7:00 – 10:30 AM', NOW);
  assert.equal(r.length, 0);
  assert.ok(problems({ kind: 'class', subject: 'Day', day: -1, date: '', type: '', start: '07:00', end: '10:30', room: '' }).includes('looks like a table header'));
});

test('validation flags bad items with a reason', () => {
  const base = { kind: 'class', subject: 'Math', day: 1, date: '', type: '', start: '09:00', end: '10:00', room: '' };
  assert.deepEqual(problems(base), []);
  assert.ok(problems({ ...base, end: '08:00' }).includes('ends before it starts'));
  assert.ok(problems({ ...base, day: -1 }).includes('day not found'));
  assert.ok(problems({ ...base, start: '02:00', end: '03:00' }).includes('time outside 06:00 to 22:00'));
});

test('day columns layout is found by position', () => {
  const words = [w('Monday', 100, 10), w('Tuesday', 200, 10), w('Wednesday', 300, 10), w('8:00-9:00', 20, 50), w('Math', 102, 50), w('Rm', 100, 60), w('204', 112, 60), w('Art', 298, 52)];
  const r = detect(words, [], '');
  assert.equal(r.layout, 'dayColumns');
  assert.deepEqual(r.items.map(x => [x.subject, x.day, x.start, x.room]).sort(), [['Art', 3, '08:00', ''], ['Math', 1, '08:00', 'Rm 204']]);
});

// --- CpE timetable: days down the side, time columns across the top ---
const row = { Mon: [228, 385], Tue: [386, 543], Wed: [544, 681], Thu: [682, 829], Fri: [830, 950] };
const col = { A: [183, 410], B: [410, 620], C: [620, 858], D: [858, 1070], E: [1070, 1295], F: [1295, 1520] };
function cell(day, c1, c2, lines) {
  const [top] = row[day];
  return lines.map((t, i) => L(t, col[c1][0] + 10, col[c2][1] - 10, top + 30 + i * 20));
}
const cpe = [
  ...[['Mon', 'A', 'B', ['CpE 03', 'Object-Oriented Programming', '(7:00 AM – 10:00 AM)', 'Lab-11']],
    ['Mon', 'C', 'C', ['PE 02', 'PathFIT', '(10:00 AM – 12:00 PM)', 'GYM/Audi']],
    ['Mon', 'F', 'F', ['EngMath 03', 'Calculus 2', '(4:00 PM – 5:30 PM)', 'CE-21']],
    ['Tue', 'A', 'A', ['EngMath 05', 'Engineering', 'Data Analysis', '(7:00 AM – 8:30 AM)', 'CE-23']],
    ['Tue', 'B', 'B', ['EngPhys 01', 'Physics for', 'Engineers 1', '(8:30 AM – 10:00 AM)', 'CSM-111 Lab']],
    ['Tue', 'C', 'C', ['CpE 04', 'Discrete Mathematics', '(10:00 AM – 11:30 AM)', 'CE-21']],
    ['Tue', 'E', 'E', ['GE 07', 'Science, Technology', 'and Society', '(3:00 PM – 5:00 PM)', 'CE-23']],
    ['Wed', 'A', 'B', ['CpE 03', 'Object-Oriented Programming', '(7:00 AM – 10:00 AM)', 'Lab-11']],
    ['Wed', 'C', 'D', ['EngPhys 01', 'Physics for Engineers 1', '(10:00 AM – 1:00 PM)', 'CSM-112']],
    ['Thu', 'A', 'A', ['EngMath 05', 'Engineering', 'Data Analysis', '(7:00 AM – 8:30 AM)', 'CE-23']],
    ['Thu', 'B', 'B', ['EngPhys 01', 'Physics for', 'Engineers 1', '(8:30 AM – 10:00 AM)', 'CSM-111 Lab']],
    ['Thu', 'C', 'C', ['CpE 04', 'Discrete Mathematics', '(10:00 AM – 11:30 AM)', 'CE-21']],
    ['Thu', 'F', 'F', ['EngMath 03', 'Calculus 2', '(4:00 PM – 5:30 PM)', 'CE-21']],
    ['Fri', 'D', 'D', ['GE 07', 'Science, Technology', 'and Society', '(1:00 PM – 2:00 PM)', '(VLE / ONLINE)']]]
    .flatMap(([d, a, b, t]) => cell(d, a, b, t)),
  // mga header ng oras at pamagat: hindi dapat maging klase
  L('CpE – Computer Engineering', 50, 600, 40), L('Weekly Class Timetable', 50, 400, 70),
  L('Day', 40, 80, 190), L('7:00 – 10:30 AM', 200, 380, 190), L('8:30 – 10:00 AM', 420, 600, 190),
  L('10:00 – 11:30 AM', 640, 840, 190), L('1:00 – 2:00 PM', 880, 1050, 190), L('3:00 – 5:00 PM', 1090, 1270, 190), L('4:00 – 5:30 PM', 1310, 1500, 190),
  L('Monday', 25, 150, 307), L('Tuesday', 25, 150, 463), L('Wednesday', 25, 150, 620), L('Thursday', 25, 150, 756), L('Friday', 25, 150, 890),
];

test('CpE timetable: exactly 14 classes, right days, times and rooms', () => {
  const r = detect([], cpe, cpe.map(l => l.text).join('\n'), NOW);
  assert.equal(r.layout, 'dayRows');
  assert.equal(r.items.length, 14);
  assert.equal(r.valid, 14);
  const byDay = [0, 1, 2, 3, 4, 5, 6].map(d => r.items.filter(x => x.day === d).length);
  assert.deepEqual(byDay, [0, 3, 4, 2, 4, 1, 0]);
  const find = (code, day) => r.items.find(x => x.subject.startsWith(code) && x.day === day);
  assert.deepEqual([find('CpE 03', 1).start, find('CpE 03', 1).end, find('CpE 03', 1).room], ['07:00', '10:00', 'Lab-11']);
  assert.deepEqual([find('PE 02', 1).start, find('PE 02', 1).end, find('PE 02', 1).room], ['10:00', '12:00', 'GYM/Audi']);
  assert.deepEqual([find('EngPhys 01', 3).start, find('EngPhys 01', 3).end, find('EngPhys 01', 3).room], ['10:00', '13:00', 'CSM-112']);
  assert.deepEqual([find('GE 07', 5).start, find('GE 07', 5).room], ['13:00', 'VLE / ONLINE']);
  assert.ok(r.items.every(x => x.subject.length > 3 && !/^(day|time|room)\b/i.test(x.subject)));
  assert.equal(r.problems.length, 0);
});

test('a plain list with a header line still picks the right items', () => {
  const r = detect([], [], 'Subject Time Room\nMath MWF 8:00-9:00 Rm 204\nPhysics T.TH 1:00-2:30 PM Lab 1', NOW);
  assert.equal(r.valid, 5);
  assert.equal(r.items.filter(x => x.subject === 'Math').length, 3);
});

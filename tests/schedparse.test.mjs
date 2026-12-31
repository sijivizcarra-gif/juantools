import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGrid, parseLines, times } from '../src/lib/schedParse.ts';
test('times with and without AM/PM', () => { assert.deepEqual(times('8:00-9:30'), ['08:00', '09:30']); assert.deepEqual(times('1-2:30pm'), ['13:00', '14:30']); assert.deepEqual(times('11:00 - 1:00 PM'), ['11:00', '13:00']); });
test('list lines, day headings and exams', () => {
  const r = parseLines('Math MWF 8:00-9:00 Rm 204\nTuesday\nPhysics 1:00-2:30\nMidterm English Jan 12 9:00 AM', new Date(2026, 11, 30));
  assert.equal(r.filter(x => x.subject === 'Math').length, 3);
  assert.deepEqual([r[3].subject, r[3].day, r[3].start], ['Physics', 2, '13:00']);
  assert.deepEqual([r[4].kind, r[4].subject, r[4].date, r[4].type], ['exam', 'English', '2027-01-12', 'Midterm']);
});
test('table with day columns', () => {
  const w = (text, x, y) => ({ text, x, y });
  const r = parseGrid([w('Monday', 100, 10), w('Tuesday', 200, 10), w('Wednesday', 300, 10), w('8:00-9:00', 20, 50), w('Math', 102, 50), w('Art', 298, 52), w('10:00-11:00', 20, 90), w('PE', 200, 90)]);
  assert.deepEqual(r.map(x => [x.subject, x.day, x.start]).sort(), [['Art', 3, '08:00'], ['Math', 1, '08:00'], ['PE', 2, '10:00']]);
});
test('a lab room does not swallow the hour', () => {
  const r = parseLines('AP Lab 10:00 AM\nMath Rm 204 8:00-9:00', new Date(2026, 11, 30));
  assert.equal(r[0].start, '10:00');
  assert.deepEqual([r[1].room, r[1].start], ['Rm 204', '08:00']);
});
test('exam type is optional', () => {
  const r = parseLines('English Jan 12 9:00 AM', new Date(2026, 11, 30));
  assert.deepEqual([r[0].kind, r[0].subject, r[0].date, r[0].type], ['exam', 'English', '2027-01-12', '']);
});

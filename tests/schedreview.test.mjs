import test from 'node:test';
import assert from 'node:assert/strict';
import { review, LAYOUT_NAME } from '../src/lib/schedReview.ts';
import { problems } from '../src/lib/schedLayout.ts';

const ok = (id, extra = {}) => ({ id, keep: true, kind: 'class', subject: 'Math', day: 1, date: '', type: '', start: '08:00', end: '09:00', room: 'CE 22', ...extra });

test('all valid rows can be saved', () => {
  const r = review([ok('a'), ok('b', { subject: 'Physics', day: 2 })]);
  assert.equal(r.canSave, true);
  assert.equal(r.kept, 2);
  assert.equal(r.flagged, 0);
});

test('a flagged kept row blocks saving and gives a reason', () => {
  const r = review([ok('a'), ok('b', { subject: 'Day', start: '07:00', end: '10:30' })]);
  assert.equal(r.canSave, false);
  assert.equal(r.flagged, 1);
  assert.ok(r.problems.b.includes('looks like a table header'));
  assert.equal(r.problems.a, undefined);
});

test('removing a flagged row (keep = false) allows saving the rest', () => {
  const r = review([ok('a'), ok('b', { day: -1, keep: false })]);
  assert.equal(r.canSave, true);
  assert.equal(r.kept, 1);
  assert.equal(r.flagged, 0);
});

test('fixing the day clears the problem', () => {
  assert.equal(review([ok('a', { day: -1 })]).canSave, false);
  assert.equal(review([ok('a', { day: 3 })]).canSave, true);
});

test('time outside 06:00 to 22:00 and end before start are flagged', () => {
  assert.equal(review([ok('a', { start: '23:00', end: '23:30' })]).canSave, false);
  assert.equal(review([ok('a', { start: '10:00', end: '09:00' })]).canSave, false);
});

test('exam needs a date and a time', () => {
  const exam = { id: 'e', keep: true, kind: 'exam', subject: 'Math', day: 1, date: '', type: 'Midterm', start: '08:00', end: '', room: '' };
  assert.equal(review([exam]).canSave, false);
  assert.equal(review([{ ...exam, date: '2027-01-03' }]).canSave, true);
  assert.equal(review([{ ...exam, date: '2027-01-03', start: '' }]).canSave, false);
});

test('nothing kept means nothing to save', () => {
  const r = review([ok('a', { keep: false })]);
  assert.equal(r.canSave, false);
  assert.equal(r.kept, 0);
});

test('layout names are readable', () => {
  assert.deepEqual(Object.values(LAYOUT_NAME), ['Day rows', 'Day columns', 'List']);
});

test('a time outside 06:00 to 22:00 is reported once even if both times are outside', () => {
  const why = problems({ ...ok('a'), start: '23:00', end: '23:30' });
  assert.equal(why.filter(x => x.startsWith('time outside')).length, 1);
});

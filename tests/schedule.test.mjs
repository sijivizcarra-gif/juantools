import test from 'node:test';
import assert from 'node:assert';
import { classDays, dayName, nextClass, overlap, until } from '../src/lib/schedule.ts';
const c = { id: 'a', subject: 'Math', day: 4, start: '08:00', end: '09:00', room: '' };
test('next class crosses the year end and skips a finished one', () => {
  assert.equal(nextClass([c], new Date(2026, 11, 30, 23, 59)).when.getDate(), 31);
  assert.equal(nextClass([c], new Date(2026, 11, 31, 9, 0)).when.getDate(), 7);
});
test('overlap and countdown', () => {
  assert.ok(overlap([c], { ...c, id: 'b', start: '08:45', end: '10:00' }));
  assert.ok(!overlap([c], { ...c, id: 'b', start: '09:00', end: '10:00' }));
  assert.equal(until(90 * 60000), '1h 30m');
});
test('class days default to Monday to Saturday and can include Sunday', () => {
  assert.deepEqual(classDays(null), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(classDays('[0,5,1]'), [1, 5, 0]);
  assert.deepEqual(classDays('[]'), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(classDays('broken'), [1, 2, 3, 4, 5, 6]);
  assert.equal(dayName(0), 'Sun');
  assert.equal(nextClass([{ ...c, day: 0 }], new Date(2026, 11, 31)).when.getDay(), 0);
});

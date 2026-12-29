import test from 'node:test';
import assert from 'node:assert/strict';
import { countdown, dueAt, minutesLeft } from '../src/lib/deadlines.ts';

test('deadline countdown uses day, hour and minute', () => {
  const now = new Date(2027, 0, 1, 10, 0).getTime();
  assert.equal(countdown({ date: '2027-01-03', time: '13:15' }, now), '2d 3h 15m left');
  assert.equal(countdown({ date: '2027-01-01', time: '10:45' }, now), '45m left');
  assert.equal(countdown({ date: '2027-01-01', time: '08:30' }, now), '1h 30m overdue');
  // An old deadline with no time lasts the whole day.
  assert.ok(minutesLeft({ date: '2027-01-01' }, now) > 800);
  assert.ok(dueAt({ date: '2027-01-01' }) > dueAt({ date: '2027-01-01', time: '23:00' }));
});

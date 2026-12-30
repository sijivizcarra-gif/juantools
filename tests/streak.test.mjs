import test from 'node:test';
import assert from 'node:assert/strict';
import { count, today } from '../src/lib/streak.ts';

test('streak counts Philippine days and stays alive until the day ends', () => {
  const now = Date.parse('2026-12-30T10:00:00+08:00');
  assert.equal(today(Date.parse('2026-12-29T17:00:00Z')), '2026-12-30');
  assert.equal(count(['2026-12-28', '2026-12-29', '2026-12-30'], now), 3);
  assert.equal(count(['2026-12-28', '2026-12-29'], now), 2);
  assert.equal(count(['2026-12-27'], now), 0);
});

test('a freeze earned after 7 days covers one missed day, not two', async () => {
  const { status } = await import('../src/lib/streak.ts');
  const week = [1, 2, 3, 4, 5, 6, 7].map(d => `2026-01-0${d}`), at = d => Date.parse(`2026-01-${d}T02:00:00Z`);
  assert.deepEqual(status(week, at('07')), { n: 7, freezes: 1 });
  assert.deepEqual(status([...week, '2026-01-09'], at('09')), { n: 8, freezes: 0 });
  assert.equal(status(week, at('10')).n, 0);
});

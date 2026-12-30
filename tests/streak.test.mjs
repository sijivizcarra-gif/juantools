import test from 'node:test';
import assert from 'node:assert/strict';
import { count, today } from '../src/lib/streak.ts';

test('streak counts Philippine days and stays alive until the day ends', () => {
  const now = Date.parse('2026-12-30T10:00:00+08:00');
  assert.equal(today(Date.parse('2026-12-29T17:00:00Z')), '2026-12-30');
  assert.equal(count(['2026-12-28', '2026-12-29', '2026-12-30'], now), 3);
  assert.equal(count(['2026-12-28', '2026-12-29'], now), 2);
  assert.equal(count(['2026-12-20'], now), 0);
});

const at = d => Date.parse(`2026-01-${d}T02:00:00Z`), days = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `2026-01-${String(from + i).padStart(2, '0')}`);

test('three freezes a month cover missed days, then the streak goes back to 0', async () => {
  const { status } = await import('../src/lib/streak.ts');
  assert.deepEqual(status(days(1, 7), at('11')), { n: 7, limit: 3, freezes: 0 }); // 8, 9, 10 naliban
  assert.equal(status(days(1, 7), at('12')).n, 0);
  assert.equal(status([...days(1, 7), '2026-01-09', '2026-01-11', '2026-01-13'], at('13')).n, 10);
  assert.equal(status([...days(1, 7), '2026-01-09', '2026-01-11', '2026-01-13', '2026-01-15'], at('15')).n, 1);
});
test('freezes come back each month', async () => {
  const { status } = await import('../src/lib/streak.ts');
  const s = status([...days(1, 27), '2026-01-31', '2026-02-04'], Date.parse('2026-02-04T02:00:00Z'));
  assert.equal(s.n, 29); assert.equal(s.freezes, 0);
});
test('five freezes from 100 days', async () => {
  const { status } = await import('../src/lib/streak.ts');
  const long = Array.from({ length: 100 }, (_, i) => new Date(Date.parse('2025-09-24') + i * 86_400_000).toISOString().slice(0, 10)); // hanggang 2026-01-01
  assert.deepEqual(status(long, Date.parse('2026-01-07T02:00:00Z')), { n: 100, limit: 5, freezes: 0 });
  assert.equal(status(long, Date.parse('2026-01-08T02:00:00Z')).n, 0);
});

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

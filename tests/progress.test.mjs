import test from 'node:test';
import assert from 'node:assert';
import { trend } from '../src/lib/progress.ts';
const q = (at, score) => ({ at, score, total: 10, name: 'x' });
test('compares only with six or more quizzes', () => {
  assert.equal(trend([1, 2, 3, 4, 5].map(i => q(i, 5))).change, undefined);
  const t = trend([q(1, 5), q(2, 5), q(3, 5), q(4, 8), q(5, 8), q(6, 8)]);
  assert.equal(t.now, 80);
  assert.equal(t.change, 30);
});

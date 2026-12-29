import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, merge, snap } from '../src/lib/syncRule.ts';
const J = JSON.stringify, P = JSON.parse;

test('bug 1: edits on two devices are a conflict, not an overwrite', () => {
  assert.equal(decide('b', 'c', 'a'), 'merge');
  assert.equal(decide('b', 'gone', 'a'), 'push');   // edited here, deleted there: keep
});
test('bug 1: additions, edits and deletions all survive', () => {
  const base = [{ id: 1, t: 'x' }, { id: 2, done: false }, { id: 3 }];
  const phone = [{ id: 1, t: 'x' }, { id: 2, done: true }, { id: 4 }];   // edit 2, delete 3, add 4
  const cloud = [{ id: 2, done: false }, { id: 3 }, { id: 5 }];          // delete 1, add 5
  const out = P(merge(J(phone), J(cloud), snap(J(base))));
  assert.deepEqual(out.map(x => x.id).sort(), [2, 4, 5]);
  assert.equal(out.find(x => x.id === 2).done, true);
});
test('bug 2: first-login combine keeps both nested lists', () => {
  const out = P(merge(J({ budget: 100, list: [{ id: 1, name: 'A' }] }), J({ budget: 200, list: [{ id: 2, name: 'B' }] })));
  assert.equal(out.budget, 200);
  assert.deepEqual(out.list.map(x => x.name).sort(), ['A', 'B']);
});
test('same entry written on both sides: both texts are kept', () => {
  const out = P(merge(J([{ id: 1, text: 'phone' }]), J([{ id: 1, text: 'tablet' }]), snap(J([{ id: 1, text: 'old' }]))));
  assert.deepEqual(out.map(x => x.text).sort(), ['phone', 'tablet']);
});

test('bug 5: new phones start empty, only the untouched sample is cleared', async () => {
  const { baon, isSample } = await import('../src/data/baon.ts');
  assert.deepEqual([baon.budget, baon.list.length], [0, 0]);
  const sample = { budget: 500, list: [{ name: 'Lunch', amount: 75 }, { name: 'Transport', amount: 40 }, { name: 'Print', amount: 15 }] };
  assert.equal(isSample(sample), true);
  assert.equal(isSample({ ...sample, budget: 600 }), false);
});

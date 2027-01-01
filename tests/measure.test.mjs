import test from 'node:test';
import assert from 'node:assert/strict';
import { measure } from '../src/math/measure.ts';
import { toGrid } from '../src/math/paper.ts';

test('line shows its length in paper units', () => {
  assert.equal(measure('line', 0, 0, 3, 4), '5');
});
test('rectangle, ellipse and triangle show size and area', () => {
  assert.equal(measure('rect', 0, 0, 10, 20), '10 × 20 · A 200');
  assert.equal(measure('ellipse', 0, 0, 10, 10), '10 × 10 · A 79');
  assert.equal(measure('triangle', 0, 0, 10, 20), '10 × 20 · A 100');
});
test('grid snap rounds to the nearest 32 units', () => {
  assert.equal(toGrid(40), 32);
  assert.equal(toGrid(48), 64);
  assert.equal(toGrid(-20), -32);
});

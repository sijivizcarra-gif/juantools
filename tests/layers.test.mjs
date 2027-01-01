import test from 'node:test';
import assert from 'node:assert/strict';
import { shown, LAYERS } from '../src/math/layers.ts';

test('items are on layer 1 unless moved, and hidden layers are left out', () => {
  assert.equal(LAYERS, 3);
  assert.equal(shown(undefined, undefined), true);
  assert.equal(shown(1, [1]), false);
  assert.equal(shown(2, [1]), true);
  assert.equal(shown(0, [0]), false);
});

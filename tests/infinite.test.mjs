import test from 'node:test';
import assert from 'node:assert';
import { area, extent, newPage, ROOM } from '../src/math/model.ts';
test('old and fixed pages keep their size; infinite pages get room', () => {
  const page = newPage();
  assert.deepEqual(area(page), [0, 0, 800, 1130]);
  assert.deepEqual(area({ ...page, infinite: true }), [-ROOM, -ROOM, 800 + ROOM, 1130 + ROOM]);
  assert.deepEqual(extent({ ...page, infinite: true }), [0, 0, 800, 1130]);
});

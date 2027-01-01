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

import { rulerHit, rulerEnd, moveRuler, pointRuler } from '../src/math/ruler.ts';
const flat = { x: 0, y: 0, angle: 0, len: 100 };
test('ruler: the end grabs for any input, the body only for touch', () => {
  assert.equal(rulerHit(flat, 100, 0, 10, false), 'end');
  assert.equal(rulerHit(flat, 50, 5, 10, false), null);
  assert.equal(rulerHit(flat, 50, 5, 10, true), 'body');
  assert.equal(rulerHit(flat, 50, 60, 10, true), null);
});
test('ruler: its end follows the angle, and moving keeps the shape', () => {
  const [ex, ey] = rulerEnd({ x: 0, y: 0, angle: Math.PI / 2, len: 10 });
  assert.ok(Math.abs(ex) < 1e-9 && Math.abs(ey - 10) < 1e-9);
  assert.deepEqual(moveRuler(flat, 5, 7), { x: 5, y: 7, angle: 0, len: 100 });
});
test('ruler: dragging the end snaps near 15 degree steps', () => {
  assert.equal(pointRuler(flat, 100, 3).angle, 0);
  assert.ok(Math.abs(pointRuler(flat, 100, 100).angle - Math.PI / 4) < 1e-9);
});

import { gaugeHit } from '../src/math/ruler.ts';
test('protractor and compass: the end turns them, a finger moves them', () => {
  assert.equal(gaugeHit('protractor', flat, 50, 50, 10, true), 'body');
  assert.equal(gaugeHit('protractor', flat, 50, 50, 10, false), null);
  assert.equal(gaugeHit('compass', flat, 100, 0, 10, false), 'end');
  assert.equal(gaugeHit('compass', flat, 50, 50, 10, true), null);
  assert.equal(gaugeHit('compass', flat, 0, 5, 10, true), 'body');
});

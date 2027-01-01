import test from 'node:test';
import assert from 'node:assert/strict';
import { inkOn, inkOnClear, isDark, pattern, PAPERS } from '../src/math/paper.ts';

test('dark ink is drawn white on black paper, the stored color stays', () => {
  assert.equal(inkOn('#1e1b2e', true), '#ffffff');
  assert.equal(inkOn('#000', true), '#ffffff');
  assert.equal(inkOn('#1d63b8', true), '#1d63b8');
  assert.equal(inkOn('#1e1b2e', false), '#1e1b2e');
  assert.equal(inkOn('not a color', true), 'not a color');
});

test('only black paper is dark, old pages without a color are white', () => {
  assert.equal(isDark('black'), true);
  assert.equal(isDark('white'), false);
  assert.equal(isDark(undefined), false);
});

test('the four old papers come first, then the four new ones', () => {
  assert.deepEqual(PAPERS, ['blank', 'grid', 'lined', 'axes', 'dot', 'graph', 'isometric', 'polar']);
});

test('blank paper has no pattern and lined has only horizontal lines', () => {
  const blank = pattern('blank', [0, 0, 320, 320]);
  assert.equal(blank.minor.length + blank.bold.length + blank.dots.length + blank.rings.length, 0);
  const lined = pattern('lined', [0, 0, 320, 320]);
  assert.equal(lined.minor.length, 10);
  assert.ok(lined.minor.every(([, y1, , y2]) => y1 === y2));
});

test('grid and axes share the same lines', () => {
  assert.equal(pattern('grid', [0, 0, 320, 320]).minor.length, 20);
  assert.deepEqual(pattern('axes', [0, 0, 320, 320]), pattern('grid', [0, 0, 320, 320]));
});

test('dot paper has a dot on every 32 units', () => {
  const dots = pattern('dot', [0, 0, 320, 320]).dots;
  assert.equal(dots.length, 100);
  assert.deepEqual(dots[0], [0, 0]);
});

test('graph paper makes every fifth line bold', () => {
  const g = pattern('graph', [0, 0, 320, 320]);
  assert.equal(g.minor.length, 16);
  assert.equal(g.bold.length, 4);
});

test('isometric paper has three families of lines that cover the area', () => {
  const iso = pattern('isometric', [0, 0, 320, 320]);
  assert.ok(iso.minor.length > 30);
  assert.ok(iso.minor.every(s => s.every(Number.isFinite)));
  assert.equal(iso.bold.length + iso.dots.length + iso.rings.length, 0);
});

test('polar paper has rings every 32 units and 12 rays from the middle', () => {
  const p = pattern('polar', [0, 0, 320, 320]);
  assert.equal(p.rings.length, 7);
  assert.equal(p.minor.length, 12);
  assert.deepEqual(p.rings[0], [160, 160, 32]);
});

test('transparent PNG draws bright ink dark so it shows on white', () => {
  assert.equal(inkOnClear('#ffffff'), '#1e1b2e');
  assert.equal(inkOnClear('#1d63b8'), '#1d63b8');
  assert.equal(inkOnClear('bogus'), 'bogus');
});

test('polar rings can start from a fixed center, not the visible part', () => {
  assert.deepEqual(pattern('polar', [100, 100, 420, 420], [0, 0]).rings[0], [0, 0, 32]);
});

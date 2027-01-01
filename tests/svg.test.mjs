import test from 'node:test';
import assert from 'node:assert/strict';
import { pageSvg } from '../src/math/svg.ts';

const page = (extra = {}) => ({ id: 'p', w: 800, h: 1130, paper: 'blank', items: [], ...extra });
test('a blank white page is a white rectangle inside an svg', () => {
  const s = pageSvg(page());
  assert.ok(s.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.match(s, /<rect x="0" y="0" width="800" height="1130" fill="#ffffff"\/>/);
});
test('black paper uses the dark background and light pattern', () => {
  const s = pageSvg(page({ color: 'black', paper: 'grid' }));
  assert.match(s, /fill="#0f0e17"/);
  assert.match(s, /stroke="#2a3142"/);
});
test('ink is written as paths, and text is escaped', () => {
  const stroke = { t: 'stroke', hi: false, color: '#1d63b8', size: 3, pts: [10, 10, 0.5, 20, 20, 0.5, 30, 30, 0.5, 40, 40, 0.5] };
  const s = pageSvg(page({ items: [stroke, { t: 'text', color: '#1e1b2e', size: 20, pts: [50, 50], text: '<b>x & y</b>' }] }));
  assert.match(s, /<path d="M10 10 Q20 20/);
  assert.match(s, /&lt;b&gt;x &amp; y&lt;\/b&gt;/);
});
test('dark ink is drawn white on black paper in the svg too', () => {
  const s = pageSvg(page({ color: 'black', items: [{ t: 'stroke', hi: false, color: '#1e1b2e', size: 3, pts: [0, 0, 0.5, 9, 9, 0.5, 20, 20, 0.5, 30, 30, 0.5] }] }));
  assert.match(s, /stroke="#ffffff"/);
});

test('a hidden layer is left out of the svg', () => {
  const stroke = (layer, color) => ({ t: 'stroke', hi: false, color, size: 3, layer, pts: [0, 0, 0.5, 9, 9, 0.5, 20, 20, 0.5, 30, 30, 0.5] });
  const s = pageSvg(page({ hidden: [1], items: [stroke(0, '#111111'), stroke(1, '#222222')] }));
  assert.match(s, /#111111/);
  assert.doesNotMatch(s, /#222222/);
});
test('a LaTeX text is left out of the svg because it lives on screen only', () => {
  const s = pageSvg(page({ items: [{ t: 'text', color: '#1e1b2e', size: 20, pts: [10, 10], text: '$x^2$', tex: true }, { t: 'text', color: '#1e1b2e', size: 20, pts: [10, 50], text: 'plain' }] }));
  assert.doesNotMatch(s, /x\^2/);
  assert.match(s, />plain</);
});

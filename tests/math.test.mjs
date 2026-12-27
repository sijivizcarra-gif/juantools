import test from 'node:test';
import assert from 'node:assert/strict';
import handle from '../src/math/juancalc/engine.js';
import { recognize } from '../src/math/shape.ts';
import { extent, unused, move } from '../src/math/model.ts';

const T = [['25+75','100'],['sin(90)','1'],['asin(1)','90'],['ln(e)','1'],['log10(1000)','3'],['log(8,2)','3'],['sqrt(16)','4'],['nthRoot(27,3)','3'],['5!','120'],
['combinations(5,2)','10'],['permutations(5,2)','20'],['gcd(12,18)','6'],['lcm(4,6)','12'],['7 mod 3','1'],['mean(1,2,3)','2'],['median(1,5,9)','5'],
['det([1,2;3,4])','-2'],['rank([1,2;2,4])','1'],['trace([1,2;3,4])','5'],['transpose([1,2;3,4])','[[1, 3], [2, 4]]'],['[1,2;3,4]^(-1)','[[-2, 1], [1.5, -0.5]]'],
['eigen([2,0;0,3])','[2, 3]'],['dot([1,2,3],[4,5,6])','32'],['cross([1,0,0],[0,1,0])','[0, 0, 1]'],['norm([3,4])','5'],
['integral("x^2",0,3)','9'],['diff("x^2",3)','6'],['sigma("x",1,10)','55'],['product("x",1,5)','120'],['limit("sin(x)/x",0)','1','RAD'],['solve("x^2-4",-100,100)','[-2, 2]'],
['derivative("x^2","x")','2 * x'],['simplify("2x+3x")','5 * x'],['(1+i)*(1-i)','2'],['5 inch to cm','12.7 cm']];
test('JuanCalc engine', () => {
  for (const [expr, want, angle = 'DEG'] of T) assert.equal(handle({ expr, angle }).result, want, expr);
  assert.throws(() => handle({ expr: 'import("x")' }));
});

let seed = 1;
const noise = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 3;
const draw = (v, jitter = true) => {
  const pts = [];
  for (let k = 0; k + 1 < v.length; k++) for (let i = 0; i < 20; i++)
    pts.push(v[k][0] + (v[k + 1][0] - v[k][0]) * i / 20 + (jitter ? noise() : 0), v[k][1] + (v[k + 1][1] - v[k][1]) * i / 20 + (jitter ? noise() : 0), 0.5);
  return { t: 'stroke', hi: false, color: '#000', size: 3, pts };
};
const around = (rx, ry) => Array.from({ length: 41 }, (_, k) => [300 + rx * Math.cos(k / 20 * Math.PI), 300 + ry * Math.sin(k / 20 * Math.PI)]);
const name = (v, before = []) => recognize(draw(v), before, 1)?.name ?? null;

test('shapes', () => {
  assert.equal(name([[100, 100], [320, 108]]), 'Line');
  assert.equal(name(around(90, 90)), 'Circle');
  assert.equal(name(around(130, 70)), 'Ellipse');
  assert.equal(name([[100, 100], [260, 100], [260, 220], [100, 220], [100, 100]]), 'Rectangle');
  assert.equal(name([[180, 100], [260, 100], [260, 220], [100, 220], [100, 100], [180, 100]]), 'Rectangle');
  assert.equal(name([[200, 100], [300, 270], [90, 270], [200, 100]]), 'Triangle');
  const tilted = recognize(draw([[200, 100], [300, 200], [220, 280], [120, 180], [200, 100]]), [], 1);
  assert.equal(tilted.name, 'Rectangle');
  assert.equal(tilted.items[0].kind, 'poly');
});
test('math symbols', () => {
  assert.equal(name([[150, 108], [135, 100], [124, 105], [118, 118], [115, 140], [113, 160], [111, 180], [106, 205], [99, 216], [88, 220], [80, 212]]), 'Integral');
  assert.equal(name([[100, 160], [112, 150], [130, 200], [160, 90], [280, 92]]), 'Square root');
  assert.equal(name([[100, 160], [130, 200], [160, 90], [280, 92]]), 'Square root');
  assert.equal(name([[200, 100], [100, 100], [155, 170], [100, 240], [200, 240]]), 'Sigma');
  const eight = Array.from({ length: 61 }, (_, k) => { const t = k / 30 * Math.PI, d = 1 + Math.sin(t) ** 2; return [300 + 90 * Math.cos(t) / d, 300 + 120 * Math.sin(t) * Math.cos(t) / d]; });
  assert.equal(name(eight), 'Infinity');
  assert.equal(name([[260, 102], [258, 180]], [draw([[100, 100], [200, 100]]), draw([[120, 101], [112, 180]])]), 'Line');
  assert.equal(name([[170, 102], [168, 180], [180, 185]], [draw([[100, 100], [200, 100]]), draw([[130, 101], [122, 180]])]), 'Pi');
});
test('handwriting is left alone', () => {
  assert.equal(name([[100, 100], [110, 120], [120, 100]]), null); // small v
  assert.equal(name(around(12, 14)), null); // small o
  assert.equal(name([[100, 100], [100, 220], [200, 220]]), null); // L
  assert.equal(name([[100, 100], [150, 220], [200, 100]]), null); // V
  assert.equal(name([[100, 200], [130, 100], [160, 200], [190, 100], [220, 200], [250, 100]]), null); // scribble
  assert.equal(name([[200, 110], [160, 100], [110, 125], [150, 160], [200, 195], [150, 225], [100, 210]]), null); // large S
});
test('page extent and unused backgrounds', () => {
  const page = { id: 'p', w: 800, h: 1130, paper: 'grid', items: [] };
  assert.deepEqual(extent(page), [0, 0, 800, 1130]);
  const out = { ...page, items: [draw([[-200, -50], [900, 1400]], false)] };
  const [x1, y1, x2, y2] = extent(out);
  assert.ok(x1 < -200 && y1 < -50 && x2 > 855 && y2 > 1335);
  assert.ok(extent({ ...page, items: [move(out.items[0], -100, 0)] })[0] < x1);
  const note = { id: 'n', name: 'n', updated: 0, pages: [{ ...page, bg: 'a' }] };
  assert.deepEqual(unused(['a', 'b'], [note]), ['b']);
});

test('eraser: stroke, area and highlighter only', async () => {
  const { erase } = await import('../src/math/model.ts');
  const pen = draw([[0, 100], [200, 100]], false), hi = { ...draw([[0, 100], [200, 100]], false), hi: true };
  const items = [pen, hi];
  assert.equal(erase(items, [500, 500], [500, 500], 10, true, false), items);
  assert.equal(erase([pen], [100, 100], [100, 100], 10, false, false).length, 0);
  const cut = erase([pen], [100, 60], [100, 140], 10, true, false);
  assert.equal(cut.length, 2);
  assert.ok(cut.every(s => s.pts.every((v, k) => k % 3 !== 0 || Math.abs(v - 100) > 10)));
  assert.deepEqual(erase(items, [100, 100], [100, 100], 10, false, true), [pen]);
});

test('problem cards: bounds, eraser and style rules', async () => {
  const { erase, bounds, hits } = await import('../src/math/model.ts');
  const card = { t: 'problem', color: '#000', size: 0, pts: [24, 24], w: 752, h: 150, n: 1, q: 'q', a: 'a', steps: 's', open: false };
  assert.deepEqual(bounds(card), [24, 24, 776, 174]);
  assert.ok(hits(card, 100, 100, 1));
  assert.equal(erase([card], [100, 100], [100, 100], 10, false, false)[0], card);
  assert.deepEqual(extent({ w: 800, h: 1130, items: [card] }), [0, 0, 800, 1130]);
});

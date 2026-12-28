import test from 'node:test';
import assert from 'node:assert';
import { toTex } from '../src/math/juancalc/tex.js';

test('answers are rendered and written the short way', () => {
  assert.equal(toTex('6 * x'), '6x');
  assert.equal(toTex('2 * x * cos(x ^ 2)'), '2x\\cos\\left(x^{2}\\right)');
  assert.equal(toTex('0'), '0');
  assert.equal(toTex('1/2'), '\\frac{1}{2}');
  assert.equal(toTex('-3/4'), '\\frac{-3}{4}');
  assert.equal(toTex('(x - 2)(x + 3)'), '\\left(x - 2\\right)\\left(x + 3\\right)');
  assert.equal(toTex('x1 = 2\nx2 = -3'), '\\begin{gathered}x_{1} = 2\\\\x_{2} = -3\\end{gathered}');
  assert.equal(toTex('3 + 4i'), '3 + 4i');
  assert.equal(toTex('pi * r ^ 2'), '\\pi r^{2}');
  assert.equal(toTex('1.5e+21'), '1.5\\times10^{21}');
  assert.equal(toTex('[1, 2]'), '\\begin{bmatrix}1&2\\end{bmatrix}');
  assert.equal(toTex('2 * 3'), '2\\cdot 3');
});

test('plain messages stay as text', () => {
  for (const s of ['Invalid input', 'Lahat ng x ay solusyon', '12.7 cm', 'BIN 101  OCT 5  HEX 5']) assert.equal(toTex(s), null);
});

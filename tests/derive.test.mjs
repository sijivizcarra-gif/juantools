import test from 'node:test';
import assert from 'node:assert/strict';
import { derive, parse } from '../src/math/juancalc/derive.js';
import { toTex } from '../src/math/juancalc/tex.js';

const value = (e, x) => e.t === 'num' ? e.n / e.d : e.t === 'sym' ? { x, pi: Math.PI, e: Math.E }[e.name]
  : e.t === 'add' ? e.a.reduce((s, t) => s + value(t, x), 0) : e.t === 'mul' ? e.a.reduce((s, t) => s * value(t, x), 1)
  : e.t === 'pow' ? value(e.b, x) ** value(e.e, x) : fns[e.name](value(e.a, x));
let k = 1;
const fns = { ln: Math.log, abs: Math.abs, sin: v => Math.sin(v * k), cos: v => Math.cos(v * k), tan: v => Math.tan(v * k), sec: v => 1 / Math.cos(v * k), csc: v => 1 / Math.sin(v * k), cot: v => 1 / Math.tan(v * k),
  asin: v => Math.asin(v) / k, acos: v => Math.acos(v) / k, atan: v => Math.atan(v) / k, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh };
const cases = [['sin(x^2)', 0.7], ['cos(3x)', 0.7], ['tan(2x+1)', 0.3], ['asin(sqrt(3x+2))', -0.5], ['ln(x^2+1)', 0.7], ['e^(3x)', 0.4], ['sqrt(x^2+4)', 1.3], ['(3x+2)/(x-1)', 2.5],
  ['acos(x/2)', 0.3], ['atan(2x)', 0.4], ['x^x', 1.7], ['ln(sin(sqrt(x)))', 1.2], ['x*sqrt(1-x^2)', 0.4], ['sec(x)*csc(x)', 0.9]];
test('every derivative matches the slope, in RAD and DEG', () => {
  for (const angle of ['RAD', 'DEG']) for (const [f, x] of cases) {
    k = angle === 'DEG' ? Math.PI / 180 : 1;
    const at = t => value(parse(f), t), slope = (at(x + 1e-5) - at(x - 1e-5)) / 2e-5, got = value(parse(derive(f, angle)), x);
    assert.ok(Math.abs(got - slope) < 1e-4 * (1 + Math.abs(slope)), `${angle} ${f}: ${derive(f, angle)} = ${got}, slope ${slope}`);
    assert.notEqual(toTex(derive(f, angle)), null);
  }
});
test('the required form', () => {
  assert.equal(derive('asin(sqrt(3x+2))'), '3 / (2 * sqrt(3 * x + 2) * sqrt(-3 * x - 1))');
  assert.equal(derive('(3x+2)/(x-1)'), '-5 / (x - 1)^2');
});

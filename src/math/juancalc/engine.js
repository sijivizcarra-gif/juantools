import { all, create } from 'mathjs';
import { antiderivative, derivative } from './calculus.js';
import { derive } from './derive.js';
const math = create(all);
const BANNED = /^(import|createUnit|evaluate|parse|compile|reviver|resolve)$/;

function run({ expr, angle = 'DEG', ans = 0, mem = 0 }) {
  if (typeof expr !== 'string' || !expr.trim() || expr.length > 300) throw Error('Invalid input');
  const k = { DEG: Math.PI / 180, RAD: 1, GRAD: Math.PI / 200 }[angle] || 1;
  const clean = v => (typeof v === 'number' && Math.abs(v) < 1e-12 ? 0 : v);
  const scope = { Ans: ans, M: mem };
  for (const f of ['sin', 'cos', 'tan', 'sec', 'csc', 'cot'])
    scope[f] = x => {
      const v = clean(math[f](typeof x === 'number' ? x * k : x));
      return Math.abs(v) > 1e15 ? Infinity : v; // tan 90°, sec 90°, atbp.: walang sagot
    };
  for (const f of ['asin', 'acos', 'atan']) scope[f] = x => {
    const r = math[f](x); return typeof r === 'number' ? r / k : r;
  };
  const fx = s => {
    const c = safe(s).compile();
    return x => c.evaluate({ ...scope, x });
  };
  const slope = (f, x, h = 1e-5) => (f(x + h) - f(x - h)) / (2 * h);
  const loop = (s, a, b, start, op) => {
    if (b - a > 100000) throw Error('Range too large');
    const f = fx(s); let t = start;
    for (let i = a; i <= b; i++) t = op(t, f(i));
    return t;
  };
  Object.assign(scope, {
    ln: x => math.log(x),
    derivative: s => { const node = safe(s); try { return derive(node.toString(), angle); } catch { return derivative(math, node, angle); } },
    antiderivative: s => antiderivative(math, safe(s), angle),
    diff: (s, x) => +slope(fx(s), x).toPrecision(9),
    integral: (s, a, b) => { // Simpson
      const f = fx(s), n = 2000, h = (b - a) / n;
      let t = f(a) + f(b);
      for (let i = 1; i < n; i++) t += (i % 2 ? 4 : 2) * f(a + i * h);
      return clean(t * h / 3);
    },
    solve: (s, a = -100, b = 100) => { // real roots in [a,b]
      const f = fx(s), roots = [], n = 4000, h = (b - a) / n;
      const add = r => { if (!roots.some(q => Math.abs(q - r) < 1e-6)) roots.push(+r.toFixed(10)); };
      for (let i = 0; i < n; i++) {
        let l = a + i * h, r = l + h; const fl = f(l), fr = f(r);
        if (Math.abs(fl) < 1e-10) add(l);
        else if (fl * fr < 0) {
          for (let j = 0; j < 60; j++) { const m = (l + r) / 2; f(l) * f(m) <= 0 ? r = m : l = m; }
          if (Math.abs(f(l)) < 1e-6) add(l);
        }
      }
      if (Math.abs(f(b)) < 1e-10) add(b);
      return roots.length ? math.matrix(roots) : 'No sign-changing root found in range';
    },
    limit: (s, a) => {
      const f = fx(s);
      if (!Number.isFinite(a)) { // papuntang infinity
        const sign = a < 0 ? -1 : 1, p = f(sign * 1e6), q = f(sign * 1e7);
        if (Math.abs(p - q) < 2e-5 * (1 + Math.abs(q))) return +q.toFixed(5);
        if (Math.abs(q) > 1e5 && Math.abs(q) > 2 * Math.abs(p)) return q > 0 ? Infinity : -Infinity;
        throw Error('Limit does not appear to exist');
      }
      const l = f(a - 1e-7), r = f(a + 1e-7);
      if (!(Math.abs(l - r) < 1e-4)) throw Error('Limit does not appear to exist');
      return +((l + r) / 2).toFixed(6);
    },
    sigma: (s, a, b) => loop(s, a, b, 0, (t, v) => t + v),
    product: (s, a, b) => loop(s, a, b, 1, (t, v) => t * v),
    rank: m => {
      const A = m.toArray().map(r => [...r]); let rank = 0;
      for (let c = 0; c < A[0].length && rank < A.length; c++) {
        const p = A.findIndex((r, i) => i >= rank && Math.abs(r[c]) > 1e-10);
        if (p < 0) continue;
        [A[rank], A[p]] = [A[p], A[rank]];
        for (let i = rank + 1; i < A.length; i++) {
          const q = A[i][c] / A[rank][c];
          A[i] = A[i].map((v, j) => v - q * A[rank][j]);
        }
        rank++;
      }
      return rank;
    },
    eigen: m => math.eigs(m).values,
  });
  function safe(s) {
    const node = math.parse(s);
    node.traverse(n => {
      if ((n.isSymbolNode && BANNED.test(n.name)) || n.isAccessorNode || n.isAssignmentNode || n.isFunctionAssignmentNode)
        throw Error('Not allowed');
    });
    return node;
  }
  return { safe, scope, fx };
}

function handle(body) {
  const { safe, scope, fx } = run(body);
  if (body.graph) {
    const f = fx(body.expr);
    const lo = Number(body.min ?? -10), hi = Number(body.max ?? 10);
    if (!(hi > lo)) throw Error('Invalid range');
    return { points: Array.from({ length: 401 }, (_, i) => {
      const x = lo + (hi - lo) * i / 400;
      let y = null;
      try { y = f(x); } catch (_) {}
      return [x, Number.isFinite(y) ? y : null];
    }) };
  }
  let value = safe(body.expr).evaluate(scope);
  // Derivative at iba pang expression ang sagot: laging pinasimple.
  if (value?.isNode) value = math.simplify(value);
  if (typeof value === 'function') throw Error('Add parentheses and a value');
  // Tulad ng scientific calculator: hati sa zero at iba pang walang sagot ay Math ERROR, hindi ∞.
  if (typeof value === 'number' && !Number.isFinite(value) && !/limit|Infinity/.test(body.expr)) throw Error('Math ERROR');
  return {
    result: typeof value === 'string' ? value : math.format(value, { precision: 12 }),
    number: typeof value === 'number' ? value : null,
  };
}
export default handle;

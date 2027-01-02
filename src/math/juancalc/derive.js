// Symbolic derivative: parse -> AST -> differentiate -> simplify. Fractions stay exact.
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a) || 1);
const num = (n, d = 1) => { const g = gcd(n, d) * Math.sign(d); return { t: 'num', n: n / g, d: d / g }; };
const ZERO = num(0), ONE = num(1), HALF = num(1, 2);
const plus = (a, b) => num(a.n * b.d + b.n * a.d, a.d * b.d);
const times = (a, b) => num(a.n * b.n, a.d * b.d);
const is = (e, n) => e.t === 'num' && e.n === n && e.d === 1;
const key = e => (e.t === 'num' ? `${e.n}/${e.d}` : e.t === 'sym' ? e.name : e.t === 'fn' ? `${e.name}(${key(e.a)})` : e.t === 'pow' ? `^(${key(e.b)},${key(e.e)})` : `${e.t}[${e.a.map(key).sort().join()}]`);
const coefficient = e => (e.t === 'num' ? [e, ONE] : e.t === 'mul' && e.a[0].t === 'num' ? [e.a[0], e.a.length === 2 ? e.a[1] : { t: 'mul', a: e.a.slice(1) }] : [ONE, e]);

function add(...list) {
  const terms = new Map(); let c = ZERO;
  for (const e of list.flatMap(x => (x.t === 'add' ? x.a : [x]))) {
    if (e.t === 'num') { c = plus(c, e); continue; }
    const [k, rest] = coefficient(e), id = key(rest);
    terms.set(id, [plus(terms.get(id)?.[0] ?? ZERO, k), rest]);
  }
  const out = [...terms.values()].filter(([k]) => k.n).map(([k, rest]) => mul(k, rest));
  if (c.n) out.push(c);
  return out.length > 1 ? { t: 'add', a: out } : out[0] ?? ZERO;
}
function mul(...list) {
  const bases = new Map(); let c = ONE;
  for (const e of list.flatMap(x => (x.t === 'mul' ? x.a : [x]))) {
    if (e.t === 'num') { c = times(c, e); continue; }
    const [b, x] = e.t === 'pow' ? [e.b, e.e] : [e, ONE], id = key(b);
    bases.set(id, [b, bases.has(id) ? add(bases.get(id)[1], x) : x]);
  }
  let out = [];
  for (const [b, x] of bases.values()) {
    const p = pow(b, x);
    if (p.t === 'num') c = times(c, p); else out.push(p);
  }
  if (!c.n) return ZERO;
  if (out.length === 1 && out[0].t === 'add' && !is(c, 1)) return add(...out[0].a.map(t => mul(c, t)));
  if (!is(c, 1)) out.unshift(c);
  return out.length > 1 ? { t: 'mul', a: out } : out[0] ?? ONE;
}
function pow(b, e) {
  if (is(e, 0) || is(b, 1)) return ONE;
  if (is(e, 1)) return b;
  const whole = e.t === 'num' && e.d === 1;
  if (b.t === 'num' && whole && (b.n || e.n > 0)) return e.n > 0 ? num(b.n ** e.n, b.d ** e.n) : num(b.d ** -e.n, b.n ** -e.n);
  // (u^a)^n = u^(an) only for a whole n, so the domain is not widened by sqrt(x^2) = x.
  if (b.t === 'pow' && whole) return pow(b.b, mul(b.e, e));
  if (b.t === 'mul' && whole) return mul(...b.a.map(f => pow(f, e)));
  return { t: 'pow', b, e };
}
const fn = (name, a) => ({ t: 'fn', name, a });
const inv = e => pow(e, num(-1));
const sqrt = e => pow(e, HALF);
const ln = e => (e.t === 'sym' && e.name === 'e' ? ONE : fn('ln', e));

const expand = e => {
  if (e.t === 'add') return add(...e.a.map(expand));
  if (e.t === 'pow' && e.b.t === 'add' && e.e.t === 'num' && e.e.d === 1 && e.e.n > 1 && e.e.n < 5) return expand({ t: 'mul', a: Array(e.e.n).fill(e.b) });
  if (e.t !== 'mul') return e;
  let sum = [ONE];
  for (const f of e.a.map(x => (x === e ? x : x.t === 'add' ? expand(x) : x))) sum = sum.flatMap(s => (f.t === 'add' ? f.a : [f]).map(t => mul(s, t)));
  return add(...sum);
};
/** Puts a sum over one denominator, then expands the top. */
function together(e) {
  if (e.t === 'mul') return mul(...e.a.map(together));
  if (e.t !== 'add') return e;
  const den = new Map();
  for (const t of e.a) for (const f of t.t === 'mul' ? t.a : [t])
    if (f.t === 'pow' && f.e.t === 'num' && f.e.n < 0) {
      const old = den.get(key(f.b));
      if (!old || -f.e.n / f.e.d > old[1].n / old[1].d) den.set(key(f.b), [f.b, num(-f.e.n, f.e.d)]);
    }
  if (!den.size) return e;
  const D = [...den.values()];
  const top = add(...e.a.map(t => expand(mul(t, ...D.map(([b, x]) => pow(b, x))))));
  return mul(top, ...D.map(([b, x]) => pow(b, mul(num(-1), x))));
}

const FUNCTIONS = ['sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'ln', 'log', 'log10', 'exp', 'sqrt', 'cbrt', 'abs'];
export function parse(src) {
  const t = src.match(/\d+(\.\d+)?|[A-Za-z]+\d*|\S/g) ?? []; let i = 0;
  const fail = () => { throw Error('unsupported expression'); };
  const sum = () => { let a = term(); while (t[i] === '+' || t[i] === '-') a = add(a, t[i++] === '+' ? term() : mul(num(-1), term())); return a; };
  const term = () => {
    let a = unary();
    for (;;) {
      if (t[i] === '*') { i++; a = mul(a, unary()); }
      else if (t[i] === '/') { i++; a = mul(a, inv(unary())); }
      else if (t[i] && /^[\dA-Za-z(]/.test(t[i])) a = mul(a, power());
      else return a;
    }
  };
  const unary = () => (t[i] === '-' ? (i++, mul(num(-1), unary())) : power());
  const power = () => { const a = atom(); return t[i] === '^' ? (i++, pow(a, unary())) : a; };
  const atom = () => {
    const c = t[i++] ?? fail();
    if (/^\d/.test(c)) { const [w, f = ''] = c.split('.'); return num(Number(w + f), 10 ** f.length); }
    if (c === '(') { const a = sum(); if (t[i++] !== ')') fail(); return a; }
    if (FUNCTIONS.includes(c) && t[i] === '(') {
      i++; const a = sum(); if (t[i++] !== ')') fail();
      return c === 'sqrt' ? sqrt(a) : c === 'cbrt' ? pow(a, num(1, 3)) : c === 'exp' ? pow({ t: 'sym', name: 'e' }, a)
        : c === 'log10' ? mul(fn('ln', a), inv(fn('ln', num(10)))) : fn(c === 'log' ? 'ln' : c, a);
    }
    return /^([A-Za-z]|pi)$/.test(c) ? { t: 'sym', name: c } : fail();
  };
  const result = sum();
  return i === t.length ? result : fail();
}

const uses = e => (e.t === 'sym' ? e.name === 'x' : e.t === 'fn' ? uses(e.a) : e.t === 'pow' ? uses(e.b) || uses(e.e) : e.t === 'num' ? false : e.a.some(uses));
function diff(e, k) {
  if (!uses(e)) return ZERO;
  if (e.t === 'sym') return ONE;
  if (e.t === 'add') return add(...e.a.map(t => diff(t, k)));
  if (e.t === 'mul') return add(...e.a.map((f, i) => mul(diff(f, k), ...e.a.filter((_, j) => j !== i))));
  if (e.t === 'pow') {
    const { b, e: x } = e;
    if (!uses(x)) return mul(x, pow(b, add(x, num(-1))), diff(b, k));
    return mul(e, add(mul(diff(x, k), ln(b)), mul(x, diff(b, k), inv(b))));
  }
  const u = e.a, f = n => fn(n, u), square = pow(u, num(2)), root = y => inv(sqrt(y));
  const trig = { sin: () => f('cos'), cos: () => mul(num(-1), f('sin')), tan: () => pow(f('sec'), num(2)), cot: () => mul(num(-1), pow(f('csc'), num(2))), sec: () => mul(f('sec'), f('tan')), csc: () => mul(num(-1), f('csc'), f('cot')) };
  const inverse = { asin: () => root(add(ONE, mul(num(-1), square))), acos: () => mul(num(-1), root(add(ONE, mul(num(-1), square)))), atan: () => inv(add(ONE, square)) };
  const other = { ln: () => inv(u), sinh: () => f('cosh'), cosh: () => f('sinh'), tanh: () => pow(f('cosh'), num(-2)), abs: () => mul(u, inv(e)) };
  const factor = trig[e.name] ? k : inverse[e.name] ? inv(k) : ONE;
  return mul(factor, (trig[e.name] ?? inverse[e.name] ?? other[e.name])(), diff(u, k));
}

export function show(e) {
  if (e.t === 'num') return e.d === 1 ? String(e.n) : `${e.n} / ${e.d}`;
  if (e.t === 'sym') return e.name;
  if (e.t === 'fn') return `${e.name}(${show(e.a)})`;
  if (e.t === 'add') {
    const rank = t => (t.t === 'num' ? -1 : t.t === 'pow' && t.e.t === 'num' ? t.e.n / t.e.d : t.t === 'mul' ? Math.max(0, ...t.a.map(rank)) : t.t === 'num' ? 0 : 1);
    return [...e.a].sort((a, b) => rank(b) - rank(a)).map(show).reduce((s, x) => (x.startsWith('-') ? `${s} - ${x.slice(1)}` : `${s} + ${x}`));
  }
  const factors = e.t === 'mul' ? e.a : [e], c = factors[0].t === 'num' ? factors[0] : ONE;
  const top = [], bottom = [];
  for (const f of factors) {
    if (f.t === 'num') continue;
    const down = f.t === 'pow' && f.e.t === 'num' && f.e.n < 0;
    const p = down ? pow(f.b, num(-f.e.n, f.e.d)) : f;
    const text = p.t === 'pow' ? (key(p.e) === '1/2' ? `sqrt(${show(p.b)})` : `${wrap(p.b)}^${wrap(p.e)}`) : wrap(p);
    (down ? bottom : top).push(text);
  }
  // Polynomial factors before functions; radicals starting with a minus go last.
  top.sort((a, b) => /^[a-z]{2,}\(/.test(a) - /^[a-z]{2,}\(/.test(b));
  bottom.sort((a, b) => a.includes('(-') - b.includes('(-'));
  if (Math.abs(c.n) !== 1 || !top.length) top.unshift(String(Math.abs(c.n)));
  if (c.d !== 1) bottom.unshift(String(c.d));
  const body = top.join(' * ') + (bottom.length ? ` / ${bottom.length > 1 ? `(${bottom.join(' * ')})` : bottom[0]}` : '');
  return (c.n < 0 ? '-' : '') + body;
}
const wrap = e => (e.t === 'sym' || e.t === 'fn' || (e.t === 'num' && e.d === 1 && e.n >= 0) ? show(e) : `(${show(e)})`);

export function derive(source, angle = 'RAD') {
  const pi = { t: 'sym', name: 'pi' };
  const k = angle === 'DEG' ? mul(pi, num(1, 180)) : angle === 'GRAD' ? mul(pi, num(1, 200)) : ONE;
  return show(together(diff(parse(source), k)));
}

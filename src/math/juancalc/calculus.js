// Symbolic derivative at antiderivative. Sinusunod ang DEG / RAD / GRAD ng calculator.
const TRIG = ['sin', 'cos', 'tan', 'sec', 'csc', 'cot'];
const INVERSE = ['asin', 'acos', 'atan'];
const UNIT = { DEG: 'pi / 180', GRAD: 'pi / 200' };

// ang ln(x) ng calculator ay log(x) sa math library
const natural = node => node.transform(n => (n.isFunctionNode && n.name === 'ln' ? new n.constructor('log', n.args) : n));
// "+ x ^ 2 * -1 / 2" → "- x ^ 2 / 2"
const tidy = s => s.replace(/\+ ([^+-]+?) \* -1 \/ (\d+)/g, '- $1 / $2').replace(/^([^+-]+(?:\([^()]*\))?) \* -1 \/ (\d+)/, '-$1 / $2');

export function derivative(math, input, angle) {
  const node = natural(input);
  const unit = UNIT[angle];
  if (!unit) return math.simplify(math.derivative(node, 'x')).toString();
  const K = new math.SymbolNode('K');
  // sin(u) sa degrees = sin(K·u) sa radians
  const radians = node.transform(function walk(n) {
    if (!n.isFunctionNode || !(TRIG.includes(n.name) || INVERSE.includes(n.name))) return n;
    const args = n.args.map(a => a.transform(walk));
    if (INVERSE.includes(n.name)) return new math.OperatorNode('/', 'divide', [new math.FunctionNode(n.name, args), K]);
    return new math.FunctionNode(n.name, [new math.OperatorNode('*', 'multiply', [K, args[0]])]);
  });
  // ibinabalik ang sin(u) sa loob; ang K sa labas ang tunay na factor
  const back = math.derivative(radians, 'x').transform(function walk(n) {
    if (n.isFunctionNode && TRIG.includes(n.name)) {
      const inside = n.args[0].transform(m => (m.isSymbolNode && m.name === 'K' ? new math.ConstantNode(1) : m));
      return new math.FunctionNode(n.name, [math.simplify(inside.transform(walk))]);
    }
    return n;
  });
  return withUnit(math, back, unit);
}

/** "pi / 180 * (...)" kapag buong sagot ang may factor; kung hindi, isinusulat ang factor kung saan ito naroon. */
function withUnit(math, node, unit) {
  const has = n => n.filter(m => m.isSymbolNode && m.name === 'K').length > 0;
  const simple = math.simplify(node);
  if (!has(simple)) return simple.toString();
  for (const [power, front] of [[1, unit], [-1, unit === 'pi / 180' ? '180 / pi' : '200 / pi'], [2, `(${unit}) ^ 2`]]) {
    const rest = math.simplify(`(${simple.toString()}) / K ^ (${power})`);
    if (!has(rest)) return `${front} * (${rest.toString()})`;
  }
  return math.simplify(simple.toString().replace(/\bK\b/g, `(${unit})`)).toString();
}

export function antiderivative(math, input, angle) {
  const node = natural(input);
  const k = UNIT[angle];
  const usesX = n => n.filter(m => m.isSymbolNode && m.name === 'x').length > 0;
  const fail = () => { throw Error('Hindi ko ma-integrate ito. Lagyan ng limits (definite integral).'); };
  const str = n => `(${n.toString()})`;
  // a sa a·x + b, o null kung hindi linear
  const slope = u => {
    const d = math.simplify(math.derivative(u, 'x'));
    return usesX(d) || d.toString() === '0' ? null : str(d);
  };
  const strip = n => (n.isParenthesisNode ? strip(n.content) : n);
  const isExp = n => (n.isOperatorNode && n.fn === 'pow' && !usesX(n.args[0])) || (n.isFunctionNode && n.name === 'exp');
  const repeats = n => isExp(n) || (n.isFunctionNode && (n.name === 'sin' || n.name === 'cos'));

  const fn = (name, u) => {
    const a = slope(u) ?? fail(), x = str(u);
    const t = TRIG.includes(name) && k ? `(${a} * ${k})` : a;
    const table = {
      sin: `-cos${x} / ${t}`, cos: `sin${x} / ${t}`, tan: `-log(abs(cos${x})) / ${t}`, cot: `log(abs(sin${x})) / ${t}`,
      sec: `log(abs(sec${x} + tan${x})) / ${t}`, csc: `-log(abs(csc${x} + cot${x})) / ${t}`,
      exp: `exp${x} / ${a}`, sqrt: `2 * ${x} ^ (3 / 2) / (3 * ${a})`, cbrt: `3 * ${x} ^ (4 / 3) / (4 * ${a})`,
      log: `(${x} * log${x} - ${x}) / ${a}`, log10: `(${x} * log${x} - ${x}) / (${a} * log(10))`,
    };
    return table[name] ?? fail();
  };
  const power = (base, exp) => {
    if (!usesX(exp)) {
      const b = strip(base);
      if (b.isFunctionNode && str(exp) === '(2)') { // sin², cos², sec², csc²
        const u = b.args[0], a = slope(u) ?? fail(), x = str(u), t = k ? `(${a} * ${k})` : a;
        if (b.name === 'sin') return `${x} / (2 * ${a}) - sin(2 * ${x}) / (4 * ${t})`;
        if (b.name === 'cos') return `${x} / (2 * ${a}) + sin(2 * ${x}) / (4 * ${t})`;
        if (b.name === 'sec') return `tan${x} / ${t}`;
        if (b.name === 'csc') return `-cot${x} / ${t}`;
        return fail();
      }
      const a = slope(base);
      if (!a) return fail();
      const n = math.evaluate(exp.toString());
      return n === -1 ? `log(abs${str(base)}) / ${a}` : `${str(base)} ^ (${str(exp)} + 1) / ((${str(exp)} + 1) * ${a})`;
    }
    const a = slope(exp);
    if (usesX(base) || !a) return fail();
    if (base.toString() === 'e') return `e ^ ${str(exp)} / ${a}`;
    return `${base} ^ ${str(exp)} / ${a === '(1)' ? `log(${base})` : `(${a} * log(${base}))`}`;
  };
  // by parts na paulit-ulit: polynomial × (sin, cos o exponential)
  const byParts = (p, f) => {
    let poly = p, inner = f, out = [], sign = 1;
    for (let i = 0; i < 8; i++) {
      if (math.simplify(poly).toString() === '0') return out.join(' + ');
      const next = integrate(inner);
      out.push(`${sign} * ${str(poly)} * (${next})`);
      // ang susunod na integral ay ng parehong uri, na may constant sa harap
      inner = math.parse(next);
      poly = math.derivative(poly, 'x');
      sign = -sign;
    }
    return fail();
  };
  function integrate(n) {
    n = strip(n);
    if (!usesX(n)) return `${str(n)} * x`;
    if (n.isSymbolNode) return 'x ^ 2 / 2';
    if (n.isFunctionNode) return fn(n.name, n.args[0]);
    if (!n.isOperatorNode) return fail();
    const [a, b] = n.args;
    if (n.fn === 'unaryMinus') return `-(${integrate(a)})`;
    if (n.fn === 'add' || n.fn === 'subtract') return `(${integrate(a)}) ${n.op} (${integrate(b)})`;
    if (n.fn === 'pow') return power(a, b);
    if (n.fn === 'multiply') {
      if (!usesX(a)) return `${str(a)} * (${integrate(b)})`;
      if (!usesX(b)) return `${str(b)} * (${integrate(a)})`;
      for (const [p, f] of [[a, b], [b, a]]) if (repeats(strip(f)) && !repeats(strip(p))) return byParts(p, strip(f));
      const flat = math.rationalize(n);
      return flat.isOperatorNode && flat.fn === 'multiply' ? fail() : integrate(flat);
    }
    if (n.fn === 'divide') {
      if (!usesX(b)) return `(${integrate(a)}) / ${str(b)}`;
      if (usesX(a)) return fail();
      const d = strip(b);
      if (d.isOperatorNode && d.fn === 'pow' && !usesX(d.args[1])) return `${str(a)} * (${power(d.args[0], math.parse(`-(${d.args[1]})`))})`;
      const s = slope(d);
      return s ? `${str(a)} * log(abs${str(d)}) / ${s}` : fail();
    }
    return fail();
  }

  const raw = integrate(node);
  // hindi pinapasimple ang log(2), para hindi maging mahabang decimal
  const answer = /log\(\d/.test(raw) ? math.parse(raw).toString() : tidy(math.simplify(raw, {}, { exactFractions: true }).toString());
  // Sinusuri: ang derivative ng sagot ay dapat bumalik sa function.
  const rad = k ? math.evaluate(k) : 1;
  const scope = x => {
    const s = { x };
    for (const f of TRIG) s[f] = v => math[f](v * rad);
    return s;
  };
  const F = math.parse(answer).compile(), f = node.compile(), h = 1e-5;
  let checked = 0;
  for (const x of [0.31, 0.77, 1.43, 2.6, -0.58]) {
    const want = f.evaluate(scope(x));
    const got = (F.evaluate(scope(x + h)) - F.evaluate(scope(x - h))) / (2 * h);
    if (typeof want !== 'number' || typeof got !== 'number' || !Number.isFinite(want) || !Number.isFinite(got)) continue;
    if (Math.abs(want - got) > 1e-4 * (1 + Math.abs(want))) return fail();
    checked++;
  }
  if (!checked) return fail();
  return `${answer} + C`;
}

// Ginagawang LaTeX ang sagot, pinaikli ang pagsulat (6x, hindi 6·x). null = hindi math, ipakita bilang text.
const FN = { sin: '\\sin', cos: '\\cos', tan: '\\tan', cot: '\\cot', sec: '\\sec', csc: '\\csc', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh', ln: '\\ln', log: '\\ln', exp: '\\exp', log10: '\\log_{10}',
  asin: '\\sin^{-1}', acos: '\\cos^{-1}', atan: '\\tan^{-1}' };
const SYM = { pi: '\\pi', theta: '\\theta', Infinity: '\\infty' };
const paren = s => `\\left(${s}\\right)`;

function expr(src) {
  const t = src.match(/\d+(?:\.\d+)?(?:e[+-]?\d+)?|[A-Za-zθπ]+(?:10|\d)?|\S/g) || [];
  let i = 0;
  const peek = () => t[i];
  const fail = () => { throw Error('not math'); };
  const eat = c => (t[i] === c ? i++ : fail());
  // A node keeps its TeX and what kind it is, so parentheses are added only where needed.
  const sum = () => {
    let a = term();
    while (peek() === '+' || peek() === '-') { const op = t[i++], b = term(); a = { s: `${a.s} ${op} ${b.neg || b.sum ? paren(b.s) : b.s}`, sum: true }; }
    return a;
  };
  const starts = c => c !== undefined && /^[\dA-Za-zθπ(]/.test(c);
  const term = () => {
    let a = unary();
    for (;;) {
      const c = peek();
      if (c === '/') {
        i++;
        const b = unary();
        a = { s: `\\frac{${a.bare ?? a.s}}{${b.bare ?? b.s}}`, neg: false };
      } else if (c === '*' || c === '·' || starts(c)) {
        if (c === '*' || c === '·') i++;
        const b = unary(), left = a.sum ? paren(a.s) : a.s, right = b.sum || b.neg ? paren(b.s) : b.s;
        if (left === '1') a = b;
        else if (left === '-1') a = { s: `-${right}`, neg: true };
        else a = { s: /^(\d|\\frac\{\d)/.test(right) ? `${left}\\cdot ${right}` : `${left}${/\\[a-z]+$/i.test(left) ? ' ' : ''}${right}`, neg: a.neg };
      } else return a;
    }
  };
  const unary = () => {
    if (peek() === '-' || peek() === '−') { i++; const a = unary(); return { s: `-${a.sum ? paren(a.s) : a.s}`, neg: true }; }
    return power();
  };
  const power = () => {
    const a = atom();
    if (peek() === '!') { i++; return { s: `${a.s}!` }; }
    if (peek() !== '^') return a;
    i++;
    const b = unary();
    return { s: `${a.sum || a.neg || a.frac ? paren(a.bare ?? a.s) : a.s}^{${b.bare ?? b.s}}` };
  };
  const atom = () => {
    const c = t[i++];
    if (c === undefined) return fail();
    if (/^\d/.test(c)) { const m = c.split('e'); return { s: m[1] ? `${m[0]}\\times10^{${Number(m[1])}}` : c }; }
    if (c === '(') {
      const a = sum(); eat(')');
      return a.sum || a.neg ? { s: a.s, sum: a.sum, neg: a.neg, bare: a.s } : { s: a.s, bare: a.s, frac: a.s.startsWith('\\frac') };
    }
    if (peek() === '(' && (FN[c] || c === 'sqrt' || c === 'cbrt' || c === 'abs' || c === 'nthRoot')) {
      i++;
      const args = [sum()];
      while (peek() === ',') { i++; args.push(sum()); }
      eat(')');
      const x = args[0].s;
      if (c === 'sqrt') return { s: `\\sqrt{${x}}` };
      if (c === 'cbrt') return { s: `\\sqrt[3]{${x}}` };
      if (c === 'nthRoot') return { s: `\\sqrt[${args[1]?.s ?? 2}]{${x}}` };
      if (c === 'abs') return { s: `\\left|${x}\\right|` };
      return { s: `${FN[c]}${paren(x)}` };
    }
    if (SYM[c]) return { s: SYM[c] };
    if (c === 'π') return { s: '\\pi' };
    if (/^([A-Za-zθ]|x\d)$/.test(c)) return { s: c.length > 1 ? `${c[0]}_{${c.slice(1)}}` : c };
    return fail();
  };
  const out = sum();
  return i === t.length ? out.s : fail();
}

const row = v => v.split(',').map(x => expr(x.trim())).join('&');
function value(v) {
  let m;
  if (/^\[\[.*\]\]$/.test(v)) return `\\begin{bmatrix}${v.slice(2, -2).split(/\], *\[/).map(row).join('\\\\')}\\end{bmatrix}`;
  if (/^\[[^[\]]*\]$/.test(v)) return `\\begin{bmatrix}${row(v.slice(1, -1))}\\end{bmatrix}`;
  if ((m = v.match(/^(.+)×10\^(-?\d+)$/))) return `${expr(m[1])}\\times10^{${m[2]}}`;
  if (/^\d+( × \d+)+$/.test(v)) return v.replace(/ × /g, '\\times ');
  return expr(v);
}

export function toTex(text) {
  try {
    const lines = String(text).trim().split('\n').map(line => {
      const named = line.match(/^([a-z]\d?|θ|r)\s*=\s*(.+)$/);
      // "r=5, θ=30" (Pol/Rec)
      const pair = line.match(/^([rx])=([^,]+), ([θy])=(.+)$/);
      if (pair) return `${pair[1]}=${value(pair[2])},\\quad ${pair[3] === 'θ' ? '\\theta' : 'y'}=${value(pair[4])}`;
      return named ? `${expr(named[1])} = ${value(named[2])}` : value(line);
    });
    return lines.length > 1 ? `\\begin{gathered}${lines.join('\\\\')}\\end{gathered}` : lines[0];
  } catch { return null; }
}

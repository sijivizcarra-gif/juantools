// Own expression parser. No eval, no Function.
export type Angle = 'DEG' | 'RAD';
const funcs = ['asin', 'acos', 'atan', 'sin', 'cos', 'tan', 'sqrt', 'log', 'ln'];

export function evaluate(source: string, angle: Angle = 'DEG', ans = 0): number {
  const text = source.replace(/\s+/g, ' ').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√/g, 'sqrt').replace(/π/g, 'pi');
  const tokens = text.match(/\d+\.?\d*|\.\d+|Ans|asin|acos|atan|sin|cos|tan|sqrt|log|ln|pi|e|\S/g) ?? [];
  if (!tokens.length) throw new Error('Enter an expression.');
  let at = 0, depth = 0;
  const peek = () => tokens[at];
  const fail = (message: string): never => { throw new Error(message); };
  const rad = angle === 'DEG' ? Math.PI / 180 : 1;
  const tidy = (n: number) => (Math.abs(n) < 1e-12 ? 0 : n);

  const expr = (): number => {
    let v = term();
    while (peek() === '+' || peek() === '-') v = tokens[at++] === '+' ? v + term() : v - term();
    return v;
  };
  const term = (): number => {
    let v = unary();
    for (;;) {
      const t = peek();
      if (t === '*') { at++; v *= unary(); }
      else if (t === '/') { at++; const d = unary(); if (d === 0) fail('Cannot divide by zero.'); v /= d; }
      else if (t && (t === '(' || t === 'pi' || t === 'e' || t === 'Ans' || funcs.includes(t))) v *= unary(); // 2π, 3(4)
      else return v;
    }
  };
  // The minus sign binds looser than ^, so -2^2 is -4.
  const unary = (): number => {
    if (++depth > 200) fail('Expression is too long.');
    const v = peek() === '-' ? (at++, -unary()) : peek() === '+' ? (at++, unary()) : power();
    depth--;
    return v;
  };
  const power = (): number => {
    const base = postfix();
    if (peek() !== '^') return base;
    at++;
    const v = base ** unary();
    return Number.isNaN(v) ? fail('That power has no real answer.') : v;
  };
  const postfix = (): number => {
    let v = primary();
    while (peek() === '!' || peek() === '%') {
      if (tokens[at++] === '%') { v /= 100; continue; }
      if (!Number.isInteger(v) || v < 0 || v > 170) fail('Factorial needs a whole number from 0 to 170.');
      let out = 1;
      for (let k = 2; k <= v; k++) out *= k;
      v = out;
    }
    return v;
  };
  const group = (): number => {
    const v = expr();
    if (peek() !== ')') fail('Missing ")".');
    at++;
    return v;
  };
  const primary = (): number => {
    const t = tokens[at++];
    if (t === undefined) return fail('The expression is incomplete.');
    if (/^(\d|\.\d)/.test(t)) {
      if (/^[\d.]/.test(peek() ?? '')) fail('Check the number format.');
      return Number(t);
    }
    if (t === '(') return group();
    if (t === 'pi') return Math.PI;
    if (t === 'e') return Math.E;
    if (t === 'Ans') return ans;
    if (t === 'sqrt' && peek() !== '(') { const v = unary(); return v < 0 ? fail('Square root needs zero or a positive number.') : Math.sqrt(v); }
    if (!funcs.includes(t)) return fail(t === ')' ? 'Unexpected ")".' : `Unexpected "${t}".`);
    if (tokens[at++] !== '(') fail(`Put "(" after ${t}.`);
    const x = group();
    if (t === 'sin') return tidy(Math.sin(x * rad));
    if (t === 'cos') return tidy(Math.cos(x * rad));
    if (t === 'tan') return Math.abs(Math.cos(x * rad)) < 1e-12 ? fail('tan is undefined at this angle.') : tidy(Math.tan(x * rad));
    if (t === 'asin' || t === 'acos') return Math.abs(x) > 1 ? fail(`${t} needs a value from -1 to 1.`) : (t === 'asin' ? Math.asin(x) : Math.acos(x)) / rad;
    if (t === 'atan') return Math.atan(x) / rad;
    if (t === 'sqrt') return x < 0 ? fail('Square root needs zero or a positive number.') : Math.sqrt(x);
    return x <= 0 ? fail(`${t} needs a positive number.`) : t === 'ln' ? Math.log(x) : Math.log10(x);
  };

  const result = expr();
  if (at < tokens.length) fail(peek() === ')' ? 'Unexpected ")".' : `Unexpected "${peek()}".`);
  if (!Number.isFinite(result)) fail('The result is too large.');
  return Number(result.toPrecision(12));
}

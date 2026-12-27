// Vector operations and the matrix equation solver of JuanCalc. Unknowns are single letters such as x, y, z.
import { all, create } from 'mathjs';
const math = create(all);
const fmt = v => (Array.isArray(v) ? '[' + v.map(fmt).join(', ') + ']' : math.format(Math.abs(v) < 1e-10 ? 0 : v, { precision: 8 }));

export function vector(op, first, second) {
  const num = s => s.replace(/[[\]]/g, '').split(',').map(c => {
    const v = math.evaluate(c);
    if (typeof v !== 'number') throw Error('Numbers only. Use Matrix Equation for unknowns.');
    return v;
  });
  const a = num(first), one = op === 'norm' || op === 'unit', b = one ? a : num(second);
  if (a.length !== b.length) throw Error('The vectors need the same size.');
  if (op === 'dot') return fmt(math.dot(a, b));
  if (op === 'cross') {
    if (a.length !== 3) throw Error('Cross product needs 3D vectors.');
    return fmt(math.cross(a, b));
  }
  if (op === 'add') return fmt(math.add(a, b));
  if (op === 'sub') return fmt(math.subtract(a, b));
  if (op === 'norm') return fmt(math.norm(a));
  const size = math.norm(a) * math.norm(b);
  if (!size) throw Error('A zero vector has no direction.');
  if (op === 'unit') return fmt(math.divide(a, math.norm(a)));
  return fmt(Math.acos(Math.max(-1, Math.min(1, math.dot(a, b) / size))) * 180 / Math.PI) + '°';
}

/** Row reduction: the solution of A·d = b (free variables set to 0) and the rank of A. */
function reduce(A, b) {
  const R = A.map((row, i) => [...row, b[i]]), n = A[0].length, pivots = [];
  for (let c = 0; c < n && pivots.length < R.length; c++) {
    const r = pivots.length;
    let p = r;
    for (let i = r + 1; i < R.length; i++) if (Math.abs(R[i][c]) > Math.abs(R[p][c])) p = i;
    if (Math.abs(R[p][c]) < 1e-6) continue;
    [R[r], R[p]] = [R[p], R[r]];
    R[r] = R[r].map((v, j) => v / R[r][c]);
    for (let i = 0; i < R.length; i++) if (i !== r) { const f = R[i][c]; R[i] = R[i].map((v, j) => v - f * R[r][j]); }
    pivots.push(c);
  }
  const d = Array(n).fill(0);
  pivots.forEach((c, r) => { d[c] = R[r][n]; });
  return { d, rank: pivots.length };
}

export function solveMatrix(equation, stored) {
  const sides = equation.replace(/×/g, '*').replace(/−/g, '-').split('=');
  if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) throw Error('Write one "=", like MatA+MatB=MatC.');
  const unknowns = new Set(), used = {};
  const scan = node => node.traverse((n, path, parent) => {
    if (!n.isSymbolNode || (parent?.isFunctionNode && path === 'fn')) return;
    if (/^(Mat|Vct)[ABCD]$/.test(n.name)) {
      if (used[n.name]) return;
      const rows = stored[n.name].slice(1, -1).split(';').map(r => r.split(',').map(c => { const cell = math.parse(c); scan(cell); return cell.compile(); }));
      used[n.name] = n.name[0] === 'V' ? rows[0] : rows;
    } else if (!['e', 'i', 'pi'].includes(n.name)) {
      if (!/^[a-z]$/.test(n.name)) throw Error(`Unknown name "${n.name}".`);
      unknowns.add(n.name);
    }
  });
  const [left, right] = sides.map(s => { const node = math.parse(s); scan(node); return node.compile(); });
  const names = [...unknowns].sort();
  const gap = values => {
    const scope = Object.fromEntries(names.map((n, k) => [n, values[k]]));
    for (const [name, rows] of Object.entries(used)) scope[name] = math.matrix(rows.map(r => (Array.isArray(r) ? r.map(c => c.evaluate({ ...scope })) : r.evaluate({ ...scope }))));
    const l = left.evaluate({ ...scope }), r = right.evaluate({ ...scope });
    const size = v => (v?.size ? v.size().join('×') : 'a number');
    if (size(l) !== size(r)) throw Error(`Sizes do not match: left side is ${size(l)}, right side is ${size(r)}.`);
    const flat = v => (v?.toArray ? v.toArray().flat(Infinity) : [v]);
    const rv = flat(r);
    return flat(l).map((v, k) => v - rv[k]);
  };
  const off = f => Math.max(...f.map(Math.abs));
  if (!names.length) return off(gap([])) < 1e-8 ? 'True: both sides are equal.' : 'False: the two sides are not equal.';
  if (names.length > 9) throw Error('Up to 9 unknowns.');

  // Newton's method from several starting points. Linear systems are solved in the first step.
  const found = [];
  let free = false;
  for (let start = 0; start < 12; start++) {
    let v = names.map((_, k) => (start === 0 ? 0 : Math.sin(start * 7.3 + k * 2.1) * (start < 6 ? 3 : 25)));
    for (let step = 0; step < 60; step++) {
      const f = gap(v);
      if (!f.every(Number.isFinite)) break;
      const columns = names.map((_, k) => {
        const h = 1e-5 * Math.max(1, Math.abs(v[k]));
        const up = gap(v.map((x, j) => (j === k ? x + h : x))), down = gap(v.map((x, j) => (j === k ? x - h : x)));
        return up.map((u, i) => (u - down[i]) / (2 * h));
      });
      const J = f.map((_, i) => columns.map(c => c[i]));
      if (off(f) < 1e-8) {
        if (reduce(J, f).rank < names.length && step < 2) free = true;
        if (!found.some(s => s.every((x, k) => Math.abs(x - v[k]) < 1e-5))) found.push(v);
        break;
      }
      // least squares step
      const JtJ = names.map((_, a) => names.map((_, b) => J.reduce((s, row) => s + row[a] * row[b], 0)));
      const Jtf = names.map((_, a) => J.reduce((s, row, i) => s - row[a] * f[i], 0));
      const { d } = reduce(JtJ, Jtf);
      if (d.every(x => Math.abs(x) < 1e-13)) break;
      v = v.map((x, k) => x + d[k]);
    }
  }
  if (!found.length) return 'No solution: no values make both sides equal.';
  const show = s => names.map((n, k) => `${n} = ${fmt(Math.round(s[k] * 1e8) / 1e8)}`).join('\n');
  if (free || found.length > 6) return 'Many solutions. One of them:\n' + show(found[0]);
  return found.map(show).join('\nor\n');
}

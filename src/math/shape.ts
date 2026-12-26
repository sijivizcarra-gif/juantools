// Auto-shape and math symbol correction. Runs only when the pen is held still at the end of a stroke.
import type { Item } from './model';

type P = [number, number];
type Stroke = Extract<Item, { t: 'stroke' }>;
/** `items` replace the held stroke and the `used` strokes drawn just before it (only used for pi). */
export type Snap = { items: Item[]; used: number; name: string };

const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const points = (pts: number[]): P[] => Array.from({ length: pts.length / 3 }, (_, k) => [pts[k * 3]!, pts[k * 3 + 1]!]);
const length = (p: P[]) => p.reduce((sum, q, k) => sum + (k ? dist(p[k - 1]!, q) : 0), 0);
function box(p: P[]) {
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
function segment(q: P, a: P, b: P) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
}
function resample(p: P[], n = 64): P[] {
  const step = length(p) / (n - 1), out: P[] = [p[0]!];
  let carry = 0;
  for (let k = 1; k < p.length; k++) {
    let a = p[k - 1]!;
    const b = p[k]!;
    let d = dist(a, b);
    while (carry + d >= step && d > 0 && out.length < n) {
      const t = (step - carry) / d;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      out.push(a); d = dist(a, b); carry = 0;
    }
    carry += d;
  }
  while (out.length < n) out.push(p[p.length - 1]!);
  return out;
}
/** Ramer-Douglas-Peucker: keeps only the corners. */
function corners(p: P[], eps: number): P[] {
  const a = p[0]!, b = p[p.length - 1]!;
  let far = 0, at = 0;
  for (let k = 1; k < p.length - 1; k++) { const d = segment(p[k]!, a, b); if (d > far) { far = d; at = k; } }
  return far <= eps ? [a, b] : [...corners(p.slice(0, at + 1), eps).slice(0, -1), ...corners(p.slice(at), eps)];
}

const unit = (p: P[]) => { const b = box(p); return p.map(([x, y]): P => [(x - b.x) / (b.w || 1), (y - b.y) / (b.h || 1)]); };
const template = (v: number[]) => unit(resample(Array.from({ length: v.length / 2 }, (_, k): P => [v[k * 2]!, v[k * 2 + 1]!])));
const integral = [1, .07, .85, 0, .68, .03, .58, .15, .52, .35, .5, .5, .48, .65, .42, .85, .32, .97, .15, 1, 0, .93];
const sigma = [1, 0, 0, 0, .55, .5, 0, 1, 1, 1];
const sigmaSerif = [1, .14, 1, 0, 0, 0, .55, .5, 0, 1, 1, 1, 1, .86];
const infinity = Array.from({ length: 65 }, (_, k) => {
  const t = k / 32 * Math.PI, d = 1 + Math.sin(t) ** 2;
  return [Math.cos(t) / d, Math.sin(t) * Math.cos(t) / d] as P;
});
const loop = unit(resample(infinity));
/** Mean distance to the template, drawn in either direction. */
function score(p: P[], t: P[]) {
  const one = (q: P[]) => q.reduce((s, a, k) => s + dist(a, t[k]!), 0) / q.length;
  return Math.min(one(p), one([...p].reverse()));
}

export function recognize(stroke: Stroke, before: Item[], zoom: number): Snap | null {
  const raw = points(stroke.pts).filter((q, k, all) => !k || dist(q, all[k - 1]!) * zoom > 1);
  if (raw.length < 2) return null;
  const poly = (v: P[]): Item => ({ t: 'shape', kind: 'poly', color: stroke.color, size: stroke.size, pts: v.flat() });
  const two = (kind: 'line' | 'rect' | 'ellipse', x1: number, y1: number, x2: number, y2: number): Item =>
    ({ t: 'shape', kind, color: stroke.color, size: stroke.size, pts: [x1, y1, x2, y2] });
  const one = (name: string, item: Item): Snap => ({ name, items: [item], used: 0 });

  const symbol = pi(stroke, before, zoom, poly);
  if (symbol) return symbol;

  const b = box(raw), diag = Math.hypot(b.w, b.h), len = length(raw);
  // Small marks are handwriting, not shapes.
  if (diag * zoom < 50) return null;
  const p = resample(raw), start = p[0]!, end = p[p.length - 1]!, chord = dist(start, end);

  if (len < chord * 1.1 && Math.max(...p.map(q => segment(q, start, end))) < chord * 0.045) {
    let [x1, y1, x2, y2] = [...start, ...end] as [number, number, number, number];
    if (Math.abs(y2 - y1) < Math.abs(x2 - x1) * 0.07) y1 = y2 = (y1 + y2) / 2;
    else if (Math.abs(x2 - x1) < Math.abs(y2 - y1) * 0.07) x1 = x2 = (x1 + x2) / 2;
    return one('Line', two('line', x1, y1, x2, y2));
  }

  const fit = (v: number[]) => poly(Array.from({ length: v.length / 2 }, (_, k): P => [b.x + v[k * 2]! * b.w, b.y + v[k * 2 + 1]! * b.h]));
  const u = unit(p);

  // Square root: short stroke down, long stroke up, then a level bar.
  const c = corners(p, diag * 0.06);
  // It may start with a small upward tick, which is kept.
  const k = c.length > 4 && c[1]![1] < c[0]![1] ? 1 : 0;
  if (c.length >= k + 4 && c.length <= k + 5) {
    const [v0, v1, v2, v3] = c.slice(k, k + 4) as [P, P, P, P];
    if (v1[1] - v0[1] > b.h * 0.15 && v1[1] - v2[1] > b.h * 0.8 && v0[1] - v2[1] > b.h * 0.25 && v0[0] < v1[0] && v1[0] < v2[0]
      && v3[0] - v2[0] > b.w * 0.3 && Math.abs(v3[1] - v2[1]) < (v3[0] - v2[0]) * 0.2) {
      const top = (v2[1] + v3[1]) / 2;
      return one('Square root', poly([...c.slice(0, k), v0, v1, [v2[0], top], [c[c.length - 1]![0], top]]));
    }
  }
  if (b.h > b.w * 1.6 && score(u, template(integral)) < 0.1) return one('Integral', fit(smooth(integral)));
  if (b.h > b.w * 0.8 && Math.min(score(u, template(sigma)), score(u, template(sigmaSerif))) < 0.09) return one('Sigma', fit(sigmaSerif));

  if (chord > len * 0.2) return null;

  if (b.w > b.h * 1.4) {
    const half = u.slice(0, -1);
    for (let shift = 0; shift < half.length; shift += 2) {
      const turned = [...half.slice(shift), ...half.slice(0, shift), half[shift]!];
      if (score(turned, loop) < 0.1) return one('Infinity', fit(unit(infinity).flat()));
    }
  }

  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const round = p.reduce((s, [x, y]) => s + Math.abs(Math.hypot((x - cx) / (b.w / 2 || 1), (y - cy) / (b.h / 2 || 1)) - 1), 0) / p.length;

  // Start the loop at the point farthest from the middle, so a corner is never split.
  const ring = p.slice(0, -1);
  const tip = ring.reduce((best, q, k) => (dist(q, [cx, cy]) > dist(ring[best]!, [cx, cy]) ? k : best), 0);
  const turned = [...ring.slice(tip), ...ring.slice(0, tip), ring[tip]!];
  const v = corners(turned, diag * 0.07).slice(0, -1);
  const off = turned.reduce((s, q) => s + Math.min(...v.map((a, k) => segment(q, a, v[(k + 1) % v.length]!))), 0) / turned.length;
  const angles = v.map((q, k) => {
    const a = v[(k + v.length - 1) % v.length]!, d = v[(k + 1) % v.length]!;
    const cos = ((a[0] - q[0]) * (d[0] - q[0]) + (a[1] - q[1]) * (d[1] - q[1])) / (dist(a, q) * dist(d, q) || 1);
    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  });

  if (off < diag * 0.028 && v.length === 3 && angles.every(a => a > 20)) return one('Triangle', poly([...v, v[0]!]));
  if (off < diag * 0.028 && v.length === 4 && angles.every(a => Math.abs(a - 90) < 22)) return one('Rectangle', rectangle(v, two, poly));
  if (round < 0.09) {
    const even = b.w / b.h > 0.85 && b.w / b.h < 1.18, r = (b.w + b.h) / 4;
    return one(even ? 'Circle' : 'Ellipse', two('ellipse', cx - (even ? r : b.w / 2), cy - (even ? r : b.h / 2), cx + (even ? r : b.w / 2), cy + (even ? r : b.h / 2)));
  }
  return null;
}

function rectangle(v: P[], two: (k: 'rect', ...n: [number, number, number, number]) => Item, poly: (v: P[]) => Item): Item {
  // Average edge direction, folded to the nearest right angle.
  let sx = 0, sy = 0;
  v.forEach((a, k) => {
    const b = v[(k + 1) % 4]!, t = Math.atan2(b[1] - a[1], b[0] - a[0]) * 4, w = dist(a, b);
    sx += Math.cos(t) * w; sy += Math.sin(t) * w;
  });
  let turn = Math.atan2(sy, sx) / 4;
  if (Math.abs(turn) < 0.14) turn = 0;
  const rotate = ([x, y]: P, t: number): P => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
  const b = box(v.map(q => rotate(q, -turn)));
  if (!turn) return two('rect', b.x, b.y, b.x + b.w, b.y + b.h);
  const c: P[] = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y]];
  return poly(c.map(q => rotate(q, turn)));
}

/** Catmull-Rom curve through the template points. */
function smooth(v: number[]): number[] {
  const p = Array.from({ length: v.length / 2 }, (_, k): P => [v[k * 2]!, v[k * 2 + 1]!]);
  return p.slice(0, -1).flatMap((b, k) => {
    const a = p[k - 1] ?? b, c = p[k + 1]!, d = p[k + 2] ?? c;
    return Array.from({ length: k === p.length - 2 ? 5 : 4 }, (_, i) => {
      const t = i / 4;
      return [0, 1].map(j => 0.5 * (2 * b[j]! + (c[j]! - a[j]!) * t + (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * t * t + (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * t ** 3));
    }).flat();
  });
}

/** Pi takes three strokes: a bar and two legs, in any order. */
function pi(stroke: Stroke, before: Item[], zoom: number, poly: (v: P[]) => Item): Snap | null {
  const last = before.slice(-2);
  if (last.length < 2 || !last.every(i => i.t === 'stroke' && !i.hi)) return null;
  const boxes = [...last.map(i => box(points(i.pts))), box(points(stroke.pts))];
  const bar = boxes.find(b => b.w > b.h * 2.5);
  const legs = boxes.filter(b => b !== bar && b.h > b.w * 1.2).sort((a, b) => a.x - b.x);
  if (!bar || legs.length !== 2 || bar.w * zoom < 30) return null;
  const [l, r] = legs as [typeof bar, typeof bar], h = Math.max(l.h, r.h), barY = bar.y + bar.h / 2;
  const joined = legs.every(g => g.h > bar.w * 0.4 && g.h < bar.w * 1.8 && Math.abs(g.y - barY) < h * 0.3
    && g.x + g.w / 2 > bar.x && g.x + g.w / 2 < bar.x + bar.w);
  if (!joined || r.x - l.x < bar.w * 0.2) return null;
  const bottom = Math.max(l.y + l.h, r.y + r.h), lx = l.x + l.w / 2, rx = r.x + r.w / 2, curl = bar.w * 0.12;
  return { name: 'Pi', used: 2, items: [
    poly([[bar.x, barY], [bar.x + bar.w, barY]]),
    poly([[lx, barY], [lx - curl / 2, bottom]]),
    poly([[rx, barY], [rx, bottom - curl], [rx + curl / 3, bottom - curl / 4], [rx + curl, bottom]]),
  ] };
}

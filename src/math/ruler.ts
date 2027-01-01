import type { Ruler } from './model';

/** Width of the ruler band, in paper units. */
export const RULER_W = 56;

/** The far end of the ruler. Its start stays where the ruler was put. */
export const rulerEnd = (r: Ruler): [number, number] => [r.x + Math.cos(r.angle) * r.len, r.y + Math.sin(r.angle) * r.len];

/**
 * What a pointer grabs: the end (turns and lengthens the ruler, any input), or the body (touch only, so
 * a pen can still draw along its edge). `tol` is in paper units.
 */
export function rulerHit(r: Ruler, x: number, y: number, tol: number, touch: boolean): 'end' | 'body' | null {
  const [ex, ey] = rulerEnd(r);
  if (Math.hypot(x - ex, y - ey) <= tol) return 'end';
  if (!touch) return null;
  const dx = x - r.x, dy = y - r.y;
  // The point in the ruler's own frame: along its length (u) and across its width (v).
  const u = dx * Math.cos(r.angle) + dy * Math.sin(r.angle);
  const v = -dx * Math.sin(r.angle) + dy * Math.cos(r.angle);
  return u >= -tol && u <= r.len + tol && Math.abs(v) <= RULER_W / 2 + tol ? 'body' : null;
}

/** Moves the whole ruler, as a finger drags it. */
export const moveRuler = (r: Ruler, dx: number, dy: number): Ruler => ({ ...r, x: r.x + dx, y: r.y + dy });

/** Turns and lengthens the ruler so its end is at (x, y), keeping its start. Within 3 degrees of a 15 degree step, it snaps there. */
export function pointRuler(r: Ruler, x: number, y: number): Ruler {
  const step = Math.PI / 12;
  let angle = Math.atan2(y - r.y, x - r.x);
  const near = Math.round(angle / step) * step;
  if (Math.abs(angle - near) < Math.PI / 60) angle = near;
  return { ...r, angle, len: Math.max(40, Math.hypot(x - r.x, y - r.y)) };
}

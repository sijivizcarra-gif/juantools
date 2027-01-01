import type { ShapeKind } from './model';

/** Length or area of a shape, in paper units, as text for the label. */
export function measure(kind: ShapeKind, x1: number, y1: number, x2: number, y2: number): string {
  const w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
  if (kind === 'line') return `${Math.round(Math.hypot(w, h))}`;
  const area = kind === 'ellipse' ? Math.PI * (w / 2) * (h / 2) : kind === 'triangle' ? (w * h) / 2 : w * h;
  return `${Math.round(w)} × ${Math.round(h)} · A ${Math.round(area)}`;
}

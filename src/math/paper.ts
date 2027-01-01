import type { Paper, PaperColor } from './model';

/** A part of the sheet: [x1, y1, x2, y2]. */
export type Area = [number, number, number, number];
/** Every paper pattern, in the order the page panel shows them. The first four are the old ones. */
export const PAPERS: Paper[] = ['blank', 'grid', 'lined', 'axes', 'dot', 'graph', 'isometric', 'polar'];
/** Pattern geometry in paper units. `minor` and `bold` are segments [x1, y1, x2, y2], `rings` are [cx, cy, r]. */
export type Pattern = { minor: number[][]; bold: number[][]; dots: number[][]; rings: number[][] };

export const STEP = 32;
const MAJOR = 5, DEG30 = Math.PI / 6;
const S = Math.cos(DEG30), H = Math.sin(DEG30);
/** Isometric lines as [direction, normal] pairs, 60 degrees apart. */
const FAMILIES: [number[], number[]][] = [[[0, 1], [1, 0]], [[S, H], [-H, S]], [[S, -H], [H, S]]];

/** The nearest grid point, so snapped ink lines up with the grid. */
export const toGrid = (v: number) => Math.round(v / STEP) * STEP;

/** Dark ink is drawn white on black paper. The stored color does not change. */
export function inkOn(ink: string, dark: boolean): string {
  if (!dark) return ink;
  const rgb = channels(ink);
  return rgb && Math.max(...rgb) < 90 ? '#ffffff' : ink;
}
/** Bright ink becomes dark in a transparent PNG, so it still shows on a white page. */
export function inkOnClear(ink: string): string {
  const rgb = channels(ink);
  return rgb && Math.min(...rgb) > 200 ? '#1e1b2e' : ink;
}
/** Red, green and blue of a #rgb or #rrggbb color, or null for anything else. */
function channels(ink: string): number[] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(ink);
  if (!m) return null;
  const hex = m[1]!.length === 3 ? m[1]!.replace(/./g, d => d + d) : m[1]!;
  return [0, 2, 4].map(k => parseInt(hex.slice(k, k + 2), 16));
}
/** Only black paper is dark. Pages from before the color was added are white. */
export const isDark = (color?: PaperColor) => color === 'black';

/** Multiples of the step that fall inside [from, to). */
const marks = (from: number, to: number) => {
  const out: number[] = [];
  for (let v = Math.ceil(from / STEP) * STEP; v < to; v += STEP) out.push(v);
  return out;
};

/** The lines, dots and rings of a paper pattern over an area of the sheet. `center` is where the polar rings start (the middle of the area when missing). */
export function pattern(paper: Paper, [x1, y1, x2, y2]: Area, center?: [number, number]): Pattern {
  const p: Pattern = { minor: [], bold: [], dots: [], rings: [] };
  const rows = marks(y1, y2), cols = marks(x1, x2);
  const isMajor = (v: number) => ((Math.round(v / STEP) % MAJOR) + MAJOR) % MAJOR === 0;
  switch (paper) {
    case 'blank': break;
    case 'lined': rows.forEach(y => p.minor.push([x1, y, x2, y])); break;
    case 'grid': case 'axes':
      rows.forEach(y => p.minor.push([x1, y, x2, y]));
      cols.forEach(x => p.minor.push([x, y1, x, y2]));
      break;
    case 'dot':
      for (const y of rows) for (const x of cols) p.dots.push([x, y]);
      break;
    case 'graph':
      rows.forEach(y => (isMajor(y) ? p.bold : p.minor).push([x1, y, x2, y]));
      cols.forEach(x => (isMajor(x) ? p.bold : p.minor).push([x, y1, x, y2]));
      break;
    case 'isometric': {
      // Lines run past the area; the canvas clips them.
      const reach = Math.hypot(x2 - x1, y2 - y1), gap = STEP * S;
      const corners = [[x1, y1], [x2, y1], [x1, y2], [x2, y2]];
      for (const [d, n] of FAMILIES) {
        const proj = corners.map(([x, y]) => x * n[0]! + y * n[1]!);
        for (let k = Math.floor(Math.min(...proj) / gap); k <= Math.ceil(Math.max(...proj) / gap); k++) {
          const bx = k * gap * n[0]!, by = k * gap * n[1]!;
          p.minor.push([bx - reach * d[0]!, by - reach * d[1]!, bx + reach * d[0]!, by + reach * d[1]!]);
        }
      }
      break;
    }
    case 'polar': {
      const mid = (a: number, z: number) => Math.round((a + z) / 2 / STEP) * STEP;
      const cx = center?.[0] ?? mid(x1, x2), cy = center?.[1] ?? mid(y1, y2);
      const far = Math.max(...[[x1, y1], [x2, y1], [x1, y2], [x2, y2]].map(([x, y]) => Math.hypot(x! - cx, y! - cy)));
      for (let r = STEP; r <= far; r += STEP) p.rings.push([cx, cy, r]);
      for (let a = 0; a < 12; a++) p.minor.push([cx, cy, cx + far * Math.cos(a * DEG30), cy + far * Math.sin(a * DEG30)]);
      break;
    }
  }
  return p;
}

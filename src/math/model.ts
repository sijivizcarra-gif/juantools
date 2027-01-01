export type Paper = 'blank' | 'grid' | 'lined' | 'axes' | 'dot' | 'graph' | 'isometric' | 'polar';
export type PaperColor = 'white' | 'black';
/** A ruler on a page: its start, angle in radians, and length in paper units. Not exported. */
export type Ruler = { x: number; y: number; angle: number; len: number };
export type ShapeKind = 'line' | 'rect' | 'ellipse' | 'triangle';
export type Item =
  | { t: 'stroke'; layer?: number; hi: boolean; color: string; size: number; pts: number[] } // x, y, pressure
  | { t: 'shape'; layer?: number; kind: ShapeKind | 'poly'; color: string; size: number; pts: number[] } // x1, y1, x2, y2 ('poly': x, y per point)
  | { t: 'text'; layer?: number; color: string; size: number; pts: number[]; text: string; tex?: boolean } // x, y
  | Problem
  | Photo;
/** An inserted photo. x, y is the top left of its title bar; h includes the bar. `crop` is [left, top, right, bottom] as parts of the picture. */
export type Photo = { t: 'photo'; layer?: number; color: string; size: number; pts: number[]; w: number; h: number; id: string; crop: [number, number, number, number];
  /** Set while the photo is a background: it cannot be moved, and the pen writes anywhere on it. */
  locked?: boolean };
export const BAR = 56, PHOTO_MIN = 160;
/** An AI problem card. x, y is the top left corner. */
export type Problem = { t: 'problem'; layer?: number; color: string; size: number; pts: number[]; w: number; h: number; n: number; q: string; a: string; steps: string; open: boolean };
export type Page = { id: string; w: number; h: number; paper: Paper;
  /** White or black paper. Missing on old pages, which stay white. */
  color?: PaperColor; items: Item[]; bg?: string;
  ruler?: Ruler;
  /** Layer that new ink goes on, and the layers that are hidden (0 to 2). */
  active?: number;
  hidden?: number[];
  /** Protractor and compass, placed like the ruler. Not exported. */
  protractor?: Ruler;
  compass?: Ruler;
  /** Only in notes saved by the first photo version; see upgrade(). */
  bgBox?: [number, number, number, number];
  /** Axes paper starts below this height. */
  axesTop?: number;
  /** The paper keeps growing around the writing. Missing on old pages, which stay fixed. */
  infinite?: boolean };
export type Note = { id: string; name: string; pages: Page[]; updated: number };

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const newPage = (paper: Paper = 'grid', w = 800, h = 1130): Page => ({ id: uid(), w, h, paper, items: [] });
/** Paper for a new page that follows this one. A full-page PDF background is followed by a blank page. */
export const nextPaper = (p: Page): Paper => (p.bg ? 'blank' : p.paper);
export const newNote = (name: string): Note => ({ id: uid(), name, pages: [newPage()], updated: Date.now() });

let ruler: CanvasRenderingContext2D | null | undefined;
function textWidth(line: string, size: number): number {
  if (ruler === undefined) ruler = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (!ruler) return line.length * size * 0.56;
  ruler.font = `${size}px Nunito, system-ui, sans-serif`;
  return ruler.measureText(line).width;
}
const step = (i: Item) => (i.t === 'stroke' ? 3 : 2);
export function bounds(i: Item): [number, number, number, number] {
  if (i.t === 'problem' || i.t === 'photo') return [i.pts[0]!, i.pts[1]!, i.pts[0]! + i.w, i.pts[1]! + i.h];
  if (i.t === 'text') {
    const lines = i.text.split('\n');
    return [i.pts[0]!, i.pts[1]!, i.pts[0]! + Math.max(...lines.map(l => textWidth(l, i.size))), i.pts[1]! + lines.length * i.size * 1.3];
  }
  const xs: number[] = [], ys: number[] = [];
  for (let k = 0; k < i.pts.length; k += step(i)) { xs.push(i.pts[k]!); ys.push(i.pts[k + 1]!); }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
export const move = (i: Item, dx: number, dy: number): Item =>
  ({ ...i, pts: i.pts.map((v, k) => (k % step(i) === 0 ? v + dx : k % step(i) === 1 ? v + dy : v)) });

/** Points along the drawn outline, used by the eraser and lasso. */
export function outline(i: Item): [number, number][] {
  if (i.t === 'stroke') return Array.from({ length: i.pts.length / 3 }, (_, k) => [i.pts[k * 3]!, i.pts[k * 3 + 1]!]);
  if (i.t === 'shape' && i.kind === 'poly') return Array.from({ length: i.pts.length / 2 }, (_, k) => [i.pts[k * 2]!, i.pts[k * 2 + 1]!]);
  const [x1, y1, x2, y2] = i.t === 'text' || i.t === 'problem' || i.t === 'photo' ? bounds(i) : (i.pts as [number, number, number, number]);
  if (i.t === 'shape' && i.kind === 'line') return [[x1, y1], [x2, y2]];
  if (i.t === 'shape' && i.kind === 'ellipse') return Array.from({ length: 33 }, (_, k) =>
    [(x1 + x2) / 2 + Math.cos(k / 16 * Math.PI) * (x2 - x1) / 2, (y1 + y2) / 2 + Math.sin(k / 16 * Math.PI) * (y2 - y1) / 2]);
  if (i.t === 'shape' && i.kind === 'triangle') return [[(x1 + x2) / 2, y1], [x2, y2], [x1, y2], [(x1 + x2) / 2, y1]];
  return [[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]];
}
function segmentDistance(x: number, y: number, [ax, ay]: [number, number], [bx, by]: [number, number]): number {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
export function hits(i: Item, x: number, y: number, r: number): boolean {
  if (i.t === 'text' || i.t === 'problem' || i.t === 'photo') { const [a, b, c, d] = bounds(i); return x >= a - r && x <= c + r && y >= b - r && y <= d + r; }
  const p = outline(i);
  return p.some((a, k) => segmentDistance(x, y, a, p[k + 1] ?? a) <= r + i.size / 2);
}
export function inside(x: number, y: number, poly: number[]): boolean {
  let odd = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [poly[i]!, poly[i + 1]!, poly[j]!, poly[j + 1]!];
    if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
}
/** An item is selected when more than half of its outline is inside the lasso. */
export const lassoed = (items: Item[], poly: number[]): number[] =>
  items.flatMap((item, k) => { const p = outline(item); return p.filter(([x, y]) => inside(x, y, poly)).length * 2 > p.length ? [k] : []; });

/** The whole sheet: the original paper plus everything written beyond any of its edges. */
export function extent(page: Page): [number, number, number, number] {
  let x1 = 0, y1 = 0, x2 = page.w, y2 = page.h;
  for (const i of page.items) {
    const [a, b, c, d] = bounds(i);
    // Half of the widest the ink can be.
    const r = i.t === 'problem' || i.t === 'photo' ? 0 : i.t === 'text' ? 2 : i.t === 'shape' ? i.size / 2 : i.hi ? i.size * 2.5 : i.size * 0.8;
    if (a - r < x1) x1 = a - r - 16;
    if (b - r < y1) y1 = b - r - 16;
    if (c + r > x2) x2 = c + r + 16;
    if (d + r > y2) y2 = d + r + 16;
  }
  return [x1, y1, x2, y2];
}
/** Room left around the writing of an infinite page. */
export const ROOM = 800;
/** Where the pen and the view may go. Exports use extent(), so the empty room is not exported. */
export function area(page: Page): [number, number, number, number] {
  // Pages are never changed in place, so the answer is kept: the pen asks for it on every move.
  let found = areas.get(page);
  if (!found) {
    const [x1, y1, x2, y2] = extent(page);
    found = page.infinite ? [x1 - ROOM, y1 - ROOM, x2 + ROOM, y2 + ROOM] : [x1, y1, x2, y2];
    areas.set(page, found);
  }
  return found;
}
const areas = new WeakMap<Page, [number, number, number, number]>();
const boxes = new WeakMap<Item, [number, number, number, number]>();
/** Only the items that can be seen inside [x1, y1, x2, y2]. */
export function visible(items: Item[], [x1, y1, x2, y2]: number[]): Item[] {
  return items.filter(i => {
    let b = boxes.get(i);
    if (!b) { b = bounds(i); boxes.set(i, b); }
    const r = i.size * 2.5 + 8; // the widest ink, a highlighter
    return b[2] + r >= x1! && b[0] - r <= x2! && b[3] + r >= y1! && b[1] - r <= y2!;
  });
}
/** Background images that no page of any note uses anymore. */
export const unused = (ids: Iterable<string>, notes: Note[]): string[] => {
  const used = new Set(notes.flatMap(n => n.pages.flatMap(assets)));
  return [...ids].filter(id => !used.has(id));
};

/** Half of the widest the ink of an item can be. */
export const inkHalf = (size: number, hi: boolean) => (hi ? size * 2.5 : size * 0.8);

/** Eraser swept from a to b. Returns the same array when nothing was touched. */
export function erase(items: Item[], a: [number, number], b: [number, number], r: number, area: boolean, hiOnly: boolean): Item[] {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (r / 2 || 1)));
  const path = Array.from({ length: n + 1 }, (_, k): [number, number] => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  let changed = false;
  const out = items.flatMap((item): Item[] => {
    const hi = item.t === 'stroke' && item.hi;
    if (item.t === 'problem' || item.t === 'photo' || (hiOnly && !hi)) return [item]; // cards and photos are not handwriting
    const reach = hi ? r + item.size * 2 : r;
    if (!path.some(([x, y]) => hits(item, x, y, reach))) return [item];
    if (!area || item.t === 'text') { changed = true; return []; }
    // Area eraser: cut the line where the eraser passed and keep the rest.
    const line: [number, number, number][] = item.t === 'stroke'
      ? Array.from({ length: item.pts.length / 3 }, (_, k) => [item.pts[k * 3]!, item.pts[k * 3 + 1]!, item.pts[k * 3 + 2]!])
      : outline(item).map(([x, y]) => [x, y, 0.5]);
    const step = Math.max(1, Math.min(3, r / 2));
    const dense = line.flatMap((p, k) => {
      const q = line[k + 1];
      if (!q) return [p];
      const m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
      return Array.from({ length: m }, (_, i) => p.map((v, j) => v + (q[j]! - v) * i / m) as [number, number, number]);
    });
    const half = hi ? item.size * 2.5 : item.size / 2;
    const runs: number[][] = [[]];
    let cut = false;
    for (const p of dense) {
      if (segmentDistance(p[0], p[1], a, b) <= r + half) { cut = true; runs.push([]); }
      else runs[runs.length - 1]!.push(...p);
    }
    if (!cut) return [item];
    changed = true;
    return runs.filter(pts => pts.length >= 6).map(pts => ({ t: 'stroke', hi, color: item.color, size: item.size, pts }));
  });
  return changed ? out : items;
}

export const TEXT_MIN = 10, TEXT_MAX = 120;
/** Makes an item bigger or smaller around the point (ox, oy). Problem cards keep their size. */
export function scale(i: Item, f: number, ox: number, oy: number): Item {
  if (i.t === 'problem') return i;
  if (i.t === 'photo') {
    const k = Math.max(f, PHOTO_MIN / i.w);
    return resizePhoto({ ...i, pts: [ox + (i.pts[0]! - ox) * k, oy + (i.pts[1]! - oy) * k] }, i.w * k);
  }
  const step = i.t === 'stroke' ? 3 : 2;
  const pts = i.pts.map((v, k) => (k % step === 0 ? ox + (v - ox) * f : k % step === 1 ? oy + (v - oy) * f : v));
  return { ...i, pts, size: i.t === 'text' ? Math.max(TEXT_MIN, Math.min(TEXT_MAX, i.size * f)) : i.size * f };
}

/** A new photo at the top of an 800 x 1130 page, leaving room to solve below. */
export function newPhoto(id: string, w: number, h: number): Photo {
  const s = Math.min(752 / w, 540 / h, 2), width = Math.round(Math.max(PHOTO_MIN, w * s));
  return { t: 'photo', color: '#1e1b2e', size: 0, id, crop: [0, 0, 1, 1], pts: [Math.round((800 - width) / 2), 16], w: width, h: BAR + Math.round(h * width / w) };
}
/** Makes a photo wider or narrower without stretching it. */
export function resizePhoto(p: Photo, width: number): Photo {
  const w = Math.max(PHOTO_MIN, width);
  return { ...p, w, h: BAR + (p.h - BAR) * w / p.w };
}
/** Shows another part of the picture at the same size on paper, never wider than 752 or taller than 1074. `ratio` is picture height / width. */
export function cropPhoto(p: Photo, crop: Photo['crop'], ratio: number): Photo {
  const tall = ratio * (crop[3] - crop[1]) / (crop[2] - crop[0]);
  const w = Math.max(PHOTO_MIN, Math.min(752, 1074 / tall, p.w * (crop[2] - crop[0]) / (p.crop[2] - p.crop[0])));
  return { ...p, crop, w, h: BAR + w * tall };
}
/** Fills the page width and locks the photo, like writing on the board itself. */
export function asBackground(p: Photo): Photo {
  return { ...resizePhoto(p, 800), pts: [0, -BAR], locked: true };
}
/** Stored pictures used by a page. */
export const assets = (p: Page): string[] => [...(p.bg ? [p.bg] : []), ...p.items.flatMap(i => (i.t === 'photo' ? [i.id] : []))];
/** Turns a photo page of the first version into a movable photo. The picture stays exactly where the ink expects it. */
export function upgrade(p: Page): Page {
  if (!p.bgBox || !p.bg) return p;
  const { bg, bgBox: [x, y, w, h], ...rest } = p;
  return { ...rest, axesTop: y + h, items: [{ t: 'photo', color: '#1e1b2e', size: 0, id: bg, crop: [0, 0, 1, 1], pts: [x, y - BAR], w, h: h + BAR }, ...p.items] };
}

/** End of a straight line: pulled to the nearest 15 degrees when within 4, and kept inside `box` without changing its angle. */
export function snapLine(x1: number, y1: number, x2: number, y2: number, box: [number, number, number, number]): [number, number] {
  const angle = Math.atan2(y2 - y1, x2 - x1), step = Math.PI / 12, near = Math.round(angle / step) * step;
  if (Math.abs(angle - near) > Math.PI / 45) return [x2, y2];
  const length = Math.hypot(x2 - x1, y2 - y1), dx = Math.cos(near) * length, dy = Math.sin(near) * length;
  const room = (from: number, by: number, lo: number, hi: number) => (Math.abs(by) < 1e-9 ? 1 : Math.max(0, ((by > 0 ? hi : lo) - from) / by));
  const f = Math.min(1, room(x1, dx, box[0], box[2]), room(y1, dy, box[1], box[3]));
  return [x1 + dx * f, y1 + dy * f];
}

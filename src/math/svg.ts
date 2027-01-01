import { BAR, extent, outline, type Item, type Page, type Photo } from './model.ts';
import { inkOn, isDark, pattern, STEP } from './paper.ts';
import { shown } from './layers.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]!));
const num = (v: number) => `${Math.round(v * 100) / 100}`;
const FONT = 'Nunito, system-ui, sans-serif';

/** Splits text into lines of about `max` characters, at spaces when possible. */
function wrap(text: string, max = 60): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      if (line && (line + ' ' + word).length > max) { out.push(line); line = word; }
      else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
  }
  return out;
}

function item(i: Item, ink: string, photo: (p: Photo) => string | undefined): string[] {
  const out: string[] = [];
  if (i.t === 'photo') {
    const [x, y] = [i.pts[0]!, i.pts[1]! + BAR];
    const href = photo(i);
    out.push(href
      ? `<image x="${num(x)}" y="${num(y)}" width="${num(i.w)}" height="${num(i.h - BAR)}" preserveAspectRatio="none" href="${href}"/>`
      : `<rect x="${num(x)}" y="${num(y)}" width="${num(i.w)}" height="${num(i.h - BAR)}" fill="#f1f0f8"/>`);
    return out;
  }
  if (i.t === 'problem') {
    // Cards are written out as text, so they can still be read in any editor.
    const [x, y] = [i.pts[0]!, i.pts[1]!];
    const lines = [`Q${i.n}. ${i.q}`, ...(i.a ? [`A: ${i.a}`] : [])].flatMap(l => wrap(l));
    lines.forEach((l, k) => out.push(`<text x="${num(x + 20)}" y="${num(y + 30 + k * 30)}" font-family="${FONT}" font-size="22" fill="${ink}">${esc(l)}</text>`));
    return out;
  }
  if (i.t === 'text') {
    i.text.split('\n').forEach((l, k) => out.push(`<text x="${num(i.pts[0]!)}" y="${num(i.pts[1]! + k * i.size * 1.3)}" font-family="${FONT}" font-size="${num(i.size)}" fill="${ink}" dominant-baseline="hanging" xml:space="preserve">${esc(l)}</text>`));
    return out;
  }
  if (i.t === 'stroke') {
    const p = i.pts;
    if (i.hi) {
      // Highlighter: a wide, see-through line through the points.
      const d = outline(i).map(([x, y], k) => `${k ? 'L' : 'M'}${num(x)} ${num(y)}`).join(' ');
      return [`<path d="${d}" fill="none" stroke="${ink}" stroke-opacity="0.35" stroke-width="${num(i.size * 5)}" stroke-linecap="round" stroke-linejoin="round"/>`];
    }
    if (p.length === 3 || p.every((v, k) => k % 3 === 2 || Math.abs(v - p[k % 3]!) <= i.size)) {
      const pressure = p.reduce((n, v, k) => (k % 3 === 2 ? n + v : n), 0) / (p.length / 3);
      return [`<circle cx="${num(p[0]!)}" cy="${num(p[1]!)}" r="${num(i.size * (0.4 + 1.2 * pressure) / 2)}" fill="${ink}"/>`];
    }
    // Same smooth curve as the screen: curves through midpoints, with width from pressure.
    let x = p[0]!, y = p[1]!;
    for (let k = 3; k < p.length; k += 3) {
      const last = k + 3 >= p.length;
      const nx = last ? p[k]! : (p[k]! + p[k + 3]!) / 2, ny = last ? p[k + 1]! : (p[k + 1]! + p[k + 4]!) / 2;
      out.push(`<path d="M${num(x)} ${num(y)} Q${num(p[k]!)} ${num(p[k + 1]!)} ${num(nx)} ${num(ny)}" fill="none" stroke="${ink}" stroke-width="${num(i.size * (0.4 + 1.2 * p[k + 2]!))}" stroke-linecap="round"/>`);
      x = nx; y = ny;
    }
    return out;
  }
  // Shapes: lines, rectangles, ellipses, triangles and free shapes.
  const d = outline(i).map(([x, y], k) => `${k ? 'L' : 'M'}${num(x)} ${num(y)}`).join(' ');
  return [`<path d="${d}" fill="none" stroke="${ink}" stroke-width="${num(i.size)}" stroke-linecap="round" stroke-linejoin="round"/>`];
}

/**
 * The page as an SVG file: paper, pattern and everything written on it, in the same order as on screen.
 * `photo` gives a data address for a picture (or undefined), so this stays free of browser code.
 */
export function pageSvg(page: Page, photo: (p: Photo) => string | undefined = () => undefined): string {
  const [x1, y1, x2, y2] = extent(page);
  const dark = isDark(page.color), w = x2 - x1, h = y2 - y1;
  const light = dark ? '#2a3142' : '#dbe3ee', bold = dark ? '#46506a' : '#b8c4d6';
  const out: string[] = [];
  out.push(`<rect x="${num(x1)}" y="${num(y1)}" width="${num(w)}" height="${num(h)}" fill="${dark ? '#0f0e17' : '#ffffff'}"/>`);
  if (!page.bg && page.paper !== 'blank') {
    const pat = pattern(page.paper, [x1, y1, x2, y2], [Math.round(page.w / 2 / STEP) * STEP, Math.round(page.h / 2 / STEP) * STEP]);
    const segs = (list: number[][], color: string) => list.length && out.push(`<path d="${list.map(([a, b, c, d]) => `M${num(a!)} ${num(b!)} L${num(c!)} ${num(d!)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="1"/>`);
    segs(pat.minor, light); segs(pat.bold, bold);
    for (const [cx, cy, r] of pat.rings) out.push(`<circle cx="${num(cx!)}" cy="${num(cy!)}" r="${num(r!)}" fill="none" stroke="${light}" stroke-width="1"/>`);
    for (const [x, y] of pat.dots) out.push(`<circle cx="${num(x!)}" cy="${num(y!)}" r="1.5" fill="${light}"/>`);
  }
  const ink = (i: Item) => inkOn(i.color, dark);
  // Photos, cards, then the ink on top, as on screen.
  // LaTeX text exists on screen only, so the svg leaves it out.
  const on = (i: Item) => shown(i.layer, page.hidden) && !(i.t === 'text' && i.tex);
  page.items.forEach(i => { if (i.t === 'photo' && on(i)) out.push(...item(i, ink(i), photo)); });
  page.items.forEach(i => { if (i.t === 'problem' && on(i)) out.push(...item(i, ink(i), photo)); });
  page.items.forEach(i => { if (i.t !== 'problem' && i.t !== 'photo' && on(i)) out.push(...item(i, ink(i), photo)); });
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${num(x1)} ${num(y1)} ${num(w)} ${num(h)}" width="${num(w)}" height="${num(h)}">\n${out.join('\n')}\n</svg>\n`;
}

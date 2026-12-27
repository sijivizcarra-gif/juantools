import { layout } from './card';
import { outline, type Item, type Page } from './model';

export function drawItem(c: CanvasRenderingContext2D, i: Item) {
  c.save();
  c.strokeStyle = c.fillStyle = i.color;
  c.lineCap = c.lineJoin = 'round';
  c.lineWidth = i.size;
  if (i.t === 'problem') { c.translate(i.pts[0]!, i.pts[1]!); layout(i).draw(c); }
  else if (i.t === 'text') {
    c.font = `${i.size}px Nunito, system-ui, sans-serif`;
    c.textBaseline = 'top';
    i.text.split('\n').forEach((l, k) => c.fillText(l, i.pts[0]!, i.pts[1]! + k * i.size * 1.3));
  } else if (i.t === 'stroke' && !i.hi) {
    const p = i.pts;
    if (p.length === 3) { c.beginPath(); c.arc(p[0]!, p[1]!, i.size / 2, 0, Math.PI * 2); c.fill(); }
    // Smooth curve through midpoints; width follows stylus pressure.
    let x = p[0]!, y = p[1]!;
    for (let k = 3; k < p.length; k += 3) {
      const last = k + 3 >= p.length;
      const nx = last ? p[k]! : (p[k]! + p[k + 3]!) / 2, ny = last ? p[k + 1]! : (p[k + 1]! + p[k + 4]!) / 2;
      c.lineWidth = i.size * (0.4 + 1.2 * p[k + 2]!);
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(p[k]!, p[k + 1]!, nx, ny); c.stroke();
      x = nx; y = ny;
    }
  } else {
    if (i.t === 'stroke') { c.globalAlpha = 0.35; c.lineWidth = i.size * 5; }
    c.beginPath();
    outline(i).forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  c.restore();
}

/** Paper is always white, also in dark mode. `area` [x1, y1, x2, y2] lets the paper continue past the page. */
export function drawPage(c: CanvasRenderingContext2D, page: Page, bg?: CanvasImageSource, area = [0, 0, page.w, page.h]) {
  const [x1, y1, x2, y2] = area as [number, number, number, number];
  c.fillStyle = '#ffffff';
  c.fillRect(x1, y1, x2 - x1, y2 - y1);
  if (bg) c.drawImage(bg, 0, 0, page.w, page.h);
  else if (page.paper !== 'blank') {
    c.strokeStyle = '#dbe3ee'; c.lineWidth = 1; c.beginPath();
    for (let y = Math.ceil(y1 / 32) * 32; y < y2; y += 32) { c.moveTo(x1, y); c.lineTo(x2, y); }
    if (page.paper === 'grid') for (let x = Math.ceil(x1 / 32) * 32; x < x2; x += 32) { c.moveTo(x, y1); c.lineTo(x, y2); }
    c.stroke();
  }
  // Cards lie under the ink, so solutions can be written over them.
  page.items.forEach(i => { if (i.t === 'problem') drawItem(c, i); });
  page.items.forEach(i => { if (i.t !== 'problem') drawItem(c, i); });
}

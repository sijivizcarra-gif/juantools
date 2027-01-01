import { layout } from './card';
import { BAR, outline, type Item, type Page, type Paper, type PaperColor, type Photo, type Ruler } from './model';
import { inkOn, inkOnClear, isDark, pattern, STEP, type Area } from './paper';
import { RULER_W, rulerEnd } from './ruler';
import { shown } from './layers';

function drawHandle(c: CanvasRenderingContext2D, x: number, y: number, ink: string) {
  c.save(); c.fillStyle = ink; c.strokeStyle = '#ffffff'; c.lineWidth = 3;
  c.beginPath(); c.arc(x, y, 12, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore();
}

/** Half circle with a tick every 5 degrees, and numbers every 30. Its radius is the length. */
function drawProtractor(c: CanvasRenderingContext2D, g: Ruler, dark: boolean) {
  const ink = dark ? '#c9c1ff' : '#6353e5';
  c.save(); c.translate(g.x, g.y); c.rotate(g.angle);
  c.fillStyle = dark ? 'rgba(201,193,255,0.14)' : 'rgba(99,83,229,0.10)';
  c.strokeStyle = ink; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, g.len, 0, Math.PI); c.closePath(); c.fill(); c.stroke();
  c.beginPath();
  for (let d = 0; d <= 180; d += 5) {
    const a = (d * Math.PI) / 180, r0 = g.len - (d % 30 === 0 ? 18 : d % 10 === 0 ? 10 : 5);
    c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * g.len, Math.sin(a) * g.len);
  }
  c.stroke();
  c.fillStyle = ink; c.font = '700 14px Nunito, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let d = 0; d <= 180; d += 30) { const a = (d * Math.PI) / 180, rr = g.len - 34; c.fillText(`${d}`, Math.cos(a) * rr, Math.sin(a) * rr); }
  c.restore();
  const [ex, ey] = rulerEnd(g);
  drawHandle(c, ex, ey, ink);
}

/** A circle of the compass radius, with its pivot and pen leg. */
function drawCompass(c: CanvasRenderingContext2D, g: Ruler, dark: boolean) {
  const ink = dark ? '#c9c1ff' : '#6353e5';
  c.save(); c.strokeStyle = ink; c.lineWidth = 1.5; c.setLineDash([6, 4]);
  c.beginPath(); c.arc(g.x, g.y, g.len, 0, Math.PI * 2); c.stroke(); c.restore();
  const [ex, ey] = rulerEnd(g);
  c.save(); c.strokeStyle = ink; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(ex, ey); c.stroke(); c.restore();
  c.save(); c.fillStyle = ink; c.beginPath(); c.arc(g.x, g.y, 6, 0, Math.PI * 2); c.fill(); c.restore();
  drawHandle(c, ex, ey, ink);
}

/** Loaded photos by asset id, filled by image() in files.ts. */
export const pictures = new Map<string, HTMLImageElement>();

/** Ang mga litrato ay nasa phone lang kung saan ito idinagdag. */
function missing(c: CanvasRenderingContext2D, x: number, y: number) {
  c.save(); c.fillStyle = '#6e6a86'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '700 22px Nunito, system-ui, sans-serif'; c.fillText('Picture not available on this device', x, y); c.restore();
}
/** The title bar and resize corner are left out of exported files. */
function drawPhoto(c: CanvasRenderingContext2D, p: Photo, chrome: boolean) {
  const [x, y] = [p.pts[0]!, p.pts[1]!], top = y + BAR, h = p.h - BAR, img = pictures.get(p.id);
  c.fillStyle = '#f1f0f8'; c.fillRect(x, top, p.w, h);
  if (img) {
    const [l, t, r, b] = p.crop, W = img.naturalWidth, H = img.naturalHeight;
    c.drawImage(img, l * W, t * H, (r - l) * W, (b - t) * H, x, top, p.w, h);
  }
  else missing(c, x + p.w / 2, top + h / 2);
  if (!chrome || p.locked) return;
  c.fillStyle = '#ffffff'; c.strokeStyle = '#c9c4f2'; c.lineWidth = 2;
  c.beginPath(); c.rect(x, y, p.w, BAR); c.fill(); c.stroke(); c.strokeRect(x, top, p.w, h);
  c.fillStyle = '#6353e5'; c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = '800 22px Nunito, system-ui, sans-serif'; c.fillText('≡ Photo', x + 20, y + BAR / 2);
  c.font = '800 32px Nunito, system-ui, sans-serif'; c.fillText('×', x + p.w - 40, y + BAR / 2);
  const cx = x + p.w - 24, cy = y + p.h - 24;
  c.beginPath(); c.arc(cx, cy, 20, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(cx - 8, cy - 8); c.lineTo(cx + 8, cy + 8); c.moveTo(cx - 8, cy); c.lineTo(cx - 8, cy - 8); c.lineTo(cx, cy - 8);
  c.moveTo(cx + 8, cy); c.lineTo(cx + 8, cy + 8); c.lineTo(cx, cy + 8); c.stroke();
}

export function drawItem(c: CanvasRenderingContext2D, i: Item, chrome = true, mapInk: (ink: string) => string = s => s) {
  c.save();
  c.strokeStyle = c.fillStyle = mapInk(i.color);
  c.lineCap = c.lineJoin = 'round';
  c.lineWidth = i.size;
  if (i.t === 'photo') drawPhoto(c, i, chrome);
  else if (i.t === 'problem') { c.translate(i.pts[0]!, i.pts[1]!); layout(i).draw(c); }
  else if (i.t === 'text') {
    c.font = `${i.size}px Nunito, system-ui, sans-serif`;
    c.textBaseline = 'top';
    i.text.split('\n').forEach((l, k) => c.fillText(l, i.pts[0]!, i.pts[1]! + k * i.size * 1.3));
  } else if (i.t === 'stroke' && !i.hi) {
    const p = i.pts;
    if (p.every((v, k) => k % 3 === 2 || Math.abs(v - p[k % 3]!) <= i.size)) { const pressure = p.reduce((n, v, k) => (k % 3 === 2 ? n + v : n), 0) / (p.length / 3); c.beginPath(); c.arc(p[0]!, p[1]!, i.size * (0.4 + 1.2 * pressure) / 2, 0, Math.PI * 2); c.fill(); } // a tap is as wide as the pen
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

/** Labeled x and y axes through a grid point near the middle. Under a photo, they use the space below it. */
function drawAxes(c: CanvasRenderingContext2D, page: Page, dark: boolean) {
  const top = page.axesTop ?? 0;
  const snap = (v: number) => Math.round(v / 32) * 32;
  const ox = snap(page.w / 2), oy = snap((top + page.h) / 2);
  const left = 16, right = page.w - 16, up = top + 24, down = page.h - 24;
  c.save();
  const ink = dark ? '#9aa4b8' : '#5b6475';
  c.strokeStyle = c.fillStyle = ink; c.lineWidth = 2; c.lineJoin = c.lineCap = 'round';
  c.beginPath();
  c.moveTo(left, oy); c.lineTo(right, oy); c.moveTo(ox, down); c.lineTo(ox, up);
  c.moveTo(right - 10, oy - 6); c.lineTo(right, oy); c.lineTo(right - 10, oy + 6);
  c.moveTo(ox - 6, up + 10); c.lineTo(ox, up); c.lineTo(ox + 6, up + 10);
  c.stroke();
  c.font = 'italic 700 20px Nunito, system-ui, sans-serif'; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.fillText('x', right - 14, oy + 26); c.fillText('y', ox + 14, up + 14); c.fillText('O', ox - 20, oy + 22);
  c.restore();
}

/** The on-screen ruler: a band with ticks every 10 units, and a handle at its end. Only drawn while editing. */
function drawRuler(c: CanvasRenderingContext2D, r: Ruler, dark: boolean) {
  const ink = dark ? '#c9c1ff' : '#6353e5';
  c.save(); c.translate(r.x, r.y); c.rotate(r.angle);
  c.fillStyle = dark ? 'rgba(201,193,255,0.14)' : 'rgba(99,83,229,0.10)';
  c.fillRect(0, -RULER_W / 2, r.len, RULER_W);
  c.strokeStyle = ink; c.lineWidth = 1.5; c.strokeRect(0, -RULER_W / 2, r.len, RULER_W);
  c.beginPath();
  for (let t = 0; t <= r.len; t += 10) {
    const h = t % 50 === 0 ? 16 : t % 10 === 0 ? 8 : 0;
    c.moveTo(t, -RULER_W / 2); c.lineTo(t, -RULER_W / 2 + h);
  }
  c.stroke();
  c.restore();
  const [ex, ey] = rulerEnd(r);
  c.save(); c.fillStyle = ink; c.strokeStyle = '#ffffff'; c.lineWidth = 3;
  c.beginPath(); c.arc(ex, ey, 12, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore();
}

/** Lines, dots and rings of the paper pattern, drawn over the visible part of the sheet. */
function drawPattern(c: CanvasRenderingContext2D, page: Page, area: Area, dark: boolean) {
  // Polar rings start from the page's middle, not the visible part, so they stay still while panning.
  const pat = pattern(page.paper, area, [Math.round(page.w / 2 / STEP) * STEP, Math.round(page.h / 2 / STEP) * STEP]);
  const [light, bold] = dark ? ['#2a3142', '#46506a'] : ['#dbe3ee', '#b8c4d6'];
  c.save();
  // Patterns never spill past the paper: isometric lines and polar rings reach beyond it.
  c.beginPath(); c.rect(area[0], area[1], area[2] - area[0], area[3] - area[1]); c.clip();
  c.lineWidth = 1;
  const stroke = (segs: number[][], color: string) => {
    if (!segs.length) return;
    c.strokeStyle = color; c.beginPath();
    for (const [x1, y1, x2, y2] of segs) { c.moveTo(x1!, y1!); c.lineTo(x2!, y2!); }
    c.stroke();
  };
  stroke(pat.minor, light);
  stroke(pat.bold, bold);
  if (pat.rings.length) {
    c.strokeStyle = light; c.beginPath();
    for (const [cx, cy, r] of pat.rings) { c.moveTo(cx! + r!, cy!); c.arc(cx!, cy!, r!, 0, Math.PI * 2); }
    c.stroke();
  }
  c.fillStyle = light;
  for (const [x, y] of pat.dots) c.fillRect(x! - 1.5, y! - 1.5, 3, 3);
  if (page.paper === 'axes') drawAxes(c, page, dark);
  c.restore();
}

/** Paper is white or black, set on each page. `area` lets the paper continue past the page. `opts.color` draws on another paper. `opts.fill: false` makes a transparent PNG, where bright ink is drawn dark. */
export function drawPage(c: CanvasRenderingContext2D, page: Page, bg?: CanvasImageSource, area: number[] = [0, 0, page.w, page.h], chrome = true, opts: { color?: PaperColor; fill?: boolean } = {}) {
  const [x1, y1, x2, y2] = area as Area;
  const dark = isDark(opts.color ?? page.color);
  const transparent = opts.fill === false;
  if (!transparent) { c.fillStyle = dark ? '#0f0e17' : '#ffffff'; c.fillRect(x1, y1, x2 - x1, y2 - y1); }
  if (bg) c.drawImage(bg, 0, 0, page.w, page.h);
  else if (page.bg) missing(c, page.w / 2, page.h / 2);
  else drawPattern(c, page, area as Area, dark);
  const mapInk = transparent ? inkOnClear : (ink: string) => inkOn(ink, dark);
  // Cards lie under the ink, so solutions can be written over them.
  // LaTeX text is drawn by the screen only (KaTeX), so paper drawings leave it out.
  const on = (i: Item) => shown(i.layer, page.hidden) && !(i.t === 'text' && i.tex);
  page.items.forEach(i => { if (i.t === 'photo' && on(i)) drawItem(c, i, chrome, mapInk); });
  page.items.forEach(i => { if (i.t === 'problem' && on(i)) drawItem(c, i); });
  page.items.forEach(i => { if (i.t !== 'problem' && i.t !== 'photo' && on(i)) drawItem(c, i, true, mapInk); });
  if (chrome && page.ruler) drawRuler(c, page.ruler, dark);
  if (chrome && page.protractor) drawProtractor(c, page.protractor, dark);
  if (chrome && page.compass) drawCompass(c, page.compass, dark);
}

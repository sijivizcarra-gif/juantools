// Problem cards. MathText renders the card off screen, then its layout is copied onto the canvas,
// so the screen, thumbnails, PNG and PDF all look the same.
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import MathText from '../components/MathText';
import type { Problem } from './model';

export const HEAD = 56;
type Op = (c: CanvasRenderingContext2D) => void;
export type Layout = { h: number; button: [number, number]; draw: Op };

const cache = new Map<string, Layout>();
const listeners = new Set<() => void>();
let host: HTMLDivElement | undefined, root: Root | undefined;
if (typeof document !== 'undefined') document.fonts.addEventListener('loadingdone', () => { cache.clear(); listeners.forEach(f => f()); });
/** Redraw when a math font finishes loading. */
export const onFonts = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const clearCards = () => cache.clear();

function View({ p }: { p: Problem }) {
  return <div style={{ width: p.w, boxSizing: 'border-box', padding: '0 20px 16px', font: '400 22px/1.5 Nunito, system-ui, sans-serif', color: '#1e1b2e', overflowWrap: 'break-word', textAlign: 'left', letterSpacing: 'normal' }}>
    <div style={{ height: HEAD, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 800, color: '#6353e5' }}><span>≡ Problem {p.n}</span><span style={{ fontSize: 32 }}>×</span></div>
    <div><MathText text={p.q} /></div>
    <div data-button style={{ display: 'inline-block', marginTop: 12, padding: '6px 18px', border: '2px solid #6353e5', borderRadius: 99, color: '#6353e5', fontWeight: 700 }}>{p.open ? 'Hide answer' : 'Show answer'}</div>
    {p.open && <div style={{ marginTop: 12, whiteSpace: 'pre-line' }}><b>Answer: </b><MathText text={p.a} /><div style={{ marginTop: 8 }}><MathText text={p.steps} /></div></div>}
  </div>;
}

function copy(el: Element, origin: DOMRect, ops: Op[]) {
  const style = getComputedStyle(el);
  if (el.classList.contains('katex-mathml') || style.display === 'none' || style.visibility === 'hidden') return;
  const r = el.getBoundingClientRect(), x = r.left - origin.left, y = r.top - origin.top;
  if (el instanceof SVGSVGElement) {
    // Square roots and stretchy brackets are SVG paths.
    const box = el.viewBox.baseVal, ratio = el.getAttribute('preserveAspectRatio') ?? '';
    let sx = r.width / (box.width || r.width), sy = r.height / (box.height || r.height);
    if (ratio !== 'none') sx = sy = ratio.includes('slice') ? Math.max(sx, sy) : Math.min(sx, sy);
    const left = ratio.startsWith('xMin') ? x : ratio.startsWith('xMax') ? x + r.width - box.width * sx : x + (r.width - box.width * sx) / 2;
    const paths = Array.from(el.querySelectorAll('path')).map(p => new Path2D(p.getAttribute('d') ?? ''));
    const clip = el.parentElement!.getBoundingClientRect(), color = style.color;
    ops.push(c => {
      c.save(); c.beginPath(); c.rect(clip.left - origin.left, clip.top - origin.top, clip.width, clip.height); c.clip();
      c.translate(left - box.x * sx, y - box.y * sy); c.scale(sx, sy); c.fillStyle = color;
      paths.forEach(p => c.fill(p)); c.restore();
    });
    return;
  }
  // Borders: the answer button, fraction bars and overlines.
  const top = parseFloat(style.borderTopWidth), bottom = parseFloat(style.borderBottomWidth), left = parseFloat(style.borderLeftWidth);
  const radius = parseFloat(style.borderTopLeftRadius);
  if (radius && top) {
    const color = style.borderTopColor;
    ops.push(c => { c.strokeStyle = color; c.lineWidth = top; c.beginPath(); c.roundRect(x + top / 2, y + top / 2, r.width - top, r.height - top, Math.min(radius, r.height / 2)); c.stroke(); });
  } else {
    const fill = (color: string, a: number, b: number, w: number, h: number) => ops.push(c => { c.fillStyle = color; c.fillRect(a, b, w, h); });
    if (top) fill(style.borderTopColor, x, y, r.width, top);
    if (bottom) fill(style.borderBottomColor, x, y + r.height - bottom, r.width, bottom);
    if (left) fill(style.borderLeftColor, x, y, left, r.height);
  }
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, color = style.color;
  const write = (text: string, box: DOMRect) => ops.push(c => {
    c.font = font; c.fillStyle = color; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    c.fillText(text, box.left - origin.left, box.top - origin.top + c.measureText(text).fontBoundingBoxAscent);
  });
  for (const node of Array.from(el.childNodes)) {
    if (node instanceof Element) { copy(node, origin, ops); continue; }
    if (node.nodeType !== Node.TEXT_NODE) continue;
    const range = document.createRange(), text = node.textContent ?? '';
    for (const word of text.matchAll(/\S+/g)) {
      range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
      const rects = range.getClientRects();
      if (rects.length === 1) write(word[0], rects[0]!);
      else for (let k = 0; k < word[0].length; k++) { // the word was broken over two lines
        range.setStart(node, word.index + k); range.setEnd(node, word.index + k + 1);
        const one = range.getClientRects()[0];
        if (one) write(word[0][k]!, one);
      }
    }
  }
}

export function layout(p: Problem): Layout {
  const key = JSON.stringify([p.n, p.q, p.a, p.steps, p.open, p.w]);
  let found = cache.get(key);
  if (found) return found;
  if (!host) {
    host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none';
    document.body.append(host);
    root = createRoot(host);
  }
  flushSync(() => root!.render(<View p={p} />));
  const el = host.firstElementChild!, origin = el.getBoundingClientRect(), button = el.querySelector('[data-button]')!.getBoundingClientRect();
  const ops: Op[] = [];
  copy(el, origin, ops);
  const h = Math.ceil(origin.height);
  found = { h, button: [button.top - origin.top, button.bottom - origin.top], draw: c => {
    c.fillStyle = '#ffffff'; c.strokeStyle = '#c9c4f2'; c.lineWidth = 2;
    c.beginPath(); c.roundRect(0, 0, p.w, h, 16); c.fill(); c.stroke();
    ops.forEach(op => op(c));
  } };
  cache.set(key, found);
  return found;
}

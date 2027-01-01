import { askDelete } from '../lib/confirm';
import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { HEAD, layout, onFonts } from './card';
import { drawItem, drawPage } from './draw';
import { inkOn, isDark, toGrid } from './paper';
import { measure } from './measure';
import { gaugeHit, GAUGES, moveRuler, pointRuler, type Gauge } from './ruler';
import { image, loadPhotos } from './files';
import Icon from './icons';
import { recognize, type Snap } from './shape';
import { area, visible, BAR, bounds, erase, extent, hits, inkHalf, inside, lassoed, move, resizePhoto, scale, snapLine, TEXT_MAX, TEXT_MIN, type Item, type Page, type Ruler, type ShapeKind } from './model';

export type Eraser = { area: boolean; size: number; hiOnly: boolean };
export type Tool = 'pen' | 'hi' | 'eraser' | 'lasso' | 'text' | 'shape' | 'hand';
type Props = { texMode: boolean; snapGrid: boolean; onGauge: (which: Gauge, r: Ruler) => void; page: Page; tool: Tool; color: string; size: number; shape: ShapeKind; finger: boolean; eraser: Eraser; onStart: () => void; onCard: (k: number) => void; onNotice: (text: string) => void; onPen: () => void; onChange: (items: Item[], via?: Item[]) => void };
type Gesture = { id: number; kind: 'draw' | 'erase' | 'lasso' | 'move' | 'pan' | 'text' | 'card' | 'ruler'; card?: { k: number; zone: 'head' | 'close' | 'button' | 'size' }; x: number; y: number; sx: number; sy: number; item?: Item; poly?: number[]; items?: Item[]; dx: number; dy: number; snap?: Snap; moved?: boolean; card_hit?: boolean; hit?: number; mode?: 'body' | 'end'; ruler0?: Ruler; which?: Gauge };
/** Only a stylus changes the line width; a finger or mouse draws exactly the chosen size. */
const pressureOf = (e: { pointerType: string; pressure: number }) => (e.pointerType === 'pen' && e.pressure) || 0.5;
const reach = (e: Eraser) => 5 + e.size * 3; // eraser radius on screen

export default function Board(props: Props) {
  const { page } = props;
  const box = useRef<HTMLDivElement>(null), base = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null);
  const view = useRef({ s: 1, x: 0, y: 0 }), gesture = useRef<Gesture | null>(null), frame = useRef(0);
  const touches = useRef(new Map<number, [number, number]>()), penAt = useRef(0), penDown = useRef(false);
  const bg = useRef<HTMLImageElement | undefined>(undefined);
  const texLayer = useRef<HTMLDivElement>(null), texCache = useRef(new Map<string, string>());
  const hold = useRef(0), label = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [typing, setTyping] = useState<{ x: number; y: number; value: string; index: number; size: number } | null>(null);
  // Two fingers on a text (Text tool) resize that text instead of zooming the page.
  const pinch = useRef<{ k: number; f: number; span: number } | null>(null);
  const typingRef = useRef(typing), input = useRef<HTMLTextAreaElement>(null);
  typingRef.current = typing;
  /** Keeps the text being typed exactly where it will appear on the paper. */
  const place = () => {
    const t = typingRef.current, el = input.current;
    if (!t || !el) return;
    const { props } = latest.current, old = props.page.items[t.index], { s, x, y } = view.current;
    const size = t.size * s;
    el.style.left = `${t.x * s + x}px`;
    el.style.top = `${t.y * s + y - size * 0.15}px`;
    el.style.fontSize = `${size}px`;
    el.style.color = inkOn(old?.t === 'text' ? old.color : props.color, isDark(props.page.color));
    el.style.width = `${(Math.max(...t.value.split('\n').map(l => l.length)) + 2) * size * 0.62}px`;
    el.style.height = `${t.value.split('\n').length * size * 1.3 + 2}px`;
  };
  const latest = useRef({ props, selected });
  latest.current = { props, selected };

  // The paper is the only thing there is: it cannot be zoomed or panned away.
  const wholeScale = () => {
    const el = box.current!, [x1, y1, x2, y2] = area(latest.current.props.page);
    return Math.min(el.clientWidth / (x2 - x1 + 24), el.clientHeight / (y2 - y1 + 24), 1);
  };
  const settle = () => {
    const el = box.current!, v = view.current, [x1, y1, x2, y2] = area(latest.current.props.page);
    v.s = Math.max(wholeScale(), Math.min(6, v.s));
    const axis = (pos: number, lo: number, hi: number, room: number, end: number) =>
      ((hi - lo) * v.s + 24 <= room ? (room - (hi - lo) * v.s) / 2 - lo * v.s : Math.min(12 - lo * v.s, Math.max(room - end - hi * v.s, pos)));
    v.x = axis(v.x, x1, x2, el.clientWidth, 12);
    v.y = axis(v.y, y1, y2, el.clientHeight, 60);
  };
  /** The photo being resized by its corner, kept on the paper. */
  const stretched = (k: number, dx: number): Item => {
    const page = latest.current.props.page, p = page.items[k]!;
    if (p.t !== 'photo') return p;
    const [, , x2, y2] = area(page);
    return resizePhoto(p, Math.min(p.w + dx, x2 - p.pts[0]!, (y2 - p.pts[1]! - BAR) * p.w / (p.h - BAR)));
  };
  const drawn = useRef<unknown[]>([]);
  const paint = () => {
    frame.current = 0;
    if (!box.current) return;
    settle();
    const g = gesture.current, { s, x, y } = view.current, dpr = devicePixelRatio || 1;
    const { props: { page }, selected } = latest.current;
    // While a line is being drawn the page underneath does not change, so it is not drawn again.
    const key = [page, s, x, y, base.current?.width, base.current?.height, bg.current, typingRef.current?.index];
    const keep = !!g?.item && !g.snap && g.kind !== 'move' && g.kind !== 'card' && g.kind !== 'text' && !pinch.current
      && key.every((v, k) => v === drawn.current[k]);
    drawn.current = g?.item ? key : [];
    for (const canvas of [base.current, top.current]) {
      if (!canvas) return;
      if (keep && canvas === base.current) continue;
      const c = canvas.getContext('2d')!;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(dpr * s, 0, 0, dpr * s, dpr * x, dpr * y);
    }
    const under = base.current!.getContext('2d')!, over = top.current!.getContext('2d')!;
    const moving = g?.kind === 'move';
    const dragged = g?.kind === 'card' && g.card!.zone === 'head' ? g.card!.k : g?.kind === 'text' && g.moved ? g.hit! : -1;
    const items = g?.kind === 'erase' ? g.items! : g?.snap ? page.items.slice(0, page.items.length - g.snap.used)
      : page.items.map((i, k) => (k === pinch.current?.k ? scale(i, pinch.current.f, i.pts[0]!, i.pts[1]!)
        : g?.kind === 'card' && g.card!.zone === 'size' && k === g.card!.k ? stretched(k, g.dx)
        : (moving && selected.includes(k)) || k === dragged ? move(i, g!.dx, g!.dy) : i));
    if (label.current) label.current.textContent = `${Math.round(s * 100)}%`;
    const sheet = area(page);
    // The text being edited is shown by the input, not twice.
    const screen = base.current!, view2 = [-x / s, -y / s, (screen.width / dpr - x) / s, (screen.height / dpr - y) / s];
    const seen = [Math.max(sheet[0], view2[0]!), Math.max(sheet[1], view2[1]!), Math.min(sheet[2], view2[2]!), Math.min(sheet[3], view2[3]!)];
    if (!keep) drawPage(under, { ...page, items: visible(items.filter((_, k) => k !== typingRef.current?.index), seen) }, bg.current, seen);
    place();
    placeTex();
    if (!keep) { under.strokeStyle = '#c4c3d2'; under.lineWidth = 1 / s; under.strokeRect(sheet[0], sheet[1], sheet[2] - sheet[0], sheet[3] - sheet[1]); }
    if (g?.kind === 'erase') {
      over.strokeStyle = '#6353e5'; over.lineWidth = 1.5 / s; over.beginPath();
      over.arc(g.x, g.y, reach(latest.current.props.eraser) / s, 0, Math.PI * 2); over.stroke();
    }
    if (g?.snap) g.snap.items.forEach(i => drawItem(over, i, true, ink => inkOn(ink, isDark(page.color))));
    else if (g?.item) drawItem(over, g.item, true, ink => inkOn(ink, isDark(page.color)));
    // Length or area of a shape while it is drawn, in paper units.
    const shaping = g?.item;
    if (g?.kind === 'draw' && shaping?.t === 'shape' && shaping.kind !== 'poly') {
      const [x1, y1, x2, y2] = shaping.pts as [number, number, number, number];
      over.save(); over.fillStyle = '#6353e5'; over.font = `800 ${16 / s}px Nunito, system-ui, sans-serif`; over.textBaseline = 'bottom';
      over.fillText(measure(shaping.kind, x1, y1, x2, y2), Math.max(x1, x2) + 8 / s, Math.min(y1, y2) - 8 / s);
      over.restore();
    }
    over.strokeStyle = '#6353e5'; over.lineWidth = 1.5 / s; over.setLineDash([6 / s, 4 / s]);
    if (g?.poly) { over.beginPath(); for (let k = 0; k < g.poly.length; k += 2) over.lineTo(g.poly[k]!, g.poly[k + 1]!); over.stroke(); }
    for (const k of selected) if (items[k]) {
      const [a, b, c, d] = bounds(items[k]!);
      over.strokeRect(a - 6, b - 6, c - a + 12, d - b + 12);
    }
  };
  /** LaTeX text: $...$ parts are typeset by KaTeX in a layer above the paper (on screen only). */
  const placeTex = () => {
    const layer = texLayer.current;
    if (!layer) return;
    const { props } = latest.current, { s, x, y } = view.current, dark = isDark(props.page.color);
    const out: HTMLDivElement[] = [];
    props.page.items.forEach((i, k) => {
      if (i.t !== 'text' || !i.tex || k === typingRef.current?.index) return;
      const color = inkOn(i.color, dark), key = `${i.size}|${color}|${i.text}`;
      let html = texCache.current.get(key);
      if (html === undefined) {
        if (texCache.current.size > 300) texCache.current.clear();
        html = i.text.split('\n').map(line => line.split(/(\$[^$]+\$)/).map(part => part.length > 2 && part.startsWith('$') && part.endsWith('$')
          ? katex.renderToString(part.slice(1, -1), { throwOnError: false, strict: 'ignore' })
          : part.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')).join('')).join('<br>');
        texCache.current.set(key, html);
      }
      const el = document.createElement('div');
      el.innerHTML = html;
      el.style.left = `${i.pts[0]! * s + x}px`;
      el.style.top = `${i.pts[1]! * s + y}px`;
      el.style.fontSize = `${i.size * s}px`;
      el.style.color = color;
      out.push(el);
    });
    layer.replaceChildren(...out);
  };
  const redraw = () => { frame.current ||= requestAnimationFrame(paint); };
  // Opening a page fits its width; the Fit button also fits its height.
  const fit = (whole: boolean) => {
    const el = box.current!, [x1, y1, x2, y2] = extent(latest.current.props.page);
    const s = Math.min(el.clientWidth / (x2 - x1 + 24), whole ? el.clientHeight / (y2 - y1 + 24) : 1.5, 1.5);
    view.current = { s, x: (el.clientWidth - (x2 - x1) * s) / 2 - x1 * s, y: 12 - y1 * s };
    redraw();
  };
  // Holding the pen still at the end of a stroke turns it into a clean shape or symbol.
  const wait = () => {
    clearTimeout(hold.current);
    hold.current = window.setTimeout(() => {
      const g = gesture.current;
      if (g?.kind !== 'draw' || g.item?.t !== 'stroke' || g.item.hi) return;
      g.snap = recognize(g.item, latest.current.props.page.items, view.current.s) ?? undefined;
      if (g.snap) { navigator.vibrate?.(15); redraw(); }
    }, 600);
  };
  useEffect(() => onFonts(redraw), []);
  /** The header, close or answer button of a card under the point. */
  const cardAt = (x: number, y: number): Gesture['card'] => {
    // Cards are drawn above photos, so they are checked first.
    for (const kind of ['problem', 'photo'] as const) for (let k = page.items.length - 1; k >= 0; k--) {
      const i = page.items[k]!;
      if (i.t !== kind || (i.t === 'photo' && i.locked)) continue;
      const [a, b, c, d] = bounds(i);
      if (x < a || x > c || y < b || y > d) continue;
      if (i.t === 'photo') {
        if (y < b + BAR && x > c - 80) return { k, zone: 'close' };
        if (x > c - 72 && y > d - 72) return { k, zone: 'size' };
        // Elsewhere on the picture the pen writes; the Move tool drags it from anywhere.
        return y < b + BAR + 8 || props.tool === 'hand' ? { k, zone: 'head' } : undefined;
      }
      const [top, bottom] = layout(i).button;
      if (y < b + HEAD && x > c - 80) return { k, zone: 'close' };
      if (y > b + top - 8 && y < b + bottom + 8 && x < a + 260) return { k, zone: 'button' };
      // The title bar always moves the card. With the Move tool, so does the rest of it.
      return y < b + HEAD + 8 || props.tool === 'hand' ? { k, zone: 'head' } : undefined;
    }
  };
  useEffect(() => {
    const el = box.current!;
    const resize = new ResizeObserver(() => {
      const dpr = devicePixelRatio || 1;
      for (const c of [base.current!, top.current!]) { c.width = el.clientWidth * dpr; c.height = el.clientHeight * dpr; }
      redraw();
    });
    resize.observe(el);
    return () => { clearTimeout(hold.current); resize.disconnect(); cancelAnimationFrame(frame.current); frame.current = 0; };
  }, []);
  useEffect(() => {
    let live = true;
    gesture.current = null; setSelected([]); setTyping(null); bg.current = undefined; fit(false);
    if (page.bg) void image(page.bg).then(img => { if (live) { bg.current = img; redraw(); } });
    return () => { live = false; };
  }, [page.id]);
  useEffect(() => { redraw(); });
  useEffect(() => { let live = true; void loadPhotos(page).then(() => { if (live) redraw(); }); return () => { live = false; }; }, [page.items]);
  useEffect(() => { commitText(); setSelected([]); }, [props.tool]);

  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = box.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const world = (sx: number, sy: number): [number, number] => [(sx - view.current.x) / view.current.s, (sy - view.current.y) / view.current.s];
  const zoom = (factor: number, cx: number, cy: number) => {
    const v = view.current, s = Math.max(wholeScale(), Math.min(6, v.s * factor));
    view.current = { s, x: cx - (cx - v.x) * s / v.s, y: cy - (cy - v.y) * s / v.s };
    settle(); redraw();
  };
  // Keeps a point far enough inside the paper that the ink never spills over.
  const clamp = (x: number, y: number, r: number): [number, number] => {
    const [x1, y1, x2, y2] = area(latest.current.props.page);
    return [Math.max(x1 + r, Math.min(x2 - r, x)), Math.max(y1 + r, Math.min(y2 - r, y))];
  };
  /** Limits a move so the selected items stay on the paper. */
  const slide = (keys: number[], dx: number, dy: number): [number, number] => {
    const boxes = keys.map(k => { const i = page.items[k]!, r = i.t === 'text' ? 2 : inkHalf(i.size, i.t === 'stroke' && i.hi) + 0.01, [a, b, c, d] = bounds(i); return [a - r, b - r, c + r, d + r]; });
    const [x1, y1, x2, y2] = area(page);
    return [Math.max(x1 - Math.min(...boxes.map(b => b[0]!)), Math.min(x2 - Math.max(...boxes.map(b => b[2]!)), dx)),
      Math.max(y1 - Math.min(...boxes.map(b => b[1]!)), Math.min(y2 - Math.max(...boxes.map(b => b[3]!)), dy))];
  };
  const commitText = () => {
    const typing = typingRef.current;
    if (!typing) return;
    typingRef.current = null; // blur and tap can both ask to commit
    const value = typing.value.trimEnd(), old = page.items[typing.index];
    setTyping(null);
    if (old?.t === 'text') {
      if (!value) props.onChange(page.items.filter(i => i !== old));
      else if (value !== old.text || typing.size !== old.size) props.onChange(page.items.map(i => (i === old ? onPaper({ ...old, text: value, size: typing.size }) : i)));
    } else if (value) props.onChange([...page.items, onPaper({ t: 'text', layer: page.active ?? 0, text: value, color: props.color, size: typing.size, pts: [typing.x, typing.y], tex: props.texMode || undefined })]);
  };
  const onPaper = (item: Item): Item => {
    const [a, b, c, d] = bounds(item), [x1, y1, x2, y2] = area(page);
    return move(item, Math.max(x1 + 2 - a, Math.min(0, x2 - 2 - c)), Math.max(y1 + 2 - b, Math.min(0, y2 - 2 - d)));
  };
  /** A−/A+: the text being typed, or everything picked with the lasso (handwriting too). */
  const resize = (f: number) => {
    if (typing) { setTyping({ ...typing, size: Math.round(Math.max(TEXT_MIN, Math.min(TEXT_MAX, typing.size * f))) }); return; }
    const boxes = selected.map(k => bounds(page.items[k]!)), ox = Math.min(...boxes.map(b => b[0])), oy = Math.min(...boxes.map(b => b[1]));
    const next = page.items.map((i, k) => (selected.includes(k) ? scale(i, f, ox, oy) : i));
    const grown = selected.map(k => bounds(next[k]!)), [x1, y1, x2, y2] = area(page);
    const left = Math.min(...grown.map(b => b[0])), top = Math.min(...grown.map(b => b[1])), right = Math.max(...grown.map(b => b[2])), bottom = Math.max(...grown.map(b => b[3]));
    if (right - left > x2 - x1 - 16 || bottom - top > y2 - y1 - 16) { props.onNotice('It cannot be bigger than the paper.'); return; }
    const dx = Math.max(x1 + 8 - left, Math.min(0, x2 - 8 - right)), dy = Math.max(y1 + 8 - top, Math.min(0, y2 - 8 - bottom));
    props.onChange(next.map((i, k) => (selected.includes(k) ? move(i, dx, dy) : i)));
  };

  const down = (e: RPointer) => {
    const [sx, sy] = local(e), [x, y] = world(sx, sy), { tool, color, size, shape, finger } = props;
    if (e.pointerType === 'pen') {
      penDown.current = true; props.onPen();
      touches.current.clear(); gesture.current = null;
    } else if (e.pointerType === 'touch') {
      if (penDown.current || Date.now() - penAt.current < 400) return; // palm rejection
      touches.current.set(e.pointerId, [sx, sy]);
      if (touches.current.size > 1) { // second finger: zoom instead
        gesture.current = null;
        const [p, q] = [...touches.current.values()], [mx, my] = world((p![0] + q![0]) / 2, (p![1] + q![1]) / 2);
        const k = tool === 'text' ? page.items.findIndex(i => i.t === 'text' && hits(i, mx, my, 24 / view.current.s)) : -1;
        pinch.current = k < 0 ? null : { k, f: 1, span: Math.hypot(p![0] - q![0], p![1] - q![1]) || 1 };
        redraw(); return;
      }
    }
    if (gesture.current) return;
    props.onStart();
    if (tool === 'text') e.preventDefault(); // keeps the focus on the text being typed
    commitText();
    e.currentTarget.setPointerCapture(e.pointerId);
    const g: Gesture = { id: e.pointerId, kind: 'pan', x, y, sx, sy, dx: 0, dy: 0 };
    const card = tool === 'lasso' || tool === 'eraser' || e.button === 1 ? undefined : cardAt(x, y);
    if (card) { gesture.current = { ...g, kind: 'card', card }; redraw(); return; }
    // A ruler, protractor or compass is grabbed by its end, or by its body with a finger.
    for (const which of GAUGES) {
      const gauge = page[which];
      const mode = gauge && tool !== 'text' && tool !== 'eraser' ? gaugeHit(which, gauge, x, y, 18 / view.current.s, e.pointerType === 'touch') : null;
      if (mode) { gesture.current = { ...g, kind: 'ruler', mode, ruler0: gauge, which }; redraw(); return; }
    }
    const [x1, y1, x2, y2] = area(page), off = x < x1 || x > x2 || y < y1 || y > y2;
    const panOnly = off || tool === 'hand' || e.button === 1 || (e.pointerType === 'touch' && !finger && tool !== 'text');
    if (!panOnly) {
      const [px, py] = clamp(x, y, inkHalf(size, tool === 'hi') + 0.01);
      if (tool === 'pen' || tool === 'hi') { g.kind = 'draw'; g.item = { t: 'stroke', layer: page.active ?? 0, hi: tool === 'hi', color, size, pts: [px, py, pressureOf(e)] }; }
      else if (tool === 'shape') { const sx0 = props.snapGrid ? toGrid(px) : px, sy0 = props.snapGrid ? toGrid(py) : py; g.kind = 'draw'; g.x = sx0; g.y = sy0; g.item = { t: 'shape', layer: page.active ?? 0, kind: shape, color, size, pts: [sx0, sy0, sx0, sy0] }; }
      else if (tool === 'eraser') { g.kind = 'erase'; g.items = erase(page.items, [x, y], [x, y], reach(props.eraser) / view.current.s, props.eraser.area, props.eraser.hiOnly); }
      else if (tool === 'text') { g.kind = 'text'; g.hit = page.items.findIndex(i => i.t === 'text' && hits(i, x, y, 8 / view.current.s)); }
      else {
        const box = selected.map(k => bounds(page.items[k]!)).find(([a, b, c, d]) => inside(x, y, [a - 12, b - 12, c + 12, b - 12, c + 12, d + 12, a - 12, d + 12]));
        if (box) g.kind = 'move'; else { g.kind = 'lasso'; g.poly = [x, y]; setSelected([]); }
      }
    }
    if (g.kind === 'erase') g.card_hit = !!cardAt(x, y) || page.items.some(i => (i.t === 'problem' || i.t === 'photo') && hits(i, x, y, 1));
    gesture.current = g;
    if (tool === 'pen' && g.kind === 'draw') { g.sx = sx; g.sy = sy; wait(); }
    redraw();
  };
  const drag = (e: RPointer) => {
    const [sx, sy] = local(e);
    if (e.pointerType === 'touch' && touches.current.has(e.pointerId)) {
      const before = [...touches.current.values()];
      touches.current.set(e.pointerId, [sx, sy]);
      if (before.length > 1) {
        const after = [...touches.current.values()];
        const p = pinch.current, item = p && page.items[p.k];
        if (p && item?.t === 'text') {
          const now = Math.hypot(after[0]![0] - after[1]![0], after[0]![1] - after[1]![1]);
          p.f = Math.max(TEXT_MIN, Math.min(TEXT_MAX, item.size * now / p.span)) / item.size;
          redraw(); return;
        }
        const mid = (p: [number, number][]) => [(p[0]![0] + p[1]![0]) / 2, (p[0]![1] + p[1]![1]) / 2] as const;
        const span = (p: [number, number][]) => Math.hypot(p[0]![0] - p[1]![0], p[0]![1] - p[1]![1]) || 1;
        const a = mid(before), b = mid(after);
        view.current.x += b[0] - a[0]; view.current.y += b[1] - a[1];
        zoom(span(after) / span(before), b[0], b[1]);
        return;
      }
    }
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const [x, y] = world(sx, sy);
    if (g.kind === 'ruler') { props.onGauge(g.which!, g.mode === 'body' ? moveRuler(g.ruler0!, x - g.x, y - g.y) : pointRuler(g.ruler0!, x, y)); return; }
    if ((g.kind === 'draw' || g.kind === 'text') && Math.hypot(x - g.x, y - g.y) * view.current.s > 6) g.moved = true;
    if (g.kind === 'text' && g.hit! >= 0 && g.moved) [g.dx, g.dy] = slide([g.hit!], x - g.x, y - g.y);
    if (g.kind === 'erase' && page.items.some(i => (i.t === 'problem' || i.t === 'photo') && hits(i, x, y, 1))) g.card_hit = true;
    if (g.kind === 'pan') { view.current.x += sx - g.sx; view.current.y += sy - g.sy; g.sx = sx; g.sy = sy; }
    else if (g.kind === 'move') [g.dx, g.dy] = slide(selected, x - g.x, y - g.y);
    else if (g.kind === 'card') { if (g.card!.zone === 'size') g.dx = x - g.x; else if (g.card!.zone === 'head') [g.dx, g.dy] = slide([g.card!.k], x - g.x, y - g.y); }
    else if (g.kind === 'lasso') g.poly!.push(x, y);
    else if (g.kind === 'erase') {
      g.items = erase(g.items!, [g.x, g.y], [x, y], reach(props.eraser) / view.current.s, props.eraser.area, props.eraser.hiOnly);
      g.x = x; g.y = y;
    }
    else if (g.item?.t === 'shape') {
      const r = inkHalf(g.item.size, false) + 0.01;
      let end = clamp(x, y, r);
      // With snap to grid on, the end goes to the grid instead of the 15 degree angle.
      if (props.snapGrid) end = [toGrid(end[0]), toGrid(end[1])];
      else if (g.item.kind === 'line') { const [a, b, c, d] = area(page); end = snapLine(g.x, g.y, ...end, [a + r, b + r, c - r, d - r]); }
      g.item.pts = [g.x, g.y, ...end];
    }
    else if (g.item?.t === 'stroke') {
      // All in-between pen samples, so fast writing stays smooth.
      const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
      for (const ev of all.length ? all : [e.nativeEvent]) g.item.pts.push(...clamp(...world(...local(ev)), inkHalf(g.item.size, g.item.hi) + 0.01), pressureOf(ev));
      // Real movement (not hand shake) restarts the hold and drops the preview.
      if (!g.item.hi && Math.hypot(sx - g.sx, sy - g.sy) > 6) { g.sx = sx; g.sy = sy; g.snap = undefined; wait(); }
    }
    redraw();
  };
  const up = (e: RPointer) => {
    if (e.pointerType === 'pen') { penDown.current = false; penAt.current = Date.now(); }
    touches.current.delete(e.pointerId);
    const p = pinch.current;
    if (p && touches.current.size < 2) {
      pinch.current = null;
      if (p.f !== 1) props.onChange(page.items.map((i, k) => (k === p.k ? onPaper(scale(i, p.f, i.pts[0]!, i.pts[1]!)) : i)));
      redraw();
    }
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    clearTimeout(hold.current);
    if (g.kind === 'ruler') { redraw(); return; }
    const cancelled = e.type === 'pointercancel';
    if (!cancelled) {
      if (g.kind === 'erase' && g.items === page.items) {
        const why = g.card_hit ? 'Cards and photos are removed with their × button.' : props.eraser.hiOnly ? '"Erase highlighter only" is on.' : page.bg ? 'The PDF page itself cannot be erased.' : '';
        if (why) props.onNotice(why);
      }
      if (g.snap) props.onChange([...page.items.slice(0, page.items.length - g.snap.used), ...g.snap.items], [...page.items, g.item!]);
      else if (g.kind === 'draw' && !(g.item!.t === 'shape' && Math.hypot(g.item!.pts[2]! - g.x, g.item!.pts[3]! - g.y) < 4)) props.onChange([...page.items, g.item!]);
      if (g.kind === 'erase' && g.items !== page.items) props.onChange(g.items!);
      if (g.kind === 'lasso') setSelected(lassoed(page.items, g.poly!));
      if (g.kind === 'move' && (g.dx || g.dy)) props.onChange(page.items.map((i, k) => (selected.includes(k) ? move(i, g.dx, g.dy) : i)));
      if (g.kind === 'card') {
        const { k, zone } = g.card!, item = page.items[k], [ex, ey] = local(e), still = Math.hypot(ex - g.sx, ey - g.sy) < 10;
        const set = (next: Item[]) => props.onChange(next);
        if (item?.t !== 'problem' && item?.t !== 'photo') { /* gone */ }
        else if (zone === 'size') { if (Math.abs(g.dx) > 1) set(page.items.map((i, j) => (j === k ? stretched(k, g.dx) : i))); }
        else if (zone === 'head') {
          if (still) props.onCard(k); // a tap shows the card options
          else if (g.dx || g.dy) set(page.items.map((i, j) => (j === k ? move(i, g.dx, g.dy) : i)));
        }
        else if (still && zone === 'close') void askDelete('Delete this card?', 'This card', 'Delete', 'You can undo this.').then(ok => { if (ok) set(page.items.filter((_, j) => j !== k)); });
        else if (still && item.t === 'problem') {
          const open = !item.open, h = layout({ ...item, open }).h, [, y1, , y2] = area(page);
          const next = { ...item, open, h, pts: [item.pts[0]!, Math.max(y1, Math.min(item.pts[1]!, y2 - h))] };
          set(page.items.map((i, j) => (j === k ? next : i)));
        }
      }
      if (g.kind === 'text') {
        const index = g.hit!, old = page.items[index];
        if (old?.t === 'text' && g.moved) props.onChange(page.items.map((i, k) => (k === index ? move(i, g.dx, g.dy) : i)));
        else {
          const at = old?.t === 'text' ? { x: old.pts[0]!, y: old.pts[1]!, value: old.text, index, size: old.size } : { x: g.x, y: g.y, value: '', index: -1, size: 22 + props.size * 4 };
          // Keep the line above the phone keyboard.
          const tall = box.current!.clientHeight, sy = at.y * view.current.s + view.current.y;
          if (sy > tall * 0.4) view.current.y -= sy - tall * 0.3;
          setTyping(at);
        }
      }
    }
    redraw();
  };
  // Undo or redo can change the items under a selection.
  useEffect(() => { setSelected(s => s.filter(k => k < page.items.length)); }, [page.items.length]);
  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey) zoom(Math.exp(-e.deltaY / 200), ...local(e));
      else { view.current.x -= e.deltaX; view.current.y -= e.deltaY; redraw(); }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  return (
    <div className="mw-board" ref={box}>
      <canvas ref={base} />
      <div ref={texLayer} className="mw-tex" aria-hidden="true" />
      <canvas ref={top} aria-label="Drawing paper" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()} />
      {typing && <textarea key={`${typing.x},${typing.y}`} ref={el => { input.current = el; place(); }} autoFocus className="mw-type" wrap="off" spellCheck={false} aria-label="Text on the page"
        value={typing.value} onChange={e => setTyping({ ...typing, value: e.target.value })} onBlur={commitText}
        onKeyDown={e => { if (e.key === 'Escape') e.currentTarget.blur(); }} />}
      {(typing || selected.length > 0) && <div className="mw-textsize" role="group" aria-label={typing ? 'Text size' : 'Size of selection'} onPointerDown={e => e.preventDefault()}>
        <button type="button" aria-label="Smaller" onClick={() => resize(1 / 1.2)}>A−</button>
        <span>{typing ? Math.round(typing.size) : 'Size'}</span>
        <button type="button" aria-label="Bigger" onClick={() => resize(1.2)}>A+</button>
      </div>}
      <div className="mw-float">
        {selected.length > 0 && <>
          <button type="button" onClick={() => { props.onChange([...page.items, ...selected.map(k => { const [dx, dy] = slide(selected, 24, 24), [ux, uy] = slide(selected, -24, -24); return move(page.items[k]!, dx > 1 ? dx : ux, dy > 1 ? dy : uy); })]); setSelected([]); }}>Duplicate</button>
          <button type="button" onClick={async () => { if (await askDelete('Delete selection?', 'The selected items', 'Delete', 'You can undo this.')) { props.onChange(page.items.filter((_, k) => !selected.includes(k))); setSelected([]); } }}>Delete</button>
        </>}
        <button type="button" ref={label} title="Reset zoom to 100%" onClick={() => zoom(1 / view.current.s, box.current!.clientWidth / 2, box.current!.clientHeight / 2)} />
        <button type="button" aria-label="Fit page" onClick={() => fit(true)}><Icon name="fit" /></button>
      </div>
    </div>
  );
}

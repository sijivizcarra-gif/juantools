"use client";

import { TriangleAlert } from "lucide-react";
import { segmentClasses } from "@/components/ui/Button";
import {
  MAX_WATERMARK_TEXT,
  WATERMARK_COLORS,
  WATERMARK_OPACITIES,
  WATERMARK_SIZES,
  watermarkTextProblem,
  type WatermarkColor,
  type WatermarkPosition,
  type WatermarkSettings,
  type WatermarkSize,
} from "@/lib/watermarkPdf";

const btn = (on: boolean) => segmentClasses(on, "md");

const SIZES: { id: WatermarkSize; title: string }[] = [
  { id: "small", title: "Small" },
  { id: "medium", title: "Medium" },
  { id: "large", title: "Large" },
  { id: "huge", title: "Huge" },
];

const POSITIONS: { id: WatermarkPosition; title: string }[] = [
  { id: "diagonal", title: "Center diagonal" },
  { id: "center", title: "Center" },
  { id: "top", title: "Top" },
  { id: "bottom", title: "Bottom" },
];

const COLORS: { id: WatermarkColor; title: string }[] = [
  { id: "gray", title: "Gray" },
  { id: "red", title: "Red" },
  { id: "blue", title: "Blue" },
];

const cssColor = (c: WatermarkColor) => {
  const [r, g, b] = WATERMARK_COLORS[c];
  return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
};

/** A small page that shows roughly where the watermark will go. */
function WatermarkPreview({ s }: { s: WatermarkSettings }) {
  const boxW = 170;
  const boxH = Math.round(boxW * 1.414);
  const k = boxW / 595.28; // points → preview pixels
  const text = s.text.trim() || "Your text";

  // Same "make it fit" rule as the real watermark (bold text is about 0.6 × its size wide).
  let size = WATERMARK_SIZES[s.size];
  const natural = text.length * size * 0.6;
  const maxLen = s.position === "diagonal" ? Math.SQRT2 * 595.28 * 0.8 : 595.28 * 0.9;
  if (natural > maxLen) size = (size * maxLen) / natural;

  const top = s.position === "top" ? "7%" : s.position === "bottom" ? "93%" : "50%";
  return (
    <div className="bg-white p-4 rounded-lg">
      <p className="text-xs font-bold uppercase text-muted mb-2">Preview</p>
      <div
        className="relative bg-white rounded-md border-2 border-dashed border-charcoal/30 mx-auto overflow-hidden"
        style={{ width: boxW, height: boxH }}
        aria-hidden="true"
      >
        <div className="absolute inset-x-4 top-5 space-y-2">
          {[100, 90, 96, 70, 100, 84, 92, 60, 98, 88, 94, 50].map((w, i) => (
            <div
              key={i}
              className="h-1.5 rounded-pill bg-charcoal/10"
              style={{ width: `${w}%` }}
            />
          ))}
        </div>
        <span
          className="absolute font-extrabold whitespace-nowrap select-none"
          style={{
            left: "50%",
            top,
            fontSize: size * k,
            lineHeight: 1,
            color: cssColor(s.color),
            opacity: s.opacity / 100,
            transform: `translate(-50%, -50%) rotate(${s.position === "diagonal" ? -45 : 0}deg)`,
          }}
        >
          {text}
        </span>
      </div>
      <p className="text-xs text-muted text-center mt-2">
        Download the PDF to see the final result.
      </p>
    </div>
  );
}

export default function WatermarkOptions({
  value,
  onChange,
  busy,
}: {
  value: WatermarkSettings;
  onChange: (v: WatermarkSettings) => void;
  busy: boolean;
}) {
  const set = (patch: Partial<WatermarkSettings>) => onChange({ ...value, ...patch });
  const problem = watermarkTextProblem(value.text);

  return (
    <>
      <p className="text-sm text-muted">
        Your words are added to every page of the PDF.
      </p>

      <label className="block text-xs font-bold uppercase text-muted">
        Watermark text
      </label>
      <input
        type="text"
        value={value.text}
        onChange={(e) => set({ text: e.target.value })}
        disabled={busy}
        maxLength={MAX_WATERMARK_TEXT}
        placeholder="e.g. CONFIDENTIAL"
        className="field w-full"
      />
      {problem && <p className="text-xs text-warning font-bold"><TriangleAlert size={18} aria-hidden className="inline mr-1" />{problem}</p>}

      <label className="block text-xs font-bold uppercase text-muted">Size</label>
      <div role="radiogroup" aria-label="Size" className="grid grid-cols-4 gap-2">
        {SIZES.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value.size === o.id}
            onClick={() => set({ size: o.id })}
            disabled={busy}
            className={btn(value.size === o.id)}
          >
            {o.title}
          </button>
        ))}
      </div>

      <label className="block text-xs font-bold uppercase text-muted">
        Opacity
      </label>
      <div role="radiogroup" aria-label="Opacity" className="grid grid-cols-4 gap-2">
        {WATERMARK_OPACITIES.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value.opacity === n}
            onClick={() => set({ opacity: n })}
            disabled={busy}
            className={btn(value.opacity === n)}
          >
            {n}%
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">
        A lower number is lighter, so your page can still be read through it.
      </p>

      <label className="block text-xs font-bold uppercase text-muted">
        Position
      </label>
      <div role="radiogroup" aria-label="Position" className="grid grid-cols-2 gap-2">
        {POSITIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value.position === o.id}
            onClick={() => set({ position: o.id })}
            disabled={busy}
            className={btn(value.position === o.id)}
          >
            {o.title}
          </button>
        ))}
      </div>

      <label className="block text-xs font-bold uppercase text-muted">Color</label>
      <div role="radiogroup" aria-label="Color" className="grid grid-cols-3 gap-2">
        {COLORS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value.color === o.id}
            onClick={() => set({ color: o.id })}
            disabled={busy}
            className={`${btn(value.color === o.id)} flex items-center justify-center gap-2`}
          >
            <span
              className="inline-block h-3 w-3 rounded-pill"
              style={{ background: cssColor(o.id) }}
              aria-hidden="true"
            />
            {o.title}
          </button>
        ))}
      </div>

      <WatermarkPreview s={value} />
    </>
  );
}

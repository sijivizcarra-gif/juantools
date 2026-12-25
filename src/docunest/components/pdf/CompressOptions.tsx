"use client";

import { segmentClasses } from "@/components/ui/Button";
import type { CompressLevel } from "@/lib/compressPdf";

const LEVELS: { id: CompressLevel; title: string; desc: string }[] = [
  {
    id: "low",
    title: "Low",
    desc: "Pages stay sharp. The file gets a little smaller.",
  },
  {
    id: "medium",
    title: "Medium",
    desc: "A good mix of small size and clear pages.",
  },
  {
    id: "high",
    title: "High",
    desc: "Smallest file. Pages look softer and text becomes a picture.",
  },
];

export default function CompressOptions({
  level,
  setLevel,
  busy,
}: {
  level: CompressLevel;
  setLevel: (l: CompressLevel) => void;
  busy: boolean;
}) {
  return (
    <>
      <label className="block text-xs font-bold uppercase text-muted">
        Compression
      </label>
      <div role="radiogroup" aria-label="Compression" className="grid grid-cols-1 gap-2">
        {LEVELS.map((l) => (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={level === l.id}
            onClick={() => setLevel(l.id)}
            disabled={busy}
            className={`${segmentClasses(level === l.id, "md")}`}
          >
            <span className="block font-extrabold text-sm">{l.title}</span>
            <span className="block text-xs font-semibold">{l.desc}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">
        Every level redraws your pages as pictures, so you can no longer select or search the text. If the new file isn&apos;t smaller, I&apos;ll keep your original.
      </p>
    </>
  );
}

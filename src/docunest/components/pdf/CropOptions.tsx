"use client";

import { TriangleAlert } from "lucide-react";
import { segmentClasses } from "@/components/ui/Button";
import {
  MAX_CROP_PERCENT,
  cropSettingsProblem,
  type CropMode,
  type CropSettings,
} from "@/lib/cropPdf";

const MODES: { id: CropMode; title: string }[] = [
  { id: "a4", title: "Fit to A4" },
  { id: "margins", title: "Crop margins" },
];

const SIDES: { id: "top" | "bottom" | "left" | "right"; title: string }[] = [
  { id: "top", title: "Top" },
  { id: "bottom", title: "Bottom" },
  { id: "left", title: "Left" },
  { id: "right", title: "Right" },
];

export default function CropOptions({
  value,
  onChange,
  busy,
}: {
  value: CropSettings;
  onChange: (v: CropSettings) => void;
  busy: boolean;
}) {
  const problem = cropSettingsProblem(value);

  return (
    <>
      <label className="block text-xs font-bold uppercase text-muted">
        What do you want to do?
      </label>
      <div role="radiogroup" aria-label="Crop mode" className="grid grid-cols-2 gap-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={value.mode === m.id}
            onClick={() => onChange({ ...value, mode: m.id })}
            disabled={busy}
            className={`${segmentClasses(value.mode === m.id, "md")}`}
          >
            {m.title}
          </button>
        ))}
      </div>

      {value.mode === "a4" ? (
        <p className="text-sm text-muted">
          Every page is scaled to fit an A4 sheet. Nothing is stretched or cut off. Wide pages go on a wide A4 sheet and tall pages on a tall one.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted">
            Type how much to remove from each side, as a percent of the page. For example, 10 removes the outer 10% of that side.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {SIDES.map((s) => (
              <div key={s.id} className="space-y-1">
                <label className="block text-xs font-bold uppercase text-muted">
                  {s.title} (%)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={MAX_CROP_PERCENT}
                  step={1}
                  value={value[s.id]}
                  onChange={(e) => onChange({ ...value, [s.id]: e.target.value })}
                  disabled={busy}
                  placeholder="0"
                  className="field w-full"
                />
              </div>
            ))}
          </div>
          {problem && <p className="text-xs text-warning font-bold"><TriangleAlert size={18} aria-hidden className="inline mr-1" />{problem}</p>}
          <p className="text-xs text-muted">
            The same cut is made on every page. You can remove up to {MAX_CROP_PERCENT}% from one side.
          </p>
        </>
      )}
    </>
  );
}

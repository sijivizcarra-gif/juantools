"use client";

import { Check } from "lucide-react";
import { useState, useEffect } from "react";
import { renderPdfPagesToPngs } from "@/lib/pdfHelpers";

type Props = {
  file: File | null;
  selected: number[];
  onChange: (pages: number[]) => void;
  mode: "keep" | "delete";
};

export default function PageSelector({ file, selected, onChange, mode }: Props) {
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) {
      setThumbs([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    setThumbs([]);

    file
      .arrayBuffer()
      .then((buf) => renderPdfPagesToPngs(buf, 0.8))
      .then((pngs) => {
        if (!cancelled) setThumbs(pngs);
      })
      .catch((e) => {
        if (!cancelled) setError("Couldn't show the pages: " + e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [file]);

  function toggle(pageNum: number) {
    const idx = selected.indexOf(pageNum);
    if (idx >= 0) {
      onChange(selected.filter((n) => n !== pageNum));
    } else {
      onChange([...selected, pageNum].sort((a, b) => a - b));
    }
  }

  if (!file) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-bold uppercase text-muted">
        {mode === "keep"
          ? "Tap the pages to keep"
          : "Tap the pages to delete"}
      </p>
      {loading && (
        <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted">
          <span className="inline-block w-4 h-4 border-2 border-charcoal/30 border-t-charcoal rounded-pill animate-spin" />
          Loading page previews…
        </div>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
      {!loading && !error && thumbs.length === 0 && (
        <p className="text-xs text-muted">No pages to show.</p>
      )}
      {thumbs.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-80 overflow-y-auto p-1 rounded-md bg-white/50">
          {thumbs.map((src, i) => {
            const pageNum = i + 1;
            const isSelected = selected.includes(pageNum);
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => toggle(pageNum)}
                className={`relative rounded-md overflow-hidden border-2 transition active:scale-95 ${
                  isSelected
                    ? "border-charcoal ring-2 ring-line"
                    : "border-line hover:border-charcoal/40"
                }`}
              >
                <img
                  src={src}
                  alt={`Page ${pageNum}`}
                  className="w-full h-auto block bg-white"
                />
                <span
                  className={`absolute top-1 left-1 text-xs font-extrabold px-1.5 py-0.5 rounded-md ${
                    isSelected
                      ? "bg-charcoal text-cream"
                      : "bg-white/90 text-charcoal"
                  }`}
                >
                  {isSelected && <Check size={18} aria-label="Selected" className="inline" />} {pageNum}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "@/components/ui/Button";
import { useState, useEffect, useRef } from "react";
import { renderPdfPagesToPngs } from "@/lib/pdfHelpers";

type Props = {
  file: File | null;
  /** Original page numbers (1-based) in their current order. Empty until the previews are ready. */
  order: number[];
  onChange: (order: number[]) => void;
};

export default function PageReorder({ file, order, onChange }: Props) {
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [movedPage, setMovedPage] = useState<number | null>(null);
  const itemRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    // A new file always starts from its own original order.
    onChange([]);
    setMovedPage(null);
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
        if (cancelled) return;
        setThumbs(pngs);
        onChange(pngs.map((_, i) => i + 1));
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

  // After a move, keep the moved page in view (it may have jumped to another row).
  useEffect(() => {
    if (movedPage !== null) {
      itemRefs.current[movedPage]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [order, movedPage]);

  function move(position: number, dir: -1 | 1) {
    const target = position + dir;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[position], next[target]] = [next[target], next[position]];
    setMovedPage(order[position]);
    onChange(next);
  }

  if (!file) return null;

  const changed = order.some((p, i) => p !== i + 1);

  return (
    <div className="space-y-2">
      <p className="text-xs font-bold uppercase text-muted">
        Use the arrows to move a page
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
      {thumbs.length > 0 && order.length === thumbs.length && (
        <>
          <p className="text-xs text-muted">
            The left arrow moves a page earlier and the right arrow moves it later. The number in the corner is the
            page's new place.
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-80 overflow-y-auto p-1 rounded-md bg-white/50">
            {order.map((pageNum, position) => {
              const isMoved = pageNum !== position + 1;
              const justMoved = movedPage === pageNum;
              return (
                <div
                  key={pageNum}
                  ref={(el) => {
                    itemRefs.current[pageNum] = el;
                  }}
                  className={`relative rounded-md overflow-hidden border-2 bg-white transition ${
                    justMoved
                      ? "border-charcoal ring-2 ring-line"
                      : "border-line"
                  }`}
                >
                  <img
                    src={thumbs[pageNum - 1]}
                    alt={`Original page ${pageNum}`}
                    className="w-full h-auto block bg-white"
                  />
                  <span
                    className={`absolute top-1 left-1 text-xs font-extrabold px-1.5 py-0.5 rounded-md ${
                      isMoved
                        ? "bg-charcoal text-cream"
                        : "bg-white/90 text-charcoal"
                    }`}
                  >
                    {position + 1}
                  </span>
                  <p className="text-xs font-bold text-center text-muted pt-1">
                    Page {pageNum}
                  </p>
                  <div className="flex gap-1 p-1">
                    <Button variant="ghost" className="flex-1 min-h-[40px]"
                      type="button"
                      onClick={() => move(position, -1)}
                      disabled={position === 0}
                      aria-label={`Move page ${pageNum} earlier`}>
                      <ChevronLeft size={18} aria-hidden />
                    </Button>
                    <Button variant="ghost" className="flex-1 min-h-[40px]"
                      type="button"
                      onClick={() => move(position, 1)}
                      disabled={position === order.length - 1}
                      aria-label={`Move page ${pageNum} later`}>
                      <ChevronRight size={18} aria-hidden />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
          {thumbs.length === 1 ? (
            <p className="text-xs text-warning font-bold">
              This PDF has only 1 page, so there is nothing to reorder.
            </p>
          ) : (
            !changed && (
              <p className="text-xs text-muted">
                Move at least one page to turn on Apply.
              </p>
            )
          )}
        </>
      )}
    </div>
  );
}

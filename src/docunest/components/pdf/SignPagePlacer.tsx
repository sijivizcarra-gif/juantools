"use client";

import { OctagonAlert } from "lucide-react";
import Button from "@/components/ui/Button";
import { useEffect, useRef, useState } from "react";
import { loadPdfJs, destroyPdf, releaseCanvas } from "@/lib/pdfHelpers";
import {
  clampCenter,
  signatureBox,
  toSignPreviewError,
  withPlacement,
  withoutPlacement,
  type SignPlacement,
} from "@/lib/signPdf";
import { PdfToolError } from "@/lib/pdfToolErrors";
import type { SignatureImage } from "@/lib/signatureImage";

type Props = {
  file: File | null;
  signature: SignatureImage | null;
  widthPct: number;
  placements: SignPlacement[];
  onChange: (placements: SignPlacement[]) => void;
  busy: boolean;
};

type PageImage = { src: string; w: number; h: number };

const PREVIEW_PX = 900;
const CACHE_LIMIT = 6;

const navBtn =
  "px-3 py-2 rounded-md bg-white text-sm font-extrabold text-charcoal/80 hover:bg-sky/40 transition disabled:opacity-40";

export default function SignPagePlacer({
  file,
  signature,
  widthPct,
  placements,
  onChange,
  busy,
}: Props) {
  const docRef = useRef<{ task: any; pdf: any } | null>(null);
  const cacheRef = useRef<Map<number, PageImage>>(new Map());
  const [docReady, setDocReady] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [pageIdx, setPageIdx] = useState(0);
  const [pageImg, setPageImg] = useState<PageImage | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [loadingPage, setLoadingPage] = useState(false);
  const [problem, setProblem] = useState<PdfToolError | null>(null);

  // Open the PDF once for previews.
  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let task: any = null;
    let pdf: any = null;
    setDocReady(false);
    setNumPages(0);
    setPageIdx(0);
    setPageImg(null);
    setProblem(null);
    setLoadingDoc(true);
    cacheRef.current = new Map();

    (async () => {
      try {
        if (file.size === 0) {
          throw new PdfToolError("That file is empty (0 bytes).", "Choose another PDF.");
        }
        const buf = await file.arrayBuffer();
        const pdfjs = await loadPdfJs();
        task = pdfjs.getDocument({ data: new Uint8Array(buf) });
        pdf = await task.promise;
        if (cancelled) return;
        if (pdf.numPages < 1) {
          throw new PdfToolError(
            "This PDF has no pages to sign.",
            "Choose another PDF."
          );
        }
        docRef.current = { task, pdf };
        setNumPages(pdf.numPages);
        setDocReady(true);
      } catch (e) {
        if (!cancelled) setProblem(toSignPreviewError(e));
      } finally {
        if (!cancelled) setLoadingDoc(false);
      }
    })();

    return () => {
      cancelled = true;
      docRef.current = null;
      cacheRef.current = new Map();
      if (task) void destroyPdf(task, pdf);
    };
  }, [file]);

  // Draw the page that is on screen.
  useEffect(() => {
    if (!docReady || !docRef.current) return;
    const cached = cacheRef.current.get(pageIdx);
    if (cached) {
      setPageImg(cached);
      return;
    }
    let cancelled = false;
    setLoadingPage(true);
    setPageImg(null);
    (async () => {
      const current = docRef.current;
      if (!current) return;
      try {
        const page = await current.pdf.getPage(pageIdx + 1);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(3, Math.max(0.5, PREVIEW_PX / base.width));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        let src = "";
        try {
          await page.render({ canvasContext: ctx, viewport, background: "#ffffff" }).promise;
          src = canvas.toDataURL("image/jpeg", 0.88);
        } finally {
          page.cleanup();
          releaseCanvas(canvas);
        }
        const img: PageImage = { src, w: base.width, h: base.height };
        const cache = cacheRef.current;
        cache.set(pageIdx, img);
        if (cache.size > CACHE_LIMIT) {
          const oldest = cache.keys().next().value;
          if (oldest !== undefined) cache.delete(oldest);
        }
        if (!cancelled) setPageImg(img);
      } catch (e) {
        if (!cancelled) setProblem(toSignPreviewError(e));
      } finally {
        if (!cancelled) setLoadingPage(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [docReady, pageIdx]);

  if (!file) return null;

  const here = placements.find((p) => p.page === pageIdx) || null;

  function place(e: React.MouseEvent<HTMLDivElement>) {
    if (busy || !signature || !pageImg) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const fx = (e.clientX - r.left) / r.width;
    const fy = (e.clientY - r.top) / r.height;
    const box = signatureBox(widthPct, signature.width, signature.height, pageImg.w, pageImg.h);
    const c = clampCenter(fx, fy, box);
    onChange(withPlacement(placements, { page: pageIdx, x: c.x, y: c.y }));
  }

  function placeWithKeyboard(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (busy || !signature || !pageImg) return;
    const box = signatureBox(widthPct, signature.width, signature.height, pageImg.w, pageImg.h);
    const c = clampCenter(here?.x ?? 0.5, here?.y ?? 0.5, box);
    onChange(withPlacement(placements, { page: pageIdx, x: c.x, y: c.y }));
  }

  let overlay: React.ReactNode = null;
  if (here && signature && pageImg) {
    const box = signatureBox(widthPct, signature.width, signature.height, pageImg.w, pageImg.h);
    const c = clampCenter(here.x, here.y, box);
    overlay = (
      <img
        src={signature.dataUrl}
        alt="Your signature on this page"
        draggable={false}
        data-testid="sign-overlay"
        className="absolute pointer-events-none select-none outline outline-2 outline-dashed outline-info/70 rounded-md"
        style={{
          left: `${c.x * 100}%`,
          top: `${c.y * 100}%`,
          width: `${box.w * 100}%`,
          transform: "translate(-50%, -50%)",
        }}
      />
    );
  }

  return (
    <div className="space-y-3">
      {loadingDoc && (
        <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted">
          <span className="inline-block w-4 h-4 border-2 border-charcoal/30 border-t-charcoal rounded-pill animate-spin" />
          Loading page previews…
        </div>
      )}

      {problem && (
        <div
          role="alert"
          className="rounded-md bg-danger-soft border border-danger-line text-danger-strong p-3 text-xs font-bold space-y-1"
        >
          <p className="flex gap-1.5"><OctagonAlert size={18} aria-hidden /> {problem.message}</p>
          {problem.hint && <p className="font-semibold text-danger-strong/80">{problem.hint}</p>}
        </div>
      )}

      {docReady && (
        <>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={navBtn}
              onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
              disabled={busy || pageIdx === 0}
              aria-label="Previous page"
            >
              ‹
            </button>
            <select
              value={pageIdx}
              onChange={(e) => setPageIdx(Number(e.target.value))}
              disabled={busy}
              aria-label="Choose a page"
              className="field flex-1 min-w-0 px-3 py-2 font-bold"
            >
              {Array.from({ length: numPages }).map((_, i) => (
                <option key={i} value={i}>
                  Page {i + 1} of {numPages}
                  {placements.some((p) => p.page === i) ? " (signed)" : ""}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={navBtn}
              onClick={() => setPageIdx((i) => Math.min(numPages - 1, i + 1))}
              disabled={busy || pageIdx >= numPages - 1}
              aria-label="Next page"
            >
              ›
            </button>
          </div>

          <div className="bg-white p-3 rounded-md">
            {loadingPage && (
              <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted">
                <span className="inline-block w-4 h-4 border-2 border-charcoal/30 border-t-charcoal rounded-pill animate-spin" />
                Drawing page {pageIdx + 1}…
              </div>
            )}
            {pageImg && (
              <div
                role="button"
                tabIndex={signature && !busy ? 0 : -1}
                aria-label={
                  signature
                    ? `Page ${pageIdx + 1}. Tap to place your signature.`
                    : `Page ${pageIdx + 1}. Add your signature first.`
                }
                data-testid="sign-page"
                onClick={place}
                onKeyDown={placeWithKeyboard}
                className={`relative mx-auto max-w-sm overflow-hidden rounded-md border-2 border-line bg-white select-none ${
                  signature && !busy ? "cursor-crosshair" : "cursor-not-allowed opacity-80"
                }`}
                style={{ aspectRatio: `${pageImg.w} / ${pageImg.h}` }}
              >
                <img
                  src={pageImg.src}
                  alt={`Page ${pageIdx + 1}`}
                  draggable={false}
                  className="absolute inset-0 w-full h-full block pointer-events-none select-none"
                />
                {overlay}
              </div>
            )}
            <p className="text-xs text-muted text-center mt-2">
              {signature
                ? here
                  ? "Tap somewhere else to move your signature."
                  : "Tap the page where your signature should go."
                : "Add your signature above, then tap the page."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm"
              type="button"
              onClick={() => onChange(withoutPlacement(placements, pageIdx))}
              disabled={busy || !here}>
              Remove from this page
            </Button>
            {placements.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5" aria-label="Pages with a signature">
                <span className="text-xs font-bold text-muted">Signed:</span>
                {placements.map((p) => (
                  <button
                    key={p.page}
                    type="button"
                    onClick={() => setPageIdx(p.page)}
                    disabled={busy}
                    className={`px-2 py-1 rounded-md text-xs font-extrabold transition ${
                      p.page === pageIdx
                        ? "bg-sky text-charcoal"
                        : "bg-white text-muted hover:bg-sky/40"
                    }`}
                  >
                    {p.page + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

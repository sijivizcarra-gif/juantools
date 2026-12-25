// Compress PDF: draws every page again in the browser, saves each one as a JPEG picture and
// builds a new, smaller PDF from those pictures. pdf.js (already used for previews) draws the
// pages; the regular pdf-lib builds the new file. Nothing is uploaded anywhere.
import { PDFDocument } from "pdf-lib";
import {
  loadPdfJs,
  destroyPdf,
  yieldToBrowser,
  releaseCanvas,
} from "@/lib/pdfHelpers";
import { PdfToolError, EMPTY_FILE_ERROR } from "@/lib/pdfToolErrors";
import { NUP_LIMITS, formatBytes, type NupProgress } from "@/lib/nupEngine";

export type CompressLevel = "low" | "medium" | "high";

/** dpi = how sharp the pages are drawn, quality = JPEG quality (0..1). */
export const COMPRESS_LEVELS: Record<
  CompressLevel,
  { dpi: number; quality: number }
> = {
  low: { dpi: 150, quality: 0.8 },
  medium: { dpi: 110, quality: 0.65 },
  high: { dpi: 72, quality: 0.5 },
};

/** Keeps one page drawing within what phone browsers can allocate. */
const MAX_CANVAS_PIXELS = 12_000_000;
const MAX_CANVAS_SIDE = 12_000;

/** Thrown when the person taps Stop. The screen shows a calm "Stopped" message, not an error. */
export class PdfToolCancelled extends Error {
  constructor() {
    super("Stopped.");
    this.name = "PdfToolCancelled";
  }
}

function throwIfCancelled(signal?: AbortSignal) {
  if (signal?.aborted) throw new PdfToolCancelled();
}

export type CompressResult = {
  /** The file to download. This is the untouched original when the new one was not smaller. */
  bytes: Uint8Array;
  pageCount: number;
  originalSize: number;
  newSize: number;
  keptOriginal: boolean;
};

const PASSWORD_ERROR = () =>
  new PdfToolError(
    "This PDF has a password.",
    "Use the Unlock PDF tool first, then try again."
  );

const DAMAGED_ERROR = () =>
  new PdfToolError(
    "I couldn't read this PDF. It may be damaged, or it may not be a real PDF file.",
    "Try opening it on your device first. If it opens there, save a fresh copy and try again."
  );

/** Turns anything pdf.js, pdf-lib or the browser throws into a friendly message. */
export function toCompressError(e: unknown): Error {
  if (e instanceof PdfToolError || e instanceof PdfToolCancelled) return e;
  const err = e as { name?: string; message?: string } | null;
  const name = err?.name || "";
  const msg = String(err?.message ?? e ?? "");

  if (name === "AbortError") return new PdfToolCancelled();
  if (name === "PasswordException" || /password|encrypt/i.test(msg)) {
    return PASSWORD_ERROR();
  }
  if (
    e instanceof RangeError ||
    /out of memory|memory|allocation|invalid array length|buffer size/i.test(msg)
  ) {
    return new PdfToolError(
      "The browser ran out of memory while working on this PDF.",
      "Close other tabs and try again, or choose a lower compression level. You can also split the PDF into smaller parts first."
    );
  }
  if (
    name === "InvalidPDFException" ||
    name === "MissingPDFException" ||
    name === "FormatError" ||
    /invalid pdf|xref|not a pdf|corrupt|stream must have data|bad end/i.test(msg)
  ) {
    return DAMAGED_ERROR();
  }
  return new PdfToolError(
    "Something in this PDF couldn't be compressed.",
    "Try again, or re-save the PDF (for example with Print → Save as PDF) and choose it again."
  );
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) =>
        b
          ? resolve(b)
          : reject(new RangeError("Could not save a page picture (memory)")),
      "image/jpeg",
      quality
    );
  });
}

/** Quick checks that don't need to open the PDF. */
function checkBasics(input: Uint8Array) {
  if (input.length === 0) throw EMPTY_FILE_ERROR;
  if (input.length > NUP_LIMITS.maxBytes) {
    throw new PdfToolError(
      `This file is ${formatBytes(input.length)}, which is more than a browser can safely process here.`,
      "Split it into smaller parts with the Split tool, then compress each part."
    );
  }
  // A PDF starts with "%PDF-" (some writers put a few junk bytes first, so look in the first KB).
  const head = String.fromCharCode(...input.subarray(0, 1024));
  if (!head.includes("%PDF-")) {
    throw new PdfToolError(
      "This file is named .pdf but its contents aren't a PDF, so it can't be opened.",
      "Choose a real PDF (.pdf) file."
    );
  }
}

/**
 * Returns a smaller copy of the PDF. If the new copy is not smaller, the original bytes are
 * returned instead and `keptOriginal` is true.
 */
export async function compressPdf(
  input: Uint8Array,
  opts: {
    level: CompressLevel;
    signal?: AbortSignal;
    onProgress?: (p: NupProgress) => void;
  }
): Promise<CompressResult> {
  const { level, signal, onProgress } = opts;
  const settings = COMPRESS_LEVELS[level];
  if (!settings) {
    throw new PdfToolError(
      "Please choose Low, Medium or High compression.",
      "Close this window, open Compress PDF again and pick a level."
    );
  }
  checkBasics(input);
  throwIfCancelled(signal);

  onProgress?.({
    stage: "reading",
    label: "Opening your PDF…",
    detail: "Checking the file",
    overall: null,
  });
  await yieldToBrowser();

  const pdfjs = await loadPdfJs();
  // pdf.js may take ownership of the buffer it is given, so hand it a copy.
  const task = pdfjs.getDocument({ data: input.slice() });
  try {
    let pdf: any;
    try {
      pdf = await task.promise;
    } catch (e) {
      throw toCompressError(e);
    }

    const total: number = pdf.numPages;
    if (!total || total < 1) {
      throw new PdfToolError(
        "This PDF has no pages, so there's nothing to compress.",
        "Please choose a different PDF."
      );
    }
    if (total > NUP_LIMITS.maxPages) {
      throw new PdfToolError(
        `This PDF has ${total} pages, which is more than can be compressed in one go.`,
        "Split it into smaller parts with the Split tool, then compress each part."
      );
    }

    const out = await PDFDocument.create();
    const pxPerPt = settings.dpi / 72;

    for (let i = 1; i <= total; i++) {
      throwIfCancelled(signal);
      onProgress?.({
        stage: "rendering",
        label: "Shrinking your pages…",
        detail: `Page ${i} of ${total}`,
        current: i - 1,
        total,
        overall: (i - 1) / total,
      });

      const page = await pdf.getPage(i);
      const base = page.getViewport({ scale: 1 });
      // The page keeps its real size; only the picture inside it gets lighter.
      const pageW = Math.max(1, base.width);
      const pageH = Math.max(1, base.height);

      let scale = pxPerPt;
      const maxByArea = Math.sqrt(MAX_CANVAS_PIXELS / (pageW * pageH));
      const maxBySide = MAX_CANVAS_SIDE / Math.max(pageW, pageH);
      scale = Math.max(0.1, Math.min(scale, maxByArea, maxBySide));

      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new RangeError("Could not create a drawing area (memory)");
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      let jpgBytes: Uint8Array;
      try {
        await page.render({
          canvasContext: ctx,
          viewport,
          background: "#ffffff",
        }).promise;
        const blob = await canvasToJpeg(canvas, settings.quality);
        jpgBytes = new Uint8Array(await blob.arrayBuffer());
      } finally {
        page.cleanup();
        releaseCanvas(canvas);
      }

      const img = await out.embedJpg(jpgBytes);
      const newPage = out.addPage([pageW, pageH]);
      newPage.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });

      // Let the browser paint and answer taps between pages so the screen never looks frozen.
      await yieldToBrowser();
    }

    throwIfCancelled(signal);
    onProgress?.({
      stage: "generating",
      label: "Building your smaller PDF…",
      detail: "Almost done",
      overall: null,
    });
    await yieldToBrowser();

    const bytes = await out.save();
    const keptOriginal = bytes.length >= input.length;
    return {
      bytes: keptOriginal ? input : bytes,
      pageCount: total,
      originalSize: input.length,
      newSize: keptOriginal ? input.length : bytes.length,
      keptOriginal,
    };
  } catch (e) {
    throw toCompressError(e);
  } finally {
    await destroyPdf(task);
  }
}

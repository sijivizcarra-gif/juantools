import {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFRef,
  PDFEmbeddedPage,
  rgb,
  pushGraphicsState,
  popGraphicsState,
  concatTransformationMatrix,
  drawObject,
} from "pdf-lib";
import {
  A4_LANDSCAPE,
  NUP_LAYOUTS,
  loadPdfJs,
  yieldToBrowser,
  releaseCanvas,
  destroyPdf,
  renderPdfPagesToPngs,
} from "@/lib/pdfHelpers";

/* ------------------------------------------------------------------ */
/* Types & limits                                                      */
/* ------------------------------------------------------------------ */

/** "fill" = Fill Empty Space, "keep" = Keep Original Spacing */
export type NupMode = "fill" | "keep";

export const NUP_LIMITS = {
  /** Above this we warn before processing (but still allow it). */
  warnBytes: 50 * 1024 * 1024,
  /** Above this a browser tab realistically cannot hold the file + its renders. */
  maxBytes: 300 * 1024 * 1024,
  /** Many pages = a long wait; warn once we know the count. */
  warnPages: 300,
  maxPages: 3000,
};

/** Effective resolution of every page placed on the sheet. 200 DPI keeps small text and equations crisp in print. */
const TARGET_DPI = 200;
/** Keeps a single page render within what mobile browsers can allocate. */
const MAX_CANVAS_PIXELS = 12_000_000;
const MAX_CANVAS_SIDE = 12_000;
/** Gap between a page and the edge of its cell (points). */
const CELL_GAP = 6;
/** Fill Empty Space never stretches a page more than this much taller than its true proportions. */
export const MAX_VERTICAL_STRETCH = 4;
/** 2-up and 3-up give each page a tall, narrow space, so the user chooses how much stretch is allowed. */
export const DEFAULT_TALL_STRETCH = 1.25;
/** Only these layouts let the user choose the stretch; 4 to 9 pages per sheet keep the normal limit. */
export function usesStretchChoice(perSheet: number) {
  return perSheet === 2 || perSheet === 3;
}
/** The stretch limit that really applies: the user's choice for 2-up / 3-up, the normal limit otherwise. */
export function effectiveMaxStretch(perSheet: number, userMax?: number) {
  if (!usesStretchChoice(perSheet) || userMax === undefined || !Number.isFinite(userMax)) {
    return MAX_VERTICAL_STRETCH;
  }
  return Math.min(MAX_VERTICAL_STRETCH, Math.max(1, userMax));
}

export type NupStage =
  | "reading"
  | "validating"
  | "layout"
  | "rendering"
  | "generating"
  | "preview"
  | "done";

export type NupProgress = {
  stage: NupStage;
  /** Short headline, e.g. "Rendering PDF pages…" */
  label: string;
  /** Second line, e.g. "Page 12 of 45" */
  detail?: string;
  /** Items finished in the current stage — only set when it is measurable. */
  current?: number;
  total?: number;
  /** 0..1 share of the per-page work finished, or null when this stage can't report real progress. */
  overall: number | null;
};

export type NupErrorCode =
  | "not-pdf"
  | "empty"
  | "too-large"
  | "too-many-pages"
  | "password"
  | "corrupt"
  | "unsupported"
  | "memory"
  | "read"
  | "generate"
  | "verify"
  | "cancelled";

export class NupError extends Error {
  code: NupErrorCode;
  /** One short sentence telling the user what to do next. */
  hint: string;
  constructor(code: NupErrorCode, message: string, hint: string) {
    super(message);
    this.name = "NupError";
    this.code = code;
    this.hint = hint;
  }
}

export type NupResult = {
  bytes: Uint8Array;
  pageCount: number;
  sheetCount: number;
  stretchedPages: number;
  /** Plain-language summary of what the post-generation check confirmed. */
  verified: string;
};

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

export function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Warning to show *before* processing for unusually large files (never blocks). */
export function sizeWarning(file: File | null): string {
  if (!file) return "";
  if (file.size > NUP_LIMITS.maxBytes) return "";
  if (file.size >= NUP_LIMITS.warnBytes) {
    return `This is a large file (${formatBytes(
      file.size
    )}). It can take a few minutes and use a lot of memory — keep this tab open.`;
  }
  return "";
}

/** Quick checks that don't need to open the PDF. Throws a NupError the UI can show as-is. */
export async function validateFileBasics(file: File): Promise<void> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (file.size === 0) {
    throw new NupError(
      "empty",
      "This file is empty (0 bytes), so there is nothing to pack.",
      "Choose a different PDF."
    );
  }
  if (file.size > NUP_LIMITS.maxBytes) {
    throw new NupError(
      "too-large",
      `This file is ${formatBytes(file.size)}, which is more than a browser can safely process here (limit ${formatBytes(
        NUP_LIMITS.maxBytes
      )}).`,
      "Split it into smaller parts with the Split tool, then pack each part."
    );
  }
  let head: Uint8Array;
  try {
    head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  } catch {
    throw new NupError(
      "read",
      "Your browser couldn't read this file. It may have been moved, renamed, or is still syncing from the cloud.",
      "Choose the file again."
    );
  }
  // A PDF starts with "%PDF-" (some writers put a few junk bytes first, so search the first KB).
  const text = String.fromCharCode(...head);
  if (!text.includes("%PDF-")) {
    throw new NupError(
      "not-pdf",
      ext === "pdf"
        ? "This file is named .pdf but its contents aren't a PDF, so it can't be opened."
        : "This doesn't look like a PDF file.",
      "Choose a real PDF (.pdf) file."
    );
  }
}

/** Turns anything thrown by pdf.js / pdf-lib / the browser into a message a person can act on. */
export function toNupError(e: unknown): NupError {
  if (e instanceof NupError) return e;
  const err = e as { name?: string; message?: string } | null;
  const name = err?.name || "";
  const msg = String(err?.message ?? e ?? "");

  if (name === "PasswordException" || /password/i.test(msg)) {
    return new NupError(
      "password",
      "This PDF is password-protected, so it can't be opened.",
      "Remove the password in your PDF app, then choose the file again."
    );
  }
  if (name === "AbortError" || /cancel/i.test(msg)) {
    return new NupError("cancelled", "Stopped.", "Tap Apply Now when you're ready.");
  }
  if (
    e instanceof RangeError ||
    /out of memory|memory|allocation|invalid array length|buffer size/i.test(msg)
  ) {
    return new NupError(
      "memory",
      "The browser ran out of memory while working on this PDF.",
      "Close other tabs and try again, or split the PDF into smaller parts first."
    );
  }
  if (
    name === "InvalidPDFException" ||
    name === "MissingPDFException" ||
    name === "FormatError" ||
    /invalid pdf|xref|not a pdf|corrupt|stream must have data|bad end/i.test(msg)
  ) {
    return new NupError(
      "corrupt",
      "This PDF looks damaged or incomplete and can't be read.",
      "Try re-saving or re-exporting it from the original app, then choose it again."
    );
  }
  return new NupError(
    "unsupported",
    "Something in this PDF couldn't be processed.",
    "Try again, or re-save the PDF (for example with Print → Save as PDF) and choose it again."
  );
}

/* ------------------------------------------------------------------ */
/* Layout maths (pure, so it can be verified)                          */
/* ------------------------------------------------------------------ */

export type Placement = {
  /** 0-based page number in the source PDF */
  index: number;
  sheet: number;
  col: number;
  row: number;
  srcW: number;
  srcH: number;
  /** Where the whole page is drawn on the sheet (PDF points, origin bottom-left) */
  x: number;
  y: number;
  w: number;
  h: number;
  /** drawn height ÷ height that keeps the original proportions (1 = no stretch) */
  stretch: number;
};

export function computeFit(
  srcW: number,
  srcH: number,
  cellW: number,
  cellH: number,
  mode: NupMode,
  maxStretch: number = MAX_VERTICAL_STRETCH
) {
  const availW = cellW - CELL_GAP * 2;
  const availH = cellH - CELL_GAP * 2;
  const s = Math.min(availW / srcW, availH / srcH);
  let w = srcW * s;
  let h = srcH * s;
  let stretch = 1;

  // Fill Empty Space: when the page is limited by the cell's width it leaves unused height.
  // Stretch it vertically (whole page, nothing cropped) up to the cap.
  const widthLimited = availW / srcW <= availH / srcH;
  if (mode === "fill" && widthLimited) {
    const target = Math.min(availH, h * maxStretch);
    stretch = target / h;
    h = target;
  }
  return { w, h, stretch, dx: (cellW - w) / 2, dy: (cellH - h) / 2 };
}

export function buildPlacements(
  sizes: { w: number; h: number }[],
  perSheet: number,
  mode: NupMode,
  maxStretch: number = MAX_VERTICAL_STRETCH
): Placement[] {
  const [pw, ph] = A4_LANDSCAPE;
  const { cols, rows } = NUP_LAYOUTS[perSheet];
  const cellW = pw / cols;
  const cellH = ph / rows;

  return sizes.map((size, index) => {
    const idxInSheet = index % perSheet;
    const col = idxInSheet % cols;
    const row = Math.floor(idxInSheet / cols);
    const fit = computeFit(size.w, size.h, cellW, cellH, mode, maxStretch);
    return {
      index,
      sheet: Math.floor(index / perSheet),
      col,
      row,
      srcW: size.w,
      srcH: size.h,
      x: col * cellW + fit.dx,
      y: ph - (row + 1) * cellH + fit.dy,
      w: fit.w,
      h: fit.h,
      stretch: fit.stretch,
    };
  });
}

/** Checks the plan against the requirements before anything is drawn. Returns a list of problems (empty = fine). */
export function verifyPlacements(
  placements: Placement[],
  pageCount: number,
  perSheet: number,
  mode: NupMode,
  maxStretch: number = MAX_VERTICAL_STRETCH
): string[] {
  const problems: string[] = [];
  const [pw, ph] = A4_LANDSCAPE;
  const { cols, rows } = NUP_LAYOUTS[perSheet];
  const cellW = pw / cols;
  const cellH = ph / rows;
  const eps = 0.01;

  if (placements.length !== pageCount) {
    problems.push(`expected ${pageCount} pages but placed ${placements.length}`);
  }
  const seen = new Set<number>();
  for (const p of placements) {
    if (seen.has(p.index)) problems.push(`page ${p.index + 1} placed twice`);
    seen.add(p.index);
    const cellX = p.col * cellW;
    const cellY = ph - (p.row + 1) * cellH;
    if (
      p.x < cellX - eps ||
      p.y < cellY - eps ||
      p.x + p.w > cellX + cellW + eps ||
      p.y + p.h > cellY + cellH + eps
    ) {
      problems.push(`page ${p.index + 1} would spill outside its cell`);
    }
    if (mode === "keep") {
      const want = p.srcW / p.srcH;
      const got = p.w / p.h;
      if (Math.abs(got - want) / want > 0.005) {
        problems.push(`page ${p.index + 1} changed proportions in Keep Original Spacing`);
      }
    } else if (p.stretch > maxStretch + eps || p.stretch < 1 - eps) {
      problems.push(`page ${p.index + 1} has an out-of-range stretch`);
    }
  }
  for (let i = 0; i < pageCount; i++) {
    if (!seen.has(i)) problems.push(`page ${i + 1} is missing`);
  }
  return problems;
}

/* ------------------------------------------------------------------ */
/* Rendering helpers                                                   */
/* ------------------------------------------------------------------ */

function chooseRenderSize(srcW: number, srcH: number, drawW: number, drawH: number) {
  const pxPerPt = TARGET_DPI / 72;
  // Render enough pixels for the larger of the two drawn axes so a stretched page stays sharp.
  let scale = Math.max(Math.max(drawW / srcW, drawH / srcH) * pxPerPt, 0.5);
  let capped = false;

  const maxByArea = Math.sqrt(MAX_CANVAS_PIXELS / (srcW * srcH));
  const maxBySide = MAX_CANVAS_SIDE / Math.max(srcW, srcH);
  const limit = Math.min(maxByArea, maxBySide);
  if (scale > limit) {
    scale = limit;
    capped = true;
  }
  // Whole-pixel canvas; round UP so no edge of the page can be cut off.
  const width = Math.max(1, Math.ceil(srcW * scale));
  scale = width / srcW;
  const height = Math.max(1, Math.ceil(srcH * scale));
  return { scale, width, height, capped };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new RangeError("Could not encode page image (memory)"))),
      type,
      quality
    );
  });
}

type PngInfo = {
  width: number;
  height: number;
  idat: Uint8Array;
};

/** Reads a plain 8-bit RGB, non-interlaced PNG so its compressed data can go into the PDF untouched. */
function readPlainRgbPng(bytes: Uint8Array): PngInfo | null {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 33 || sig.some((v, i) => bytes[i] !== v)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 8;
  let width = 0;
  let height = 0;
  let ok = false;
  const parts: Uint8Array[] = [];
  let total = 0;
  while (pos + 8 <= bytes.length) {
    const len = view.getUint32(pos);
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    const dataStart = pos + 8;
    if (type === "IHDR") {
      width = view.getUint32(dataStart);
      height = view.getUint32(dataStart + 4);
      const bitDepth = bytes[dataStart + 8];
      const colorType = bytes[dataStart + 9];
      const interlace = bytes[dataStart + 12];
      ok = bitDepth === 8 && colorType === 2 && interlace === 0;
      if (!ok) return null;
    } else if (type === "IDAT") {
      const chunk = bytes.subarray(dataStart, dataStart + len);
      parts.push(chunk);
      total += chunk.length;
    } else if (type === "IEND") {
      break;
    }
    pos = dataStart + len + 4;
  }
  if (!ok || total === 0) return null;
  const idat = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    idat.set(p, o);
    o += p.length;
  }
  return { width, height, idat };
}

function throwIfCancelled(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new NupError("cancelled", "Stopped.", "Tap Apply Now when you're ready.");
  }
}

/* ------------------------------------------------------------------ */
/* The main job                                                        */
/* ------------------------------------------------------------------ */

export async function buildNup(
  file: File,
  opts: {
    perSheet: number;
    mode: NupMode;
    /** 2-up / 3-up only: the most the user allows a page to be stretched taller (1 = none). */
    maxStretch?: number;
    signal?: AbortSignal;
    onProgress: (p: NupProgress) => void;
  }
): Promise<NupResult> {
  const { perSheet, mode, signal, onProgress } = opts;
  const maxStretch = effectiveMaxStretch(perSheet, opts.maxStretch);
  const layout = NUP_LAYOUTS[perSheet];
  if (!layout) {
    throw new NupError("unsupported", "That layout isn't available.", "Pick 2, 3, 4, 6, 8 or 9 pages per sheet.");
  }

  // ---- 1. Reading -------------------------------------------------
  onProgress({ stage: "reading", label: "Reading PDF file…", detail: file.name, overall: null });
  await validateFileBasics(file);
  throwIfCancelled(signal);

  let data: Uint8Array;
  try {
    data = new Uint8Array(await file.arrayBuffer());
  } catch (e) {
    const ne = toNupError(e);
    throw ne.code === "memory"
      ? ne
      : new NupError(
          "read",
          "Your browser couldn't read this file. It may have been moved, renamed, or is still syncing.",
          "Choose the file again."
        );
  }
  throwIfCancelled(signal);
  await yieldToBrowser();

  // pdf.js may take over the buffer it is given, so keep a separate copy for pdf-lib. It lets
  // pages be placed as the ORIGINAL vector page (tiny file, perfectly sharp) instead of an image.
  let libBytes: Uint8Array | null = data.slice();

  // ---- 2. Validating (open ONCE, reuse for every page) ------------
  onProgress({ stage: "validating", label: "Validating document…", detail: "Checking the PDF opens correctly", overall: null });
  const pdfjs = await loadPdfJs();
  let pdf: any;
  const task = pdfjs.getDocument({ data });
  try {
    pdf = await task.promise;
  } catch (e) {
    await destroyPdf(task);
    throw toNupError(e);
  }
  // pdf.js now owns its own copy of the bytes
  data = new Uint8Array(0);

  const out = await PDFDocument.create();
  try {
    const n: number = pdf.numPages;
    if (!n || n < 1) {
      throw new NupError("empty", "This PDF has no pages.", "Choose a different PDF.");
    }
    if (n > NUP_LIMITS.maxPages) {
      throw new NupError(
        "too-many-pages",
        `This PDF has ${n} pages, more than the ${NUP_LIMITS.maxPages} this tool can handle at once.`,
        "Split it into smaller parts first."
      );
    }
    const longNote =
      n >= NUP_LIMITS.warnPages ? `Long document (${n} pages) — this may take a few minutes. ` : "";
    throwIfCancelled(signal);

    // ---- 3+4. Layout: measure every page, work out where it goes --
    const sizes: { w: number; h: number }[] = [];
    for (let i = 1; i <= n; i++) {
      throwIfCancelled(signal);
      onProgress({
        stage: "layout",
        label: "Applying selected layout…",
        detail: `${longNote}Measuring page ${i} of ${n}`,
        current: i,
        total: n,
        overall: ((i - 1) / n) * 0.15,
      });
      let page: any;
      try {
        page = await pdf.getPage(i);
      } catch (e) {
        throw toNupError(e);
      }
      const vp = page.getViewport({ scale: 1 }); // includes the page's own rotation
      page.cleanup();
      if (!(vp.width > 0) || !(vp.height > 0)) {
        throw new NupError(
          "unsupported",
          `Page ${i} has no usable size, so it can't be placed.`,
          "Re-save the PDF from its original app and try again."
        );
      }
      sizes.push({ w: vp.width, h: vp.height });
      if (i % 25 === 0) await yieldToBrowser();
    }

    // ---- Vector path: reuse the original page content when it is safe to ----
    // A page is only placed as vector when pdf-lib and pdf.js agree on its size, it is not
    // rotated or cropped, and the file is not encrypted. Everything else falls back to the
    // image path below, so the result is always the whole page.
    const vectorPages = new Map<number, PDFEmbeddedPage>();
    try {
      if (libBytes) {
        onProgress({
          stage: "layout",
          label: "Applying selected layout…",
          detail: `${longNote}Preparing the original pages`,
          overall: null,
        });
        await yieldToBrowser();
        const src = await PDFDocument.load(libBytes, {
          ignoreEncryption: true,
          updateMetadata: false,
          throwOnInvalidObject: false,
        });
        libBytes = null;
        if (!src.isEncrypted && src.getPageCount() === n) {
          const wanted: number[] = [];
          for (let i = 0; i < n; i++) {
            const sp = src.getPage(i);
            const rot = ((sp.getRotation().angle % 360) + 360) % 360;
            const mb = sp.getMediaBox();
            const cb = sp.getCropBox();
            const plain =
              rot === 0 &&
              Math.abs(mb.x) < 0.01 &&
              Math.abs(mb.y) < 0.01 &&
              Math.abs(cb.x - mb.x) < 0.01 &&
              Math.abs(cb.y - mb.y) < 0.01 &&
              Math.abs(cb.width - mb.width) < 0.5 &&
              Math.abs(cb.height - mb.height) < 0.5 &&
              Math.abs(mb.width - sizes[i].w) < 1 &&
              Math.abs(mb.height - sizes[i].h) < 1;
            if (plain) wanted.push(i);
          }
          if (wanted.length) {
            const embedded = await out.embedPdf(src, wanted);
            wanted.forEach((pageIndex, k) => vectorPages.set(pageIndex, embedded[k]));
          }
        }
      }
    } catch (e) {
      // Anything unexpected: use the image path for every page instead.
      console.warn("Print Saver: vector path unavailable, using images.", e);
      vectorPages.clear();
    } finally {
      libBytes = null;
    }
    throwIfCancelled(signal);

    const placements = buildPlacements(sizes, perSheet, mode, maxStretch);
    const problems = verifyPlacements(placements, n, perSheet, mode, maxStretch);
    if (problems.length) {
      throw new NupError("verify", `Layout check failed: ${problems[0]}.`, "Please try again.");
    }
    const stretchedPages = placements.filter((p) => p.stretch > 1.01).length;

    // ---- 5+6. Render each page once, at the size it will be printed
    const [pw, ph] = A4_LANDSCAPE;
    const sheetCount = Math.ceil(n / perSheet);
    const sheets = Array.from({ length: sheetCount }, () => out.addPage([pw, ph]));
    const imagesPerSheet = new Array(sheetCount).fill(0);

    for (const p of placements) {
      throwIfCancelled(signal);
      const num = p.index + 1;
      const boosted = p.stretch > 1.05;
      onProgress({
        stage: "rendering",
        label: "Rendering PDF pages…",
        detail: `${longNote}Page ${num} of ${n}${boosted ? " · adjusting height" : ""}`,
        current: num,
        total: n,
        overall: 0.15 + ((num - 1) / n) * 0.85,
      });

      // Original page content, scaled to its place: no re-rendering and no image data.
      const vec = vectorPages.get(p.index);
      if (vec) {
        try {
          sheets[p.sheet].drawPage(vec, { x: p.x, y: p.y, width: p.w, height: p.h });
          imagesPerSheet[p.sheet]++;
          if (num % 10 === 0) await yieldToBrowser();
          continue;
        } catch (e) {
          console.warn(`Print Saver: page ${num} falls back to an image.`, e);
          vectorPages.delete(p.index);
        }
      }

      const rs = chooseRenderSize(p.srcW, p.srcH, p.w, p.h);
      let canvas: HTMLCanvasElement | null = null;
      let page: any = null;
      try {
        page = await pdf.getPage(num);
        const viewport = page.getViewport({ scale: rs.scale });
        canvas = document.createElement("canvas");
        canvas.width = rs.width;
        canvas.height = rs.height;
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) {
          throw new RangeError("Could not allocate a drawing surface (memory)");
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        (ctx as any).imageSmoothingQuality = "high";

        await page.render({ canvasContext: ctx, canvas, viewport, background: "#ffffff" }).promise;

        // Lossless PNG keeps text and equation edges exact. Photo-heavy pages that would make the
        // file huge fall back to a high-quality JPEG.
        let imgBytes = new Uint8Array(await (await canvasToBlob(canvas, "image/png")).arrayBuffer());
        let isJpeg = false;
        if (imgBytes.length > 1_500_000) {
          const jpg = new Uint8Array(
            await (await canvasToBlob(canvas, "image/jpeg", 0.92)).arrayBuffer()
          );
          if (jpg.length < imgBytes.length * 0.35) {
            imgBytes = jpg;
            isJpeg = true;
          }
        }

        // The canvas is a whole number of pixels, so it can be a hair taller than the page.
        // Compensate so the page itself lands exactly in its rectangle and nothing is cropped.
        const pageHpx = p.srcH * rs.scale;
        const extra = p.h * (rs.height / pageHpx - 1);
        const drawH = p.h + extra;
        const drawY = p.y - extra;
        const sheet = sheets[p.sheet];

        const direct = isJpeg ? null : readPlainRgbPng(imgBytes);
        if (direct) {
          // Put the PNG's compressed data straight into the PDF: no re-encoding, far less memory.
          const ref: PDFRef = out.context.register(
            out.context.stream(direct.idat, {
              Type: "XObject",
              Subtype: "Image",
              Width: direct.width,
              Height: direct.height,
              ColorSpace: "DeviceRGB",
              BitsPerComponent: 8,
              Filter: "FlateDecode",
              DecodeParms: {
                Predictor: 15,
                Colors: 3,
                BitsPerComponent: 8,
                Columns: direct.width,
              },
            })
          );
          const key = sheet.node.newXObject("Pg", ref);
          sheet.pushOperators(
            pushGraphicsState(),
            concatTransformationMatrix(p.w, 0, 0, drawH, p.x, drawY),
            drawObject(key),
            popGraphicsState()
          );
        } else {
          const img = isJpeg ? await out.embedJpg(imgBytes) : await out.embedPng(imgBytes);
          sheet.drawImage(img, { x: p.x, y: drawY, width: p.w, height: drawH });
          await img.embed(); // write it now so decoded pixels aren't kept until save
        }
        imagesPerSheet[p.sheet]++;
      } catch (e) {
        const ne = toNupError(e);
        if (ne.code === "unsupported") {
          throw new NupError(
            "unsupported",
            `Page ${num} uses something this tool can't draw.`,
            "Re-save the PDF (for example with Print → Save as PDF) and try again."
          );
        }
        throw ne;
      } finally {
        if (page) page.cleanup();
        if (canvas) releaseCanvas(canvas);
      }
      // hand control back so the page can repaint and stay responsive
      await yieldToBrowser();
    }

    // ---- 7. Generate ------------------------------------------------
    throwIfCancelled(signal);
    onProgress({
      stage: "generating",
      label: "Generating output PDF…",
      detail: `Drawing cut lines and saving ${sheetCount} sheet${sheetCount > 1 ? "s" : ""}`,
      overall: null,
    });
    await yieldToBrowser();

    const { cols, rows } = layout;
    const cellW = pw / cols;
    const cellH = ph / rows;
    const dash = [4, 4];
    for (const sheet of sheets) {
      for (let c = 1; c < cols; c++) {
        sheet.drawLine({
          start: { x: c * cellW, y: 0 },
          end: { x: c * cellW, y: ph },
          thickness: 0.5,
          color: rgb(0.4, 0.4, 0.4),
          dashArray: dash,
        });
      }
      for (let r = 1; r < rows; r++) {
        sheet.drawLine({
          start: { x: 0, y: ph - r * cellH },
          end: { x: pw, y: ph - r * cellH },
          thickness: 0.5,
          color: rgb(0.4, 0.4, 0.4),
          dashArray: dash,
        });
      }
    }

    let bytes: Uint8Array;
    try {
      bytes = await out.save();
    } catch (e) {
      const ne = toNupError(e);
      throw ne.code === "unsupported"
        ? new NupError("generate", "The final PDF couldn't be created.", "Try again, or try a smaller PDF.")
        : ne;
    }

    // ---- verify the real output, not just "save() didn't throw" ----
    const verified = await verifyOutput(bytes, {
      pageCount: n,
      sheetCount,
      imagesPerSheet,
    });

    const vectorCount = placements.filter((p) => vectorPages.has(p.index)).length;
    const note =
      vectorCount > 0
        ? ` ${vectorCount} page${vectorCount > 1 ? "s" : ""} kept as sharp original content.`
        : "";
    return { bytes, pageCount: n, sheetCount, stretchedPages, verified: verified + note };
  } finally {
    await destroyPdf(task, pdf);
  }
}

/** Re-opens the generated PDF and checks sheet count, paper size and that every page image is on its sheet. */
async function verifyOutput(
  bytes: Uint8Array,
  expect: { pageCount: number; sheetCount: number; imagesPerSheet: number[] }
): Promise<string> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    throw new NupError("verify", "The finished PDF couldn't be re-opened for checking.", "Please try again.");
  }
  const [pw, ph] = A4_LANDSCAPE;
  const pages = doc.getPages();
  if (pages.length !== expect.sheetCount) {
    throw new NupError(
      "verify",
      `Check failed: expected ${expect.sheetCount} sheets but the PDF has ${pages.length}.`,
      "Please try again."
    );
  }
  let images = 0;
  pages.forEach((pg, i) => {
    if (Math.abs(pg.getWidth() - pw) > 0.05 || Math.abs(pg.getHeight() - ph) > 0.05) {
      throw new NupError("verify", `Check failed: sheet ${i + 1} is not landscape A4.`, "Please try again.");
    }
    const res = pg.node.Resources();
    const xo = res?.get(PDFName.of("XObject"));
    const dict = xo instanceof PDFDict ? xo : res ? doc.context.lookupMaybe(xo, PDFDict) : undefined;
    const count = dict ? dict.keys().length : 0;
    if (count !== expect.imagesPerSheet[i]) {
      throw new NupError(
        "verify",
        `Check failed: sheet ${i + 1} has ${count} page(s) instead of ${expect.imagesPerSheet[i]}.`,
        "Please try again."
      );
    }
    images += count;
  });
  if (images !== expect.pageCount) {
    throw new NupError(
      "verify",
      `Check failed: ${images} of ${expect.pageCount} pages made it into the PDF.`,
      "Please try again."
    );
  }
  return `Checked: ${images} of ${expect.pageCount} pages present on ${pages.length} landscape A4 sheet${
    pages.length > 1 ? "s" : ""
  }.`;
}

/** Wraps URL creation so a browser failure here is reported as a PDF-generation problem. */
export function makeDownloadUrl(bytes: Uint8Array): string {
  try {
    return URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  } catch (e) {
    const ne = toNupError(e);
    throw ne.code === "memory"
      ? ne
      : new NupError(
          "generate",
          "The finished PDF couldn't be prepared for download.",
          "Try again, or try a smaller PDF."
        );
  }
}

/** Renders the first sheets of the *actual* output PDF, so the preview is exactly what will be downloaded. */
export async function buildNupPreviews(
  bytes: Uint8Array,
  maxSheets = 3
): Promise<{ images: string[]; failed: boolean }> {
  try {
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const images = await renderPdfPagesToPngs(copy, 1.5, maxSheets);
    return { images, failed: false };
  } catch (e) {
    console.error("Print Saver preview failed:", e);
    return { images: [], failed: true };
  }
}

// Extract Text (OCR): turns a PDF into plain text, fully in the browser.
//  - Pages that already contain selectable text are read directly (fast, no OCR).
//  - Pages that are only pictures (scans) are drawn with pdf.js and read with tesseract.js.
// Progress, cancelling and friendly errors follow the same pattern as Print Saver (lib/nupEngine.ts).
import {
  loadPdfJs,
  destroyPdf,
  yieldToBrowser,
  releaseCanvas,
} from "@/lib/pdfHelpers";
import { formatBytes, type NupProgress } from "@/lib/nupEngine";

/* ------------------------------------------------------------------ */
/* Types & limits                                                      */
/* ------------------------------------------------------------------ */

export type OcrLang = "eng" | "fil" | "eng+fil";

export const OCR_LANGUAGES: { id: OcrLang; title: string; label: string }[] = [
  { id: "eng", title: "English", label: "English" },
  { id: "fil", title: "Filipino / Tagalog", label: "Filipino" },
  { id: "eng+fil", title: "English + Filipino", label: "English and Filipino" },
];

/** Same shape as Print Saver's progress, so the same progress bar shows it. */
export type OcrProgress = NupProgress;

export const OCR_LIMITS = {
  /** Above this we warn before processing (but still allow it). */
  warnBytes: 25 * 1024 * 1024,
  /** Above this a browser tab realistically cannot hold the file + its page images. */
  maxBytes: 300 * 1024 * 1024,
  /** Scanning many pages is a long wait; remind the user while it runs. */
  warnOcrPages: 40,
  maxPages: 1500,
};

/** Pages with fewer letters than this count as "no selectable text" and are scanned instead. */
const MIN_TEXT_CHARS = 20;
/** Resolution used to draw a page before reading it. 300 is the usual sweet spot for OCR. */
const OCR_DPI = 300;
const MAX_CANVAS_PIXELS = 10_000_000;
const MAX_CANVAS_SIDE = 10_000;
/** The OCR engine files live in /public/ocr (copied by scripts/copy-ocr-assets.mjs). */
const OCR_BASE = `${import.meta.env.BASE_URL}ocr`;
/** If the OCR engine reports nothing at all for this long while loading, give up with a friendly error. */
const ENGINE_STALL_MS = 60_000;

export type OcrErrorCode =
  | "not-pdf"
  | "empty"
  | "too-large"
  | "too-many-pages"
  | "password"
  | "corrupt"
  | "memory"
  | "read"
  | "no-text"
  | "engine"
  | "unsupported"
  | "cancelled";

export class OcrError extends Error {
  code: OcrErrorCode;
  /** One short sentence telling the user what to do next. */
  hint: string;
  constructor(code: OcrErrorCode, message: string, hint: string) {
    super(message);
    this.name = "OcrError";
    this.code = code;
    this.hint = hint;
  }
}

export type OcrResult = {
  text: string;
  pageCount: number;
  /** Pages read straight from selectable text. */
  textPages: number;
  /** Pages read with OCR. */
  ocrPages: number;
  wordCount: number;
  /** Plain-language summary for the result window, e.g. "…so I read it directly (no OCR needed)." */
  summary: string;
};

const cancelledError = () =>
  new OcrError("cancelled", "Stopped.", "Tap Apply Now when you're ready.");

/* ------------------------------------------------------------------ */
/* Validation & errors                                                 */
/* ------------------------------------------------------------------ */

/** Warning to show *before* processing for unusually large files (never blocks). */
export function ocrSizeWarning(file: File | null): string {
  if (!file) return "";
  if (file.size > OCR_LIMITS.maxBytes) return "";
  if (file.size >= OCR_LIMITS.warnBytes) {
    return `This is a large file (${formatBytes(
      file.size
    )}). Reading it can take several minutes and use a lot of memory — keep this tab open.`;
  }
  return "";
}

/** Quick checks that don't need to open the PDF. Throws an OcrError the UI can show as-is. */
async function validateFile(file: File): Promise<void> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (file.size === 0) {
    throw new OcrError(
      "empty",
      "This file is empty (0 bytes), so there is no text to read.",
      "Choose a different PDF."
    );
  }
  if (file.size > OCR_LIMITS.maxBytes) {
    throw new OcrError(
      "too-large",
      `This file is ${formatBytes(
        file.size
      )}, which is more than a browser can safely read here (limit ${formatBytes(
        OCR_LIMITS.maxBytes
      )}).`,
      "Split it into smaller parts with the Split tool, then read each part."
    );
  }
  let head: Uint8Array;
  try {
    head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  } catch {
    throw new OcrError(
      "read",
      "Your browser couldn't read this file. It may have been moved, renamed, or is still syncing from the cloud.",
      "Choose the file again."
    );
  }
  // A PDF starts with "%PDF-" (some writers put a few junk bytes first, so search the first KB).
  const text = String.fromCharCode(...head);
  if (!text.includes("%PDF-")) {
    throw new OcrError(
      "not-pdf",
      ext === "pdf"
        ? "This file is named .pdf but its contents aren't a PDF, so it can't be opened."
        : "This doesn't look like a PDF file.",
      "Choose a real PDF (.pdf) file."
    );
  }
}

/** Turns anything thrown by pdf.js / tesseract.js / the browser into a message a person can act on. */
export function toOcrError(e: unknown): OcrError {
  if (e instanceof OcrError) return e;
  const err = e as { name?: string; message?: string } | null;
  const name = err?.name || "";
  const msg = String(err?.message ?? e ?? "");

  if (name === "PasswordException" || /password/i.test(msg)) {
    return new OcrError(
      "password",
      "This PDF is password-protected, so I can't read it.",
      "Use the Unlock PDF tool first, then try again."
    );
  }
  if (name === "AbortError" || /cancel/i.test(msg)) return cancelledError();
  if (
    e instanceof RangeError ||
    /out of memory|memory|allocation|invalid array length|buffer size/i.test(msg)
  ) {
    return new OcrError(
      "memory",
      "The browser ran out of memory while reading this PDF.",
      "Close other tabs and try again, or split the PDF into smaller parts first."
    );
  }
  if (
    name === "InvalidPDFException" ||
    name === "MissingPDFException" ||
    name === "FormatError" ||
    /invalid pdf|xref|not a pdf|corrupt|stream must have data|bad end/i.test(msg)
  ) {
    return new OcrError(
      "corrupt",
      "This PDF looks damaged or incomplete and can't be read.",
      "Try re-saving or re-exporting it from the original app, then choose it again."
    );
  }
  return new OcrError(
    "unsupported",
    "Something in this PDF couldn't be read.",
    "Try again, or re-save the PDF (for example with Print → Save as PDF) and choose it again."
  );
}

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

/** Tidies line endings and spacing so the text looks the same everywhere. */
function cleanText(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function countLetters(s: string): number {
  return s.replace(/\s/g, "").length;
}

/** Reads the selectable text of one pdf.js page, keeping line breaks. */
async function readPageText(page: any): Promise<string> {
  const content = await page.getTextContent();
  let out = "";
  let lastY: number | null = null;
  for (const item of content.items as any[]) {
    if (typeof item?.str !== "string") continue;
    const y: number | undefined = item.transform?.[5];
    if (
      lastY !== null &&
      typeof y === "number" &&
      Math.abs(y - lastY) > Math.max(2, (item.height || 10) * 0.5) &&
      !out.endsWith("\n")
    ) {
      out += "\n";
    }
    out += item.str;
    if (item.hasEOL) out += "\n";
    if (typeof y === "number" && item.str.trim() !== "") lastY = y;
  }
  return cleanText(out);
}

/** Draws one page as a PNG picture sized for OCR. */
async function renderPageForOcr(page: any): Promise<Blob> {
  const base = page.getViewport({ scale: 1 });
  let scale = OCR_DPI / 72;
  const pixels = base.width * scale * (base.height * scale);
  if (pixels > MAX_CANVAS_PIXELS) scale *= Math.sqrt(MAX_CANVAS_PIXELS / pixels);
  scale = Math.min(scale, MAX_CANVAS_SIDE / Math.max(base.width, base.height));

  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new RangeError("Could not allocate a canvas for this page");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, background: "#ffffff" }).promise;
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new RangeError("Could not make a picture of this page"))),
        "image/png"
      );
    });
  } finally {
    releaseCanvas(canvas);
  }
}

/* ------------------------------------------------------------------ */
/* The OCR engine (tesseract.js)                                       */
/* ------------------------------------------------------------------ */

type OcrEngine = {
  /** Reads one page picture. `onPercent` gets 0..1 while it works. */
  recognize: (image: Blob, onPercent: (p: number) => void) => Promise<string>;
  close: () => Promise<void>;
};

async function startOcrEngine(
  lang: OcrLang,
  guard: <T>(p: Promise<T>) => Promise<T>,
  onLoading: (detail: string) => void
): Promise<OcrEngine> {
  let createWorker: typeof import("tesseract.js").createWorker;
  try {
    ({ createWorker } = await import("tesseract.js"));
  } catch {
    throw engineError();
  }

  let failNow: (e: unknown) => void = () => {};
  const failed = new Promise<never>((_, reject) => {
    failNow = reject;
  });
  failed.catch(() => {});

  let lastSign = Date.now();
  let onPercent: (p: number) => void = () => {};
  let loaded = false;

  const creating = createWorker(
    lang.split("+"),
    1, // LSTM engine only (the language files are for that engine)
    {
      workerPath: `${OCR_BASE}/worker.min.js`,
      corePath: `${OCR_BASE}/core`,
      langPath: `${OCR_BASE}/lang`,
      gzip: true,
      logger: (m) => {
        lastSign = Date.now();
        if (m.status === "recognizing text") {
          onPercent(m.progress);
        } else if (!loaded) {
          onLoading(
            m.status === "loading language traineddata"
              ? "Getting the language files. The first time can take a little longer."
              : "Loading the reading tools…"
          );
        }
      },
      errorHandler: (e) => failNow(e),
    }
  );
  // A failure here is reported through the race below; this just stops a late one being "unhandled".
  creating.catch(() => {});

  let stallTimer: ReturnType<typeof setInterval> | undefined;
  const stalled = new Promise<never>((_, reject) => {
    stallTimer = setInterval(() => {
      if (Date.now() - lastSign > ENGINE_STALL_MS) reject(engineError());
    }, 5000);
  });
  stalled.catch(() => {});

  let worker: any;
  try {
    worker = await guard(Promise.race([creating, failed, stalled]));
  } catch (e) {
    creating.then((w) => w.terminate()).catch(() => {});
    throw e instanceof OcrError ? e : engineError();
  } finally {
    clearInterval(stallTimer);
  }
  loaded = true;

  // A crash after loading would otherwise leave a page waiting forever.
  if (worker.worker) worker.worker.onerror = () => failNow(engineError());

  return {
    recognize: async (image, pct) => {
      onPercent = pct;
      const res: any = await guard(Promise.race([worker.recognize(image), failed]));
      onPercent = () => {};
      return String(res?.data?.text ?? "");
    },
    close: async () => {
      try {
        await worker.terminate();
      } catch {
        /* already gone */
      }
    },
  };
}

function engineError(): OcrError {
  return new OcrError(
    "engine",
    "I couldn't start the text reader.",
    "Check your internet connection, refresh the page, and try again."
  );
}

/* ------------------------------------------------------------------ */
/* The main job                                                        */
/* ------------------------------------------------------------------ */

export async function extractPdfText(
  file: File,
  opts: {
    lang: OcrLang;
    signal?: AbortSignal;
    onProgress: (p: OcrProgress) => void;
  }
): Promise<OcrResult> {
  const { lang, signal, onProgress } = opts;

  // Every await that could take a while is raced against this, so Stop works immediately.
  let onAbort: (() => void) | undefined;
  const cancelled = new Promise<never>((_, reject) => {
    if (signal?.aborted) {
      reject(cancelledError());
    } else if (signal) {
      onAbort = () => reject(cancelledError());
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
  cancelled.catch(() => {});
  const guard = <T,>(p: Promise<T>): Promise<T> => Promise.race([p, cancelled]);

  const langLabel = OCR_LANGUAGES.find((l) => l.id === lang)?.label ?? "English";
  let task: any;
  let pdf: any;
  let engine: OcrEngine | null = null;

  try {
    // ---- 1. Reading -------------------------------------------------
    onProgress({ stage: "reading", label: "Reading PDF file…", detail: file.name, overall: null });
    await validateFile(file);
    let data: Uint8Array;
    try {
      data = new Uint8Array(await guard(file.arrayBuffer()));
    } catch (e) {
      const oe = toOcrError(e);
      throw oe.code === "memory" || oe.code === "cancelled"
        ? oe
        : new OcrError(
            "read",
            "Your browser couldn't read this file. It may have been moved, renamed, or is still syncing.",
            "Choose the file again."
          );
    }
    await yieldToBrowser();

    // ---- 2. Validating (open once, reuse for every page) -------------
    onProgress({
      stage: "validating",
      label: "Checking your PDF…",
      detail: "Making sure it opens correctly",
      overall: null,
    });
    const pdfjs = await loadPdfJs();
    task = pdfjs.getDocument({ data });
    pdf = await guard(task.promise);
    data = new Uint8Array(0); // pdf.js now owns its own copy

    const n: number = pdf.numPages;
    if (!n || n < 1) {
      throw new OcrError("empty", "This PDF has no pages.", "Choose a different PDF.");
    }
    if (n > OCR_LIMITS.maxPages) {
      throw new OcrError(
        "too-many-pages",
        `This PDF has ${n} pages, more than the ${OCR_LIMITS.maxPages} this tool can read at once.`,
        "Split it into smaller parts first."
      );
    }

    // ---- 3. Page by page: read text directly, or scan with OCR ------
    const pageTexts: string[] = [];
    let textPages = 0;
    let ocrPages = 0;
    let skipped = 0;
    let lastShownPct = -1;

    for (let i = 1; i <= n; i++) {
      if (signal?.aborted) throw cancelledError();
      const show = (label: string, detail: string, within: number) =>
        onProgress({
          stage: "rendering",
          label,
          detail,
          current: i,
          total: n,
          overall: Math.min(1, (i - 1 + within) / n),
        });

      let page: any = null;
      try {
        show("Reading text…", `Page ${i} of ${n}`, 0);
        page = await guard(pdf.getPage(i));
        const direct = await guard(readPageText(page));

        if (countLetters(direct) >= MIN_TEXT_CHARS) {
          pageTexts.push(direct);
          textPages++;
        } else {
          // No selectable text on this page: it is a picture, so read it with OCR.
          const longNote =
            n > OCR_LIMITS.warnOcrPages ? " · Scanning many pages takes a while — keep this tab open" : "";
          if (!engine) {
            onProgress({
              stage: "generating",
              label: "Getting the text reader ready…",
              detail: "The first time can take a little longer",
              overall: null,
            });
            engine = await startOcrEngine(lang, guard, (detail) =>
              onProgress({
                stage: "generating",
                label: "Getting the text reader ready…",
                detail,
                overall: null,
              })
            );
          }
          show("Scanning pages…", `Page ${i} of ${n}${longNote}`, 0);
          const image = await guard(renderPageForOcr(page));
          const raw = await engine.recognize(image, (p) => {
            const pct = Math.round(((i - 1 + Math.min(1, Math.max(0, p))) / n) * 100);
            if (pct !== lastShownPct) {
              lastShownPct = pct;
              show("Scanning pages…", `Page ${i} of ${n}${longNote}`, p);
            }
          });
          pageTexts.push(cleanText(raw));
          ocrPages++;
        }
      } catch (e) {
        const oe = toOcrError(e);
        // Stop, engine and memory problems end the whole job. One unreadable page is skipped instead.
        if (oe.code === "cancelled" || oe.code === "engine" || oe.code === "memory") throw oe;
        pageTexts.push("");
        skipped++;
      } finally {
        try {
          page?.cleanup();
        } catch {
          /* already released */
        }
      }
      if (i % 5 === 0) await yieldToBrowser();
    }

    // ---- 4. Putting the text together --------------------------------
    onProgress({
      stage: "generating",
      label: "Putting the text together…",
      detail: "Almost done",
      overall: null,
    });
    await yieldToBrowser();

    const text = pageTexts.filter((t) => t.length > 0).join("\n\n").trim();
    if (text.length === 0) {
      if (skipped === n) {
        throw new OcrError(
          "corrupt",
          "I couldn't read any page of this PDF. It may be damaged.",
          "Try re-saving or re-exporting it from the original app, then choose it again."
        );
      }
      throw new OcrError(
        "no-text",
        "I couldn't find any text in this PDF.",
        ocrPages > 0
          ? "The pages may be blank, blurry, or in another language. Try a clearer scan, or pick a different language."
          : "The pages look empty. Try a different PDF."
      );
    }

    const emptyPages = pageTexts.filter((t) => t.length === 0).length - skipped;
    let summary: string;
    if (ocrPages === 0) {
      summary = `This PDF already has selectable text, so I read it directly — no OCR needed. (${textPages} page${
        textPages === 1 ? "" : "s"
      })`;
    } else if (textPages === 0) {
      summary = `Scanned ${ocrPages} page${ocrPages === 1 ? "" : "s"} with OCR (${langLabel}).`;
    } else {
      summary = `Read ${textPages} page${textPages === 1 ? "" : "s"} directly and scanned ${ocrPages} page${
        ocrPages === 1 ? "" : "s"
      } with OCR (${langLabel}).`;
    }
    if (emptyPages > 0) {
      summary += ` ${emptyPages} page${emptyPages === 1 ? " had" : "s had"} no readable text.`;
    }
    if (skipped > 0) {
      summary += ` ${skipped} page${skipped === 1 ? " couldn't" : "s couldn't"} be read and ${
        skipped === 1 ? "was" : "were"
      } skipped.`;
    }

    return {
      text,
      pageCount: n,
      textPages,
      ocrPages,
      wordCount: text.split(/\s+/).filter(Boolean).length,
      summary,
    };
  } catch (e) {
    throw toOcrError(e);
  } finally {
    // Runs on success, failure and Stop, so nothing is left running in the background.
    if (signal && onAbort) signal.removeEventListener("abort", onAbort);
    if (engine) await (engine as OcrEngine).close();
    if (task || pdf) await destroyPdf(task, pdf);
  }
}

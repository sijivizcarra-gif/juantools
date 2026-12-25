// Sign PDF: puts a signature picture on the pages the user picked.
// Uses the regular pdf-lib that all the other editing tools use, and pdf.js (via pdfHelpers)
// only to draw page previews. Everything runs in the browser.
import { PDFDocument, degrees } from "pdf-lib";
import { PdfToolError, EMPTY_FILE_ERROR, toFriendlyLoadError } from "@/lib/pdfToolErrors";
import { loadPdfJs, destroyPdf, releaseCanvas } from "@/lib/pdfHelpers";
import type { SignatureImage } from "@/lib/signatureImage";

/**
 * Where the signature goes on one page.
 * `x` and `y` are the CENTER of the signature as a fraction (0 to 1) of the page as it looks
 * on screen, measured from the top-left corner.
 */
export type SignPlacement = { page: number; x: number; y: number };

export type SignSettings = {
  image: SignatureImage | null;
  /** Signature width as a percent of the page width. Same size on every signed page. */
  widthPct: number;
  /** At most one placement per page, sorted by page (page is 0-based). */
  placements: SignPlacement[];
  /** Which file the placements belong to, so they are cleared when the file changes. */
  fileKey: string;
};

export const MIN_SIGN_WIDTH = 8;
export const MAX_SIGN_WIDTH = 60;
export const DEFAULT_SIGN_WIDTH = 25;

export const DEFAULT_SIGN: SignSettings = {
  image: null,
  widthPct: DEFAULT_SIGN_WIDTH,
  placements: [],
  fileKey: "",
};

export function signFileKey(file: File | null): string {
  return file ? `${file.name}|${file.size}|${file.lastModified}` : "";
}

/**
 * Size of the signature as fractions of the page's width and height.
 * A very tall signature is shrunk a little so it always fits on the page.
 */
export function signatureBox(
  widthPct: number,
  sigW: number,
  sigH: number,
  pageW: number,
  pageH: number
): { w: number; h: number } {
  let w = widthPct / 100;
  let h = w * (sigH / sigW) * (pageW / pageH);
  const maxH = 0.9;
  if (h > maxH) {
    w = (w * maxH) / h;
    h = maxH;
  }
  return { w, h };
}

/** Keeps the whole signature on the page. */
export function clampCenter(
  x: number,
  y: number,
  box: { w: number; h: number }
): { x: number; y: number } {
  const cx = Math.min(Math.max(x, box.w / 2), 1 - box.w / 2);
  const cy = Math.min(Math.max(y, box.h / 2), 1 - box.h / 2);
  return { x: cx, y: cy };
}

/** Adds or moves the signature on one page. Returns a new list. */
export function withPlacement(list: SignPlacement[], p: SignPlacement): SignPlacement[] {
  return [...list.filter((q) => q.page !== p.page), p].sort((a, b) => a.page - b.page);
}

export function withoutPlacement(list: SignPlacement[], page: number): SignPlacement[] {
  return list.filter((q) => q.page !== page);
}

/** Empty string when everything is ready, otherwise the next thing the user needs to do. */
export function signSettingsProblem(s: SignSettings): string {
  if (!s.image) return "Draw or upload your signature first.";
  if (s.placements.length === 0) return "Tap the page to place your signature.";
  if (!(s.widthPct >= MIN_SIGN_WIDTH && s.widthPct <= MAX_SIGN_WIDTH)) {
    return "Pick a signature size with the slider.";
  }
  return "";
}

export function isValidSignSettings(s: SignSettings): boolean {
  return signSettingsProblem(s) === "";
}

/** "page 2", "pages 1 and 3", "pages 1, 2 and 5" (1-based, from 0-based indexes). */
export function describePages(pages: number[]): string {
  const nums = pages.map((p) => p + 1);
  if (nums.length === 1) return `page ${nums[0]}`;
  if (nums.length <= 6) {
    return `pages ${nums.slice(0, -1).join(", ")} and ${nums[nums.length - 1]}`;
  }
  return `${nums.length} pages (${nums.slice(0, 5).join(", ")} …)`;
}

/** Turns a pdf.js "can't open this" error into a friendly one. */
export function toSignPreviewError(e: unknown): PdfToolError {
  if (e instanceof PdfToolError) return e;
  const name = (e as { name?: string } | null)?.name || "";
  const msg = e instanceof Error ? e.message : "";
  if (name === "PasswordException" || /password|encrypt/i.test(msg)) {
    return new PdfToolError(
      "This PDF has a password.",
      "Use the Unlock PDF tool first, then try again."
    );
  }
  return toFriendlyLoadError(e);
}

/** Returns a copy of the PDF with the signature added, plus which pages were signed. */
export async function signPdf(
  input: Uint8Array,
  settings: SignSettings
): Promise<{ bytes: Uint8Array; pageCount: number; signedPages: number[] }> {
  if (input.length === 0) throw EMPTY_FILE_ERROR;

  const image = settings.image;
  if (!image) {
    throw new PdfToolError(
      "There is no signature yet.",
      "Draw your signature or upload a picture of it, then tap Apply Now."
    );
  }
  if (settings.placements.length === 0) {
    throw new PdfToolError(
      "You haven't chosen where the signature goes.",
      "Tap the page preview to place your signature, then tap Apply Now."
    );
  }
  if (!isValidSignSettings(settings)) {
    throw new PdfToolError(
      "One of the signature choices isn't valid.",
      "Close this window, open Sign PDF again and set your choices once more."
    );
  }

  let doc: PDFDocument;
  let pages: ReturnType<PDFDocument["getPages"]>;
  try {
    doc = await PDFDocument.load(input);
    // A damaged file can open fine and only fail here, so this belongs inside the try.
    pages = doc.getPages();
  } catch (e) {
    throw toFriendlyLoadError(e);
  }
  if (pages.length === 0) {
    throw new PdfToolError(
      "This PDF has no pages, so there's nowhere to sign.",
      "Please choose a different PDF."
    );
  }
  for (const p of settings.placements) {
    if (!Number.isInteger(p.page) || p.page < 0 || p.page >= pages.length) {
      throw new PdfToolError(
        "One of the pages you chose isn't in this PDF.",
        "Close this window, open Sign PDF again and place your signature once more."
      );
    }
  }

  let png;
  try {
    png = await doc.embedPng(image.bytes);
  } catch {
    throw new PdfToolError(
      "I couldn't use that signature picture.",
      "Draw your signature again, or upload a different PNG or JPG."
    );
  }

  const signedPages: number[] = [];
  try {
    for (const placement of settings.placements) {
      const page = pages[placement.page];

      // The part of the page people actually see (the crop box, or the whole page).
      const box = page.getCropBox();
      const bw = box.width;
      const bh = box.height;

      // Pages can be turned by 90/180/270 degrees. Work out where the signature goes on the
      // page AS IT LOOKS ON SCREEN (x, y from bottom-left, y up), then convert to page
      // coordinates. This is the same method the Watermark tool uses.
      const raw = page.getRotation().angle;
      const rotation = (((Math.round(raw / 90) * 90) % 360) + 360) % 360;
      const sideways = rotation === 90 || rotation === 270;
      const W = sideways ? bh : bw;
      const H = sideways ? bw : bh;

      const fit = signatureBox(settings.widthPct, image.width, image.height, W, H);
      const c = clampCenter(placement.x, placement.y, fit);
      const sw = fit.w * W;
      const sh = fit.h * H;

      // Bottom-left corner of the signature as seen on screen.
      const vx = c.x * W - sw / 2;
      const vy = (1 - c.y) * H - sh / 2;

      let x: number;
      let y: number;
      switch (rotation) {
        case 90:
          x = bw - vy;
          y = vx;
          break;
        case 180:
          x = bw - vx;
          y = bh - vy;
          break;
        case 270:
          x = vy;
          y = bh - vx;
          break;
        default:
          x = vx;
          y = vy;
      }

      page.drawImage(png, {
        x: box.x + x,
        y: box.y + y,
        width: sw,
        height: sh,
        // Turn the picture with the page so it looks the right way up on screen.
        rotate: degrees(rotation),
      });
      signedPages.push(placement.page);
    }
  } catch {
    throw new PdfToolError(
      "I couldn't put the signature on the page.",
      "Try placing it again, or use a different signature picture."
    );
  }

  return { bytes: await doc.save(), pageCount: pages.length, signedPages };
}

/** Draws the chosen pages of a finished PDF as pictures (for the "Your file is ready" preview). */
export async function renderPagesToPngs(
  bytes: Uint8Array,
  pageIndexes: number[],
  scale = 1
): Promise<string[]> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await task.promise;
  const images: string[] = [];
  try {
    for (const idx of pageIndexes) {
      if (idx < 0 || idx >= pdf.numPages) continue;
      const page = await pdf.getPage(idx + 1);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      try {
        await page.render({ canvasContext: ctx, viewport, background: "#ffffff" }).promise;
        images.push(canvas.toDataURL("image/png"));
      } finally {
        page.cleanup();
        releaseCanvas(canvas);
      }
    }
  } finally {
    await destroyPdf(task, pdf);
  }
  return images;
}

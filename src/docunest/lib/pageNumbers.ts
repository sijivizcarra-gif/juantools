// Page Numbers: stamps a number on every page of a PDF.
// Uses the regular pdf-lib that all the other editing tools use.
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { PdfToolError, EMPTY_FILE_ERROR, toFriendlyLoadError } from "@/lib/pdfToolErrors";

export type PageNumberPosition =
  | "bottom-center"
  | "bottom-right"
  | "bottom-left"
  | "top-center"
  | "top-right"
  | "top-left";
export type PageNumberFormat = "plain" | "page" | "of-total";
export type PageNumberSize = "small" | "medium" | "large";

export const MIN_PAGE_NUMBER_START = 1;
export const MAX_PAGE_NUMBER_START = 9999;

const FONT_SIZES: Record<PageNumberSize, number> = {
  small: 9,
  medium: 12,
  large: 16,
};

/** True when the text is a whole number the tool can use as the first page number. */
export function isValidPageNumberStart(text: string): boolean {
  if (!/^\d+$/.test(text.trim())) return false;
  const n = Number(text);
  return n >= MIN_PAGE_NUMBER_START && n <= MAX_PAGE_NUMBER_START;
}

export type PageNumberOptions = {
  position: PageNumberPosition;
  start: number;
  format: PageNumberFormat;
  size: PageNumberSize;
};

function labelFor(n: number, last: number, format: PageNumberFormat): string {
  if (format === "page") return `Page ${n}`;
  if (format === "of-total") return `${n} / ${last}`;
  return String(n);
}

/** Returns a copy of the PDF with a number stamped on every page, and the page count. */
export async function addPageNumbers(
  input: Uint8Array,
  opts: PageNumberOptions
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (input.length === 0) throw EMPTY_FILE_ERROR;
  if (
    !Number.isInteger(opts.start) ||
    opts.start < MIN_PAGE_NUMBER_START ||
    opts.start > MAX_PAGE_NUMBER_START
  ) {
    throw new PdfToolError(
      `The starting number must be a whole number from ${MIN_PAGE_NUMBER_START} to ${MAX_PAGE_NUMBER_START}.`
    );
  }

  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(input);
  } catch (e) {
    throw toFriendlyLoadError(e);
  }

  const pages = doc.getPages();
  if (pages.length === 0) {
    throw new PdfToolError(
      "This PDF has no pages, so there's nothing to number.",
      "Please choose a different PDF."
    );
  }

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = FONT_SIZES[opts.size];
  const color = rgb(0.15, 0.15, 0.15);
  const last = opts.start + pages.length - 1;
  const [vertical, horizontal] = opts.position.split("-") as [
    "top" | "bottom",
    "left" | "center" | "right"
  ];

  pages.forEach((page, i) => {
    const text = labelFor(opts.start + i, last, opts.format);
    const textWidth = font.widthOfTextAtSize(text, size);

    // The part of the page people actually see (the crop box, or the whole page).
    const box = page.getCropBox();
    const bw = box.width;
    const bh = box.height;

    // Pages can be turned by 90/180/270 degrees. Work out where the number goes
    // on the page AS IT LOOKS ON SCREEN (vx, vy: from bottom-left, y up),
    // then convert that spot back to the page's own coordinates.
    const raw = page.getRotation().angle;
    const rotation = (((Math.round(raw / 90) * 90) % 360) + 360) % 360;
    const sideways = rotation === 90 || rotation === 270;
    const W = sideways ? bh : bw; // visible width
    const H = sideways ? bw : bh; // visible height

    const margin = Math.max(18, Math.min(36, Math.min(W, H) * 0.05));

    let vx: number;
    if (horizontal === "left") vx = margin;
    else if (horizontal === "right") vx = W - margin - textWidth;
    else vx = (W - textWidth) / 2;
    vx = Math.max(0, vx);

    // vy is the text baseline. Digits sit on it; the top uses the cap height (~0.72 of the size).
    const vy = vertical === "bottom" ? margin : H - margin - size * 0.72;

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

    page.drawText(text, {
      x: box.x + x,
      y: box.y + y,
      size,
      font,
      color,
      // Turn the text the opposite way so it reads upright on screen.
      rotate: degrees(rotation),
    });
  });

  return { bytes: await doc.save(), pageCount: pages.length };
}

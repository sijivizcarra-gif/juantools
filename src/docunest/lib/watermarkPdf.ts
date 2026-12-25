// Watermark: stamps the same text on every page of a PDF.
// Uses the regular pdf-lib that all the other editing tools use.
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { PdfToolError, EMPTY_FILE_ERROR, toFriendlyLoadError } from "@/lib/pdfToolErrors";

export type WatermarkPosition = "diagonal" | "center" | "top" | "bottom";
export type WatermarkColor = "gray" | "red" | "blue";
export type WatermarkSize = "small" | "medium" | "large" | "huge";

export type WatermarkSettings = {
  text: string;
  size: WatermarkSize;
  /** 5 to 100 (percent) */
  opacity: number;
  position: WatermarkPosition;
  color: WatermarkColor;
};

export const DEFAULT_WATERMARK: WatermarkSettings = {
  text: "DRAFT",
  size: "medium",
  opacity: 25,
  position: "diagonal",
  color: "gray",
};

export const MAX_WATERMARK_TEXT = 60;
export const WATERMARK_OPACITIES = [10, 25, 50, 75];

/** Font size in points before the "make it fit" step. */
export const WATERMARK_SIZES: Record<WatermarkSize, number> = {
  small: 28,
  medium: 48,
  large: 72,
  huge: 110,
};

/** The same colours the options window shows (0..1 each). */
export const WATERMARK_COLORS: Record<WatermarkColor, [number, number, number]> = {
  gray: [0.5, 0.5, 0.5],
  red: [0.85, 0.12, 0.12],
  blue: [0.1, 0.32, 0.85],
};

// The built-in PDF font can only draw these characters (Latin letters, digits, common symbols).
const EXTRA_CHARS = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";

/** True when every character can be drawn with the built-in font. */
export function isSupportedWatermarkText(text: string): boolean {
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || EXTRA_CHARS.includes(ch)) {
      continue;
    }
    return false;
  }
  return true;
}

/** Empty string when the watermark text is fine, otherwise a short friendly warning. */
export function watermarkTextProblem(text: string): string {
  const t = text.trim();
  if (t.length === 0) return "Type the words you want on every page.";
  if (t.length > MAX_WATERMARK_TEXT) {
    return `Use at most ${MAX_WATERMARK_TEXT} characters.`;
  }
  if (!isSupportedWatermarkText(t)) {
    return "Use English letters, numbers and common symbols only.";
  }
  return "";
}

export function isValidWatermarkSettings(s: WatermarkSettings): boolean {
  return (
    watermarkTextProblem(s.text) === "" &&
    s.opacity >= 5 &&
    s.opacity <= 100 &&
    s.size in WATERMARK_SIZES &&
    s.color in WATERMARK_COLORS &&
    ["diagonal", "center", "top", "bottom"].includes(s.position)
  );
}

/** Returns a copy of the PDF with the watermark on every page, and the page count. */
export async function addWatermark(
  input: Uint8Array,
  opts: WatermarkSettings
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (input.length === 0) throw EMPTY_FILE_ERROR;
  const problem = watermarkTextProblem(opts.text);
  if (problem) throw new PdfToolError(problem, "Change the watermark text and try again.");
  if (!isValidWatermarkSettings(opts)) {
    throw new PdfToolError(
      "One of the watermark choices isn't valid.",
      "Close this window, open Watermark again and pick your choices once more."
    );
  }
  const text = opts.text.trim();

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
      "This PDF has no pages, so there's nothing to watermark.",
      "Please choose a different PDF."
    );
  }

  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const [r, g, b] = WATERMARK_COLORS[opts.color];
  const color = rgb(r, g, b);
  const opacity = opts.opacity / 100;
  // Same angle for the whole page, as seen on screen (counter-clockwise).
  const visibleAngle = opts.position === "diagonal" ? 45 : 0;
  const rad = (visibleAngle * Math.PI) / 180;

  try {
    pages.forEach((page) => {
      // The part of the page people actually see (the crop box, or the whole page).
      const box = page.getCropBox();
      const bw = box.width;
      const bh = box.height;

      // Pages can be turned by 90/180/270 degrees. Work out where the watermark goes on the
      // page AS IT LOOKS ON SCREEN (x, y from bottom-left, y up), then convert to page coordinates.
      const raw = page.getRotation().angle;
      const rotation = (((Math.round(raw / 90) * 90) % 360) + 360) % 360;
      const sideways = rotation === 90 || rotation === 270;
      const W = sideways ? bh : bw;
      const H = sideways ? bw : bh;

      // Shrink long text so the whole watermark always stays on the page.
      let size = WATERMARK_SIZES[opts.size];
      const natural = font.widthOfTextAtSize(text, size);
      const maxLen =
        opts.position === "diagonal" ? Math.SQRT2 * Math.min(W, H) * 0.8 : W * 0.9;
      if (natural > maxLen) size = Math.max(6, (size * maxLen) / natural);
      const tw = font.widthOfTextAtSize(text, size);

      const margin = Math.max(18, Math.min(W, H) * 0.04);
      const cx = W / 2;
      let cy = H / 2;
      if (opts.position === "top") cy = H - margin - size * 0.5;
      if (opts.position === "bottom") cy = margin + size * 0.5;

      // The text starts at its left baseline, so move back from the centre by half its
      // width and about a third of its height (turned by the watermark angle).
      const hx = tw / 2;
      const hy = size * 0.36;
      const vx = cx - (hx * Math.cos(rad) - hy * Math.sin(rad));
      const vy = cy - (hx * Math.sin(rad) + hy * Math.cos(rad));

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
        opacity,
        // Turn the text with the page so it reads the right way up on screen.
        rotate: degrees(visibleAngle + rotation),
      });
    });
  } catch {
    throw new PdfToolError(
      "I couldn't draw that text on the pages.",
      "Use English letters, numbers and common symbols only, then try again."
    );
  }

  return { bytes: await doc.save(), pageCount: pages.length };
}

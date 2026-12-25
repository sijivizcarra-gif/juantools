// Crop / Fit to A4: either scales every page onto an A4 sheet (keeping its proportions),
// or trims a percentage off each side of every page. Uses the regular pdf-lib.
import { PDFDocument, degrees } from "pdf-lib";
import { PdfToolError, EMPTY_FILE_ERROR, toFriendlyLoadError } from "@/lib/pdfToolErrors";

export type CropMode = "a4" | "margins";

/** Margins are typed as text in the options window, so they are kept as text here too. */
export type CropSettings = {
  mode: CropMode;
  top: string;
  bottom: string;
  left: string;
  right: string;
};

export const DEFAULT_CROP: CropSettings = {
  mode: "a4",
  top: "0",
  bottom: "0",
  left: "0",
  right: "0",
};

/** The most that can be trimmed from one side (percent). */
export const MAX_CROP_PERCENT = 40;

const A4_W = 595.28;
const A4_H = 841.89;

export type CropMargins = { top: number; bottom: number; left: number; right: number };

function parsePercent(text: string): number | null {
  const t = text.trim();
  if (t === "") return 0; // an empty box means "don't trim this side"
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n >= 0 && n <= MAX_CROP_PERCENT ? n : null;
}

/** The four margins as numbers, or null when any box holds something that isn't valid. */
export function parseCropMargins(s: CropSettings): CropMargins | null {
  const top = parsePercent(s.top);
  const bottom = parsePercent(s.bottom);
  const left = parsePercent(s.left);
  const right = parsePercent(s.right);
  if (top === null || bottom === null || left === null || right === null) return null;
  return { top, bottom, left, right };
}

/** Empty string when the settings can be used, otherwise a short friendly warning. */
export function cropSettingsProblem(s: CropSettings): string {
  if (s.mode === "a4") return "";
  const m = parseCropMargins(s);
  if (!m) {
    return `Use numbers from 0 to ${MAX_CROP_PERCENT} for each side.`;
  }
  if (m.top + m.bottom + m.left + m.right === 0) {
    return "Enter a margin above 0 for at least one side.";
  }
  return "";
}

export function isValidCropSettings(s: CropSettings): boolean {
  return cropSettingsProblem(s) === "";
}

function normalizedRotation(angle: number): 0 | 90 | 180 | 270 {
  return ((((Math.round(angle / 90) * 90) % 360) + 360) % 360) as 0 | 90 | 180 | 270;
}

/** Returns a new PDF made from the one given, and its page count. */
export async function fitOrCropPdf(
  input: Uint8Array,
  settings: CropSettings
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (input.length === 0) throw EMPTY_FILE_ERROR;

  const margins = settings.mode === "margins" ? parseCropMargins(settings) : null;
  if (settings.mode === "margins") {
    const problem = cropSettingsProblem(settings);
    if (problem || !margins) {
      throw new PdfToolError(problem || "The crop margins aren't valid.", "Fix the numbers and try again.");
    }
  }

  let src: PDFDocument;
  let srcPages: ReturnType<PDFDocument["getPages"]>;
  try {
    src = await PDFDocument.load(input);
    // A damaged file can open fine and only fail here, so this belongs inside the try.
    srcPages = src.getPages();
  } catch (e) {
    throw toFriendlyLoadError(e);
  }
  if (srcPages.length === 0) {
    throw new PdfToolError(
      "This PDF has no pages, so there's nothing to change.",
      "Please choose a different PDF."
    );
  }

  /* ---------------------------- Crop margins ---------------------------- */
  if (margins) {
    // Work on a fresh copy so the original file is never touched.
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, src.getPageIndices());
    copied.forEach((p) => out.addPage(p));

    out.getPages().forEach((page) => {
      const box = page.getCropBox(); // the part people see (crop box, or the whole page)
      const rotation = normalizedRotation(page.getRotation().angle);
      const sideways = rotation === 90 || rotation === 270;
      const W = sideways ? box.height : box.width; // as seen on screen
      const H = sideways ? box.width : box.height;

      // Margins as seen on screen, in points.
      const vTop = (H * margins.top) / 100;
      const vBottom = (H * margins.bottom) / 100;
      const vLeft = (W * margins.left) / 100;
      const vRight = (W * margins.right) / 100;

      // Turn them into the page's own sides (left, right, top, bottom of the unturned page).
      let oL: number, oR: number, oT: number, oB: number;
      switch (rotation) {
        case 90:
          oL = vTop; oT = vRight; oR = vBottom; oB = vLeft;
          break;
        case 180:
          oL = vRight; oR = vLeft; oT = vBottom; oB = vTop;
          break;
        case 270:
          oL = vBottom; oT = vLeft; oR = vTop; oB = vRight;
          break;
        default:
          oL = vLeft; oR = vRight; oT = vTop; oB = vBottom;
      }

      const x = box.x + oL;
      const y = box.y + oB;
      const w = box.width - oL - oR;
      const h = box.height - oT - oB;
      page.setCropBox(x, y, w, h);
      page.setMediaBox(x, y, w, h);
    });

    return { bytes: await out.save(), pageCount: out.getPageCount() };
  }

  /* ----------------------------- Fit to A4 ------------------------------ */
  const out = await PDFDocument.create();
  for (const page of srcPages) {
    const box = page.getCropBox();
    const rotation = normalizedRotation(page.getRotation().angle);
    const sideways = rotation === 90 || rotation === 270;
    const W = sideways ? box.height : box.width; // as seen on screen
    const H = sideways ? box.width : box.height;

    // Wide pages go on a wide A4 sheet, tall pages on a tall one.
    const landscape = W > H;
    const sheetW = landscape ? A4_H : A4_W;
    const sheetH = landscape ? A4_W : A4_H;
    const scale = Math.min(sheetW / W, sheetH / H);

    // The new page is turned the same way as the old one, so we can place the old content
    // without turning it ourselves: the sheet's own size is swapped for sideways pages.
    const uw = sideways ? sheetH : sheetW;
    const uh = sideways ? sheetW : sheetH;
    const newPage = out.addPage([uw, uh]);
    if (rotation !== 0) newPage.setRotation(degrees(rotation));

    // A blank page has no content to scale: the empty A4 page is already the right result.
    // (pdf-lib would only complain about this later, when saving, so check it here.)
    if (page.node.Contents() === undefined) continue;

    const embedded = await out.embedPage(page, {
      left: box.x,
      bottom: box.y,
      right: box.x + box.width,
      top: box.y + box.height,
    });

    const dw = box.width * scale;
    const dh = box.height * scale;
    newPage.drawPage(embedded, {
      x: (uw - dw) / 2,
      y: (uh - dh) / 2,
      width: dw,
      height: dh,
    });
  }

  return { bytes: await out.save(), pageCount: out.getPageCount() };
}

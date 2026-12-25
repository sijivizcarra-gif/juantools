// Sign PDF: turns a drawing or an uploaded picture into a clean, transparent PNG signature.
// Everything runs in the browser. Nothing is uploaded.
import { PdfToolError } from "@/lib/pdfToolErrors";
import { releaseCanvas } from "@/lib/pdfHelpers";

export type SignatureSource = "draw" | "upload";

export type SignatureImage = {
  /** PNG bytes with a transparent background (this is what goes into the PDF). */
  bytes: Uint8Array;
  /** The same picture as a data URL, for showing on screen. */
  dataUrl: string;
  width: number;
  height: number;
  source: SignatureSource;
};

/** Biggest upload we accept (a signature picture never needs to be larger). */
export const MAX_SIGNATURE_FILE_BYTES = 8 * 1024 * 1024;
/** Longest side of the stored signature, in pixels. Keeps the PDF small. */
const MAX_SIGNATURE_SIDE = 1200;
/** A pixel counts as "ink" when it is at least this opaque (0..255). */
const INK_ALPHA = 16;

/** Empty string when the file can be used, otherwise a short friendly message. */
export function signatureFileProblem(file: File): string {
  if (file.size === 0) return "That image is empty (0 bytes). Please choose a different one.";
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const okType = file.type === "image/png" || file.type === "image/jpeg";
  const okExt = ["png", "jpg", "jpeg"].includes(ext);
  if (!(okType || (file.type === "" && okExt))) {
    return "Please choose a PNG or JPG picture of your signature.";
  }
  if (file.size > MAX_SIGNATURE_FILE_BYTES) {
    return "That picture is too big. Please choose one smaller than 8 MB.";
  }
  return "";
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(",")[1] || "";
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Crops the canvas to the area that has ink (plus a small border) and returns it as a PNG.
 * Returns null when the canvas is blank.
 */
export function canvasToSignature(
  src: HTMLCanvasElement,
  source: SignatureSource
): SignatureImage | null {
  const w = src.width;
  const h = src.height;
  if (w === 0 || h === 0) return null;
  const ctx = src.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      if (data[row + x * 4 + 3] >= INK_ALPHA) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null; // nothing drawn

  const pad = Math.max(4, Math.round(Math.max(maxX - minX, maxY - minY) * 0.03));
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(w, maxX + pad + 1) - sx;
  const sh = Math.min(h, maxY + pad + 1) - sy;

  // Shrink very large pictures so the finished PDF stays small.
  const k = Math.min(1, MAX_SIGNATURE_SIDE / Math.max(sw, sh));
  const ow = Math.max(1, Math.round(sw * k));
  const oh = Math.max(1, Math.round(sh * k));

  const out = document.createElement("canvas");
  out.width = ow;
  out.height = oh;
  const octx = out.getContext("2d");
  if (!octx) return null;
  octx.imageSmoothingEnabled = true;
  (octx as any).imageSmoothingQuality = "high";
  octx.drawImage(src, sx, sy, sw, sh, 0, 0, ow, oh);
  const dataUrl = out.toDataURL("image/png");
  releaseCanvas(out);
  return { bytes: dataUrlToBytes(dataUrl), dataUrl, width: ow, height: oh, source };
}

/**
 * Makes a light background see-through: white (and nearly white) pixels become transparent,
 * and pale pixels become partly transparent, so a signature photo doesn't hide the page.
 * A picture that already has transparency is left alone.
 */
function removeLightBackground(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) {
    if (d[i] < 250) return; // already has a see-through background
  }
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (lum >= 245) {
      d[i + 3] = 0;
    } else if (lum > 200) {
      d[i + 3] = Math.round((255 * (245 - lum)) / 45);
    }
  }
  ctx.putImageData(img, 0, 0);
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => {
      URL.revokeObjectURL(url);
      resolve(el);
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode"));
    };
    el.src = url;
  });
}

/** Reads an uploaded PNG/JPG and returns a trimmed, transparent signature. */
export async function loadSignatureFromFile(file: File): Promise<SignatureImage> {
  const problem = signatureFileProblem(file);
  if (problem) {
    throw new PdfToolError(problem, "Choose a PNG or JPG picture of your signature.");
  }

  let el: HTMLImageElement;
  try {
    el = await loadImageElement(file);
  } catch {
    throw new PdfToolError(
      "I couldn't open that picture. It may be damaged.",
      "Try another PNG or JPG, or draw your signature instead."
    );
  }

  const natW = el.naturalWidth;
  const natH = el.naturalHeight;
  if (!natW || !natH) {
    throw new PdfToolError(
      "I couldn't open that picture. It may be damaged.",
      "Try another PNG or JPG, or draw your signature instead."
    );
  }

  const k = Math.min(1, 2000 / Math.max(natW, natH));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(natW * k));
  canvas.height = Math.max(1, Math.round(natH * k));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new PdfToolError(
      "Your browser couldn't prepare that picture.",
      "Try again, or draw your signature instead."
    );
  }
  ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
  removeLightBackground(canvas);

  const sig = canvasToSignature(canvas, "upload");
  releaseCanvas(canvas);
  if (!sig) {
    throw new PdfToolError(
      "I couldn't find a signature in that picture.",
      "Use a dark signature on plain white paper, in good light, and try again."
    );
  }
  return sig;
}

// Photos → PDF: reads each photo, fixes its direction, rotates / fits / fills it,
// shrinks it to the chosen quality and puts it on its own page. Runs in the browser.
import { PDFDocument } from "pdf-lib";
import { yieldToBrowser, releaseCanvas } from "@/lib/pdfHelpers";
import { PdfToolError } from "@/lib/pdfToolErrors";
import {
  DEFAULT_PHOTO_EDIT,
  PHOTO_QUALITY,
  computePhotoLayout,
  rotationMatrix,
  targetPixels,
  type PhotoEdit,
  type PhotoLayout,
  type PhotoRotation,
  type PhotoSettings,
} from "@/lib/photoLayout";

export type LoadedPhoto = { img: HTMLImageElement; w: number; h: number; revoke: () => void };

function unreadable(name: string) {
  return new PdfToolError(
    `I couldn't read the photo "${name}".`,
    "Use a PNG, JPG or WebP photo. If it came from an iPhone, save or share it as JPG first."
  );
}

/** The browser applies the camera's "rotate" tag (EXIF) for us, so photos stand upright. */
export async function loadPhoto(file: File): Promise<LoadedPhoto> {
  const url = URL.createObjectURL(file);
  const revoke = () => URL.revokeObjectURL(url);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("decode"));
      img.src = url;
    });
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!(w > 0) || !(h > 0)) throw new Error("size");
    return { img, w, h, revoke };
  } catch {
    revoke();
    throw unreadable(file.name);
  }
}

export type PhotoThumb = { canvas: HTMLCanvasElement; w: number; h: number };

/** A small copy used for previews, so many big photos do not fill the phone's memory. */
export async function makePhotoThumb(file: File, maxSide = 480): Promise<PhotoThumb> {
  const p = await loadPhoto(file);
  try {
    const s = Math.min(1, maxSide / Math.max(p.w, p.h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(p.w * s));
    canvas.height = Math.max(1, Math.round(p.h * s));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw unreadable(file.name);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(p.img, 0, 0, canvas.width, canvas.height);
    return { canvas, w: canvas.width, h: canvas.height };
  } finally {
    p.revoke();
  }
}

/**
 * Draws part of a photo (rotated, cropped) so it exactly fills a dw × dh box at the
 * current origin of `ctx`. Used for both the preview and the real PDF.
 */
export function drawPhotoInto(
  ctx: CanvasRenderingContext2D,
  src: CanvasImageSource,
  sw: number,
  sh: number,
  rotation: PhotoRotation,
  crop: PhotoLayout["crop"],
  dw: number,
  dh: number
) {
  const [a, b, c, d, e, f] = rotationMatrix(sw, sh, rotation);
  const kx = dw / crop.w;
  const ky = dh / crop.h;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.beginPath();
  ctx.rect(0, 0, dw, dh);
  ctx.clip();
  ctx.transform(kx * a, ky * b, kx * c, ky * d, kx * (e - crop.x), ky * (f - crop.y));
  ctx.drawImage(src, 0, 0, sw, sh);
  ctx.restore();
}

/** Draws a small picture of the finished page (white paper, margins, the photo on it). */
export function previewSize(layout: PhotoLayout, cssWidth: number) {
  return { w: cssWidth, h: (layout.pageH / layout.pageW) * cssWidth };
}

export function drawPagePreview(
  canvas: HTMLCanvasElement,
  thumb: PhotoThumb,
  layout: PhotoLayout,
  rotation: PhotoRotation,
  cssWidth: number
) {
  const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
  const size = previewSize(layout, cssWidth);
  canvas.width = Math.max(1, Math.round(size.w * dpr));
  canvas.height = Math.max(1, Math.round(size.h * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const k = canvas.width / layout.pageW;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, layout.pageW, layout.pageH);
  ctx.save();
  ctx.translate(layout.x, layout.y);
  drawPhotoInto(ctx, thumb.canvas, thumb.w, thumb.h, rotation, layout.crop, layout.w, layout.h);
  ctx.restore();
  ctx.strokeStyle = "rgba(52,60,74,0.18)";
  ctx.lineWidth = 1 / k;
  ctx.strokeRect(layout.x, layout.y, layout.w, layout.h);
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) return reject(new Error("encode"));
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      "image/jpeg",
      quality
    );
  });
}

export type PhotosPdfResult = {
  bytes: Uint8Array;
  pages: number;
  inputBytes: number;
};

export async function buildPhotosPdf(
  files: File[],
  settings: PhotoSettings,
  edits: Map<File, PhotoEdit>,
  onProgress?: (done: number, total: number) => void
): Promise<PhotosPdfResult> {
  const pdf = await PDFDocument.create();
  let inputBytes = 0;
  const preset = PHOTO_QUALITY[settings.quality];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    inputBytes += file.size;
    onProgress?.(i, files.length);
    await yieldToBrowser();

    const edit = edits.get(file) ?? DEFAULT_PHOTO_EDIT;
    const photo = await loadPhoto(file);
    let canvas: HTMLCanvasElement | null = null;
    try {
      const layout = computePhotoLayout({
        imgW: photo.w,
        imgH: photo.h,
        rotation: edit.rotation,
        settings,
        fit: edit.fit ?? settings.fit,
      });
      const px = targetPixels(layout, settings.quality);
      canvas = document.createElement("canvas");
      canvas.width = px.w;
      canvas.height = px.h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw unreadable(file.name);
      // White behind see-through PNGs, because JPEG has no transparency.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, px.w, px.h);
      drawPhotoInto(ctx, photo.img, photo.w, photo.h, edit.rotation, layout.crop, px.w, px.h);

      const jpg = await canvasToJpeg(canvas, preset.jpeg).catch(() => {
        throw unreadable(file.name);
      });
      const embedded = await pdf.embedJpg(jpg);
      const page = pdf.addPage([layout.pageW, layout.pageH]);
      page.drawImage(embedded, {
        x: layout.x,
        y: layout.pageH - layout.y - layout.h,
        width: layout.w,
        height: layout.h,
      });
    } finally {
      if (canvas) releaseCanvas(canvas);
      photo.revoke();
    }
  }
  onProgress?.(files.length, files.length);
  const bytes = await pdf.save();
  return { bytes, pages: files.length, inputBytes };
}

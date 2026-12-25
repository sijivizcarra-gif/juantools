// Photos → PDF: page layout maths (no browser APIs, so it is easy to test).
// Coordinates: points (1/72 inch), origin at the TOP-LEFT of the page.

export type PhotoPageSize = "a4" | "letter" | "long" | "legal";
export type PhotoOrientation = "portrait" | "landscape" | "auto";
export type PhotoMargin = "none" | "small" | "normal";
export type PhotoFit = "fit" | "fill" | "stretch";
export type PhotoQuality = "high" | "balanced" | "small";
export type PhotoRotation = 0 | 90 | 180 | 270;

export type PhotoSettings = {
  pageSize: PhotoPageSize;
  orientation: PhotoOrientation;
  margin: PhotoMargin;
  fit: PhotoFit;
  quality: PhotoQuality;
};

/** Per-photo changes. `fit` is only set when one photo differs from the default. */
export type PhotoEdit = { rotation: PhotoRotation; fit?: PhotoFit };

export const DEFAULT_PHOTO_SETTINGS: PhotoSettings = {
  pageSize: "a4",
  orientation: "portrait",
  margin: "normal",
  fit: "fit",
  quality: "balanced",
};

export const DEFAULT_PHOTO_EDIT: PhotoEdit = { rotation: 0 };

/** Portrait sizes in points. */
export const PHOTO_PAGE_SIZES: Record<
  PhotoPageSize,
  { label: string; detail: string; w: number; h: number }
> = {
  a4: { label: "A4", detail: "8.27 × 11.69 in", w: 595.28, h: 841.89 },
  letter: { label: "Short bond", detail: "8.5 × 11 in", w: 612, h: 792 },
  long: { label: "Long bond", detail: "8.5 × 13 in", w: 612, h: 936 },
  legal: { label: "Legal", detail: "8.5 × 14 in", w: 612, h: 1008 },
};

export const PHOTO_MARGIN_PT: Record<PhotoMargin, number> = {
  none: 0,
  small: 12,
  normal: 24,
};

export const PHOTO_QUALITY: Record<
  PhotoQuality,
  { label: string; detail: string; maxDpi: number; jpeg: number }
> = {
  high: { label: "Best quality", detail: "Biggest file", maxDpi: Infinity, jpeg: 0.92 },
  balanced: { label: "Balanced", detail: "Smaller file", maxDpi: 150, jpeg: 0.8 },
  small: { label: "Smallest", detail: "Tiny file", maxDpi: 100, jpeg: 0.65 },
};

/** Longest side of the picture we ever build, so phones never run out of memory. */
export const MAX_PHOTO_SIDE_PX = 4096;

export function normalizeRotation(deg: number): PhotoRotation {
  const r = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  return r as PhotoRotation;
}

export function rotatedSize(w: number, h: number, rotation: PhotoRotation) {
  return rotation === 90 || rotation === 270 ? { w: h, h: w } : { w, h };
}

/**
 * Matrix [a,b,c,d,e,f] (canvas setTransform order) that turns the ORIGINAL photo
 * into the rotated photo. Rotation is clockwise.
 */
export function rotationMatrix(
  w: number,
  h: number,
  rotation: PhotoRotation
): [number, number, number, number, number, number] {
  switch (rotation) {
    case 90:
      return [0, 1, -1, 0, h, 0];
    case 180:
      return [-1, 0, 0, -1, w, h];
    case 270:
      return [0, -1, 1, 0, 0, w];
    default:
      return [1, 0, 0, 1, 0, 0];
  }
}

export type PhotoLayout = {
  pageW: number;
  pageH: number;
  /** Where the picture goes on the page. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Which part of the (rotated) photo is used, in photo pixels. */
  crop: { x: number; y: number; w: number; h: number };
  landscape: boolean;
};

export function computePhotoLayout(args: {
  imgW: number;
  imgH: number;
  rotation: PhotoRotation;
  settings: PhotoSettings;
  fit: PhotoFit;
}): PhotoLayout {
  const { imgW, imgH, rotation, settings, fit } = args;
  if (!(imgW > 0) || !(imgH > 0) || !Number.isFinite(imgW) || !Number.isFinite(imgH)) {
    throw new Error("Photo has no size");
  }
  const r = rotatedSize(imgW, imgH, rotation);
  const base = PHOTO_PAGE_SIZES[settings.pageSize];
  const landscape =
    settings.orientation === "landscape" ||
    (settings.orientation === "auto" && r.w > r.h);
  const pageW = landscape ? base.h : base.w;
  const pageH = landscape ? base.w : base.h;

  const m = PHOTO_MARGIN_PT[settings.margin];
  const cw = pageW - m * 2;
  const ch = pageH - m * 2;

  if (fit === "fit") {
    const s = Math.min(cw / r.w, ch / r.h);
    const w = r.w * s;
    const h = r.h * s;
    return {
      pageW, pageH, landscape,
      x: (pageW - w) / 2,
      y: (pageH - h) / 2,
      w, h,
      crop: { x: 0, y: 0, w: r.w, h: r.h },
    };
  }

  if (fit === "stretch") {
    return {
      pageW, pageH, landscape,
      x: m, y: m, w: cw, h: ch,
      crop: { x: 0, y: 0, w: r.w, h: r.h },
    };
  }

  // fill: cover the whole area and crop what does not fit, centred
  let crop;
  if (r.w / r.h > cw / ch) {
    const sw = (r.h * cw) / ch;
    crop = { x: (r.w - sw) / 2, y: 0, w: sw, h: r.h };
  } else {
    const sh = (r.w * ch) / cw;
    crop = { x: 0, y: (r.h - sh) / 2, w: r.w, h: sh };
  }
  return { pageW, pageH, landscape, x: m, y: m, w: cw, h: ch, crop };
}

/**
 * Size (in pixels) of the picture we put in the PDF. It never has more detail than
 * the original photo, and "Balanced" / "Smallest" cap the detail to keep files small.
 */
export function targetPixels(layout: PhotoLayout, quality: PhotoQuality) {
  const density = Math.max(layout.crop.w / layout.w, layout.crop.h / layout.h);
  const preset = PHOTO_QUALITY[quality];
  const s = Math.min(
    density,
    preset.maxDpi / 72,
    MAX_PHOTO_SIDE_PX / Math.max(layout.w, layout.h)
  );
  return {
    w: Math.max(1, Math.round(layout.w * s)),
    h: Math.max(1, Math.round(layout.h * s)),
  };
}

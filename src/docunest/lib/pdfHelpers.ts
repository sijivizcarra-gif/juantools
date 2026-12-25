export const A4_LANDSCAPE: [number, number] = [841.89, 595.28];

export const NUP_LAYOUTS: Record<
  number,
  { cols: number; rows: number; label: string; save: string; warning?: string }
> = {
  2: { cols: 2, rows: 1, label: "2-up", save: "Save 50%" },
  3: { cols: 3, rows: 1, label: "3-up", save: "Save 67%" },
  4: { cols: 2, rows: 2, label: "4-up", save: "Save 75%" },
  6: { cols: 3, rows: 2, label: "6-up", save: "Save 83%" },
  8: { cols: 4, rows: 2, label: "8-up", save: "Save 87.5%" },
  9: {
    cols: 3,
    rows: 3,
    label: "9-up",
    save: "Save 89%",
    warning: "Very small — best for outlines/reference only",
  },
};

export function downloadBlob(
  bytes: Uint8Array,
  name: string,
  type = "application/pdf"
) {
  const blob = new Blob([bytes as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function makePreviewUrl(
  bytes: Uint8Array,
  type = "application/pdf"
): string {
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
}

export function parsePages(input: string, total: number): number[] {
  const out: number[] = [];
  for (const part of input
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)) {
    if (part.includes("-")) {
      const [a, b] = part.split("-").map(Number);
      for (let i = Math.max(1, a); i <= Math.min(total, b); i++)
        out.push(i - 1);
    } else {
      const n = Number(part);
      if (n >= 1 && n <= total) out.push(n - 1);
    }
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

/** Loads pdf.js once and points it at its worker. Shared by every PDF tool. */
export async function loadPdfJs(): Promise<any> {
  const pdfjs: any = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  return pdfjs;
}

/**
 * Releases a pdf.js document and its worker memory. In current pdf.js the loading task owns
 * destroy(); older builds exposed it on the document, so support both.
 */
export async function destroyPdf(task: any, pdf?: any): Promise<void> {
  try {
    if (task && typeof task.destroy === "function") await task.destroy();
    else if (pdf && typeof pdf.destroy === "function") await pdf.destroy();
  } catch {
    /* already released */
  }
}

/** Lets the browser paint and handle input between heavy steps so the UI never looks frozen. */
export function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Frees a canvas's pixel memory right away instead of waiting for garbage collection. */
export function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

export async function renderPdfPagesToPngs(
  buffer: ArrayBuffer,
  scale = 2.5,
  maxPages = Infinity
): Promise<string[]> {
  const pdfjs = await loadPdfJs();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const images: string[] = [];

  try {
    const last = Math.min(pdf.numPages, maxPages);
    for (let i = 1; i <= last; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      // ceil (not floor) so the last row/column of the page is never cut off
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d")!;

      // White background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Sharper text/lines
      ctx.imageSmoothingEnabled = true;
      (ctx as any).imageSmoothingQuality = "high";

      try {
        await page.render({
          canvasContext: ctx,
          viewport,
          background: "#ffffff",
        }).promise;
        images.push(canvas.toDataURL("image/png"));
      } finally {
        page.cleanup();
        releaseCanvas(canvas);
      }
    }
  } finally {
    await destroyPdf(loadingTask, pdf);
  }
  return images;
}

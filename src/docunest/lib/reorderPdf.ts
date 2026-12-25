// Reorder Pages: builds a new PDF with the pages in the order the user chose.
import { PDFDocument } from "pdf-lib";
import { PdfToolError, EMPTY_FILE_ERROR, toFriendlyLoadError } from "@/lib/pdfToolErrors";

/**
 * `order` lists the ORIGINAL page numbers (1-based) in their new order,
 * for example [3, 1, 2] puts the old page 3 first.
 */
export async function reorderPdf(
  input: Uint8Array,
  order: number[]
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (input.length === 0) throw EMPTY_FILE_ERROR;

  let src: PDFDocument;
  try {
    src = await PDFDocument.load(input);
  } catch (e) {
    throw toFriendlyLoadError(e);
  }

  const total = src.getPageCount();
  const valid =
    order.length === total &&
    new Set(order).size === total &&
    order.every((n) => Number.isInteger(n) && n >= 1 && n <= total);
  if (!valid) {
    throw new PdfToolError(
      "The page order doesn't match this PDF.",
      "Close this window, open Reorder Pages again, and arrange the pages once more."
    );
  }

  const out = await PDFDocument.create();
  const copied = await out.copyPages(
    src,
    order.map((n) => n - 1)
  );
  copied.forEach((p) => out.addPage(p));

  return { bytes: await out.save(), pageCount: total };
}

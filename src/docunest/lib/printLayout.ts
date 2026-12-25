import { PDFDocument, degrees, rgb } from "pdf-lib";

export type PaperSize = "a4" | "short" | "long";

/** Portrait width and height in points. */
export const PAPERS: Record<PaperSize, { label: string; size: [number, number] }> = {
  a4: { label: "A4", size: [595.28, 841.89] },
  short: { label: "Short (8.5 × 11)", size: [612, 792] },
  long: { label: "Long (8.5 × 13)", size: [612, 936] },
};

/** Fits every sheet of a finished landscape PDF onto the chosen paper, centered. */
export async function fitToPaper(bytes: Uint8Array, paper: PaperSize) {
  if (paper === "a4") return bytes;
  const [short, long] = PAPERS[paper].size;
  const src = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();
  const sheets = await out.embedPdf(src, src.getPageIndices());
  for (const s of sheets) {
    const k = Math.min(long / s.width, short / s.height);
    out.addPage([long, short]).drawPage(s, {
      x: (long - s.width * k) / 2,
      y: (short - s.height * k) / 2,
      xScale: k,
      yScale: k,
    });
  }
  return out.save();
}

/** Three pages per portrait sheet, each with ruled lines for notes. */
export async function buildHandouts(file: File, paper: PaperSize, signal?: AbortSignal) {
  const src = await PDFDocument.load(await file.arrayBuffer()).catch((e) => {
    // The Print Saver error messages look for the word "password".
    throw /encrypt/i.test(String(e)) ? new Error("password") : e;
  });
  const out = await PDFDocument.create();
  const [pw, ph] = PAPERS[paper].size;
  const margin = 28;
  const rowH = (ph - margin * 2) / 3;
  const boxW = (pw - margin * 3) * 0.55;
  const boxH = rowH - 16;
  const pages = src.getPages();
  let sheet = out.addPage([pw, ph]);

  for (let i = 0; i < pages.length; i++) {
    if (i > 0 && i % 3 === 0) sheet = out.addPage([pw, ph]);
    // Let a tap on Stop get through, then quit if it did.
    await new Promise((done) => setTimeout(done, 0));
    signal?.throwIfAborted();
    const page = await out.embedPage(pages[i]);
    const turn = ((pages[i].getRotation().angle % 360) + 360) % 360;
    const sideways = turn % 180 !== 0;
    const w = sideways ? page.height : page.width;
    const h = sideways ? page.width : page.height;
    const k = Math.min(boxW / w, boxH / h);
    const top = ph - margin - (i % 3) * rowH;
    const x = margin + (boxW - w * k) / 2;
    const y = top - 8 - boxH + (boxH - h * k) / 2;

    sheet.drawPage(page, {
      x: x + (turn === 180 || turn === 270 ? w * k : 0),
      y: y + (turn === 90 || turn === 180 ? h * k : 0),
      xScale: k,
      yScale: k,
      rotate: degrees(-turn),
    });
    sheet.drawRectangle({ x, y, width: w * k, height: h * k, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.5 });
    for (let line = 1; line <= 7; line++) {
      const ly = top - 8 - (line * boxH) / 7;
      sheet.drawLine({
        start: { x: margin * 2 + boxW, y: ly },
        end: { x: pw - margin, y: ly },
        thickness: 0.5,
        color: rgb(0.65, 0.65, 0.65),
      });
    }
  }
  return { bytes: await out.save(), pageCount: pages.length, sheetCount: out.getPageCount() };
}

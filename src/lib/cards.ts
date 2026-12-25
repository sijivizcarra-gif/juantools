import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type Flash = { q: string; a: string };

// Isang card bawat linya: "Tanong - Sagot"
export async function readCards(file: File): Promise<Flash[]> {
  let text = '';
  if (file.name.toLowerCase().endsWith('.pdf')) {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    for (let n = 1; n <= doc.numPages; n++) {
      const { items } = await (await doc.getPage(n)).getTextContent();
      text += items.map(i => ('str' in i ? i.str + (i.hasEOL ? '\n' : '') : '')).join('') + '\n';
    }
  } else text = await file.text();
  const found = text.split(/\r?\n/).flatMap(line => {
    const m = line.trim().match(/^(.+?)(?:\t| [-–=] |: )(.+)$/);
    return m ? [{ q: m[1].trim(), a: m[2].trim() }] : [];
  });
  return found.filter(c => found.filter(x => x.q === c.q).length < 3); // alisin ang paulit-ulit na header
}

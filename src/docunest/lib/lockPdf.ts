// Lock PDF: protects a PDF with a password (AES-256).
// Uses an encrypt-capable build of pdf-lib, installed under the name "pdf-lib-encrypt",
// so the regular "pdf-lib" used by every other tool is left exactly as it was.
import { PDFDocument } from "pdf-lib-encrypt";

export const MIN_LOCK_PASSWORD = 4;
export const MAX_LOCK_PASSWORD = 100;

/** Random owner password: the user only needs the "open" password. */
function randomOwnerPassword(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Returns a password-protected copy of the PDF and the page count. */
export async function lockPdf(
  input: Uint8Array,
  password: string
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(input);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/encrypt|password/i.test(msg)) {
      throw new Error(
        "This PDF already has a password. Unlock it first, then lock it again with a new one."
      );
    }
    throw e;
  }

  doc.encrypt({
    userPassword: password,
    ownerPassword: randomOwnerPassword(),
    permissions: {
      printing: "highResolution",
      modifying: true,
      copying: true,
      annotating: true,
      fillingForms: true,
      contentAccessibility: true,
      documentAssembly: true,
    },
  });

  return { bytes: await doc.save(), pageCount: doc.getPageCount() };
}

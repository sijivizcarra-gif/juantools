// Unlock PDF: removes the password from a PDF, so the copy opens without one.
// pdf.js (already used for previews) checks the password, because it clearly tells
// "no password" / "wrong password" apart. The encrypt-capable pdf-lib build
// ("pdf-lib-encrypt", the same one Lock PDF uses) then saves the unlocked copy.
import { PDFDocument } from "pdf-lib-encrypt";
import { loadPdfJs, destroyPdf } from "@/lib/pdfHelpers";
import { PdfToolError, EMPTY_FILE_ERROR } from "@/lib/pdfToolErrors";

type Probe =
  | { state: "open"; pages: number }
  | { state: "needs-password" }
  | { state: "wrong-password" }
  | { state: "damaged" };

/** Tries to open the PDF with pdf.js (with or without a password) and reports what happened. */
async function probe(bytes: Uint8Array, password?: string): Promise<Probe> {
  const pdfjs = await loadPdfJs();
  // pdf.js may take ownership of the buffer it is given, so hand it a copy.
  const task = pdfjs.getDocument({ data: bytes.slice(), password });
  try {
    const pdf = await task.promise;
    return { state: "open", pages: pdf.numPages as number };
  } catch (e: any) {
    if (e && e.name === "PasswordException") {
      // pdf.js codes: 1 = password needed, 2 = password was wrong
      return { state: e.code === 2 ? "wrong-password" : "needs-password" };
    }
    return { state: "damaged" };
  } finally {
    await destroyPdf(task);
  }
}

const DAMAGED = () =>
  new PdfToolError(
    "I couldn't read this PDF. It may be damaged, or it may not be a real PDF file.",
    "Try opening it on your device first. If it opens there, save a fresh copy and try again."
  );

/** Returns a copy of the PDF with no password, and its page count. */
export async function unlockPdf(
  input: Uint8Array,
  password: string
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (input.length === 0) throw EMPTY_FILE_ERROR;
  if (password.length === 0) {
    throw new PdfToolError(
      "Please type the PDF's password first.",
      "It's the password you type when you open this PDF."
    );
  }

  // 1) Does this PDF have a password at all?
  const plain = await probe(input);
  if (plain.state === "damaged") throw DAMAGED();
  if (plain.state === "open") {
    throw new PdfToolError(
      "This PDF doesn't have a password, so there's nothing to unlock.",
      "You can use the file just as it is."
    );
  }

  // 2) Is the password right?
  const checked = await probe(input, password);
  if (checked.state === "wrong-password" || checked.state === "needs-password") {
    throw new PdfToolError(
      "That password isn't correct.",
      "Check for capital letters, spaces and typos, then try again. Tick “Show password” to see what you typed."
    );
  }
  if (checked.state === "damaged") throw DAMAGED();

  // 3) Open it with the password and save a copy with no encryption.
  let doc: PDFDocument;
  try {
    const options: any = { password, ignoreEncryption: true };
    doc = await PDFDocument.load(input, options);
  } catch {
    throw new PdfToolError(
      "I couldn't unlock this PDF.",
      "Its protection may be a type this tool can't remove."
    );
  }
  const bytes = await doc.save();

  // 4) Double-check: the new copy must open with no password and keep every page.
  const verify = await probe(bytes);
  if (verify.state !== "open" || verify.pages !== checked.pages) {
    throw new PdfToolError(
      "I couldn't remove the password from this PDF.",
      "Its protection may be a type this tool can't remove."
    );
  }

  return { bytes, pageCount: verify.pages };
}

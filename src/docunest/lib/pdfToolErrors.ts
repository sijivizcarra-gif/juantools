// Friendly errors for the newer PDF tools (Unlock, Page Numbers, Reorder).
// `message` is shown as the main text, `hint` as Dockie's tip.

export class PdfToolError extends Error {
  hint: string;
  constructor(message: string, hint = "") {
    super(message);
    this.name = "PdfToolError";
    this.hint = hint;
  }
}

export const EMPTY_FILE_ERROR = new PdfToolError(
  "That file is empty (0 bytes).",
  "Please choose a different PDF."
);

/** Turns any pdf-lib "could not open this file" error into a friendly one. */
export function toFriendlyLoadError(e: unknown): PdfToolError {
  if (e instanceof PdfToolError) return e;
  const msg = e instanceof Error ? e.message : "";
  if (/encrypt|password/i.test(msg)) {
    return new PdfToolError(
      "This PDF has a password.",
      "Use the Unlock PDF tool first, then try again."
    );
  }
  return new PdfToolError(
    "I couldn't read this PDF. It may be damaged, or it may not be a real PDF file.",
    "Try opening it on your device first. If it opens there, save a fresh copy and try again."
  );
}

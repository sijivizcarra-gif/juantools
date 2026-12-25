"use client";

import { ImageUp, OctagonAlert, PenLine, TriangleAlert } from "lucide-react";
import Button, { segmentClasses } from "@/components/ui/Button";
import { useEffect, useRef, useState } from "react";
import SignaturePad from "@/components/pdf/SignaturePad";
import SignPagePlacer from "@/components/pdf/SignPagePlacer";
import { PdfToolError } from "@/lib/pdfToolErrors";
import {
  MAX_SIGN_WIDTH,
  MIN_SIGN_WIDTH,
  signFileKey,
  signSettingsProblem,
  type SignSettings,
} from "@/lib/signPdf";
import {
  loadSignatureFromFile,
  type SignatureImage,
  type SignatureSource,
} from "@/lib/signatureImage";

const btn = (on: boolean) => segmentClasses(on, "md");

export default function SignOptions({
  file,
  value,
  onChange,
  busy,
}: {
  file: File | null;
  value: SignSettings;
  onChange: (v: SignSettings) => void;
  busy: boolean;
}) {
  const [mode, setMode] = useState<SignatureSource>(value.image?.source ?? "draw");
  const [uploadError, setUploadError] = useState<PdfToolError | null>(null);
  const [reading, setReading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Each tab remembers its own signature while the window is open.
  const drawnRef = useRef<SignatureImage | null>(value.image?.source === "draw" ? value.image : null);
  const uploadedRef = useRef<SignatureImage | null>(
    value.image?.source === "upload" ? value.image : null
  );

  // Always the newest settings, even inside slow (async) steps.
  const valueRef = useRef(value);
  valueRef.current = value;
  const set = (patch: Partial<SignSettings>) => onChange({ ...valueRef.current, ...patch });

  // Places belong to one file. If a different PDF was chosen, start the placing again.
  const key = signFileKey(file);
  useEffect(() => {
    if (valueRef.current.fileKey !== key) {
      onChange({ ...valueRef.current, fileKey: key, placements: [] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function chooseMode(next: SignatureSource) {
    if (next === mode) return;
    setMode(next);
    setUploadError(null);
    set({ image: next === "draw" ? drawnRef.current : uploadedRef.current });
  }

  async function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ""; // so the same picture can be chosen again
    if (!f) return;
    setUploadError(null);
    setReading(true);
    try {
      const sig = await loadSignatureFromFile(f);
      uploadedRef.current = sig;
      set({ image: sig });
    } catch (err) {
      setUploadError(
        err instanceof PdfToolError
          ? err
          : new PdfToolError(
              "That picture can't be used.",
              "Choose another PNG or JPG, or draw your signature."
            )
      );
    } finally {
      setReading(false);
    }
  }

  function removeUpload() {
    uploadedRef.current = null;
    setUploadError(null);
    set({ image: null });
  }

  const nextStep = signSettingsProblem(value);

  return (
    <>
      <p className="text-sm text-muted">
        Add your signature, then tap the page where it should go. Your PDF stays on your device.
      </p>

      <label className="block text-xs font-bold uppercase text-muted">
        1. Your signature
      </label>
      <div role="radiogroup" aria-label="How to add your signature" className="grid grid-cols-2 gap-2">
        <button
          type="button"
          role="radio"
          aria-checked={mode === "draw"}
          onClick={() => chooseMode("draw")}
          disabled={busy}
          className={btn(mode === "draw")}
        >
          <PenLine size={18} aria-hidden /> Draw it
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={mode === "upload"}
          onClick={() => chooseMode("upload")}
          disabled={busy}
          className={btn(mode === "upload")}
        >
          <ImageUp size={18} aria-hidden /> Use a picture
        </button>
      </div>

      {mode === "draw" && (
        <SignaturePad
          value={value.image}
          disabled={busy}
          onChange={(img) => {
            drawnRef.current = img;
            set({ image: img });
          }}
        />
      )}

      {mode === "upload" && (
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,.png,.jpg,.jpeg"
            onChange={onPickImage}
            className="hidden"
            aria-label="Choose a picture of your signature"
          />
          {value.image && value.image.source === "upload" ? (
            <div className="bg-white rounded-md p-3 space-y-2">
              <div className="rounded-md border-2 border-dashed border-line bg-white p-3 flex items-center justify-center">
                <img
                  src={value.image.dataUrl}
                  alt="Your uploaded signature"
                  className="max-h-24 w-auto max-w-full"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted">
                  The background is made transparent.
                </p>
                <Button variant="ghost" size="sm"
                  type="button"
                  onClick={removeUpload}
                  disabled={busy}>
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy || reading}
              className="w-full border-2 border-dashed border-line bg-white rounded-md px-4 py-6 text-center text-sm font-extrabold text-charcoal/80 hover:bg-sky/20 transition disabled:opacity-60"
            >
              {reading ? "Reading your picture…" : "Choose a PNG or JPG"}
              <span className="block text-xs font-semibold text-muted mt-1">
                A dark signature on plain white paper works best.
              </span>
            </button>
          )}
          {uploadError && (
            <div
              role="alert"
              className="rounded-md bg-danger-soft border border-danger-line text-danger-strong p-3 text-xs font-bold space-y-1"
            >
              <p className="flex gap-1.5"><OctagonAlert size={18} aria-hidden /> {uploadError.message}</p>
              {uploadError.hint && (
                <p className="font-semibold text-danger-strong/80">{uploadError.hint}</p>
              )}
            </div>
          )}
        </div>
      )}

      <label className="block text-xs font-bold uppercase text-muted">
        2. Place it on your PDF
      </label>
      <SignPagePlacer
        file={file}
        signature={value.image}
        widthPct={value.widthPct}
        placements={value.placements}
        onChange={(placements) => set({ placements })}
        busy={busy}
      />

      <label
        htmlFor="sign-size"
        className="flex items-center justify-between text-xs font-bold uppercase text-muted"
      >
        <span>3. Signature size</span>
        <span className="text-charcoal">{Math.round(value.widthPct)}%</span>
      </label>
      <input
        id="sign-size"
        type="range"
        min={MIN_SIGN_WIDTH}
        max={MAX_SIGN_WIDTH}
        step={1}
        value={value.widthPct}
        onChange={(e) => set({ widthPct: Number(e.target.value) })}
        disabled={busy}
        className="w-full h-8 accent-charcoal"
        aria-label="Signature size"
      />
      <p className="text-xs text-muted">
        The size is a share of the page width. It is the same on every page you sign.
      </p>

      {nextStep && <p className="flex gap-1.5 text-xs text-warning font-bold"><TriangleAlert size={18} aria-hidden /> {nextStep}</p>}
    </>
  );
}

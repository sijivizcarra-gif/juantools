"use client";

import { OctagonAlert, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import Button, { segmentClasses } from "@/components/ui/Button";
import { PAPERS, type PaperSize } from "@/lib/printLayout";
import ModalShell, { ModalCloseButton } from "@/components/ui/ModalShell";
import { NUP_LAYOUTS } from "@/lib/pdfHelpers";
import PageSelector from "@/components/pdf/PageSelector";
import NupProgressBar from "@/components/pdf/NupProgressBar";
import {
  MAX_VERTICAL_STRETCH,
  usesStretchChoice,
  effectiveMaxStretch,
  type NupMode,
  type NupProgress,
} from "@/lib/nupEngine";
import { MIN_LOCK_PASSWORD, MAX_LOCK_PASSWORD } from "@/lib/lockPdf";
import PageReorder from "@/components/pdf/PageReorder";
import CompressOptions from "@/components/pdf/CompressOptions";
import WatermarkOptions from "@/components/pdf/WatermarkOptions";
import CropOptions from "@/components/pdf/CropOptions";
import SignOptions from "@/components/pdf/SignOptions";
import PhotosOptions from "@/components/pdf/PhotosOptions";
import ApplyingView, { useDelayedFlag } from "@/components/pdf/ApplyingView";
import type { PhotoEdit, PhotoSettings } from "@/lib/photoLayout";
import type { CompressLevel } from "@/lib/compressPdf";
import type { WatermarkSettings } from "@/lib/watermarkPdf";
import type { CropSettings } from "@/lib/cropPdf";
import type { SignSettings } from "@/lib/signPdf";
import { OCR_LANGUAGES, type OcrLang } from "@/lib/ocrEngine";
import {
  isValidPageNumberStart,
  MIN_PAGE_NUMBER_START,
  MAX_PAGE_NUMBER_START,
  type PageNumberPosition,
  type PageNumberFormat,
  type PageNumberSize,
} from "@/lib/pageNumbers";

type ToolOptionsModalProps = {
  open: boolean;
  tool: string;
  toolTitle: string;
  toolIcon: ReactNode;
  file: File | null;
  onClose: () => void;
  onApply: () => void;
  busy: boolean;
  nupPerSheet: number;
  setNupPerSheet: (n: number) => void;
  nupMode: NupMode;
  setNupMode: (m: NupMode) => void;
  nupStretch: number;
  setNupStretch: (n: number) => void;
  paper: PaperSize;
  setPaper: (p: PaperSize) => void;
  handout: boolean;
  setHandout: (h: boolean) => void;
  /** Real progress of a running Print Saver job (null when idle). */
  nupProgress: NupProgress | null;
  /** Pre-processing heads-up, e.g. for very large files. */
  nupWarning: string;
  /** Inline error from the last failed Print Saver run. */
  errorMessage: string;
  errorHint: string;
  /** Stops a running Print Saver job. */
  onStop: () => void;
  selectedPages: number[];
  setSelectedPages: (p: number[]) => void;
  manualRange: string;
  setManualRange: (s: string) => void;
  useManual: boolean;
  setUseManual: (b: boolean) => void;
  angle: number;
  setAngle: (n: number) => void;
  canApply: boolean;
  lockPassword: string;
  setLockPassword: (s: string) => void;
  lockConfirm: string;
  setLockConfirm: (s: string) => void;
  lockShow: boolean;
  setLockShow: (b: boolean) => void;
  unlockPassword: string;
  setUnlockPassword: (s: string) => void;
  unlockShow: boolean;
  setUnlockShow: (b: boolean) => void;
  pnPosition: PageNumberPosition;
  setPnPosition: (p: PageNumberPosition) => void;
  pnStart: string;
  setPnStart: (s: string) => void;
  pnFormat: PageNumberFormat;
  setPnFormat: (f: PageNumberFormat) => void;
  pnSize: PageNumberSize;
  setPnSize: (s: PageNumberSize) => void;
  reorderOrder: number[];
  setReorderOrder: (o: number[]) => void;
  compressLevel: CompressLevel;
  setCompressLevel: (l: CompressLevel) => void;
  wm: WatermarkSettings;
  setWm: (w: WatermarkSettings) => void;
  crop: CropSettings;
  setCrop: (c: CropSettings) => void;
  ocrLang: OcrLang;
  setOcrLang: (l: OcrLang) => void;
  sign: SignSettings;
  setSign: (s: SignSettings) => void;
  photoFiles: File[];
  photo: PhotoSettings;
  setPhoto: (s: PhotoSettings) => void;
  photoEdits: Map<File, PhotoEdit>;
  setPhotoEdits: (m: Map<File, PhotoEdit>) => void;
  onMovePhoto: (idx: number, dir: -1 | 1) => void;
  onRemovePhoto: (idx: number) => void;
  onAddPhotos: (files: File[]) => { added: number; duplicates: number; notPhotos: number };
  onMovePhotoTo: (from: number, to: number) => void;
  /** What the tool is doing right now, shown on the Applying screen. */
  statusText?: string;
};

export default function ToolOptionsModal({
  open,
  tool,
  toolTitle,
  toolIcon,
  file,
  onClose,
  onApply,
  busy,
  nupPerSheet,
  setNupPerSheet,
  nupMode,
  setNupMode,
  nupStretch,
  setNupStretch,
  paper,
  setPaper,
  handout,
  setHandout,
  nupProgress,
  nupWarning,
  errorMessage,
  errorHint,
  onStop,
  selectedPages,
  setSelectedPages,
  manualRange,
  setManualRange,
  useManual,
  setUseManual,
  angle,
  setAngle,
  canApply,
  lockPassword,
  setLockPassword,
  lockConfirm,
  setLockConfirm,
  lockShow,
  setLockShow,
  unlockPassword,
  setUnlockPassword,
  unlockShow,
  setUnlockShow,
  pnPosition,
  setPnPosition,
  pnStart,
  setPnStart,
  pnFormat,
  setPnFormat,
  pnSize,
  setPnSize,
  reorderOrder,
  setReorderOrder,
  compressLevel,
  setCompressLevel,
  wm,
  setWm,
  crop,
  setCrop,
  ocrLang,
  setOcrLang,
  sign,
  setSign,
  photoFiles,
  photo,
  setPhoto,
  photoEdits,
  setPhotoEdits,
  onMovePhoto,
  onRemovePhoto,
  onAddPhotos,
  onMovePhotoTo,
  statusText,
}: ToolOptionsModalProps) {
  // Only show the Applying screen when the job lasts a moment, so quick tools do not flash it.
  const showApplying = useDelayedFlag(open && busy, 500);

  if (!open) return null;

  // While Print Saver is working, a stray tap outside the window must not cancel it.
  // (Extract Text uses the same progress bar and Stop button.)
  const nupRunning = busy && (tool === "nup" || tool === "compress" || tool === "ocr");

  if (showApplying) {
    return (
      <ModalShell className="p-5 sm:p-6">
        <ApplyingView
          title={toolTitle}
          icon={toolIcon}
          statusText={statusText}
          onStop={nupRunning ? onStop : undefined}
        >
          {nupRunning && nupProgress && <NupProgressBar progress={nupProgress} />}
        </ApplyingView>
      </ModalShell>
    );
  }

  return (
    <ModalShell
      variant="sheet"
      size="lg"
      onOverlayClick={nupRunning ? undefined : onClose}
      onEscape={nupRunning ? undefined : onClose}
      className="p-5 sm:p-6 space-y-4"
    >
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-lg flex items-center gap-2">
            {toolIcon}
            <span>{toolTitle}</span>
          </h3>
          <ModalCloseButton onClick={onClose} />
        </div>

        <div className="space-y-4">
          {tool === "nup" && (
            <>
              <label htmlFor="print-layout" className="block text-xs font-bold uppercase text-muted">
                Layout
              </label>
              <select
                id="print-layout"
                value={handout ? "handout" : "grid"}
                onChange={(e) => setHandout(e.target.value === "handout")}
                disabled={busy}
                className="field w-full"
              >
                <option value="grid">Pages in a grid (landscape)</option>
                <option value="handout">Handouts: 3 per page with note lines</option>
              </select>
              <label htmlFor="print-paper" className="block text-xs font-bold uppercase text-muted">
                Paper size
              </label>
              <select
                id="print-paper"
                value={paper}
                onChange={(e) => setPaper(e.target.value as PaperSize)}
                disabled={busy}
                className="field w-full"
              >
                {(Object.keys(PAPERS) as PaperSize[]).map((p) => (
                  <option key={p} value={p}>
                    {PAPERS[p].label}
                  </option>
                ))}
              </select>
              <div hidden={handout} className={handout ? "" : "space-y-4"}>
              <label className="block text-xs font-bold uppercase text-muted">
                Pages per sheet
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[2, 3, 4, 6, 8, 9].map((n) => (
                  <button type="button"
                    key={n}
                    onClick={() => setNupPerSheet(n)}
                    disabled={busy}
                    className={`${segmentClasses(nupPerSheet === n, "md")}`}
                  >
                    {n}-up
                  </button>
                ))}
              </div>

              <label className="block text-xs font-bold uppercase text-muted">
                Page spacing
              </label>
              <div role="radiogroup" aria-label="Page spacing" className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "fill", title: "Fill empty space" },
                    { id: "keep", title: "Keep original spacing" },
                  ] as { id: NupMode; title: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={nupMode === m.id}
                    onClick={() => setNupMode(m.id)}
                    disabled={busy}
                    className={`${segmentClasses(nupMode === m.id, "md")}`}
                  >
                    {m.title}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted">
                {nupMode === "fill"
                  ? `Every page is shown in full. Pages that leave spare height in their space are stretched taller to use it (up to ${
                      usesStretchChoice(nupPerSheet)
                        ? `${effectiveMaxStretch(nupPerSheet, nupStretch).toFixed(2).replace(/\.?0+$/, "")}×`
                        : `${MAX_VERTICAL_STRETCH}×`
                    }).`
                  : "Every page is shown in full at its original proportions, with no stretching."}
              </p>

              {nupMode === "fill" && usesStretchChoice(nupPerSheet) && (
                <>
                  <label className="block text-xs font-bold uppercase text-muted">
                    Stretch amount
                  </label>
                  <div role="radiogroup" aria-label="Stretch amount" className="grid grid-cols-3 gap-2">
                    {[
                      { v: 1.25, title: "Gentle" },
                      { v: 2, title: "Medium" },
                      { v: MAX_VERTICAL_STRETCH, title: "Full" },
                    ].map((o) => (
                      <button
                        key={o.title}
                        type="button"
                        role="radio"
                        aria-checked={nupStretch === o.v}
                        onClick={() => setNupStretch(o.v)}
                        disabled={busy}
                        className={`${segmentClasses(nupStretch === o.v, "sm")}`}
                      >
                        {o.title} · {o.v}×
                      </button>
                    ))}
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={MAX_VERTICAL_STRETCH}
                    step={0.05}
                    value={nupStretch}
                    onChange={(e) => setNupStretch(Number(e.target.value))}
                    disabled={busy}
                    aria-label="Stretch amount"
                    className="w-full"
                  />
                  <p className="text-xs text-muted">
                    Stretch up to {nupStretch.toFixed(2).replace(/\.?0+$/, "")}×. A smaller number keeps the letters looking natural but leaves some empty space. A bigger number fills the space but makes the letters taller.
                  </p>
                </>
              )}

              {/* Layout preview with dashed slice marks */}
              <div className="bg-white p-4 rounded-lg">
                <p className="text-xs font-bold uppercase text-muted mb-2">
                  Layout preview ({NUP_LAYOUTS[nupPerSheet].label} •{" "}
                  {NUP_LAYOUTS[nupPerSheet].save} paper)
                </p>
                <div
                  className="bg-white rounded-md border-2 border-dashed border-charcoal/30 mx-auto"
                  style={{
                    aspectRatio: "1.414 / 1",
                    maxWidth: 320,
                    display: "grid",
                    gridTemplateColumns: `repeat(${NUP_LAYOUTS[nupPerSheet].cols}, 1fr)`,
                    gridTemplateRows: `repeat(${NUP_LAYOUTS[nupPerSheet].rows}, 1fr)`,
                  }}
                >
                  {Array.from({ length: nupPerSheet }).map((_, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-center bg-cream text-xs font-extrabold text-muted border border-dashed border-charcoal/30"
                    >
                      {i + 1}
                    </div>
                  ))}
                </div>
                {NUP_LAYOUTS[nupPerSheet].warning && (
                  <p className="text-xs text-warning font-bold text-center mt-2">
                    <TriangleAlert size={18} aria-hidden className="inline mr-1" />
                    {NUP_LAYOUTS[nupPerSheet].warning}
                  </p>
                )}
              </div>
              </div>
            </>
          )}

          {(tool === "split" || tool === "delete") && (
            <>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setUseManual(false)}
                  className={`${segmentClasses(!useManual, "md")} flex-1`}
                >
                  Choose pages
                </button>
                <button
                  type="button"
                  onClick={() => setUseManual(true)}
                  className={`${segmentClasses(useManual, "md")} flex-1`}
                >
                  Type range
                </button>
              </div>
              {!useManual && (
                <PageSelector
                  file={file}
                  selected={selectedPages}
                  onChange={setSelectedPages}
                  mode={tool === "split" ? "keep" : "delete"}
                />
              )}
              {useManual && (
                <input
                  type="text"
                  aria-label="Page numbers or ranges"
                  value={manualRange}
                  onChange={(e) => setManualRange(e.target.value)}
                  placeholder={
                    tool === "split"
                      ? "Pages e.g. 1,3,5-7"
                      : "Pages to delete e.g. 1,4,9-12"
                  }
                  className="field w-full"
                />
              )}
            </>
          )}

          {tool === "rotate" && (
            <select
              aria-label="Rotation angle"
              value={angle}
              onChange={(e) => setAngle(Number(e.target.value))}
              className="field w-full"
            >
              <option value={90}>Rotate 90° clockwise</option>
              <option value={180}>Rotate 180°</option>
              <option value={270}>Rotate 90° counter-clockwise</option>
            </select>
          )}

          {tool === "merge" && (
            <p className="text-sm text-muted">
              All the PDFs in the list above will be combined into one. You can reorder them with the ↑ ↓ buttons before you apply.
            </p>
          )}

          {tool === "photos" && (
            <PhotosOptions
              files={photoFiles}
              settings={photo}
              onSettings={setPhoto}
              edits={photoEdits}
              onEdits={setPhotoEdits}
              onMove={onMovePhoto}
              onRemove={onRemovePhoto}
              onAdd={onAddPhotos}
              onMoveTo={onMovePhotoTo}
              busy={busy}
            />
          )}

          {tool === "info" && (
            <p className="text-sm text-muted">
              Shows the page count, size, title, author, creator, and producer.
            </p>
          )}

          {tool === "lock" && (
            <>
              <p className="text-sm text-muted">
                Choose a password. Anyone opening the locked PDF needs it. Keep it safe, because it can't be recovered.
              </p>
              <label htmlFor="opt-field-1" className="block text-xs font-bold uppercase text-muted">
                Password
              </label>
              <input
                id="opt-field-1"
                type={lockShow ? "text" : "password"}
                value={lockPassword}
                onChange={(e) => setLockPassword(e.target.value)}
                disabled={busy}
                maxLength={MAX_LOCK_PASSWORD}
                autoComplete="new-password"
                placeholder={`At least ${MIN_LOCK_PASSWORD} characters`}
                className="field w-full"
              />
              <label htmlFor="opt-field-2" className="block text-xs font-bold uppercase text-muted">
                Confirm password
              </label>
              <input
                id="opt-field-2"
                type={lockShow ? "text" : "password"}
                value={lockConfirm}
                onChange={(e) => setLockConfirm(e.target.value)}
                disabled={busy}
                maxLength={MAX_LOCK_PASSWORD}
                autoComplete="new-password"
                placeholder="Type it again"
                className="field w-full"
              />
              <label className="flex items-center gap-2 min-h-11 text-xs font-bold text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={lockShow}
                  onChange={(e) => setLockShow(e.target.checked)}
                  className="h-5 w-5"
                />
                Show password
              </label>
              {lockPassword.length > 0 && lockPassword.length < MIN_LOCK_PASSWORD && (
                <p className="flex gap-1.5 text-xs text-warning font-bold">
                  <TriangleAlert size={18} aria-hidden /> Use at least {MIN_LOCK_PASSWORD} characters.
                </p>
              )}
              {lockConfirm.length > 0 && lockPassword !== lockConfirm && (
                <p className="flex gap-1.5 text-xs text-warning font-bold">
                  <TriangleAlert size={18} aria-hidden /> The two passwords don't match yet.
                </p>
              )}
            </>
          )}

          {tool === "unlock" && (
            <>
              <p className="text-sm text-muted">
                Type the password this PDF has now. You get a new copy that opens without a password.
              </p>
              <label htmlFor="opt-field-3" className="block text-xs font-bold uppercase text-muted">
                Password
              </label>
              <input
                id="opt-field-3"
                type={unlockShow ? "text" : "password"}
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                disabled={busy}
                maxLength={256}
                autoComplete="current-password"
                placeholder="The PDF's password"
                className="field w-full"
              />
              <label className="flex items-center gap-2 min-h-11 text-xs font-bold text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={unlockShow}
                  onChange={(e) => setUnlockShow(e.target.checked)}
                  className="h-5 w-5"
                />
                Show password
              </label>
            </>
          )}

          {tool === "pagenumbers" && (
            <>
              <label className="block text-xs font-bold uppercase text-muted">
                Position
              </label>
              <div role="radiogroup" aria-label="Number position" className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "top-left", title: "Top left" },
                    { id: "top-center", title: "Top center" },
                    { id: "top-right", title: "Top right" },
                    { id: "bottom-left", title: "Bottom left" },
                    { id: "bottom-center", title: "Bottom center" },
                    { id: "bottom-right", title: "Bottom right" },
                  ] as { id: PageNumberPosition; title: string }[]
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={pnPosition === o.id}
                    onClick={() => setPnPosition(o.id)}
                    disabled={busy}
                    className={`${segmentClasses(pnPosition === o.id, "sm")}`}
                  >
                    {o.title}
                  </button>
                ))}
              </div>

              <label htmlFor="opt-field-4" className="block text-xs font-bold uppercase text-muted">
                Starting number
              </label>
              <input
                id="opt-field-4"
                type="number"
                inputMode="numeric"
                min={MIN_PAGE_NUMBER_START}
                max={MAX_PAGE_NUMBER_START}
                step={1}
                value={pnStart}
                onChange={(e) => setPnStart(e.target.value)}
                disabled={busy}
                placeholder="1"
                className="field w-full"
              />
              {!isValidPageNumberStart(pnStart) && (
                <p className="flex gap-1.5 text-xs text-warning font-bold">
                  <TriangleAlert size={18} aria-hidden /> Enter a whole number from {MIN_PAGE_NUMBER_START} to {MAX_PAGE_NUMBER_START}.
                </p>
              )}

              <label className="block text-xs font-bold uppercase text-muted">
                Format
              </label>
              <div role="radiogroup" aria-label="Number format" className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "plain", title: "1" },
                    { id: "page", title: "Page 1" },
                    { id: "of-total", title: "1 / N" },
                  ] as { id: PageNumberFormat; title: string }[]
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={pnFormat === o.id}
                    onClick={() => setPnFormat(o.id)}
                    disabled={busy}
                    className={`${segmentClasses(pnFormat === o.id, "md")}`}
                  >
                    {o.title}
                  </button>
                ))}
              </div>
              {pnFormat === "of-total" && (
                <p className="text-xs text-muted">
                  N is the last page number, for example 1 / 10.
                </p>
              )}

              <label className="block text-xs font-bold uppercase text-muted">
                Font size
              </label>
              <div role="radiogroup" aria-label="Font size" className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "small", title: "Small" },
                    { id: "medium", title: "Medium" },
                    { id: "large", title: "Large" },
                  ] as { id: PageNumberSize; title: string }[]
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={pnSize === o.id}
                    onClick={() => setPnSize(o.id)}
                    disabled={busy}
                    className={`${segmentClasses(pnSize === o.id, "md")}`}
                  >
                    {o.title}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted">
                The number is added to every page, even pages that are turned sideways.
              </p>
            </>
          )}

          {tool === "reorder" && (
            <PageReorder file={file} order={reorderOrder} onChange={setReorderOrder} />
          )}

          {tool === "compress" && (
            <CompressOptions level={compressLevel} setLevel={setCompressLevel} busy={busy} />
          )}

          {tool === "watermark" && (
            <WatermarkOptions value={wm} onChange={setWm} busy={busy} />
          )}

          {tool === "crop" && <CropOptions value={crop} onChange={setCrop} busy={busy} />}

          {tool === "sign" && (
            <SignOptions file={file} value={sign} onChange={setSign} busy={busy} />
          )}

          {tool === "ocr" && (
            <>
              <p className="text-sm text-muted">
                Reads the text in your PDF. Selectable text is copied directly. Scans and photos are read page by page, which takes longer.
              </p>
              <label className="block text-xs font-bold uppercase text-muted">
                Language in the PDF
              </label>
              <div role="radiogroup" aria-label="Language in the PDF" className="grid grid-cols-3 gap-2">
                {OCR_LANGUAGES.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={ocrLang === o.id}
                    onClick={() => setOcrLang(o.id)}
                    disabled={busy}
                    className={`${segmentClasses(ocrLang === o.id, "sm")}`}
                  >
                    {o.title}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted">
                Choose the language of the pages. Not sure? Choose English + Filipino. Your PDF stays on your device.
              </p>
            </>
          )}
        </div>

        {(tool === "nup" || tool === "compress" || tool === "ocr") && nupWarning && !busy && (
          <p className="text-xs text-warning font-bold text-center"><TriangleAlert size={18} aria-hidden className="inline mr-1" />{nupWarning}</p>
        )}

        {nupRunning && nupProgress && <NupProgressBar progress={nupProgress} />}

        {errorMessage && !busy && (
          <div
            role="alert"
            className="rounded-md bg-danger-soft border border-danger-line text-danger-strong p-3 text-xs font-bold space-y-1"
          >
            <p className="flex gap-1.5"><OctagonAlert size={18} aria-hidden /> {errorMessage}</p>
            {errorHint && <p className="font-semibold text-danger-strong/80">{errorHint}</p>}
          </div>
        )}

        <p id="apply-help" aria-live="polite" className="text-sm font-bold text-muted">
          {!canApply && !busy
            ? tool === "merge"
              ? "To continue, choose at least 2 PDF files."
              : tool === "lock"
              ? "To continue, type the same password twice."
              : tool === "unlock"
              ? "To continue, type the PDF password."
              : tool === "reorder"
              ? "To continue, move at least one page."
              : "To continue, finish the settings above."
            : ""}
        </p>

        <div className="flex gap-2 pt-2">
          <Button
            variant="ghost"
            className="flex-1"
            onClick={nupRunning ? onStop : onClose}
            disabled={busy && !nupRunning}
          >
            {nupRunning ? "Stop" : "Cancel"}
          </Button>
          <Button
            className="flex-1"
            onClick={onApply}
            loading={busy}
            disabled={!canApply || busy}
            aria-describedby="apply-help"
          >
            {busy ? "Working…" : "Apply"}
          </Button>
        </div>
    </ModalShell>
  );
}

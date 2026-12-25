"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Check, Crop, Droplet, FileArchive, FileText, Files, Hash, Image as ImageIcon, Images, Info, Lock, LockOpen, PenLine, Printer, RotateCw, ScanText, Scissors, Trash2, Upload, X, type LucideIcon } from "lucide-react";
import InfoModal from "@/components/pdf/InfoModal";
import { useState, useEffect, useRef } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import { makePreviewUrl, renderPdfPagesToPngs } from "@/lib/pdfHelpers";
import { buildPhotosPdf } from "@/lib/photosToPdf";
import {
  DEFAULT_PHOTO_SETTINGS,
  type PhotoEdit,
  type PhotoSettings,
} from "@/lib/photoLayout";
import { lockPdf, MIN_LOCK_PASSWORD } from "@/lib/lockPdf";
import { unlockPdf } from "@/lib/unlockPdf";
import {
  addPageNumbers,
  isValidPageNumberStart,
  type PageNumberPosition,
  type PageNumberFormat,
  type PageNumberSize,
} from "@/lib/pageNumbers";
import { reorderPdf } from "@/lib/reorderPdf";
import { compressPdf, PdfToolCancelled, type CompressLevel } from "@/lib/compressPdf";
import {
  addWatermark,
  isValidWatermarkSettings,
  DEFAULT_WATERMARK,
  type WatermarkSettings,
} from "@/lib/watermarkPdf";
import {
  fitOrCropPdf,
  isValidCropSettings,
  parseCropMargins,
  DEFAULT_CROP,
  type CropSettings,
} from "@/lib/cropPdf";
import { PdfToolError } from "@/lib/pdfToolErrors";
import {
  signPdf,
  renderPagesToPngs,
  describePages,
  isValidSignSettings,
  DEFAULT_SIGN,
  type SignSettings,
} from "@/lib/signPdf";
import {
  buildNup,
  buildNupPreviews,
  makeDownloadUrl,
  toNupError,
  sizeWarning,
  formatBytes,
  type NupMode,
  DEFAULT_TALL_STRETCH,
  type NupProgress,
} from "@/lib/nupEngine";
import { PAPERS, buildHandouts, fitToPaper, type PaperSize } from "@/lib/printLayout";
import ResultModal from "@/components/ResultModal";
import OcrResultModal from "@/components/pdf/OcrResultModal";
import { extractPdfText, toOcrError, ocrSizeWarning, type OcrLang } from "@/lib/ocrEngine";
import FileDropZone from "@/components/pdf/FileDropZone";
import ToolOptionsModal from "@/components/pdf/ToolOptionsModal";
import DockieNote from "@/components/mascot/DockieNote";
import { useMascotPop } from "@/components/mascot/MascotToast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";

type ToolTab =
  | "merge"
  | "nup"
  | "photos"
  | "split"
  | "rotate"
  | "delete"
  | "info"
  | "lock"
  | "unlock"
  | "pagenumbers"
  | "reorder"
  | "compress"
  | "watermark"
  | "crop"
  | "ocr"
  | "sign";

const TOOLS: {
  id: ToolTab;
  icon: LucideIcon;
  title: string;
  desc: string;
  accept: string;
  multiple: boolean;
  dropTitle: string;
  dropSubtitle: string;
}[] = [
  {
    id: "merge",
    icon: Files,
    title: "Merge",
    desc: "Combine many PDFs into one",
    accept: ".pdf",
    multiple: true,
    dropTitle: "Drop your PDF files here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "nup",
    icon: Printer,
    title: "Print Saver",
    desc: "More pages per sheet, save ink",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "photos",
    icon: Images,
    title: "Photos → PDF",
    desc: "Turn images into one PDF",
    accept: "image/*",
    multiple: true,
    dropTitle: "Drop your photos here",
    dropSubtitle: "or tap to choose · PNG, JPG, WebP",
  },
  {
    id: "split",
    icon: Scissors,
    title: "Split",
    desc: "Extract specific pages",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "rotate",
    icon: RotateCw,
    title: "Rotate",
    desc: "Fix sideways pages",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "delete",
    icon: Trash2,
    title: "Delete Pages",
    desc: "Remove unwanted pages",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "info",
    icon: Info,
    title: "Info",
    desc: "View PDF details",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "lock",
    icon: Lock,
    title: "Lock PDF",
    desc: "Protect with a password",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "unlock",
    icon: LockOpen,
    title: "Unlock PDF",
    desc: "Remove a password",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "pagenumbers",
    icon: Hash,
    title: "Page Numbers",
    desc: "Add numbers to every page",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "reorder",
    icon: ArrowUpDown,
    title: "Reorder Pages",
    desc: "Change the page order",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "compress",
    icon: FileArchive,
    title: "Compress PDF",
    desc: "Make the file smaller",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "watermark",
    icon: Droplet,
    title: "Watermark",
    desc: "Put your text on every page",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "crop",
    icon: Crop,
    title: "Crop / Fit to A4",
    desc: "Trim margins or fit pages to A4",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "ocr",
    icon: ScanText,
    title: "Extract Text (OCR)",
    desc: "Read text from scanned PDFs",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
  {
    id: "sign",
    icon: PenLine,
    title: "Sign PDF",
    desc: "Add your signature to a page",
    accept: ".pdf",
    multiple: false,
    dropTitle: "Drop your PDF here",
    dropSubtitle: "or tap to choose · PDF only",
  },
];

/** Most preview pages drawn, so very large PDFs do not crash a phone. */
const PREVIEW_MAX = 100;

export default function PdfToolkit({
  onToolChange,
}: {
  onToolChange?: (tool: string) => void;
}) {
  const [tool, setTool] = useState<ToolTab>("merge");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const [optionsOpen, setOptionsOpen] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const { show: showPop } = useMascotPop();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [defaultName, setDefaultName] = useState("output");
  const [resultNote, setResultNote] = useState("");
  const prevUrlRef = useRef<string | null>(null);

  const [nupPerSheet, setNupPerSheet] = useState<number>(4);
  const [nupMode, setNupMode] = useState<NupMode>("keep");
  const [nupStretch, setNupStretch] = useState<number>(DEFAULT_TALL_STRETCH);
  const [paper, setPaper] = useState<PaperSize>("a4");
  const [handout, setHandout] = useState(false);
  const [nupProgress, setNupProgress] = useState<NupProgress | null>(null);
  const [errorTip, setErrorTip] = useState("");
  // Guards against a second run starting before React has re-rendered the disabled button.
  const runningRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [manualRange, setManualRange] = useState("");
  const [useManual, setUseManual] = useState(false);
  const [angle, setAngle] = useState(90);
  const [infoData, setInfoData] = useState<any>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [lockPassword, setLockPassword] = useState("");
  const [lockConfirm, setLockConfirm] = useState("");
  const [lockShow, setLockShow] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState("");
  const [unlockShow, setUnlockShow] = useState(false);
  const [pnPosition, setPnPosition] = useState<PageNumberPosition>("bottom-center");
  const [pnStart, setPnStart] = useState("1");
  const [pnFormat, setPnFormat] = useState<PageNumberFormat>("plain");
  const [pnSize, setPnSize] = useState<PageNumberSize>("medium");
  const [reorderOrder, setReorderOrder] = useState<number[]>([]);
  const [compressLevel, setCompressLevel] = useState<CompressLevel>("medium");
  const [wm, setWm] = useState<WatermarkSettings>(DEFAULT_WATERMARK);
  const [crop, setCrop] = useState<CropSettings>(DEFAULT_CROP);
  const [ocrLang, setOcrLang] = useState<OcrLang>("eng");
  const [ocrText, setOcrText] = useState("");
  const [ocrStats, setOcrStats] = useState({ pages: 0, words: 0 });
  const [sign, setSign] = useState<SignSettings>(DEFAULT_SIGN);
  const [photo, setPhoto] = useState<PhotoSettings>(DEFAULT_PHOTO_SETTINGS);
  const [photoEdits, setPhotoEdits] = useState<Map<File, PhotoEdit>>(new Map());

  useEffect(() => {
    onToolChange?.(tool);
  }, [tool, onToolChange]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, []);

  const activeTool = TOOLS.find((t) => t.id === tool)!;
  const step = resultOpen ? 3 : optionsOpen || files.length > 0 ? 2 : 1;

  function resetLockFields() {
    setLockPassword("");
    setLockConfirm("");
    setLockShow(false);
  }

  function resetUnlockFields() {
    setUnlockPassword("");
    setUnlockShow(false);
  }

  function clearPreview() {
    if (prevUrlRef.current) {
      URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = null;
    }
    setPreviewUrl(null);
    setPreviewImages([]);
  }

  function pickTool(next: ToolTab) {
    setTool(next);
    setStatus("");
    setError("");
    setErrorTip("");
    clearPreview();
    setSelectedPages([]);
    setManualRange("");
    setUseManual(false);
    resetLockFields();
    resetUnlockFields();

    const nextTool = TOOLS.find((t) => t.id === next)!;
    const compatible = files.filter((f) => {
      const ext = f.name.split(".").pop()?.toLowerCase() || "";
      if (nextTool.accept === "image/*") {
        return ["png", "jpg", "jpeg", "webp"].includes(ext);
      }
      return ext === "pdf";
    });
    if (compatible.length !== files.length) {
      setFiles(compatible);
      setStatus(
        `Removed ${files.length - compatible.length} file(s) this tool can't use.`
      );
    }

    if (compatible.length > 0) {
      setOptionsOpen(true);
    } else {
      setOptionsOpen(false);
      // Tapping a tool before adding a file used to do nothing at all; tell the user what to do.
      setStatus(
        `Choose ${nextTool.accept === "image/*" ? "your photos" : nextTool.multiple ? "your PDF files" : "a PDF"} above first, then tap ${nextTool.title} again.`
      );
    }
  }

  function isCompatible(f: File, t: (typeof TOOLS)[number]) {
    const ext = f.name.split(".").pop()?.toLowerCase() || "";
    if (t.accept === "image/*") return ["png", "jpg", "jpeg", "webp"].includes(ext);
    return ext === "pdf";
  }

  function extOf(f: File) {
    return f.name.split(".").pop()?.toLowerCase() || "";
  }
  function isPhotoFile(f: File) {
    return ["png", "jpg", "jpeg", "webp"].includes(extOf(f));
  }

  /** Called by the drop zone for both single-file and multi-file tools. */
  function handleFiles(incoming: File[]) {
    setError("");
    setErrorTip("");
    clearPreview();
    setSelectedPages([]);
    setManualRange("");
    setUseManual(false);

    // Photos can be added from the main upload box at any time.
    const photos = incoming.filter(isPhotoFile);
    const pdfs = incoming.filter((f) => extOf(f) === "pdf");
    if (photos.length > 0 && pdfs.length > 0) {
      setStatus("Choose PDFs or photos, not both at once.");
      return;
    }
    if (photos.length > 0 && tool !== "photos") {
      if (photos.every((f) => f.size === 0)) {
        setStatus("That file is empty (0 bytes). Choose another file.");
        return;
      }
      setTool("photos");
      resetLockFields();
      resetUnlockFields();
      setFiles(photos);
      setStatus("You chose photos, so Photos → PDF is selected.");
      setOptionsOpen(true);
      return;
    }
    if (pdfs.length > 0 && tool === "photos") {
      setStatus(
        "Those are PDFs. Photos → PDF takes photos only. Choose a PDF tool below."
      );
      return;
    }

    const good = incoming.filter((f) => isCompatible(f, activeTool));
    const rejected = incoming.length - good.length;

    if (good.length > 0 && good.every((f) => f.size === 0)) {
      setStatus("That file is empty (0 bytes). Choose another file.");
      return;
    }

    if (good.length === 0) {
      setStatus(
        activeTool.accept === "image/*"
          ? "That isn't a photo. Choose a PNG, JPG, or WebP image."
          : "That isn't a PDF. Choose a .pdf file."
      );
      return;
    }

    if (activeTool.multiple) {
      // Add to the list (skip exact duplicates) so files can be picked in several rounds.
      setFiles((prev) => {
        const key = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;
        const seen = new Set(prev.map(key));
        return [...prev, ...good.filter((f) => !seen.has(key(f)))];
      });
    } else {
      setFiles([good[0]]);
    }
    setStatus(
      rejected > 0
        ? `Skipped ${rejected} file(s) this tool can't use.`
        : !activeTool.multiple && good.length > 1
        ? "This tool takes one PDF, so only the first was added."
        : ""
    );
  }

  function removeFile(idx: number) {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length === 0) setOptionsOpen(false);
      return next;
    });
    clearPreview();
  }

  /** Adds more photos while the Photos options window is open (no need to start again). */
  function addPhotos(incoming: File[]) {
    const key = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;
    const seen = new Set(files.map(key));
    const fresh: File[] = [];
    let duplicates = 0;
    let notPhotos = 0;
    for (const f of incoming) {
      if (!isPhotoFile(f) || f.size === 0) {
        notPhotos++;
        continue;
      }
      if (seen.has(key(f))) {
        duplicates++;
        continue;
      }
      seen.add(key(f));
      fresh.push(f);
    }
    if (fresh.length > 0) {
      setFiles((prev) => [...prev, ...fresh]);
      clearPreview();
    }
    return { added: fresh.length, duplicates, notPhotos };
  }

  /** Puts the photo at position `from` on page `to` (both are 0-based). */
  function moveFileTo(from: number, to: number) {
    setFiles((prev) => {
      if (from === to || from < 0 || to < 0 || from >= prev.length || to >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  function moveFile(idx: number, dir: -1 | 1) {
    setFiles((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  function parsePages(input: string, total: number): number[] {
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

  /** Builds the little page previews. A preview failure must never throw away a finished PDF. */
  async function buildPreviews(bytes: Uint8Array) {
    try {
      const pngs = await renderPdfPagesToPngs(
        bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength
        ) as ArrayBuffer,
        1.0,
        PREVIEW_MAX
      );
      setPreviewImages(pngs);
    } catch {
      setPreviewImages([]);
    }
  }

  const lockReady =
    lockPassword.length >= MIN_LOCK_PASSWORD && lockPassword === lockConfirm;

  const canApply =
    !busy &&
    files.length > 0 &&
    (tool !== "merge" || files.length >= 2) &&
    (tool !== "lock" || lockReady) &&
    (tool !== "unlock" || unlockPassword.length > 0) &&
    (tool !== "pagenumbers" || isValidPageNumberStart(pnStart)) &&
    (tool !== "reorder" || reorderOrder.some((p, i) => p !== i + 1)) &&
    (tool !== "watermark" || isValidWatermarkSettings(wm)) &&
    (tool !== "crop" || isValidCropSettings(crop)) &&
    (tool !== "sign" || isValidSignSettings(sign));

  async function applyTool() {
    if (!canApply || runningRef.current) return;
    runningRef.current = true;
    setBusy(true);
    setError("");
    setErrorTip("");
    setStatus("Working…");
    setNupProgress(null);
    clearPreview();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const first = files[0];
      // Print Saver reads the file itself (once); everything else reads it up front as before.
      const buffer =
        tool === "nup" || tool === "ocr" || tool === "photos"
          ? new ArrayBuffer(0)
          : await first.arrayBuffer();

      if (tool === "merge") {
        const merged = await PDFDocument.create();
        for (const f of files) {
          const doc = await PDFDocument.load(await f.arrayBuffer());
          const pages = await merged.copyPages(doc, doc.getPageIndices());
          pages.forEach((p) => merged.addPage(p));
        }
        const bytes = await merged.save();
        const url = makePreviewUrl(bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("merged");
        await buildPreviews(bytes);
        setResultNote(`Merged ${files.length} file(s).`);
      } else if (tool === "nup" && handout) {
        const made = await buildHandouts(first, paper, controller.signal);
        const url = makeDownloadUrl(made.bytes);
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("handouts");
        const preview = await buildNupPreviews(made.bytes, PREVIEW_MAX);
        setPreviewImages(preview.images);
        setResultNote(
          `Put ${made.pageCount} page(s) on ${made.sheetCount} ${PAPERS[paper].label} sheet(s) with lines for notes.`
        );
      } else if (tool === "nup") {
        const result = await buildNup(first, {
          perSheet: nupPerSheet,
          mode: nupMode,
          maxStretch: nupStretch,
          signal: controller.signal,
          onProgress: setNupProgress,
        });
        const bytes = await fitToPaper(result.bytes, paper);
        const url = makeDownloadUrl(bytes);
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName(`print-saver-${nupPerSheet}up`);

        setNupProgress({
          stage: "preview",
          label: "Creating PDF preview…",
          detail: "Drawing the first sheets of your finished PDF",
          overall: null,
        });
        const preview = await buildNupPreviews(bytes, PREVIEW_MAX);
        setPreviewImages(preview.images);

        const stretchNote =
          nupMode === "fill"
            ? result.stretchedPages > 0
              ? ` ${result.stretchedPages} page(s) were stretched taller to use spare height.`
              : " No page had spare height to fill, so none needed stretching."
            : "";
        setResultNote(
          `Put ${result.pageCount} page(s) on ${result.sheetCount} sheet(s).${stretchNote} ${paper === "a4" ? result.verified : `Paper: ${PAPERS[paper].label}.`}` +
            (preview.failed
              ? " The preview couldn't be drawn, but your PDF is ready to download."
              : "")
        );
      } else if (tool === "photos") {
        const built = await buildPhotosPdf(files, photo, photoEdits, (done, total) =>
          setStatus(
            done < total ? `Making page ${done + 1} of ${total}…` : "Finishing your PDF…"
          )
        );
        const url = makePreviewUrl(built.bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("photos");
        await buildPreviews(built.bytes);
        setResultNote(
          `${built.pages} photo(s) → 1 PDF. Photos: ${formatBytes(built.inputBytes)} → PDF: ${formatBytes(built.bytes.byteLength)}.`
        );
      } else if (tool === "split") {
        const src = await PDFDocument.load(buffer);
        const total = src.getPageCount();
        const idxs = useManual
          ? parsePages(manualRange, total)
          : selectedPages.map((n) => n - 1).filter((i) => i >= 0 && i < total);
        if (idxs.length === 0) {
          setStatus("Choose at least 1 page to keep.");
          setBusy(false);
          return;
        }
        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, idxs);
        copied.forEach((p) => out.addPage(p));
        const bytes = await out.save();
        const url = makePreviewUrl(bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("extracted");
        await buildPreviews(bytes);
        setResultNote(`Extracted ${idxs.length} page(s).`);
      } else if (tool === "rotate") {
        const doc = await PDFDocument.load(buffer);
        doc.getPages().forEach((p) => {
          const cur = p.getRotation().angle;
          p.setRotation(degrees((cur + angle) % 360));
        });
        const bytes = await doc.save();
        const url = makePreviewUrl(bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("rotated");
        await buildPreviews(bytes);
        setResultNote(`Rotated ${angle}°.`);
      } else if (tool === "delete") {
        const src = await PDFDocument.load(buffer);
        const total = src.getPageCount();
        const toDelete = useManual
          ? parsePages(manualRange, total)
          : selectedPages.map((n) => n - 1).filter((i) => i >= 0 && i < total);
        if (toDelete.length === 0) {
          setStatus("Choose at least 1 page to delete.");
          setBusy(false);
          return;
        }
        const toDeleteSet = new Set(toDelete);
        const keep = src.getPageIndices().filter((i) => !toDeleteSet.has(i));
        if (keep.length === 0) {
          setStatus("You can't delete all pages.");
          setBusy(false);
          return;
        }
        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, keep);
        copied.forEach((p) => out.addPage(p));
        const bytes = await out.save();
        const url = makePreviewUrl(bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("deleted-pages");
        await buildPreviews(bytes);
        setResultNote(
          `Deleted ${toDelete.length} page(s). Kept ${keep.length}.`
        );
      } else if (tool === "lock") {
        if (lockPassword.length < MIN_LOCK_PASSWORD) {
          setStatus(`Password must be at least ${MIN_LOCK_PASSWORD} characters.`);
          setBusy(false);
          return;
        }
        if (lockPassword !== lockConfirm) {
          setStatus("The two passwords don't match.");
          setBusy(false);
          return;
        }
        const original = new Uint8Array(buffer);
        const locked = await lockPdf(original, lockPassword);
        const url = makePreviewUrl(locked.bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("locked");
        // A locked PDF can't be drawn without its password, so preview the same pages unlocked.
        await buildPreviews(original);
        setResultNote(
          `Locked ${locked.pageCount} page(s) with your password. You'll need it every time you open this PDF.`
        );
        resetLockFields();
      } else if (tool === "unlock") {
        const unlocked = await unlockPdf(new Uint8Array(buffer), unlockPassword);
        const url = makePreviewUrl(unlocked.bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("unlocked");
        await buildPreviews(unlocked.bytes);
        setResultNote(
          `Unlocked ${unlocked.pageCount} page(s). This copy opens without a password.`
        );
        resetUnlockFields();
      } else if (tool === "pagenumbers") {
        const numbered = await addPageNumbers(new Uint8Array(buffer), {
          position: pnPosition,
          start: Number(pnStart),
          format: pnFormat,
          size: pnSize,
        });
        const url = makePreviewUrl(numbered.bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("numbered");
        await buildPreviews(numbered.bytes);
        setResultNote(
          `Added page numbers to ${numbered.pageCount} page(s), starting at ${Number(pnStart)}.`
        );
      } else if (tool === "reorder") {
        const reordered = await reorderPdf(new Uint8Array(buffer), reorderOrder);
        const url = makePreviewUrl(reordered.bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("reordered");
        await buildPreviews(reordered.bytes);
        setResultNote(
          `Put ${reordered.pageCount} page(s) in your new order.`
        );
      } else if (tool === "compress") {
        const result = await compressPdf(new Uint8Array(buffer), {
          level: compressLevel,
          signal: controller.signal,
          onProgress: setNupProgress,
        });
        const url = makePreviewUrl(result.bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("compressed");
        setNupProgress({
          stage: "preview",
          label: "Creating PDF preview…",
          detail: "Drawing the first pages of your finished PDF",
          overall: null,
        });
        await buildPreviews(result.bytes);
        if (result.keptOriginal) {
          setResultNote(
            `This PDF couldn't be made smaller (${formatBytes(result.originalSize)}), so your original is kept.` +
              (compressLevel !== "high" ? " Try a higher compression level." : "")
          );
        } else {
          const saved = Math.min(99, Math.max(1, Math.round((1 - result.newSize / result.originalSize) * 100)));
          setResultNote(
            `${formatBytes(result.originalSize)} → ${formatBytes(result.newSize)} (${saved}% smaller). Text is now part of the page picture.`
          );
        }
      } else if (tool === "watermark") {
        const marked = await addWatermark(new Uint8Array(buffer), wm);
        const url = makePreviewUrl(marked.bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("watermarked");
        await buildPreviews(marked.bytes);
        setResultNote(
          `Added the watermark “${wm.text.trim()}” to ${marked.pageCount} page(s).`
        );
      } else if (tool === "crop") {
        const result = await fitOrCropPdf(new Uint8Array(buffer), crop);
        const url = makePreviewUrl(result.bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        if (crop.mode === "a4") {
          setDefaultName("fit-a4");
          await buildPreviews(result.bytes);
          setResultNote(`Fitted ${result.pageCount} page(s) onto A4.`);
        } else {
          const m = parseCropMargins(crop)!;
          setDefaultName("cropped");
          await buildPreviews(result.bytes);
          setResultNote(
            `Cropped ${result.pageCount} page(s): top ${m.top}%, bottom ${m.bottom}%, left ${m.left}%, right ${m.right}%.`
          );
        }
      } else if (tool === "ocr") {
        // Extract Text reads the file itself. Its progress uses the same bar as Print Saver.
        const result = await extractPdfText(first, {
          lang: ocrLang,
          signal: controller.signal,
          onProgress: setNupProgress,
        });
        setOcrText(result.text);
        setOcrStats({ pages: result.pageCount, words: result.wordCount });
        setDefaultName(`${first.name.replace(/\.pdf$/i, "") || "document"}-text`);
        setResultNote(result.summary);
      } else if (tool === "sign") {
        const signed = await signPdf(new Uint8Array(buffer), sign);
        const url = makePreviewUrl(signed.bytes, "application/pdf");
        prevUrlRef.current = url;
        setPreviewUrl(url);
        setDefaultName("signed");
        // Show the first pages as usual. If the signature is on a later page, show the signed pages instead.
        const earlyOnly = signed.signedPages.every((p) => p < 3);
        if (earlyOnly) {
          await buildPreviews(signed.bytes);
        } else {
          try {
            setPreviewImages(await renderPagesToPngs(signed.bytes, signed.signedPages.slice(0, 3), 1.0));
          } catch {
            setPreviewImages([]);
          }
        }
        setResultNote(
          `Added your signature to ${describePages(signed.signedPages)}.` +
            (earlyOnly ? "" : " The preview shows the pages you signed.")
        );
      } else if (tool === "info") {
        const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
        const pages = doc.getPages();
        setInfoData({
          fileName: first.name,
          sizeKB: (first.size / 1024).toFixed(1),
          pageCount: pages.length,
          firstPage: `${Math.round(pages[0]?.getWidth() || 0)} × ${Math.round(
            pages[0]?.getHeight() || 0
          )} pt`,
          title: doc.getTitle() || "(none)",
          author: doc.getAuthor() || "(none)",
          creator: doc.getCreator() || "(none)",
          producer: doc.getProducer() || "(none)",
        });
        setStatus("");
        setBusy(false);
        setOptionsOpen(false);
        setInfoOpen(true);
        return;
      }

      setStatus("");
      setOptionsOpen(false);
      setResultOpen(true);
    } catch (e: any) {
      console.error(e);
      clearPreview();
      if (tool === "nup" || tool === "ocr") {
        const ne = tool === "ocr" ? toOcrError(e) : toNupError(e);
        if (ne.code === "cancelled") {
          setStatus("Stopped. Your settings are kept. Tap Apply to start again.");
        } else {
          setStatus("");
          setError(ne.message);
          setErrorTip(ne.hint);
        }
      } else if (e instanceof PdfToolCancelled) {
        setStatus("Stopped. Your settings are kept. Tap Apply to start again.");
      } else {
        setStatus("");
        setError(
          e instanceof Error && e.message
            ? e.message
            : "Something went wrong with your file."
        );
        setErrorTip(e instanceof PdfToolError ? e.hint : "");
      }
    } finally {
      // Runs on success, failure and cancel, so the UI can never stay stuck in its loading state.
      runningRef.current = false;
      abortRef.current = null;
      setNupProgress(null);
      setBusy(false);
    }
  }

  /** Close the options window. If Print Saver is mid-job, stop that job first. */
  function closeOptions() {
    if (busy) abortRef.current?.abort();
    setOptionsOpen(false);
  }

  useEffect(() => {
    if (infoOpen) {
      showPop({ variant: "success", title: "PDF info is ready" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [infoOpen]);

  function closeResult() {
    setResultOpen(false);
    clearPreview();
    setOcrText("");
  }

  /** After a download: clears the uploaded files and settings tied to them, ready for a new job. */
  function startFresh() {
    setResultOpen(false);
    setOptionsOpen(false);
    clearPreview();
    setOcrText("");
    setResultNote("");
    setFiles([]);
    setPhotoEdits(new Map());
    setSelectedPages([]);
    setManualRange("");
    setUseManual(false);
    setReorderOrder([]);
    setSign(DEFAULT_SIGN);
    resetLockFields();
    resetUnlockFields();
    setError("");
    setErrorTip("");
    setStatus("Cleared. Choose your next file above.");
  }

  return (
    <section className="space-y-5 pb-28">
      <ol
        data-tour="pdf-stepper"
        className="flex items-center justify-center gap-2 text-xs font-extrabold"
      >
        {["Choose file", "Choose tool", "Download"].map((label, i) => {
          const n = i + 1;
          const active = step === n;
          const done = step > n;
          return (
            <li key={label} className="flex items-center gap-2">
              <Badge
                tone={active ? "solid" : done ? "success" : "idle"}
                className="gap-2 py-1.5 font-extrabold transition"
              >
                <span>{done ? <Check size={18} aria-label="Done" /> : n}</span>
                <span className="hidden sm:inline">{label}</span>
              </Badge>
              {n < 3 && <span className="text-charcoal/30">›</span>}
            </li>
          );
        })}
      </ol>

      <div data-tour="pdf-dropzone">
      <FileDropZone
        file={files[0] || null}
        onFile={(f) => handleFiles(f ? [f] : [])}
        onFiles={handleFiles}
        accept={
          activeTool.accept === "image/*"
            ? "image/*"
            : "application/pdf,.pdf,image/*"
        }
        multiple={activeTool.multiple || files.length === 0}
        selectedCount={files.length}
        icon={files.length === 0 && activeTool.accept !== "image/*" ? <Upload /> : <activeTool.icon />}
        title={
          files.length === 0 && activeTool.accept !== "image/*"
            ? "Drop your PDFs or photos here"
            : activeTool.dropTitle
        }
        subtitle={
          files.length === 0 && activeTool.accept !== "image/*"
            ? "or tap to choose · PDF files, or photos to make a PDF"
            : activeTool.dropSubtitle
        }
      />
      </div>

      {files.length > 0 && (
        <Card className="space-y-2">
          {files.map((f, i) => (
            <Card
              key={f.name + i}
              tone="soft"
              radius="md"
              padding="sm"
              flat
              className="flex items-center gap-2"
            >
              {isPhotoFile(f) ? <ImageIcon size={18} aria-hidden /> : <FileText size={18} aria-hidden />}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate">{f.name}</p>
                <p className="text-xs text-muted">
                  {(f.size / 1024).toFixed(1)} KB
                </p>
              </div>
              {files.length > 1 && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Move up"
                    onClick={() => moveFile(i, -1)}
                    disabled={i === 0}
                  >
                    <ArrowUp size={18} aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Move down"
                    onClick={() => moveFile(i, 1)}
                    disabled={i === files.length - 1}
                  >
                    <ArrowDown size={18} aria-hidden />
                  </Button>
                </>
              )}
              <Button
                variant="danger"
                size="sm"
                aria-label="Remove file"
                onClick={() => removeFile(i)}
              >
                <X size={18} aria-hidden />
              </Button>
            </Card>
          ))}
        </Card>
      )}

      <div>
        <p className="text-sm font-bold uppercase tracking-wide text-muted mb-3">
          Choose a tool
        </p>
        <div
          data-tour="options"
          role="radiogroup"
          aria-label="Choose a PDF tool"
          className="grid grid-cols-2 gap-3"
        >
          {TOOLS.map((t) => {
            const active = tool === t.id && (optionsOpen || resultOpen);
            return (
              <Card
                as="button"
                key={t.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => pickTool(t.id)}
                interactive
                selected={active}
                shadow="sm"
                className="min-h-[120px]"
              >
                <t.icon size={20} aria-hidden className="mb-2" />
                <p className="font-extrabold text-sm">{t.title}</p>
                <p className="text-xs text-muted mt-1">{t.desc}</p>
              </Card>
            );
          })}
        </div>
      </div>

      {status && (
        <p
          className="text-sm font-bold text-center text-muted"
          role="status"
        >
          {status}
        </p>
      )}


      {error && (
        <DockieNote
          mood="sad"
          tone="error"
          title="That didn't work"
          tip={
            errorTip ||
            "Check that the file isn't password-protected or damaged, then try again."
          }
          detail={error}
        >
          The PDF task did not finish.
        </DockieNote>
      )}

      <ToolOptionsModal
        open={optionsOpen}
        tool={tool}
        toolTitle={activeTool.title}
        toolIcon={<activeTool.icon size={20} aria-hidden />}
        file={files[0] || null}
        onClose={closeOptions}
        onApply={applyTool}
        busy={busy}
        nupPerSheet={nupPerSheet}
        setNupPerSheet={setNupPerSheet}
        nupMode={nupMode}
        setNupMode={setNupMode}
        nupStretch={nupStretch}
        setNupStretch={setNupStretch}
        paper={paper}
        setPaper={setPaper}
        handout={handout}
        setHandout={setHandout}
        nupProgress={nupProgress}
        nupWarning={
          tool === "nup" || tool === "compress"
            ? sizeWarning(files[0] || null)
            : tool === "ocr"
            ? ocrSizeWarning(files[0] || null)
            : ""
        }
        errorMessage={
          tool === "nup" || tool === "unlock" || tool === "pagenumbers" || tool === "reorder" || tool === "compress" || tool === "watermark" || tool === "crop" || tool === "ocr" || tool === "sign"
            ? error
            : ""
        }
        errorHint={
          tool === "nup" || tool === "unlock" || tool === "pagenumbers" || tool === "reorder" || tool === "compress" || tool === "watermark" || tool === "crop" || tool === "ocr" || tool === "sign"
            ? errorTip
            : ""
        }
        onStop={() => abortRef.current?.abort()}
        selectedPages={selectedPages}
        setSelectedPages={setSelectedPages}
        manualRange={manualRange}
        setManualRange={setManualRange}
        useManual={useManual}
        setUseManual={setUseManual}
        angle={angle}
        setAngle={setAngle}
        canApply={canApply}
        lockPassword={lockPassword}
        setLockPassword={setLockPassword}
        lockConfirm={lockConfirm}
        setLockConfirm={setLockConfirm}
        lockShow={lockShow}
        setLockShow={setLockShow}
        unlockPassword={unlockPassword}
        setUnlockPassword={setUnlockPassword}
        unlockShow={unlockShow}
        setUnlockShow={setUnlockShow}
        pnPosition={pnPosition}
        setPnPosition={setPnPosition}
        pnStart={pnStart}
        setPnStart={setPnStart}
        pnFormat={pnFormat}
        setPnFormat={setPnFormat}
        pnSize={pnSize}
        setPnSize={setPnSize}
        reorderOrder={reorderOrder}
        setReorderOrder={setReorderOrder}
        compressLevel={compressLevel}
        setCompressLevel={setCompressLevel}
        wm={wm}
        setWm={setWm}
        crop={crop}
        setCrop={setCrop}
        ocrLang={ocrLang}
        setOcrLang={setOcrLang}
        sign={sign}
        setSign={setSign}
        photoFiles={files}
        photo={photo}
        setPhoto={setPhoto}
        photoEdits={photoEdits}
        setPhotoEdits={setPhotoEdits}
        onMovePhoto={moveFile}
        onRemovePhoto={removeFile}
        onAddPhotos={addPhotos}
        onMovePhotoTo={moveFileTo}
        statusText={status}
      />

            <ResultModal
        open={resultOpen && tool !== "ocr"}
        onClose={closeResult}
        fileUrl={previewUrl}
        defaultName={defaultName}
        extension=".pdf"
        previewImages={previewImages}
        note={resultNote}
        busy={busy}
        onStartFresh={startFresh}
      />

      <OcrResultModal
        open={resultOpen && tool === "ocr"}
        onClose={closeResult}
        text={ocrText}
        defaultName={defaultName}
        note={resultNote}
        wordCount={ocrStats.words}
        pageCount={ocrStats.pages}
        onStartFresh={startFresh}
      />

      <InfoModal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        info={infoData}
      />
    </section>
  );
}

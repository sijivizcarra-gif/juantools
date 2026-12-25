"use client";

import { Check, Copy, Download, TriangleAlert } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import Mascot from "@/components/Mascot";
import { downloadBlob } from "@/lib/pdfHelpers";
import AfterDownload from "@/components/pdf/AfterDownload";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ModalShell, { ModalCloseButton } from "@/components/ui/ModalShell";

type OcrResultModalProps = {
  open: boolean;
  onClose: () => void;
  text: string;
  defaultName: string;
  note?: string;
  wordCount: number;
  pageCount: number;
  /** If given, after Download the window asks "anything else?" and can clear the uploaded files. */
  onStartFresh?: () => void;
};

/** Same look as ResultModal, but for text: shows what was read, with Copy and Download .txt. */
export default function OcrResultModal({
  open,
  onClose,
  text,
  defaultName,
  note,
  wordCount,
  pageCount,
  onStartFresh,
}: OcrResultModalProps) {
  const [customName, setCustomName] = useState(defaultName);
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (!open) setDownloaded(false);
  }, [open]);
  const [copyState, setCopyState] = useState<"idle" | "done" | "failed">("idle");
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setCustomName(defaultName);
  }, [defaultName]);

  useEffect(() => {
    setCopyState("idle");
  }, [text, open]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const safeName =
    customName.replace(/[\\/:*?"<>|]/g, "").trim() || defaultName;

  function flashCopy(state: "done" | "failed") {
    setCopyState(state);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopyState("idle"), 2500);
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      flashCopy("done");
      return;
    } catch {
      /* fall through to the older way */
    }
    try {
      const el = areaRef.current;
      if (el) {
        el.focus();
        el.select();
        const ok = document.execCommand("copy");
        el.setSelectionRange(0, 0);
        if (ok) {
          flashCopy("done");
          return;
        }
      }
    } catch {
      /* ignore */
    }
    flashCopy("failed");
  }

  function downloadText() {
    downloadBlob(
      new TextEncoder().encode(text),
      `${safeName}.txt`,
      "text/plain;charset=utf-8"
    );
    setDownloaded(true);
  }

  return (
    <ModalShell
      onOverlayClick={onClose}
      ariaLabel="Your text is ready"
      className="relative p-5 sm:p-6 space-y-4 dockie-pop-in"
    >
        <ModalCloseButton onClick={onClose} className="absolute right-3 top-3 z-10" />

        <div className="flex flex-col items-center text-center gap-1">
          <div className="h-24 w-24 dockie-hop" aria-hidden="true">
            <Mascot mood="celebrate" pose="cheer" />
          </div>
          <h3 className="font-extrabold text-lg">Your text is ready</h3>
          <p className="text-xs text-muted">
            Check the text, then copy it or download it.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase text-muted">
            Text ({pageCount} page{pageCount === 1 ? "" : "s"} ·{" "}
            {wordCount.toLocaleString()} word{wordCount === 1 ? "" : "s"})
          </p>
          <textarea
            ref={areaRef}
            readOnly
            value={text}
            aria-label="Extracted text"
            className="field w-full h-56 resize-y leading-relaxed"
          />
        </div>

        {note && <p className="text-xs text-muted text-center">{note}</p>}

        <Card flat className="space-y-2">
          <label htmlFor="result-file-name" className="text-xs font-bold uppercase text-muted">
            File name
          </label>
          <div className="flex items-center gap-2">
            <input
              id="result-file-name"
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="field flex-1 min-w-0 bg-cream"
              placeholder={defaultName}
            />
            <span className="font-bold text-sm text-muted">.txt</span>
          </div>
        </Card>

        <div className="flex gap-2">
          <Button variant="ghost" size="lg" className="flex-1" onClick={copyText}>
            {copyState === "done" ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
            {copyState === "done" ? "Copied" : "Copy"}
          </Button>
          <Button size="lg" className="flex-1" onClick={downloadText}>
            <Download size={18} aria-hidden /> Download .txt
          </Button>
        </div>

        {copyState === "failed" && (
          <p role="alert" className="text-xs text-warning font-bold text-center">
            <TriangleAlert size={18} aria-hidden className="inline mr-1" />
            Copy failed. Press and hold the text above to select and copy it.
          </p>
        )}

        {downloaded && onStartFresh && (
          <AfterDownload onStartFresh={onStartFresh} onKeep={onClose} />
        )}

        <Button variant="ghost" size="sm" fullWidth onClick={onClose}>
          Close
        </Button>
    </ModalShell>
  );
}

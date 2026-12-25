"use client";

import { Download } from "lucide-react";
import { useState, useEffect } from "react";
import Mascot from "./Mascot";
import AfterDownload from "@/components/pdf/AfterDownload";
import ModalShell, { ModalCloseButton } from "@/components/ui/ModalShell";
import Button from "@/components/ui/Button";

type ResultModalProps = {
  open: boolean;
  onClose: () => void;
  fileUrl: string | null;
  defaultName: string;
  extension: string;
  previewImages?: string[];
  note?: string;
  busy?: boolean;
  progress?: string;
  /** If given, after Download the window asks "anything else?" and can clear the uploaded files. */
  onStartFresh?: () => void;
};

export default function ResultModal({
  open,
  onClose,
  fileUrl,
  defaultName,
  extension,
  previewImages = [],
  note,
  busy,
  progress,
  onStartFresh,
}: ResultModalProps) {
  const [customName, setCustomName] = useState(defaultName);
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (!open) setDownloaded(false);
  }, [open]);

  useEffect(() => {
    setCustomName(defaultName);
  }, [defaultName]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const safeName = customName.trim() || defaultName;

  return (
    <ModalShell
      onOverlayClick={onClose}
      ariaLabel={busy ? "Working" : "Your file is ready"}
      className="relative p-5 sm:p-6 space-y-4 dockie-pop-in"
    >
        <ModalCloseButton onClick={onClose} className="absolute right-3 top-3 z-10" />

        <div className="flex flex-col items-center text-center gap-1">
          <div className={`h-24 w-24 ${busy ? "dockie-idle" : "dockie-hop"}`} aria-hidden="true">
            <Mascot mood={busy ? "focused" : "celebrate"} pose={busy ? "rest" : "cheer"} decorative />
          </div>
          <h3 className="font-extrabold text-lg">
            {busy ? "Working…" : "Your file is ready"}
          </h3>
          {!busy && (
            <p className="text-xs text-muted">
              Rename the file if you like, then download it.
            </p>
          )}
        </div>

        {busy && (
          <div className="space-y-3 text-center py-6">
            <p className="text-sm font-bold">{progress || "Please wait…"}</p>
            <div className="h-2.5 rounded-pill bg-white overflow-hidden">
              <div className="h-full w-full rounded-pill bg-sky-strong progress-stripes" />
            </div>
          </div>
        )}

        {!busy && fileUrl && (
          <>
            {previewImages.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-muted">
                  Preview ({previewImages.length >= 100 ? "first " : ""}{previewImages.length} page
                  {previewImages.length > 1 ? "s" : ""})
                </p>
                <div className="space-y-2 max-h-96 overflow-y-auto rounded-md">
                  {previewImages.map((src, i) => (
                    <img
                      key={i}
                      loading="lazy"
                      src={src}
                      alt={`Preview ${i + 1}`}
                      className="w-full rounded-md border-2 border-line bg-white"
                    />
                  ))}
                </div>
              </div>
            )}

            {note && (
              <p className="text-xs text-muted text-center">{note}</p>
            )}

            <div className="bg-white p-4 rounded-lg space-y-2">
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
                <span className="font-bold text-sm text-muted">
                  {extension}
                </span>
              </div>
            </div>

            <Button
              href={fileUrl}
              download={`${safeName}${extension}`}
              onClick={() => setDownloaded(true)}
              size="lg"
              fullWidth
            >
              <Download size={18} aria-hidden /> Download {safeName}
              {extension}
            </Button>

            {downloaded && onStartFresh && (
              <AfterDownload onStartFresh={onStartFresh} onKeep={onClose} />
            )}

            <Button variant="ghost" size="sm" fullWidth onClick={onClose}>
              Close
            </Button>
          </>
        )}
    </ModalShell>
  );
}


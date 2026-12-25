// components/pdf/InfoModal.tsx
"use client";

import { Info } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ModalShell, { ModalCloseButton } from "@/components/ui/ModalShell";

type InfoModalProps = {
  open: boolean;
  onClose: () => void;
  info: {
    fileName: string;
    sizeKB: string;
    pageCount: number;
    firstPage: string;
    title: string;
    author: string;
    creator: string;
    producer: string;
  } | null;
};

export default function InfoModal({ open, onClose, info }: InfoModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || !info) return null;

  return createPortal(
    <ModalShell
      variant="sheet"
      size="lg"
      zClass="z-[9999]"
      onOverlayClick={onClose}
      className="p-5 sm:p-6 space-y-4"
    >
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-lg flex items-center gap-2">
            <Info size={20} aria-hidden />
            <span>PDF info</span>
          </h3>
          <ModalCloseButton onClick={onClose} />
        </div>

        <Card padding="lg" flat className="text-sm space-y-2">
          <p>
            <strong>File:</strong> {info.fileName}
          </p>
          <p>
            <strong>Size:</strong> {info.sizeKB} KB
          </p>
          <p>
            <strong>Pages:</strong> {info.pageCount}
          </p>
          <p>
            <strong>First page:</strong> {info.firstPage}
          </p>
          <p>
            <strong>Title:</strong> {info.title}
          </p>
          <p>
            <strong>Author:</strong> {info.author}
          </p>
          <p>
            <strong>Creator:</strong> {info.creator}
          </p>
          <p>
            <strong>Producer:</strong> {info.producer}
          </p>
        </Card>

        <Button fullWidth onClick={onClose}>
          Close
        </Button>
    </ModalShell>,
    document.body
  );
}

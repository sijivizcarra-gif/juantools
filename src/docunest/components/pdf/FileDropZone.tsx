"use client";

import { FileText, Upload } from "lucide-react";
import { useState, useRef, type ReactNode } from "react";

const iconBox = "flex justify-center pb-2 [&_svg]:h-11 [&_svg]:w-11";

type FileDropZoneProps = {
  file: File | null;
  onFile: (f: File | null) => void;
  accept: string;
  multiple?: boolean;
  onFiles?: (files: File[]) => void;
  icon?: ReactNode;
  /** Icon shown once a single file is chosen. */
  fileIcon?: ReactNode;
  title?: string;
  subtitle?: string;
  selectedCount?: number;
};

export default function FileDropZone({
  file,
  onFile,
  accept,
  multiple = false,
  onFiles,
  icon = <Upload />,
  fileIcon = <FileText />,
  title = "Drop your file here",
  subtitle = "or tap to choose a file",
  selectedCount = 0,
}: FileDropZoneProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    if (multiple && onFiles) {
      onFiles(Array.from(files));
    } else {
      onFile(files[0]);
    }
  }

  const showFile = !multiple && file;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onClick={() => inputRef.current?.click()}
      className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition shadow-sm ${
        dragging
          ? "bg-sky/40 border-charcoal scale-[1.01]"
          : "bg-white border-line hover:bg-cream/60 hover:border-charcoal/40"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          handleFiles(e.target.files);
          // Reset so choosing the same file again still fires onChange.
          e.target.value = "";
        }}
      />
      {showFile ? (
        <div className="space-y-1">
          <div className={iconBox} aria-hidden>{fileIcon}</div>
          <p className="font-bold text-lg break-all">{file!.name}</p>
          <p className="text-sm text-muted">
            {(file!.size / 1024).toFixed(1)} KB · tap to change
          </p>
        </div>
      ) : multiple && selectedCount > 0 ? (
        <div className="space-y-1">
          <div className={iconBox} aria-hidden>{icon}</div>
          <p className="font-bold text-lg">{selectedCount} file(s) selected</p>
          <p className="text-sm text-muted">tap to add or change files</p>
        </div>
      ) : (
        <div className="space-y-1">
          <div className={iconBox} aria-hidden>{icon}</div>
          <p className="font-bold text-lg">{title}</p>
          <p className="text-sm text-muted">{subtitle}</p>
        </div>
      )}
    </div>
  );
}

# PDF toolkit migration report (Dec 2026)

Method: DocuNest PdfToolkit, components/pdf, ui, lib and their imports were copied to src/docunest/.
No npm access during migration: NO build, NO runtime test. Only local import paths were checked
(all resolve). Package types could not be checked.

| Tool | Status |
|---|---|
| Merge | NOT VERIFIED (code migrated) |
| Print Saver / N-up | NOT VERIFIED (code migrated) |
| Photos to PDF | NOT VERIFIED (code migrated) |
| Split | NOT VERIFIED (code migrated) |
| Rotate | NOT VERIFIED (code migrated) |
| Delete Pages | NOT VERIFIED (code migrated) |
| PDF Info | NOT VERIFIED (code migrated) |
| Lock | NOT VERIFIED (code migrated) |
| Unlock | NOT VERIFIED (code migrated) |
| Page Numbers | NOT VERIFIED (code migrated) |
| Reorder Pages | NOT VERIFIED (code migrated) |
| Compress | NOT VERIFIED (code migrated) |
| Watermark | NOT VERIFIED (code migrated) |
| Crop / Fit to A4 | NOT VERIFIED (code migrated) |
| Extract Text / OCR | NOT VERIFIED (code migrated) |
| Sign | NOT VERIFIED (code migrated) |

## Changes made for JuanTools
- Vite alias "@" -> src/docunest; Tailwind 4 without preflight, colors mapped to JuanTools variables
- pdf.js worker loaded with "?url"; OCR assets copied by scripts/copy-ocr-assets.mjs
- Mascot replaced with the JuanTools carabao; brand names changed
- Old src/lib/pdf.ts, pdfExtra.ts, ToolScreen.tsx, SignaturePad.tsx removed

## Not done
- Item-by-item parity check against the request's feature list (features absent in DocuNest were not added)
- npm install, type check, production build, per-tool testing, mobile and dark mode testing

## Files copied
- src/docunest/components/Guide.tsx
- src/docunest/components/Mascot.tsx
- src/docunest/components/PdfToolkit.tsx
- src/docunest/components/ResultModal.tsx
- src/docunest/components/mascot/Dockie.tsx
- src/docunest/components/mascot/DockieNote.tsx
- src/docunest/components/mascot/MascotToast.tsx
- src/docunest/components/mascot/ToolDockie.tsx
- src/docunest/components/mascot/parts.tsx
- src/docunest/components/mascot/spec.ts
- src/docunest/components/pdf/AfterDownload.tsx
- src/docunest/components/pdf/ApplyingView.tsx
- src/docunest/components/pdf/CompressOptions.tsx
- src/docunest/components/pdf/CropOptions.tsx
- src/docunest/components/pdf/FileDropZone.tsx
- src/docunest/components/pdf/InfoModal.tsx
- src/docunest/components/pdf/NupProgressBar.tsx
- src/docunest/components/pdf/OcrResultModal.tsx
- src/docunest/components/pdf/PageReorder.tsx
- src/docunest/components/pdf/PageSelector.tsx
- src/docunest/components/pdf/PhotosOptions.tsx
- src/docunest/components/pdf/SignOptions.tsx
- src/docunest/components/pdf/SignPagePlacer.tsx
- src/docunest/components/pdf/SignaturePad.tsx
- src/docunest/components/pdf/ToolOptionsModal.tsx
- src/docunest/components/pdf/WatermarkOptions.tsx
- src/docunest/components/tour/TourOverlay.tsx
- src/docunest/components/tour/TourProvider.tsx
- src/docunest/components/tour/WelcomeOverlay.tsx
- src/docunest/components/tour/icons.tsx
- src/docunest/components/tour/steps.ts
- src/docunest/components/ui/Badge.tsx
- src/docunest/components/ui/Button.tsx
- src/docunest/components/ui/Card.tsx
- src/docunest/components/ui/ModalShell.tsx
- src/docunest/hooks/useLocalStorageFlag.ts
- src/docunest/lib/brand.ts
- src/docunest/lib/compressPdf.ts
- src/docunest/lib/cropPdf.ts
- src/docunest/lib/lockPdf.ts
- src/docunest/lib/nupEngine.ts
- src/docunest/lib/ocrEngine.ts
- src/docunest/lib/pageNumbers.ts
- src/docunest/lib/pdfHelpers.ts
- src/docunest/lib/pdfToolErrors.ts
- src/docunest/lib/photoLayout.ts
- src/docunest/lib/photosToPdf.ts
- src/docunest/lib/printLayout.ts
- src/docunest/lib/reorderPdf.ts
- src/docunest/lib/signPdf.ts
- src/docunest/lib/signatureImage.ts
- src/docunest/lib/unlockPdf.ts
- src/docunest/lib/watermarkPdf.ts

## Dependencies
- pdfjs-dist ^6.5.438
- tesseract.js ^7.0.0
- pdf-lib ^1.17.1
- react ^19.0.0
- react-dom ^19.0.0
- pdf-lib-encrypt npm:@cantoo/pdf-lib@^2.11.0
- lucide-react ^1.88.0
- @tesseract.js-data/eng ^1.0.0
- @tesseract.js-data/fil ^1.0.0

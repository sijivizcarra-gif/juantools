import { BRAND_NAME } from "@/lib/brand";
import type { Mood, Pose } from "@/components/Mascot";

export type TourTab = "global" | "link" | "converter" | "pdf";

export type TourStep = {
  id: string;
  /** Value of the `data-tour` attribute on the element to highlight. */
  target: string;
  /** Tab that must be open for this step (the tour switches to it automatically). */
  tab?: "checker" | "converter" | "pdf";
  /** Small label shown above the title, e.g. "Link Checker". */
  section?: string;
  title: string;
  text: string;
  /** Optional extra helper line, written in English. */
  tip?: string;
  /** Dockie's face for this step. Must be a mood that exists in components/Mascot.tsx. */
  face?: Mood;
  /** Dockie's arm pose for this step. Must be a pose that exists in components/Mascot.tsx. */
  pose?: Pose;
};

export type StepGroup = {
  global: TourStep[];
  link: TourStep[];
  converter: TourStep[];
  pdf: TourStep[];
};

export const STEPS: StepGroup = {
  global: [
    {
      id: "header",
      target: "header",
      section: "Welcome",
      title: `Welcome to ${BRAND_NAME}`,
      text: "Check links, convert files, and fix PDFs in one place.",
      tip: "Converting and PDF tools run in your browser. Only links you check are sent to the scanner.",
      face: "happy",
      pose: "wave",
    },
    {
      id: "tabs",
      target: "tabs",
      section: "Welcome",
      title: "Pick a tool",
      text: "Use these tabs to switch between Link Checker, File Converter, and PDF Tools.",
      tip: "Finish your work before you switch. The tab you leave starts fresh.",
      face: "happy",
      pose: "point",
    },
    {
      id: "help",
      target: "help",
      section: "Help",
      title: "Help is always here",
      text: "Use this button to replay a tour or reset the tips.",
      tip: "\u201CTour this page\u201D covers the tab you are on.",
      face: "happy",
      pose: "point",
    },
  ],
  link: [
    {
      id: "link-input",
      target: "link-input",
      tab: "checker",
      section: "Link Checker",
      title: "Paste a link",
      text: "Paste the link you want to check into this box.",
      tip: "You can leave out https://. It is added for you.",
      face: "thinking",
      pose: "point",
    },
    {
      id: "link-check",
      target: "link-check",
      tab: "checker",
      section: "Link Checker",
      title: "Press Check",
      text: "This starts the scan. Pressing Enter in the box does the same.",
      face: "happy",
      pose: "point",
    },
    {
      id: "link-result",
      target: "link-result",
      tab: "checker",
      section: "Link Checker",
      title: "Read the result",
      text: "You will see each check run, then a report that says Safe, Suspicious, Malicious, or Unknown. Do not open a Malicious link.",
      tip: "Even a Safe result is not a promise. Stay careful.",
      face: "worried",
      pose: "alarm",
    },
  ],
  converter: [
    {
      id: "conv-stepper",
      target: "stepper",
      tab: "converter",
      section: "File Converter",
      title: "Three simple steps",
      text: "Pick a file, choose a format, then download.",
      tip: "The step you are on is highlighted.",
      face: "happy",
      pose: "point",
    },
    {
      id: "conv-dropzone",
      target: "dropzone",
      tab: "converter",
      section: "File Converter",
      title: "Add your file",
      text: "Drop a file here or tap to browse. PPTX, PDF, DOCX, PNG, and JPG work.",
      tip: "Old .ppt and .doc files can't be read. Save them as .pptx or .docx first.",
      face: "thinking",
      pose: "think",
    },
    {
      id: "conv-options",
      target: "options",
      tab: "converter",
      section: "File Converter",
      title: "Choose a format",
      text: "Pick what to convert to: PDF, Images (ZIP), Word, or PowerPoint.",
      tip: "Formats that don't work for your file are faded.",
      face: "thinking",
      pose: "point",
    },
    {
      id: "conv-action",
      target: "action",
      tab: "converter",
      section: "File Converter",
      title: "Convert",
      text: "Tap Convert Now when your file is ready. The button stays faded until you add a file.",
      tip: "Big files can take a while. A message shows the progress.",
      face: "happy",
      pose: "point",
    },
  ],
  pdf: [
    {
      id: "pdf-stepper",
      target: "pdf-stepper",
      tab: "pdf",
      section: "PDF Tools",
      title: "Three simple steps",
      text: "Pick a file, choose a tool, then download.",
      tip: "The step you are on is highlighted.",
      face: "happy",
      pose: "point",
    },
    {
      id: "pdf-dropzone",
      target: "pdf-dropzone",
      tab: "pdf",
      section: "PDF Tools",
      title: "Add your PDF or photos",
      text: "Drop a PDF here, or photos if you want to turn them into a PDF.",
      tip: "Merge and Photos \u2192 PDF take several files. The other tools take one.",
      face: "thinking",
      pose: "think",
    },
    {
      id: "pdf-tools",
      target: "options",
      tab: "pdf",
      section: "PDF Tools",
      title: "Choose a tool",
      text: "Tap a tool, such as Merge, Split, Compress, or Sign.",
      tip: "Tapping a tool opens its options.",
      face: "thinking",
      pose: "point",
    },
    {
      id: "pdf-help",
      target: "help",
      tab: "pdf",
      section: "PDF Tools",
      title: "Come back any time",
      text: "Use this button to replay the tour or reset the tips.",
      face: "happy",
      pose: "point",
    },
  ],
};

/**
 * Full tour = global intro, then each tab in order.
 * `tab` on each step tells the provider to auto-switch tabs.
 */
export const FULL_TOUR: TourStep[] = [
  ...STEPS.global.slice(0, 2), // header + tabs
  ...STEPS.link,
  ...STEPS.converter,
  ...STEPS.pdf.slice(0, 3), // PDF stepper, dropzone, tools
  STEPS.global[2], // help button last
];

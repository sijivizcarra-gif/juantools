"use client";

import Mascot, { type Mood, type Pose } from "@/components/Mascot";
import { SpeechBubble, type Tone } from "@/components/Guide";

/**
 * Dockie with a speech bubble. Used for friendly errors, "your file is ready"
 * messages and "working on it" notes.
 */
export default function DockieNote({
  mood,
  pose,
  tone,
  title,
  tip,
  detail,
  children,
}: {
  mood: Mood;
  pose?: Pose;
  tone: Tone;
  title?: string;
  tip?: string;
  detail?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className="flex flex-col items-center gap-3 animate-fade-in sm:flex-row sm:items-start sm:gap-4"
    >
      <div className="h-24 w-24 shrink-0 sm:mt-1">
        <Mascot
          mood={mood}
          pose={pose ?? (tone === "success" ? "cheer" : tone === "error" ? "shrug" : "rest")}
          decorative
        />
      </div>
      <div className="flex w-full min-w-0 flex-1">
        <SpeechBubble tone={tone} title={title} tip={tip} detail={detail}>
          {children}
        </SpeechBubble>
      </div>
    </div>
  );
}

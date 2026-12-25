// components/mascot/ToolDockie.tsx
// A small "status" row: Dockie on the left, one short line on the right.
// Purely visual. The parent chooses the mood from state it already has.
"use client";

import Mascot, { type Mood, type Pose } from "@/components/Mascot";

export default function ToolDockie({
  mood,
  pose,
  text,
  className = "",
}: {
  mood: Mood;
  pose?: Pose;
  text: string;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-3 px-1 ${className}`} aria-hidden="true">
      <div className="h-16 w-16 shrink-0">
        <Mascot mood={mood} pose={pose} decorative />
      </div>
      <p className="text-sm font-bold text-muted">{text}</p>
    </div>
  );
}

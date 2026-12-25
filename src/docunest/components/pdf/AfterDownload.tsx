"use client";

import { CircleCheck } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

/** Shown inside the result window after the person taps Download. */
export default function AfterDownload({
  onStartFresh,
  onKeep,
}: {
  onStartFresh: () => void;
  onKeep: () => void;
}) {
  return (
    <Card
      role="status"
      aria-live="polite"
      flat
      className="text-center space-y-3 animate-fade-in"
    >
      <p className="flex items-center justify-center gap-1.5 font-extrabold text-sm"><CircleCheck size={18} aria-hidden /> Your download has started</p>
      <p className="text-xs text-muted">
        Check your Downloads folder. "Start over" clears your files so you can begin again.
      </p>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onStartFresh}>
          Start over
        </Button>
        <Button variant="ghost" className="flex-1" onClick={onKeep}>
          Keep my files
        </Button>
      </div>
    </Card>
  );
}

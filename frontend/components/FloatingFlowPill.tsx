"use client";

import { Mic, Upload } from "lucide-react";

interface FloatingFlowPillProps {
  onOpenRecord: () => void;
  onOpenUpload: () => void;
}

/**
 * Wispr Flow-inspired minimalist floating bottom capture dock.
 */
export function FloatingFlowPill({
  onOpenRecord,
  onOpenUpload,
}: FloatingFlowPillProps) {
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-30 -translate-x-1/2">
      <div className="pointer-events-auto flex items-center gap-2 rounded-full border-[1.5px] border-ink bg-teal-deep p-1.5 text-cream shadow-editorial">
        <button
          type="button"
          onClick={onOpenRecord}
          className="inline-flex items-center gap-2 rounded-full border border-ink bg-lavender px-4 py-2 text-xs font-semibold text-ink transition-transform hover:scale-[1.02] sm:text-sm"
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          <span>Record Lecture</span>
        </button>
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-cream transition-colors hover:bg-cream/15 sm:text-sm"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>Upload Audio</span>
        </button>
      </div>
    </div>
  );
}

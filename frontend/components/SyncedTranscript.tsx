"use client";

import { useEffect, useRef } from "react";
import { formatTimestamp } from "@/lib/format";
import type { TranscriptSegment } from "@/types";

interface SyncedTranscriptProps {
  segments: TranscriptSegment[];
  currentTime: number;
  onSeek: (seconds: number) => void;
}

export function SyncedTranscript({
  segments,
  currentTime,
  onSeek,
}: SyncedTranscriptProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  const lastActiveIdRef = useRef<string | null>(null);

  const activeSegment = segments.find(
    (seg) => currentTime >= seg.start_sec && currentTime <= seg.end_sec + 0.35
  );

  useEffect(() => {
    if (activeSegment && activeSegment.id !== lastActiveIdRef.current) {
      lastActiveIdRef.current = activeSegment.id;
      activeRef.current?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [activeSegment]);

  if (segments.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-ink-muted">
        No transcript segments found for this lecture.
      </p>
    );
  }

  return (
    <div className="space-y-2 pr-1">
      {segments.map((seg) => {
        const isActive = activeSegment?.id === seg.id;
        return (
          <button
            key={seg.id}
            ref={isActive ? activeRef : null}
            type="button"
            onClick={() => onSeek(seg.start_sec)}
            className={`group flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
              isActive
                ? "border-ink bg-lavender text-ink shadow-editorial-sm"
                : "border-transparent bg-cream-soft/70 text-ink hover:border-ink/40 hover:bg-lavender-soft"
            }`}
          >
            <span
              className={`mt-0.5 shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-xs font-semibold ${
                isActive
                  ? "border-ink bg-cream text-ink"
                  : "border-ink/30 bg-cream text-teal-deep group-hover:border-ink"
              }`}
            >
              {formatTimestamp(seg.start_sec)}
            </span>
            <span className="text-sm leading-relaxed">{seg.text}</span>
          </button>
        );
      })}
    </div>
  );
}

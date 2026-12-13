"use client";

import { useEffect } from "react";
import { Check, Loader2, AlertTriangle } from "lucide-react";
import { api } from "@/lib/api";
import type { Lecture, LectureStatus } from "@/types";

const STEPS: { key: LectureStatus; label: string }[] = [
  { key: "uploaded", label: "Uploaded" },
  { key: "transcribing", label: "Transcribing" },
  { key: "structuring", label: "Structuring Notes" },
  { key: "indexing", label: "Indexing Search" },
  { key: "ready", label: "Ready" },
];

interface ProcessingStepperProps {
  lecture: Lecture;
  onUpdated: (lecture: Lecture) => void;
}

export function ProcessingStepper({
  lecture,
  onUpdated,
}: ProcessingStepperProps) {
  const isInFlight =
    lecture.status !== "ready" && lecture.status !== "failed";

  useEffect(() => {
    if (!isInFlight) return;
    const interval = setInterval(async () => {
      try {
        const latest = await api.getLecture(lecture.id);
        onUpdated(latest);
      } catch {
        // Ignore transient polling errors
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [isInFlight, lecture.id, onUpdated]);

  if (lecture.status === "failed") {
    return (
      <div className="mt-3 flex items-start gap-2 rounded-xl border border-ink bg-lavender p-2.5 text-xs">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{lecture.error_message || "Processing failed."}</span>
      </div>
    );
  }

  const currentIdx = STEPS.findIndex((s) => s.key === lecture.status);

  return (
    <div className="mt-3 rounded-xl border border-ink/20 bg-cream-soft p-3">
      <div className="flex flex-wrap items-center gap-2">
        {STEPS.map((step, idx) => {
          const done = idx < currentIdx || lecture.status === "ready";
          const active = idx === currentIdx && lecture.status !== "ready";
          return (
            <div key={step.key} className="flex items-center gap-1.5 text-xs">
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full border border-ink ${
                  done
                    ? "bg-teal-deep text-cream"
                    : active
                    ? "bg-lavender text-ink"
                    : "bg-cream text-ink-muted"
                }`}
              >
                {done ? (
                  <Check className="h-3 w-3" aria-hidden="true" />
                ) : active ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  idx + 1
                )}
              </span>
              <span
                className={
                  active || done ? "font-semibold text-ink" : "text-ink-muted"
                }
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

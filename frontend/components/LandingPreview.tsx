"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Volume2, ArrowRight, Loader2 } from "lucide-react";
import { signInAsDemoUser } from "@/lib/demoAuth";
import { useToast } from "@/components/ToastProvider";

const STREAM_LINES = [
  {
    ts: "04:12",
    spoken:
      "So remember, four Coffman conditions must hold simultaneously for a deadlock...",
    note: "Deadlock requires Mutual Exclusion, Hold & Wait, No Preemption, and Circular Wait.",
  },
  {
    ts: "11:45",
    spoken:
      "If we order resources globally, circular wait becomes mathematically impossible.",
    note: "Prevention Tip: Enforce strict resource ordering to break Circular Wait.",
  },
  {
    ts: "18:03",
    spoken:
      "Banker's algorithm checks whether granting a request leaves the system in a safe state.",
    note: "Exam Q: Trace Need = Max - Allocation for Banker's safety sequence.",
  },
];

export function DemoSignInButton({
  label = "Try Live Demo",
  variant = "secondary",
  className = "",
}: {
  label?: string;
  variant?: "primary" | "secondary" | "cream";
  className?: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);

  const handleDemo = async () => {
    setLoading(true);
    try {
      await signInAsDemoUser();
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not sign in to demo.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const baseClass =
    variant === "primary"
      ? "editorial-btn-primary"
      : variant === "cream"
      ? "rounded-xl border-[1.5px] border-ink bg-cream text-ink hover:bg-lavender transition-colors shadow-editorial-sm"
      : "editorial-btn-secondary";

  return (
    <button
      type="button"
      onClick={handleDemo}
      disabled={loading}
      className={`inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold ${baseClass} ${className}`}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Sparkles className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{loading ? "Opening Demo..." : label}</span>
    </button>
  );
}

export function LandingPreview() {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % STREAM_LINES.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  const current = STREAM_LINES[activeIdx];

  return (
    <div className="editorial-card overflow-hidden bg-cream p-5 text-ink shadow-editorial">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/15 pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-teal-deep" />
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            CS201 · Operating Systems · Auto-detected EN/HI
          </span>
        </div>
        <span className="rounded-full border border-ink bg-lavender px-2.5 py-0.5 text-xs font-semibold">
          Synced Audio
        </span>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-ink/20 bg-cream-soft p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-deep">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              Live Lecture Audio
            </span>
            <span className="rounded bg-cream px-1.5 py-0.5 font-mono text-xs font-semibold">
              {current.ts}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-ink">
            &ldquo;{current.spoken}&rdquo;
          </p>
          <div className="mt-3 flex h-6 items-center gap-1" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((bar) => (
              <span
                key={bar}
                style={{ animationDelay: `${bar * 90}ms` }}
                className="wave-bar h-5 w-1 rounded-full bg-teal-deep/80"
              />
            ))}
          </div>
        </div>

        <div className="rounded-xl border-[1.5px] border-ink bg-cream p-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-teal-deep">
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            Structured Study Note
          </div>
          <p className="font-serif text-lg font-medium leading-snug text-ink">
            {current.note}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {STREAM_LINES.map((line, idx) => (
              <button
                key={line.ts}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`rounded-lg border border-ink px-2 py-0.5 font-mono text-xs font-semibold transition-colors ${
                  idx === activeIdx
                    ? "bg-lavender text-ink"
                    : "bg-cream-soft text-ink-muted hover:bg-lavender-soft"
                }`}
              >
                {line.ts}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

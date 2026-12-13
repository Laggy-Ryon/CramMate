"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Loader2, Clock, X, Sparkles } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { api } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import type { Course, SearchHit } from "@/types";

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
  courses: Course[];
}

export function CommandSearchModal({
  open,
  onClose,
  courses,
}: CommandSearchModalProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [courseId, setCourseId] = useState<string | null>(null);
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setError(null);
      return;
    }

    const handle = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const hits = await api.searchLectures(trimmed, courseId);
        setResults(hits);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Search failed.");
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => clearTimeout(handle);
  }, [query, courseId, open]);

  const handleSelect = (hit: SearchHit) => {
    onClose();
    router.push(`/lectures/${hit.lecture_id}?t=${Math.floor(hit.start_sec)}`);
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      labelledBy="cmd-search-title"
      maxWidthClass="max-w-2xl"
    >
      <div className="flex items-center justify-between gap-3 border-b border-ink/15 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-teal-deep" aria-hidden="true" />
          <h1 id="cmd-search-title" className="font-serif text-xl font-medium">
            Search Across Lectures
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="rounded-lg p-1.5 text-ink-muted hover:bg-cream-soft hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <search>
        <form
          onSubmit={(e) => e.preventDefault()}
          className="mt-4 space-y-3"
        >
          <div>
            <label htmlFor="global-search-input" className="sr-only">
              Search lecture concepts or spoken phrases
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="global-search-input"
                type="search"
                autoFocus
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask or search e.g. 'why does deadlock happen' or 'AVL rotation'..."
                className="w-full rounded-xl border-[1.5px] border-ink bg-cream-soft py-3 pl-10 pr-10 text-base text-ink placeholder:text-ink-muted/70"
              />
              {loading && (
                <Loader2
                  className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-teal-deep"
                  aria-hidden="true"
                />
              )}
            </div>
          </div>

          {courses.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCourseId(null)}
                className={`rounded-lg border border-ink px-2.5 py-1 text-xs font-semibold transition-colors ${
                  courseId === null
                    ? "bg-teal-deep text-cream"
                    : "bg-cream-soft text-ink hover:bg-lavender-soft"
                }`}
              >
                All Courses
              </button>
              {courses.map((course) => (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => setCourseId(course.id)}
                  className={`rounded-lg border border-ink px-2.5 py-1 text-xs font-semibold transition-colors ${
                    courseId === course.id
                      ? "bg-teal-deep text-cream"
                      : "bg-cream-soft text-ink hover:bg-lavender-soft"
                  }`}
                >
                  {course.code ? `${course.code} · ` : ""}
                  {course.title}
                </button>
              ))}
            </div>
          )}
        </form>
      </search>

      <div className="mt-4 max-h-80 overflow-y-auto pr-1">
        {error && (
          <p role="alert" className="rounded-xl bg-lavender p-3 text-xs font-medium">
            {error}
          </p>
        )}

        {!query.trim() && (
          <p className="py-8 text-center text-sm text-ink-muted">
            Hybrid search combines <strong>pgvector semantic meaning</strong> and{" "}
            <strong>exact keywords</strong> to jump straight to the right second.
          </p>
        )}

        {query.trim() && !loading && results.length === 0 && !error && (
          <p className="py-8 text-center text-sm text-ink-muted">
            No matching lecture moments found for &ldquo;{query}&rdquo;.
          </p>
        )}

        <ul className="space-y-2.5">
          {results.map((hit) => (
            <li key={hit.chunk_id}>
              <button
                type="button"
                onClick={() => handleSelect(hit)}
                className="w-full rounded-xl border border-ink bg-cream-soft p-3.5 text-left transition-colors hover:bg-lavender-soft"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-lg font-medium text-ink">
                    {hit.lecture_title}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-ink bg-lavender px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {formatTimestamp(hit.start_sec)}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                  {hit.content}
                </p>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </ModalDialog>
  );
}

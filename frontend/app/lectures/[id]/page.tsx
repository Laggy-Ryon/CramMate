"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark as BookmarkIcon,
  Search,
  Trash2,
  Loader2,
  Globe2,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { AudioPlayerBar } from "@/components/AudioPlayerBar";
import { SyncedTranscript } from "@/components/SyncedTranscript";
import { NotesPanel } from "@/components/NotesPanel";
import { CommandSearchModal } from "@/components/CommandSearchModal";
import { useToast } from "@/components/ToastProvider";
import type { Course, Flashcard, LectureDetail } from "@/types";

export default function LectureWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const initialTimestamp = Number(searchParams.get("t") || "0");
  const { showToast } = useToast();

  const [lecture, setLecture] = useState<LectureDetail | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTime, setCurrentTime] = useState(
    Number.isFinite(initialTimestamp) ? initialTimestamp : 0
  );
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const appliedInitialSeekRef = useRef(false);

  const loadLecture = useCallback(async () => {
    try {
      const [detail, courseList] = await Promise.all([
        api.getLecture(id),
        api.listCourses(),
      ]);
      setLecture(detail);
      setCourses(courseList);
      if (detail.duration_sec) setDuration(detail.duration_sec);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load lecture.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadLecture();
  }, [loadLecture]);

  // Global Cmd+K / Ctrl+K
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSeek = useCallback((seconds: number) => {
    const target = Math.max(0, seconds);
    setCurrentTime(target);
    if (audioRef.current) {
      audioRef.current.currentTime = target;
      audioRef.current.play().catch(() => {});
    }
  }, []);

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, []);

  const handleAddBookmark = async (timestampSec: number, label: string) => {
    if (!lecture) return;
    try {
      const created = await api.createBookmark(lecture.id, {
        timestamp_sec: timestampSec,
        label,
      });
      setLecture((prev) =>
        prev ? { ...prev, bookmarks: [...prev.bookmarks, created] } : prev
      );
      showToast(`Bookmarked ${formatTimestamp(timestampSec)}`, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not add bookmark.",
        "error"
      );
    }
  };

  const handleDeleteBookmark = async (bookmarkId: string) => {
    try {
      await api.deleteBookmark(bookmarkId);
      setLecture((prev) =>
        prev
          ? {
              ...prev,
              bookmarks: prev.bookmarks.filter((b) => b.id !== bookmarkId),
            }
          : prev
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete bookmark.",
        "error"
      );
    }
  };

  const handleFlashcardUpdated = (updated: Flashcard) => {
    setLecture((prev) =>
      prev
        ? {
            ...prev,
            flashcards: prev.flashcards.map((c) =>
              c.id === updated.id ? updated : c
            ),
          }
        : prev
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream text-sm text-ink-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-deep" />
        Opening study workspace...
      </div>
    );
  }

  if (!lecture) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-6 text-center">
        <h1 className="font-serif text-3xl font-medium">Lecture not found</h1>
        <Link href="/dashboard" className="editorial-btn-primary mt-4 px-5 py-2.5 text-sm font-semibold">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const course = courses.find((c) => c.id === lecture.course_id);

  return (
    <div className="min-h-screen bg-cream pb-28 text-ink">
      {/* Hidden native audio element driving synced playback */}
      {lecture.audio_url && (
        <audio
          ref={audioRef}
          src={lecture.audio_url}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (el.duration && Number.isFinite(el.duration)) {
              setDuration(el.duration);
            }
            if (
              !appliedInitialSeekRef.current &&
              initialTimestamp > 0 &&
              Number.isFinite(initialTimestamp)
            ) {
              appliedInitialSeekRef.current = true;
              el.currentTime = initialTimestamp;
              setCurrentTime(initialTimestamp);
            }
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      )}

      {/* Top Navigation */}
      <header className="border-b-[1.5px] border-ink bg-cream-soft px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-ink bg-cream px-3 py-1.5 text-xs font-semibold hover:bg-lavender"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Dashboard
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {course && (
                  <span className="rounded-lg border border-ink bg-lavender px-2 py-0.5 text-xs font-semibold">
                    {course.code ? `${course.code} · ` : ""}
                    {course.title}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted">
                  <Globe2 className="h-3 w-3" aria-hidden="true" />
                  {lecture.language.toUpperCase()}
                </span>
              </div>
              <h1 className="mt-1 font-serif text-2xl font-medium sm:text-3xl">
                {lecture.title}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="editorial-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold"
          >
            <Search className="h-3.5 w-3.5 text-teal-deep" aria-hidden="true" />
            <span>Search Notes</span>
            <kbd className="rounded border border-ink/40 px-1 font-mono text-[11px]">
              ⌘K
            </kbd>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 pt-6">
        {/* Bookmarks Strip */}
        {lecture.bookmarks.length > 0 && (
          <section aria-label="Bookmarked moments" className="mb-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <BookmarkIcon className="h-3.5 w-3.5 text-teal-deep" aria-hidden="true" />
                Bookmarks:
              </span>
              {lecture.bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="inline-flex items-center overflow-hidden rounded-lg border border-ink bg-cream-soft text-xs font-semibold"
                >
                  <button
                    type="button"
                    onClick={() => handleSeek(bm.timestamp_sec)}
                    className="px-2.5 py-1 hover:bg-lavender"
                  >
                    <span className="font-mono text-teal-deep">
                      {formatTimestamp(bm.timestamp_sec)}
                    </span>{" "}
                    {bm.label ? `· ${bm.label}` : ""}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove bookmark at ${formatTimestamp(bm.timestamp_sec)}`}
                    onClick={() => handleDeleteBookmark(bm.id)}
                    className="border-l border-ink/25 px-1.5 py-1 text-ink-muted hover:bg-lavender hover:text-ink"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 2-Column Editorial Workspace */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="lg:col-span-7">
            <NotesPanel
              lectureId={lecture.id}
              lectureTitle={lecture.title}
              structuredNotes={lecture.structured_notes}
              initialCustomNotes={lecture.custom_notes}
              flashcards={lecture.flashcards}
              onSeek={handleSeek}
              onFlashcardUpdated={handleFlashcardUpdated}
            />
          </section>

          <aside className="lg:col-span-5">
            <div className="editorial-card sticky top-5 p-5 shadow-editorial-sm">
              <div className="mb-3 flex items-center justify-between border-b border-ink/15 pb-3">
                <h2 className="font-serif text-2xl font-medium">
                  Synced Transcript
                </h2>
                <span className="text-xs font-medium text-ink-muted">
                  Click any line to seek
                </span>
              </div>
              <div className="max-h-[65vh] overflow-y-auto">
                <SyncedTranscript
                  segments={lecture.segments}
                  currentTime={currentTime}
                  onSeek={handleSeek}
                />
              </div>
            </div>
          </aside>
        </div>
      </main>

      <AudioPlayerBar
        audioRef={audioRef}
        audioUrl={lecture.audio_url}
        currentTime={currentTime}
        duration={duration}
        playing={playing}
        onTogglePlay={handleTogglePlay}
        onSeek={handleSeek}
        onAddBookmark={handleAddBookmark}
      />

      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        courses={courses}
      />
    </div>
  );
}

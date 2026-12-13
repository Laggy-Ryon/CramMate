"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Clock,
  Globe2,
  Trash2,
  ArrowUpRight,
  Mic,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { api } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { Sidebar } from "@/components/Sidebar";
import { FloatingFlowPill } from "@/components/FloatingFlowPill";
import { CaptureModal } from "@/components/CaptureModal";
import { ProcessingStepper } from "@/components/ProcessingStepper";
import { CommandSearchModal } from "@/components/CommandSearchModal";
import { useToast } from "@/components/ToastProvider";
import type { Course, Lecture } from "@/types";

export default function DashboardPage() {
  const { showToast } = useToast();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureMode, setCaptureMode] = useState<"record" | "upload">("record");
  const [searchOpen, setSearchOpen] = useState(false);

  const loadWorkspace = useCallback(async () => {
    try {
      const [courseData, lectureData] = await Promise.all([
        api.listCourses(),
        api.listLectures(selectedCourseId),
      ]);
      setCourses(courseData);
      setLectures(lectureData);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load lectures.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId, showToast]);

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setUserEmail(data.user?.email ?? null));
  }, []);

  useEffect(() => {
    setLoading(true);
    loadWorkspace();
  }, [loadWorkspace]);

  // Global Cmd+K / Ctrl+K listener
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

  const handleLectureUpdated = useCallback((updated: Lecture) => {
    setLectures((prev) =>
      prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
    );
  }, []);

  const handleDeleteLecture = async (lectureId: string, title: string) => {
    try {
      await api.deleteLecture(lectureId);
      setLectures((prev) => prev.filter((item) => item.id !== lectureId));
      showToast(`Deleted "${title}".`, "info");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete lecture.",
        "error"
      );
    }
  };

  const courseLookup = new Map(courses.map((c) => [c.id, c]));
  const activeCourse = selectedCourseId
    ? courseLookup.get(selectedCourseId)
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink lg:flex-row">
      <Sidebar
        courses={courses}
        selectedCourseId={selectedCourseId}
        onSelectCourse={setSelectedCourseId}
        onCoursesChange={loadWorkspace}
        onOpenSearch={() => setSearchOpen(true)}
        userEmail={userEmail}
      />

      <main className="flex-1 px-6 pb-28 pt-8 sm:px-10">
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/15 pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-teal-deep">
                Study Notebook
              </p>
              <h1 className="mt-1 font-serif text-3xl font-medium sm:text-4xl">
                {activeCourse
                  ? `${activeCourse.code ? `${activeCourse.code} · ` : ""}${activeCourse.title}`
                  : "All Lecture Notes"}
              </h1>
            </div>
            <p className="text-xs font-medium text-ink-muted">
              {lectures.length} {lectures.length === 1 ? "lecture" : "lectures"} · Max 25 MB/audio
            </p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20 text-sm text-ink-muted">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-deep" />
              Loading your study workspace...
            </div>
          ) : lectures.length === 0 ? (
            <div className="editorial-card mt-8 p-10 text-center shadow-editorial-sm">
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-ink bg-lavender">
                <Mic className="h-5 w-5 text-ink" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-serif text-2xl font-medium">
                No lectures in this view yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
                Use the floating <strong>Record Lecture</strong> pill below to
                capture live speech, or upload an MP3/WAV/M4A lecture file.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCaptureMode("record");
                  setCaptureOpen(true);
                }}
                className="editorial-btn-primary mt-5 px-5 py-2.5 text-sm font-semibold"
              >
                Record First Lecture
              </button>
            </div>
          ) : (
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {lectures.map((lecture) => {
                const course = lecture.course_id
                  ? courseLookup.get(lecture.course_id)
                  : null;
                const ready = lecture.status === "ready";
                return (
                  <article
                    key={lecture.id}
                    className="editorial-card flex flex-col justify-between p-5 shadow-editorial-sm transition-transform hover:-translate-y-0.5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {course && (
                            <span className="rounded-lg border border-ink bg-lavender px-2 py-0.5 text-xs font-semibold">
                              {course.code || course.title}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-lg border border-ink/30 bg-cream-soft px-2 py-0.5 text-xs font-medium text-ink-muted">
                            <Globe2 className="h-3 w-3" aria-hidden="true" />
                            {lecture.language.toUpperCase()}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`Delete lecture ${lecture.title}`}
                          onClick={() =>
                            handleDeleteLecture(lecture.id, lecture.title)
                          }
                          className="rounded-lg p-1.5 text-ink-muted hover:bg-lavender hover:text-ink"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <h2 className="mt-3 font-serif text-2xl font-medium leading-snug">
                        {ready ? (
                          <Link
                            href={`/lectures/${lecture.id}`}
                            className="hover:text-teal-deep hover:underline"
                          >
                            {lecture.title}
                          </Link>
                        ) : (
                          lecture.title
                        )}
                      </h2>

                      {ready && lecture.structured_notes?.summary && (
                        <p className="mt-2 line-clamp-2 text-sm text-ink-muted">
                          {lecture.structured_notes.summary}
                        </p>
                      )}

                      {!ready && (
                        <ProcessingStepper
                          lecture={lecture}
                          onUpdated={handleLectureUpdated}
                        />
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-ink/15 pt-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono text-ink-muted">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {lecture.duration_sec
                          ? formatTimestamp(lecture.duration_sec)
                          : "Processing"}
                      </span>

                      {ready ? (
                        <Link
                          href={`/lectures/${lecture.id}`}
                          className="inline-flex items-center gap-1 font-semibold text-teal-deep hover:underline"
                        >
                          Open Study Workspace
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span className="font-semibold capitalize text-ink-muted">
                          {lecture.status}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <FloatingFlowPill
        onOpenRecord={() => {
          setCaptureMode("record");
          setCaptureOpen(true);
        }}
        onOpenUpload={() => {
          setCaptureMode("upload");
          setCaptureOpen(true);
        }}
      />

      <CaptureModal
        open={captureOpen}
        initialMode={captureMode}
        courses={courses}
        defaultCourseId={selectedCourseId}
        onClose={() => setCaptureOpen(false)}
        onCreated={(lec) => setLectures((prev) => [lec, ...prev])}
      />

      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        courses={courses}
      />
    </div>
  );
}

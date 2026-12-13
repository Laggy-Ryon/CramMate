"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  BookOpen,
  Trash2,
  LogOut,
  FolderOpen,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { api } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import type { Course } from "@/types";

interface SidebarProps {
  courses: Course[];
  selectedCourseId: string | null;
  onSelectCourse: (courseId: string | null) => void;
  onCoursesChange: () => void;
  onOpenSearch: () => void;
  userEmail: string | null;
}

export function Sidebar({
  courses,
  selectedCourseId,
  onSelectCourse,
  onCoursesChange,
  onOpenSearch,
  userEmail,
}: SidebarProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await api.createCourse({
        title: title.trim(),
        code: code.trim() || undefined,
      });
      setTitle("");
      setCode("");
      setAdding(false);
      onCoursesChange();
      showToast("Course added.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to create course.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCourse = async (courseId: string, courseTitle: string) => {
    try {
      await api.deleteCourse(courseId);
      if (selectedCourseId === courseId) onSelectCourse(null);
      onCoursesChange();
      showToast(`Deleted "${courseTitle}".`, "info");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete course.",
        "error"
      );
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between border-b-[1.5px] border-ink bg-cream-soft p-5 lg:min-h-screen lg:w-72 lg:border-b-0 lg:border-r-[1.5px]">
      <div>
        <div className="flex items-center justify-between">
          <Link href="/" className="font-serif text-2xl font-semibold text-ink">
            CramMate
          </Link>
          <span className="rounded-full border border-ink bg-lavender px-2.5 py-0.5 text-[11px] font-semibold">
            Flow
          </span>
        </div>

        {/* Cmd+K Search Trigger */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="mt-5 flex w-full items-center justify-between rounded-xl border-[1.5px] border-ink bg-cream px-3.5 py-2.5 text-sm text-ink-muted transition-colors hover:bg-lavender-soft hover:text-ink"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="h-4 w-4 text-teal-deep" aria-hidden="true" />
            Search lectures...
          </span>
          <kbd className="rounded border border-ink/40 bg-cream-soft px-1.5 py-0.5 font-mono text-[11px] text-ink">
            ⌘K
          </kbd>
        </button>

        {/* Courses Navigation */}
        <nav aria-label="Courses" className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Courses
            </h2>
            <button
              type="button"
              onClick={() => setAdding((prev) => !prev)}
              aria-expanded={adding}
              aria-label="Add new course"
              className="inline-flex items-center gap-1 rounded-lg border border-ink bg-cream px-2 py-1 text-xs font-semibold hover:bg-lavender"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New
            </button>
          </div>

          {adding && (
            <form
              onSubmit={handleCreateCourse}
              className="mb-3 space-y-2 rounded-xl border border-ink bg-cream p-3"
            >
              <div>
                <label htmlFor="new-course-title" className="sr-only">
                  Course title
                </label>
                <input
                  id="new-course-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Operating Systems"
                  className="w-full rounded-lg border border-ink bg-cream-soft px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="new-course-code" className="sr-only">
                  Course code
                </label>
                <input
                  id="new-course-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Code (optional, e.g. CS201)"
                  className="w-full rounded-lg border border-ink bg-cream-soft px-2.5 py-1.5 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="editorial-btn-primary flex-1 py-1.5 text-xs font-semibold"
                >
                  {saving ? "Saving..." : "Add"}
                </button>
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="editorial-btn-secondary px-3 py-1.5 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <ul className="space-y-1.5">
            <li>
              <button
                type="button"
                onClick={() => onSelectCourse(null)}
                className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors ${
                  selectedCourseId === null
                    ? "border-ink bg-teal-deep text-cream shadow-editorial-sm"
                    : "border-transparent text-ink hover:border-ink/40 hover:bg-cream"
                }`}
              >
                <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>All Lectures</span>
              </button>
            </li>
            {courses.map((course) => {
              const active = selectedCourseId === course.id;
              return (
                <li key={course.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSelectCourse(course.id)}
                    className={`flex flex-1 items-center gap-2.5 truncate rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors ${
                      active
                        ? "border-ink bg-teal-deep text-cream shadow-editorial-sm"
                        : "border-transparent text-ink hover:border-ink/40 hover:bg-cream"
                    }`}
                  >
                    <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {course.code ? `${course.code} · ` : ""}
                      {course.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete course ${course.title}`}
                    onClick={() => handleDeleteCourse(course.id, course.title)}
                    className="rounded-lg p-1.5 text-ink-muted opacity-0 transition-opacity hover:bg-lavender hover:text-ink group-hover:opacity-100 focus:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {/* Footer user info */}
      <div className="mt-6 border-t border-ink/20 pt-4">
        {userEmail && (
          <p className="truncate text-xs font-medium text-ink-muted">
            {userEmail}
          </p>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-ink hover:text-teal-deep"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
}

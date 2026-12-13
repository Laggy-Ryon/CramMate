import { createClient } from "@/lib/supabase/client";
import type {
  AskLectureResponse,
  Bookmark,
  Course,
  Flashcard,
  Lecture,
  LectureDetail,
  SearchHit,
} from "@/types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(
  /\/$/,
  ""
);

async function getAccessToken(): Promise<string> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error("Your session has expired. Please sign in again.");
  }
  return session.access_token;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (typeof errBody?.detail === "string") {
        detail = errBody.detail;
      }
    } catch {
      // Ignore non-JSON errors
    }
    throw new Error(detail);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export const api = {
  // Courses
  listCourses: () => apiFetch<Course[]>("/api/courses"),
  createCourse: (data: { title: string; code?: string; color?: string }) =>
    apiFetch<Course>("/api/courses", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  deleteCourse: (courseId: string) =>
    apiFetch<void>(`/api/courses/${courseId}`, { method: "DELETE" }),

  // Lectures
  listLectures: (courseId?: string | null) => {
    const query = courseId ? `?course_id=${encodeURIComponent(courseId)}` : "";
    return apiFetch<Lecture[]>(`/api/lectures${query}`);
  },
  getLecture: (lectureId: string) =>
    apiFetch<LectureDetail>(`/api/lectures/${lectureId}`),
  uploadLecture: (formData: FormData) =>
    apiFetch<Lecture>("/api/lectures", {
      method: "POST",
      body: formData,
    }),
  updateNotes: (
    lectureId: string,
    payload: { title?: string; custom_notes?: string; course_id?: string }
  ) =>
    apiFetch<Lecture>(`/api/lectures/${lectureId}/notes`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteLecture: (lectureId: string) =>
    apiFetch<void>(`/api/lectures/${lectureId}`, { method: "DELETE" }),

  // Search & RAG Q&A
  searchLectures: (q: string, courseId?: string | null) => {
    const params = new URLSearchParams({ q });
    if (courseId) params.set("course_id", courseId);
    return apiFetch<SearchHit[]>(`/api/search?${params.toString()}`);
  },
  askLecture: (lectureId: string, question: string) =>
    apiFetch<AskLectureResponse>(`/api/lectures/${lectureId}/ask`, {
      method: "POST",
      body: JSON.stringify({ question }),
    }),

  // Study tools
  createBookmark: (
    lectureId: string,
    payload: { timestamp_sec: number; label?: string }
  ) =>
    apiFetch<Bookmark>(`/api/lectures/${lectureId}/bookmarks`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteBookmark: (bookmarkId: string) =>
    apiFetch<void>(`/api/bookmarks/${bookmarkId}`, { method: "DELETE" }),
  updateFlashcard: (flashcardId: string, mastered: boolean) =>
    apiFetch<Flashcard>(`/api/flashcards/${flashcardId}`, {
      method: "PATCH",
      body: JSON.stringify({ mastered }),
    }),

  exportMarkdown: async (lectureId: string, title: string) => {
    const token = await getAccessToken();
    const res = await fetch(`${API_BASE}/api/lectures/${lectureId}/export`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error("Could not export Markdown notes.");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "lecture-notes";
    link.href = url;
    link.download = `${slug}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};

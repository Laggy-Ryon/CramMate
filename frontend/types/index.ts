export type LectureStatus =
  | "uploaded"
  | "transcribing"
  | "structuring"
  | "indexing"
  | "ready"
  | "failed";

export interface Course {
  id: string;
  title: string;
  code: string | null;
  color: string | null;
  created_at: string;
}

export interface KeyConcept {
  title: string;
  explanation: string;
  timestamp_sec: number | null;
}

export interface Definition {
  term: string;
  definition: string;
}

export interface VivaQuestion {
  question: string;
  answer: string;
}

export interface StructuredNotes {
  summary: string;
  key_concepts: KeyConcept[];
  definitions: Definition[];
  viva_questions: VivaQuestion[];
}

export interface Lecture {
  id: string;
  course_id: string | null;
  title: string;
  language: string;
  audio_path: string | null;
  duration_sec: number | null;
  file_size_bytes: number | null;
  status: LectureStatus;
  error_message: string | null;
  structured_notes: StructuredNotes | null;
  custom_notes: string;
  created_at: string;
}

export interface TranscriptSegment {
  id: string;
  lecture_id: string;
  seq_index: number;
  start_sec: number;
  end_sec: number;
  text: string;
}

export interface Bookmark {
  id: string;
  lecture_id: string;
  timestamp_sec: number;
  label: string | null;
  created_at: string;
}

export interface Flashcard {
  id: string;
  lecture_id: string;
  front: string;
  back: string;
  mastered: boolean;
  created_at: string;
}

export interface LectureDetail extends Lecture {
  audio_url: string | null;
  segments: TranscriptSegment[];
  bookmarks: Bookmark[];
  flashcards: Flashcard[];
}

export interface SearchHit {
  chunk_id: string;
  lecture_id: string;
  lecture_title: string;
  course_id: string | null;
  start_sec: number;
  end_sec: number;
  content: string;
  score: number;
}

export interface Citation {
  timestamp_sec: number;
  label: string;
  snippet: string;
}

export interface AskLectureResponse {
  answer: string;
  citations: Citation[];
}

"""Pydantic v2 models shared across CramMate API routers and AI services."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

LectureStatus = Literal[
    "uploaded", "transcribing", "structuring", "indexing", "ready", "failed"
]


class _Base(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


# ---------------------------------------------------------------- Courses
class CourseCreate(_Base):
    title: str = Field(min_length=1, max_length=200)
    code: str | None = Field(default=None, max_length=50)
    color: str | None = Field(default="#034F46", max_length=32)


class Course(_Base):
    id: UUID
    title: str
    code: str | None = None
    color: str | None = "#034F46"
    created_at: datetime


# ------------------------------------------------------- Structured notes
class KeyConcept(_Base):
    title: str
    explanation: str = ""
    timestamp_sec: float | None = Field(default=None, ge=0)

    @model_validator(mode="before")
    @classmethod
    def _coerce_legacy_string(cls, value: Any) -> Any:
        if isinstance(value, str):
            return {"title": value, "explanation": "", "timestamp_sec": None}
        return value


class Definition(_Base):
    term: str
    definition: str


class VivaQuestion(_Base):
    question: str
    answer: str


class StructuredNotes(_Base):
    summary: str
    key_concepts: list[KeyConcept] = Field(default_factory=list)
    definitions: list[Definition] = Field(default_factory=list)
    viva_questions: list[VivaQuestion] = Field(default_factory=list)


# --------------------------------------------------------------- Lectures
class LectureUpdate(_Base):
    title: str | None = Field(default=None, min_length=1, max_length=300)
    course_id: UUID | None = None
    custom_notes: str | None = None


class Lecture(_Base):
    id: UUID
    course_id: UUID | None = None
    title: str
    language: str = "auto"
    audio_path: str | None = None
    duration_sec: float | None = None
    file_size_bytes: int | None = None
    status: LectureStatus
    error_message: str | None = None
    structured_notes: StructuredNotes | None = None
    custom_notes: str = ""
    created_at: datetime


class TranscriptSegment(_Base):
    id: UUID
    lecture_id: UUID
    seq_index: int
    start_sec: float
    end_sec: float
    text: str


class BookmarkCreate(_Base):
    timestamp_sec: float = Field(ge=0)
    label: str | None = Field(default=None, max_length=200)


class Bookmark(_Base):
    id: UUID
    lecture_id: UUID
    timestamp_sec: float
    label: str | None = None
    created_at: datetime


class FlashcardUpdate(_Base):
    front: str | None = Field(default=None, min_length=1)
    back: str | None = Field(default=None, min_length=1)
    mastered: bool | None = None


class Flashcard(_Base):
    id: UUID
    lecture_id: UUID
    front: str
    back: str
    mastered: bool = False
    created_at: datetime


class LectureDetail(Lecture):
    audio_url: str | None = None
    segments: list[TranscriptSegment] = Field(default_factory=list)
    bookmarks: list[Bookmark] = Field(default_factory=list)
    flashcards: list[Flashcard] = Field(default_factory=list)


# ------------------------------------------------------------ Search & Q&A
class SearchHit(_Base):
    chunk_id: UUID
    lecture_id: UUID
    lecture_title: str
    course_id: UUID | None = None
    start_sec: float
    end_sec: float
    content: str
    score: float


class AskLectureRequest(_Base):
    question: str = Field(min_length=1, max_length=2000)


class Citation(_Base):
    timestamp_sec: float
    label: str
    snippet: str


class AskLectureResponse(_Base):
    answer: str
    citations: list[Citation] = Field(default_factory=list)

"""Async AI pipeline: Groq Whisper -> Gemini structured notes -> pgvector chunks."""

import io
import json
import logging
from functools import lru_cache
from typing import Any

from google import genai
from google.genai import types
from groq import Groq
from pydantic import BaseModel, Field

from app.config import get_settings
from app.db import get_supabase
from app.utils import format_timestamp

logger = logging.getLogger(__name__)


class _GeneratedKeyConcept(BaseModel):
    title: str
    explanation: str
    timestamp_sec: float | None = None


class _GeneratedDefinition(BaseModel):
    term: str
    definition: str


class _GeneratedVivaQuestion(BaseModel):
    question: str
    answer: str


class _GeneratedFlashcard(BaseModel):
    front: str
    back: str


class _GeneratedNotesBundle(BaseModel):
    summary: str
    key_concepts: list[_GeneratedKeyConcept] = Field(default_factory=list)
    definitions: list[_GeneratedDefinition] = Field(default_factory=list)
    viva_questions: list[_GeneratedVivaQuestion] = Field(default_factory=list)
    flashcards: list[_GeneratedFlashcard] = Field(default_factory=list)


@lru_cache
def get_gemini_client() -> genai.Client:
    return genai.Client(api_key=get_settings().gemini_api_key)


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Generate 768-dimension Gemini embeddings for one or more text passages."""
    if not texts:
        return []
    settings = get_settings()
    client = get_gemini_client()
    response = client.models.embed_content(
        model=settings.gemini_embed_model,
        contents=texts,
        config=types.EmbedContentConfig(
            output_dimensionality=settings.gemini_embed_dimensions,
        ),
    )
    return [list(item.values) for item in response.embeddings]


def _set_lecture_status(
    lecture_id: str,
    status: str,
    **extra_fields: Any,
) -> None:
    payload = {"status": status, **extra_fields}
    get_supabase().table("lectures").update(payload).eq("id", lecture_id).execute()


def _transcribe_audio(
    audio_bytes: bytes,
    filename: str,
    language: str,
) -> tuple[list[dict[str, Any]], float]:
    """Transcribe audio with Groq Whisper and return timestamped segments + duration."""
    settings = get_settings()
    client = Groq(api_key=settings.groq_api_key)

    audio_file = io.BytesIO(audio_bytes)
    audio_file.name = filename

    kwargs: dict[str, Any] = {
        "file": (filename, audio_file),
        "model": settings.groq_whisper_model,
        "response_format": "verbose_json",
        "timestamp_granularities": ["segment"],
    }
    if language and language.lower() != "auto":
        kwargs["language"] = language.lower()

    transcription = client.audio.transcriptions.create(**kwargs)
    raw_segments = getattr(transcription, "segments", None) or []

    segments: list[dict[str, Any]] = []
    for idx, seg in enumerate(raw_segments):
        text = (seg.get("text") if isinstance(seg, dict) else getattr(seg, "text", "")) or ""
        text = text.strip()
        if not text:
            continue
        start_sec = float(seg.get("start") if isinstance(seg, dict) else getattr(seg, "start", 0.0))
        end_sec = float(seg.get("end") if isinstance(seg, dict) else getattr(seg, "end", start_sec))
        segments.append(
            {
                "seq_index": idx,
                "start_sec": round(start_sec, 2),
                "end_sec": round(max(end_sec, start_sec), 2),
                "text": text,
            }
        )

    if not segments:
        full_text = (getattr(transcription, "text", "") or "").strip()
        if full_text:
            segments.append({"seq_index": 0, "start_sec": 0.0, "end_sec": 0.0, "text": full_text})

    duration = float(getattr(transcription, "duration", 0.0) or 0.0)
    if duration == 0.0 and segments:
        duration = segments[-1]["end_sec"]

    return segments, round(duration, 2)


def _generate_notes_bundle(segments: list[dict[str, Any]]) -> _GeneratedNotesBundle:
    """Use Gemini structured JSON output to build notes, viva Qs, and flashcards."""
    settings = get_settings()
    client = get_gemini_client()

    timestamped_transcript = "\n".join(
        f"[{format_timestamp(s['start_sec'])} | {s['start_sec']:.1f}s] {s['text']}"
        for s in segments
    )
    # Keep prompt concise enough for long lectures while preserving full context
    if len(timestamped_transcript) > 45000:
        timestamped_transcript = timestamped_transcript[:45000] + "\n...[truncated]"

    prompt = (
        "You are an expert university study assistant. Convert this timestamped lecture "
        "transcript (which may be multilingual or mixed-language) into clean, high-yield "
        "study material in clear English while preserving exact technical terms.\n\n"
        "Requirements:\n"
        "- summary: concise 3-4 sentence overview of what the lecture covered.\n"
        "- key_concepts: 4-7 core takeaways, each with title, crisp explanation, and the closest numeric timestamp_sec (float seconds) where it starts.\n"
        "- definitions: 4-8 important terms and clear exam-ready definitions.\n"
        "- viva_questions: 3-5 likely oral/exam questions with strong suggested answers.\n"
        "- flashcards: 6-8 concise active-recall flashcards (front question/prompt, back answer).\n\n"
        f"TRANSCRIPT:\n{timestamped_transcript}"
    )

    response = client.models.generate_content(
        model=settings.gemini_llm_model,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=_GeneratedNotesBundle,
            temperature=0.3,
        ),
    )

    raw = response.text or "{}"
    return _GeneratedNotesBundle.model_validate(json.loads(raw))


def build_overlapping_chunks(
    segments: list[dict[str, Any]],
    target_window_sec: float = 40.0,
) -> list[dict[str, Any]]:
    """Group transcript segments into ~40s windows with 1-segment overlap for RAG."""
    if not segments:
        return []

    chunks: list[dict[str, Any]] = []
    i = 0
    total = len(segments)

    while i < total:
        window: list[dict[str, Any]] = [segments[i]]
        start_sec = segments[i]["start_sec"]
        j = i + 1

        while j < total and (segments[j]["end_sec"] - start_sec) <= target_window_sec:
            window.append(segments[j])
            j += 1

        chunks.append(
            {
                "start_sec": window[0]["start_sec"],
                "end_sec": window[-1]["end_sec"],
                "content": " ".join(seg["text"] for seg in window),
            }
        )

        if j >= total:
            break
        # Overlap by 1 segment when advancing so boundary sentences keep context
        i = max(i + 1, j - 1)

    return chunks


def process_lecture_pipeline(
    lecture_id: str,
    user_id: str,
    audio_bytes: bytes,
    filename: str,
    language: str = "auto",
) -> None:
    """Background task executing transcription, structuring, and vector indexing."""
    supabase = get_supabase()
    try:
        # 1. Transcribe via Groq Whisper
        _set_lecture_status(lecture_id, "transcribing", error_message=None)
        segments, duration_sec = _transcribe_audio(audio_bytes, filename, language)

        if not segments:
            raise ValueError("No speech could be detected in this audio recording.")

        supabase.table("transcript_segments").insert(
            [{"lecture_id": lecture_id, **seg} for seg in segments]
        ).execute()

        # 2. Generate structured notes + flashcards via Gemini
        _set_lecture_status(lecture_id, "structuring", duration_sec=duration_sec)
        bundle = _generate_notes_bundle(segments)

        structured_notes = {
            "summary": bundle.summary,
            "key_concepts": [item.model_dump() for item in bundle.key_concepts],
            "definitions": [item.model_dump() for item in bundle.definitions],
            "viva_questions": [item.model_dump() for item in bundle.viva_questions],
        }
        supabase.table("lectures").update({"structured_notes": structured_notes}).eq(
            "id", lecture_id
        ).execute()

        if bundle.flashcards:
            supabase.table("flashcards").insert(
                [
                    {
                        "lecture_id": lecture_id,
                        "user_id": user_id,
                        "front": fc.front,
                        "back": fc.back,
                    }
                    for fc in bundle.flashcards
                ]
            ).execute()

        # 3. Chunk & index embeddings into pgvector
        _set_lecture_status(lecture_id, "indexing")
        chunks = build_overlapping_chunks(segments)
        embeddings = embed_texts([c["content"] for c in chunks])

        chunk_rows = [
            {
                "lecture_id": lecture_id,
                "user_id": user_id,
                "start_sec": chunk["start_sec"],
                "end_sec": chunk["end_sec"],
                "content": chunk["content"],
                "embedding": embedding,
            }
            for chunk, embedding in zip(chunks, embeddings)
        ]
        if chunk_rows:
            supabase.table("lecture_chunks").insert(chunk_rows).execute()

        _set_lecture_status(lecture_id, "ready")

    except Exception as exc:
        logger.exception("Lecture processing failed for %s", lecture_id)
        message = str(exc).strip()[:500] or "Processing failed unexpectedly."
        try:
            _set_lecture_status(lecture_id, "failed", error_message=message)
        except Exception:
            logger.exception("Failed to mark lecture %s as failed", lecture_id)

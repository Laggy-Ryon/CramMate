"""Hybrid search across lectures and timestamp-grounded lecture Q&A."""

import json
import math
import re
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from google.genai import types
from postgrest.exceptions import APIError

from app.auth import CurrentUser, get_current_user
from app.config import get_settings
from app.db import get_supabase
from app.schemas import AskLectureRequest, AskLectureResponse, Citation, SearchHit
from app.services.ai_pipeline import embed_texts, get_gemini_client
from app.utils import format_timestamp, raise_db_error

router = APIRouter(prefix="/api", tags=["search"])

_TIMESTAMP_RE = re.compile(r"\[(\d{1,2}):(\d{2})(?::(\d{2}))?\]")


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


def _parse_embedding(raw: Any) -> list[float]:
    if isinstance(raw, list):
        return [float(x) for x in raw]
    if isinstance(raw, str):
        try:
            return [float(x) for x in json.loads(raw)]
        except Exception:
            return []
    return []


def _ts_to_seconds(match: re.Match[str]) -> float:
    first = int(match.group(1))
    second = int(match.group(2))
    third = match.group(3)
    if third is not None:
        return float(first * 3600 + second * 60 + int(third))
    return float(first * 60 + second)


@router.get("/search", response_model=list[SearchHit])
def hybrid_search(
    q: str = Query(..., min_length=1, max_length=500),
    course_id: UUID | None = None,
    limit: int = Query(default=10, ge=1, le=25),
    user: CurrentUser = Depends(get_current_user),
):
    """Run hybrid semantic + Postgres full-text search across the caller's lectures."""
    query_embedding = embed_texts([q.strip()])[0]
    try:
        result = (
            get_supabase()
            .rpc(
                "hybrid_search_lectures",
                {
                    "query_text": q.strip(),
                    "query_embedding": query_embedding,
                    "match_user_id": user["id"],
                    "filter_course_id": str(course_id) if course_id else None,
                    "match_count": limit,
                },
            )
            .execute()
        )
    except APIError as exc:
        raise raise_db_error(exc) from exc
    return result.data or []


@router.post("/lectures/{lecture_id}/ask", response_model=AskLectureResponse)
def ask_lecture(
    lecture_id: UUID,
    payload: AskLectureRequest,
    user: CurrentUser = Depends(get_current_user),
):
    """Answer a question grounded strictly in one lecture's chunks with [MM:SS] citations."""
    supabase = get_supabase()
    lid = str(lecture_id)

    try:
        lec_res = (
            supabase.table("lectures")
            .select("id, title, status")
            .eq("id", lid)
            .eq("user_id", user["id"])
            .execute()
        )
        if not lec_res.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lecture not found",
            )
        if lec_res.data[0]["status"] != "ready":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Lecture is still processing. Please wait until it is ready.",
            )

        chunks_res = (
            supabase.table("lecture_chunks")
            .select("id, start_sec, end_sec, content, embedding")
            .eq("lecture_id", lid)
            .eq("user_id", user["id"])
            .execute()
        )
    except APIError as exc:
        raise raise_db_error(exc) from exc

    chunks = chunks_res.data or []
    if not chunks:
        return AskLectureResponse(
            answer="No indexed transcript chunks are available for this lecture yet.",
            citations=[],
        )

    q_vec = embed_texts([payload.question])[0]
    scored = []
    for ch in chunks:
        vec = _parse_embedding(ch.get("embedding"))
        sim = _cosine_similarity(q_vec, vec)
        scored.append((sim, ch))
    scored.sort(key=lambda item: item[0], reverse=True)
    top_chunks = [item[1] for item in scored[:5]]

    context_blocks = [
        f"[{format_timestamp(ch['start_sec'])}] {ch['content']}"
        for ch in top_chunks
    ]
    prompt = (
        "You are CramMate, a helpful university study assistant. Answer the student's "
        "question using ONLY the timestamped lecture excerpts below.\n"
        "Rules:\n"
        "1. Cite supporting timestamps inline strictly in [MM:SS] format (using the exact timestamps provided).\n"
        "2. If the excerpts do not contain the answer, say clearly that this lecture did not cover it.\n"
        "3. Keep the explanation concise, clear, and exam-helpful.\n\n"
        f"LECTURE EXCERPTS:\n{chr(10).join(context_blocks)}\n\n"
        f"STUDENT QUESTION: {payload.question}"
    )

    settings = get_settings()
    response = get_gemini_client().models.generate_content(
        model=settings.gemini_llm_model,
        contents=prompt,
        config=types.GenerateContentConfig(temperature=0.2),
    )
    answer = (response.text or "").strip()

    # Map cited timestamps back to matching source snippets
    citations: list[Citation] = []
    seen_labels: set[str] = set()
    for match in _TIMESTAMP_RE.finditer(answer):
        label = format_timestamp(_ts_to_seconds(match))
        if label in seen_labels:
            continue
        seen_labels.add(label)
        target_sec = _ts_to_seconds(match)
        closest = min(
            top_chunks,
            key=lambda ch: abs(float(ch["start_sec"]) - target_sec),
        )
        citations.append(
            Citation(
                timestamp_sec=float(closest["start_sec"]),
                label=format_timestamp(closest["start_sec"]),
                snippet=closest["content"][:160].strip(),
            )
        )

    if not citations and top_chunks:
        first = top_chunks[0]
        citations.append(
            Citation(
                timestamp_sec=float(first["start_sec"]),
                label=format_timestamp(first["start_sec"]),
                snippet=first["content"][:160].strip(),
            )
        )

    return AskLectureResponse(answer=answer, citations=citations)

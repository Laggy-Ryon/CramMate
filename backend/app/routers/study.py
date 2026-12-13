"""Study tools: timestamped bookmarks, flashcard mastery, and Markdown export."""

import re
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from postgrest.exceptions import APIError

from app.auth import CurrentUser, get_current_user
from app.db import get_supabase
from app.schemas import Bookmark, BookmarkCreate, Flashcard, FlashcardUpdate
from app.utils import format_timestamp, raise_db_error

router = APIRouter(prefix="/api", tags=["study"])


@router.post(
    "/lectures/{lecture_id}/bookmarks",
    response_model=Bookmark,
    status_code=status.HTTP_201_CREATED,
)
def create_bookmark(
    lecture_id: UUID,
    payload: BookmarkCreate,
    user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    lid = str(lecture_id)
    try:
        owner_check = (
            supabase.table("lectures")
            .select("id")
            .eq("id", lid)
            .eq("user_id", user["id"])
            .execute()
        )
        if not owner_check.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lecture not found",
            )
        row = {
            "lecture_id": lid,
            "user_id": user["id"],
            "timestamp_sec": payload.timestamp_sec,
            "label": payload.label or f"Moment at {format_timestamp(payload.timestamp_sec)}",
        }
        result = supabase.table("bookmarks").insert(row).execute()
    except APIError as exc:
        raise raise_db_error(exc) from exc

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Bookmark was not created",
        )
    return result.data[0]


@router.delete(
    "/bookmarks/{bookmark_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def delete_bookmark(bookmark_id: UUID, user: CurrentUser = Depends(get_current_user)):
    try:
        result = (
            get_supabase()
            .table("bookmarks")
            .delete()
            .eq("id", str(bookmark_id))
            .eq("user_id", user["id"])
            .execute()
        )
    except APIError as exc:
        raise raise_db_error(exc) from exc
    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bookmark not found",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/flashcards/{flashcard_id}", response_model=Flashcard)
def update_flashcard(
    flashcard_id: UUID,
    payload: FlashcardUpdate,
    user: CurrentUser = Depends(get_current_user),
):
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided to update.",
        )
    try:
        result = (
            get_supabase()
            .table("flashcards")
            .update(updates)
            .eq("id", str(flashcard_id))
            .eq("user_id", user["id"])
            .execute()
        )
    except APIError as exc:
        raise raise_db_error(exc) from exc
    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Flashcard not found",
        )
    return result.data[0]


@router.get("/lectures/{lecture_id}/export")
def export_lecture_markdown(
    lecture_id: UUID,
    user: CurrentUser = Depends(get_current_user),
):
    """Export structured notes, custom notes, and timestamped transcript as .md."""
    supabase = get_supabase()
    lid = str(lecture_id)
    try:
        lec_res = (
            supabase.table("lectures")
            .select("*")
            .eq("id", lid)
            .eq("user_id", user["id"])
            .execute()
        )
        if not lec_res.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lecture not found",
            )
        lecture = lec_res.data[0]
        seg_res = (
            supabase.table("transcript_segments")
            .select("*")
            .eq("lecture_id", lid)
            .order("seq_index")
            .execute()
        )
    except APIError as exc:
        raise raise_db_error(exc) from exc

    notes = lecture.get("structured_notes") or {}
    lines: list[str] = [
        f"# {lecture['title']}",
        "",
        f"- **Language:** {lecture.get('language', 'auto')}",
        f"- **Duration:** {format_timestamp(lecture.get('duration_sec'))}",
        "",
    ]

    if notes.get("summary"):
        lines.extend(["## Summary", "", notes["summary"], ""])

    concepts = notes.get("key_concepts") or []
    if concepts:
        lines.extend(["## Key Concepts", ""])
        for item in concepts:
            if isinstance(item, dict):
                ts = item.get("timestamp_sec")
                ts_tag = f" `[{format_timestamp(ts)}]`" if ts is not None else ""
                lines.append(f"- **{item.get('title', '')}**{ts_tag}: {item.get('explanation', '')}")
            else:
                lines.append(f"- {item}")
        lines.append("")

    definitions = notes.get("definitions") or []
    if definitions:
        lines.extend(["## Key Definitions", ""])
        for item in definitions:
            lines.append(f"- **{item.get('term', '')}:** {item.get('definition', '')}")
        lines.append("")

    viva = notes.get("viva_questions") or []
    if viva:
        lines.extend(["## Practice & Viva Questions", ""])
        for idx, item in enumerate(viva, start=1):
            lines.append(f"**Q{idx}. {item.get('question', '')}**")
            lines.append(f"> {item.get('answer', '')}")
            lines.append("")

    custom_notes = (lecture.get("custom_notes") or "").strip()
    if custom_notes:
        lines.extend(["## My Notes", "", custom_notes, ""])

    segments = seg_res.data or []
    if segments:
        lines.extend(["## Full Timestamped Transcript", ""])
        for seg in segments:
            lines.append(f"- **[{format_timestamp(seg['start_sec'])}]** {seg['text']}")
        lines.append("")

    slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", lecture["title"]).strip("-").lower() or "lecture"
    return Response(
        content="\n".join(lines),
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{slug}.md"'},
    )

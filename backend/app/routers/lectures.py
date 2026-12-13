"""Lecture endpoints: upload/record intake, status polling, detail, edit, delete."""

import re
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    Response,
    UploadFile,
    status,
)
from postgrest.exceptions import APIError

from app.auth import CurrentUser, get_current_user
from app.db import get_supabase
from app.schemas import Lecture, LectureDetail, LectureUpdate
from app.services.ai_pipeline import process_lecture_pipeline
from app.utils import raise_db_error

router = APIRouter(prefix="/api/lectures", tags=["lectures"])

MAX_AUDIO_BYTES = 25 * 1024 * 1024  # 25 MB Groq Whisper limit
ALLOWED_EXTENSIONS = {".mp3", ".wav", ".m4a", ".webm", ".ogg"}
STORAGE_BUCKET = "lecture-audio"


def _safe_filename(filename: str) -> str:
    base = Path(filename or "recording.webm").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned or "recording.webm"


def _signed_audio_url(audio_path: str | None) -> str | None:
    if not audio_path:
        return None
    try:
        res = get_supabase().storage.from_(STORAGE_BUCKET).create_signed_url(
            audio_path, 3600
        )
        if isinstance(res, dict):
            return res.get("signedURL") or res.get("signedUrl")
    except Exception:
        return None
    return None


@router.post("", response_model=Lecture, status_code=status.HTTP_202_ACCEPTED)
async def upload_lecture(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: str = Form(..., min_length=1, max_length=300),
    course_id: UUID | None = Form(default=None),
    language: str = Form(default="auto", max_length=20),
    user: CurrentUser = Depends(get_current_user),
):
    """Upload audio (<= 25 MB), persist to Supabase Storage, and queue AI processing."""
    safe_name = _safe_filename(file.filename or "recording.webm")
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported audio format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}.",
        )

    audio_bytes = await file.read()
    size_bytes = len(audio_bytes)
    if size_bytes == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded audio file is empty.",
        )
    if size_bytes > MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Audio file exceeds the 25 MB limit per lecture (Groq Whisper limit).",
        )

    lecture_id = str(uuid4())
    storage_path = f"{user['id']}/{lecture_id}_{safe_name}"
    supabase = get_supabase()

    try:
        supabase.storage.from_(STORAGE_BUCKET).upload(
            path=storage_path,
            file=audio_bytes,
            file_options={
                "content-type": file.content_type or "application/octet-stream",
                "upsert": "true",
            },
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to upload audio to storage: {exc}",
        ) from exc

    row = {
        "id": lecture_id,
        "user_id": user["id"],
        "course_id": str(course_id) if course_id else None,
        "title": title.strip(),
        "language": (language or "auto").strip(),
        "audio_path": storage_path,
        "file_size_bytes": size_bytes,
        "status": "uploaded",
    }

    try:
        result = supabase.table("lectures").insert(row).execute()
    except APIError as exc:
        raise raise_db_error(exc) from exc

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Lecture record was not created.",
        )

    background_tasks.add_task(
        process_lecture_pipeline,
        lecture_id=lecture_id,
        user_id=user["id"],
        audio_bytes=audio_bytes,
        filename=safe_name,
        language=row["language"],
    )

    return result.data[0]


@router.get("", response_model=list[Lecture])
def list_lectures(
    course_id: UUID | None = None,
    user: CurrentUser = Depends(get_current_user),
):
    try:
        query = (
            get_supabase()
            .table("lectures")
            .select("*")
            .eq("user_id", user["id"])
            .order("created_at", desc=True)
        )
        if course_id is not None:
            query = query.eq("course_id", str(course_id))
        result = query.execute()
    except APIError as exc:
        raise raise_db_error(exc) from exc
    return result.data


@router.get("/{lecture_id}", response_model=LectureDetail)
def get_lecture(lecture_id: UUID, user: CurrentUser = Depends(get_current_user)):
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
        bm_res = (
            supabase.table("bookmarks")
            .select("*")
            .eq("lecture_id", lid)
            .eq("user_id", user["id"])
            .order("timestamp_sec")
            .execute()
        )
        fc_res = (
            supabase.table("flashcards")
            .select("*")
            .eq("lecture_id", lid)
            .eq("user_id", user["id"])
            .order("created_at")
            .execute()
        )
    except APIError as exc:
        raise raise_db_error(exc) from exc

    return {
        **lecture,
        "audio_url": _signed_audio_url(lecture.get("audio_path")),
        "segments": seg_res.data or [],
        "bookmarks": bm_res.data or [],
        "flashcards": fc_res.data or [],
    }


@router.patch("/{lecture_id}/notes", response_model=Lecture)
def update_lecture_notes(
    lecture_id: UUID,
    payload: LectureUpdate,
    user: CurrentUser = Depends(get_current_user),
):
    updates = payload.model_dump(exclude_none=True)
    if "course_id" in updates:
        updates["course_id"] = str(updates["course_id"])
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided to update.",
        )

    try:
        result = (
            get_supabase()
            .table("lectures")
            .update(updates)
            .eq("id", str(lecture_id))
            .eq("user_id", user["id"])
            .execute()
        )
    except APIError as exc:
        raise raise_db_error(exc) from exc

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lecture not found",
        )
    return result.data[0]


@router.delete(
    "/{lecture_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def delete_lecture(lecture_id: UUID, user: CurrentUser = Depends(get_current_user)):
    supabase = get_supabase()
    lid = str(lecture_id)
    try:
        existing = (
            supabase.table("lectures")
            .select("id, audio_path")
            .eq("id", lid)
            .eq("user_id", user["id"])
            .execute()
        )
        if not existing.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Lecture not found",
            )
        audio_path = existing.data[0].get("audio_path")
        supabase.table("lectures").delete().eq("id", lid).eq("user_id", user["id"]).execute()
    except APIError as exc:
        raise raise_db_error(exc) from exc

    if audio_path:
        try:
            supabase.storage.from_(STORAGE_BUCKET).remove([audio_path])
        except Exception:
            pass

    return Response(status_code=status.HTTP_204_NO_CONTENT)

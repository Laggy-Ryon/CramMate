"""Shared helpers for error translation and timestamp formatting."""

from fastapi import HTTPException, status
from postgrest.exceptions import APIError


def raise_db_error(exc: APIError, fallback: str = "Database error") -> HTTPException:
    """Convert a PostgREST APIError into a consistent HTTP 502 exception."""
    return HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=exc.message or fallback,
    )


def format_timestamp(seconds: float | int | None) -> str:
    """Format seconds into MM:SS or HH:MM:SS for transcripts and citations."""
    total = max(0, int(seconds or 0))
    hours, rem = divmod(total, 3600)
    minutes, secs = divmod(rem, 60)
    if hours > 0:
        return f"{hours:02d}:{minutes:02d}:{secs:02d}"
    return f"{minutes:02d}:{secs:02d}"

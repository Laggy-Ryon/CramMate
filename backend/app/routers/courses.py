"""Course endpoints: list, create, delete. All queries are scoped to the caller."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from postgrest.exceptions import APIError

from app.auth import CurrentUser, get_current_user
from app.db import get_supabase
from app.schemas import Course, CourseCreate
from app.utils import raise_db_error

router = APIRouter(prefix="/api/courses", tags=["courses"])


@router.get("", response_model=list[Course])
def list_courses(user: CurrentUser = Depends(get_current_user)):
    try:
        result = (
            get_supabase()
            .table("courses")
            .select("*")
            .eq("user_id", user["id"])
            .order("created_at", desc=True)
            .execute()
        )
    except APIError as exc:
        raise raise_db_error(exc) from exc
    return result.data


@router.post("", response_model=Course, status_code=status.HTTP_201_CREATED)
def create_course(
    payload: CourseCreate,
    user: CurrentUser = Depends(get_current_user),
):
    row = {"user_id": user["id"], **payload.model_dump(exclude_none=True)}
    try:
        result = get_supabase().table("courses").insert(row).execute()
    except APIError as exc:
        raise raise_db_error(exc) from exc
    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Course was not created",
        )
    return result.data[0]


@router.delete(
    "/{course_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def delete_course(course_id: UUID, user: CurrentUser = Depends(get_current_user)):
    try:
        result = (
            get_supabase()
            .table("courses")
            .delete()
            .eq("id", str(course_id))
            .eq("user_id", user["id"])
            .execute()
        )
    except APIError as exc:
        raise raise_db_error(exc) from exc
    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)

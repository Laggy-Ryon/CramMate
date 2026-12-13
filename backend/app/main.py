"""FastAPI entrypoint. Run from backend/: uvicorn app.main:app --reload"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import courses, lectures, search, study

settings = get_settings()
allowed_origins = [
    origin.strip().rstrip("/")
    for origin in settings.frontend_url.split(",")
    if origin.strip()
]

app = FastAPI(
    title="CramMate API",
    description="Multilingual speech-to-text lecture notes organizer with hybrid pgvector search.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins or ["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["meta"])
def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(courses.router)
app.include_router(lectures.router)
app.include_router(search.router)
app.include_router(study.router)

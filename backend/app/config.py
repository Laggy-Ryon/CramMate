"""Application settings, loaded from environment variables and backend/.env."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Supabase
    supabase_url: str
    supabase_service_role_key: str
    supabase_jwt_secret: str = ""

    # Groq (speech-to-text)
    groq_api_key: str
    groq_whisper_model: str = "whisper-large-v3-turbo"

    # Google Gemini (LLM + embeddings)
    gemini_api_key: str
    gemini_llm_model: str = "gemini-3.5-flash-lite"
    gemini_embed_model: str = "gemini-embedding-001"
    gemini_embed_dimensions: int = 768

    # Demo account
    demo_user_email: str = "demo@crammate.app"
    demo_user_password: str = "DemoCramMate!2026"

    # CORS (comma-separated origins supported)
    frontend_url: str = "http://localhost:3000"


@lru_cache
def get_settings() -> Settings:
    return Settings()

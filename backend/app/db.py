"""Supabase client using the service-role key.

The service role bypasses Row Level Security, so every query made through this
client MUST be scoped explicitly with the authenticated user's id.
"""

from functools import lru_cache

from supabase import Client, create_client

from app.config import get_settings


@lru_cache
def get_supabase() -> Client:
    settings = get_settings()
    return create_client(settings.supabase_url, settings.supabase_service_role_key)

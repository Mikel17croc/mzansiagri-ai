"""Supabase clients.

* user_client(token): carries the caller's JWT, so Postgres RLS applies to every query.
  This is the default for all farm data access.
* admin_client(): service-role, bypasses RLS. Used ONLY for: inserting notifications/activity
  logs for an already-verified user, and admin user-management. Never exposed to the frontend.
"""
from functools import lru_cache

from supabase import Client, create_client

from app.core.config import get_settings


def user_client(token: str) -> Client:
    s = get_settings()
    client = create_client(s.supabase_url, s.supabase_anon_key)
    client.postgrest.auth(token)
    return client


@lru_cache
def admin_client() -> Client:
    s = get_settings()
    return create_client(s.supabase_url, s.supabase_service_role_key)

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends

from app.api.deps import dump
from app.core.db import admin_client
from app.core.security import CurrentUser, get_current_user
from app.schemas.misc import ProfileOut, ProfileUpdate

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/me", response_model=ProfileOut)
def me(user: CurrentUser = Depends(get_current_user)):
    row = user.db.table("profiles").select("*").eq("id", user.id).single().execute().data
    # Throttled "last seen" so admin active-user counts are meaningful without a write per request
    last = row.get("last_seen_at")
    stale = not last or datetime.fromisoformat(last.replace("Z", "+00:00")) < datetime.now(timezone.utc) - timedelta(minutes=15)
    if stale:
        admin_client().table("profiles").update({"last_seen_at": datetime.now(timezone.utc).isoformat()}).eq("id", user.id).execute()
    return row


@router.patch("/me", response_model=ProfileOut)
def update_me(body: ProfileUpdate, user: CurrentUser = Depends(get_current_user)):
    data = dump(body, exclude_unset=True)
    if not data:
        return user.db.table("profiles").select("*").eq("id", user.id).single().execute().data
    # RLS + protect_profile_columns trigger make role/status/email unchangeable here regardless of payload.
    return user.db.table("profiles").update(data).eq("id", user.id).execute().data[0]

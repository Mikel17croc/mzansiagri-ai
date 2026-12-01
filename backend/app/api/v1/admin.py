"""Administrator endpoints.

Admins get platform-level aggregates and account management ONLY. There is deliberately no endpoint
(and no RLS policy) that lets an admin read a farmer's finances, health records or AI chats.
"""
from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import Pagination, pagination
from app.core.db import admin_client
from app.core.security import CurrentUser, require_admin
from app.schemas.common import UUID, Page
from app.schemas.misc import AdminStatusUpdate, ProfileOut
from app.services.activity import log_activity

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/dashboard")
def admin_dashboard(admin: CurrentUser = Depends(require_admin)):
    # SECURITY DEFINER functions re-check is_admin() inside the database as well.
    stats = admin.db.rpc("admin_platform_stats").execute().data
    activity = admin.db.rpc("admin_recent_activity", {"p_limit": 20}).execute().data
    return {"stats": stats, "recent_activity": activity}


@router.get("/users", response_model=Page[ProfileOut])
def list_users(
    q: str | None = Query(None, max_length=80),
    status: str | None = Query(None, pattern="^(active|suspended)$"),
    admin: CurrentUser = Depends(require_admin),
    p: Pagination = Depends(pagination),
):
    # Explicit column allow-list: no farm content.
    query = admin_client().table("profiles").select("id,full_name,email,phone,role,status,created_at", count="exact")
    if status:
        query = query.eq("status", status)
    if q:
        term = q.replace(",", " ").replace("(", " ").replace(")", " ")
        query = query.or_(f"full_name.ilike.%{term}%,email.ilike.%{term}%")
    start = (p.page - 1) * p.page_size
    res = query.order("created_at", desc=True).range(start, start + p.page_size - 1).execute()
    return Page(items=res.data or [], total=res.count or 0, page=p.page, page_size=p.page_size)


@router.patch("/users/{user_id}/status", response_model=ProfileOut)
def set_user_status(user_id: UUID, body: AdminStatusUpdate, admin: CurrentUser = Depends(require_admin)):
    uid = str(user_id)
    if uid == admin.id:
        raise HTTPException(400, "You cannot change your own account status.")
    target = admin_client().table("profiles").select("id,role").eq("id", uid).limit(1).execute().data
    if not target:
        raise HTTPException(404, "User not found.")
    if target[0]["role"] == "admin":
        raise HTTPException(403, "Administrator accounts cannot be suspended here.")
    row = (admin_client().table("profiles").update({"status": body.status}).eq("id", uid)
           .execute().data[0])
    log_activity(admin.id, f"admin.user_{body.status}", "profile", uid)
    return row

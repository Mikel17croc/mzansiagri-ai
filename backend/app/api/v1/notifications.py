from fastapi import APIRouter, Depends

from app.api.deps import Pagination, dump, pagination
from app.core.security import CurrentUser, get_current_user
from app.repositories.base import NotificationRepo
from app.schemas.common import UUID, Page
from app.schemas.misc import NotificationOut, NotificationUpdate
from app.services import notifications as svc

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=Page[NotificationOut])
def list_notifications(
    unread_only: bool = False,
    user: CurrentUser = Depends(get_current_user),
    p: Pagination = Depends(pagination),
):
    # Reminders are derived from real breeding/health records and de-duplicated, so syncing on read is safe.
    if p.page == 1:
        try:
            svc.sync_for_user(user)
        except Exception:  # noqa: BLE001  never block the inbox on reminder generation
            pass
    items, total = NotificationRepo(user.db).list(
        eq={"is_read": False if unread_only else None},
        order=("due_date", False), page=p.page, page_size=p.page_size,
    )
    return Page(items=items, total=total, page=p.page, page_size=p.page_size)


@router.get("/unread-count")
def unread_count(user: CurrentUser = Depends(get_current_user)):
    res = user.db.table("notifications").select("id", count="exact").eq("is_read", False).limit(1).execute()
    return {"count": res.count or 0}


@router.post("/read-all")
def mark_all_read(user: CurrentUser = Depends(get_current_user)):
    user.db.table("notifications").update({"is_read": True}).eq("is_read", False).execute()
    return {"message": "All notifications marked as read."}


@router.patch("/{notification_id}", response_model=NotificationOut)
def update_notification(notification_id: UUID, body: NotificationUpdate, user: CurrentUser = Depends(get_current_user)):
    return NotificationRepo(user.db).update(str(notification_id), dump(body))

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import Pagination, dump, pagination
from app.core.security import CurrentUser, get_current_user
from app.repositories.base import HealthRepo, LivestockRepo
from app.schemas.common import UUID, Page
from app.schemas.health import HealthCreate, HealthOut, HealthType, HealthUpdate
from app.services.activity import log_activity

router = APIRouter(prefix="/health", tags=["health"])


@router.get("", response_model=Page[HealthOut])
def list_health(
    farm_id: UUID | None = None,
    livestock_id: UUID | None = None,
    record_type: HealthType | None = None,
    needs_attention: bool | None = None,
    resolved: bool | None = None,
    user: CurrentUser = Depends(get_current_user),
    p: Pagination = Depends(pagination),
):
    items, total = HealthRepo(user.db).list(
        eq={"farm_id": str(farm_id) if farm_id else None,
            "livestock_id": str(livestock_id) if livestock_id else None,
            "record_type": record_type, "needs_attention": needs_attention, "resolved": resolved},
        order=("record_date", True), page=p.page, page_size=p.page_size,
    )
    return Page(items=items, total=total, page=p.page, page_size=p.page_size)


@router.post("", response_model=HealthOut, status_code=201)
def create_health(body: HealthCreate, user: CurrentUser = Depends(get_current_user)):
    animal = LivestockRepo(user.db).get(str(body.livestock_id))
    if animal["farm_id"] != str(body.farm_id):
        raise HTTPException(422, "The animal does not belong to the selected farm.")
    row = HealthRepo(user.db).create(dump(body))
    log_activity(user.id, "health.created", "health", row["id"], row["farm_id"])  # type only, no medical content
    return row


@router.get("/{record_id}", response_model=HealthOut)
def get_health(record_id: UUID, user: CurrentUser = Depends(get_current_user)):
    return HealthRepo(user.db).get(str(record_id))


@router.patch("/{record_id}", response_model=HealthOut)
def update_health(record_id: UUID, body: HealthUpdate, user: CurrentUser = Depends(get_current_user)):
    row = HealthRepo(user.db).update(str(record_id), dump(body, exclude_unset=True))
    log_activity(user.id, "health.updated", "health", row["id"], row["farm_id"])
    return row

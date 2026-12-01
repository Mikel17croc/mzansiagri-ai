from fastapi import APIRouter, Depends, Response

from app.api.deps import Pagination, dump, pagination
from app.core.security import CurrentUser, get_current_user
from app.repositories.base import FarmRepo
from app.schemas.common import UUID, Page
from app.schemas.farm import FarmCreate, FarmOut, FarmUpdate
from app.services.activity import log_activity

router = APIRouter(prefix="/farms", tags=["farms"])


@router.get("", response_model=Page[FarmOut])
def list_farms(user: CurrentUser = Depends(get_current_user), p: Pagination = Depends(pagination)):
    items, total = FarmRepo(user.db).list(order=("name", False), page=p.page, page_size=p.page_size)
    return Page(items=items, total=total, page=p.page, page_size=p.page_size)


@router.post("", response_model=FarmOut, status_code=201)
def create_farm(body: FarmCreate, user: CurrentUser = Depends(get_current_user)):
    # owner_id comes from the verified token, never from the request body
    row = FarmRepo(user.db).create({**dump(body), "owner_id": user.id})
    log_activity(user.id, "farm.created", "farm", row["id"], row["id"])
    return row


@router.get("/{farm_id}", response_model=FarmOut)
def get_farm(farm_id: UUID, user: CurrentUser = Depends(get_current_user)):
    return FarmRepo(user.db).get(str(farm_id))


@router.patch("/{farm_id}", response_model=FarmOut)
def update_farm(farm_id: UUID, body: FarmUpdate, user: CurrentUser = Depends(get_current_user)):
    row = FarmRepo(user.db).update(str(farm_id), dump(body, exclude_unset=True))
    log_activity(user.id, "farm.updated", "farm", row["id"], row["id"])
    return row


@router.delete("/{farm_id}", status_code=204)
def delete_farm(farm_id: UUID, user: CurrentUser = Depends(get_current_user)):
    FarmRepo(user.db).delete(str(farm_id))
    log_activity(user.id, "farm.deleted", "farm", str(farm_id))
    return Response(status_code=204)

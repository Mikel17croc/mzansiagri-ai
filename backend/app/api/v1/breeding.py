from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import Pagination, dump, pagination
from app.core.security import CurrentUser, get_current_user
from app.repositories.base import BreedingRepo
from app.schemas.breeding import BreedingCreate, BreedingOut, BreedingUpdate, KiddingRecord, Outcome
from app.schemas.common import UUID, Page
from app.services import breeding as svc
from app.services.activity import log_activity

router = APIRouter(prefix="/breeding", tags=["breeding"])


def _out(row: dict) -> dict:
    return {**row, "expected_date_is_estimate": True}


@router.get("", response_model=Page[BreedingOut])
def list_breeding(
    farm_id: UUID | None = None,
    female_id: UUID | None = None,
    outcome: Outcome | None = None,
    expected_from: date | None = Query(None, description="Calendar start (expected kidding date)"),
    expected_to: date | None = Query(None, description="Calendar end (expected kidding date)"),
    user: CurrentUser = Depends(get_current_user),
    p: Pagination = Depends(pagination),
):
    items, total = BreedingRepo(user.db).list(
        eq={"farm_id": str(farm_id) if farm_id else None,
            "female_id": str(female_id) if female_id else None, "outcome": outcome},
        gte={"expected_kidding_date": expected_from.isoformat() if expected_from else None},
        lte={"expected_kidding_date": expected_to.isoformat() if expected_to else None},
        order=("mating_date", True), page=p.page, page_size=p.page_size,
    )
    return Page(items=[_out(i) for i in items], total=total, page=p.page, page_size=p.page_size)


@router.post("", response_model=BreedingOut, status_code=201)
def create_breeding(body: BreedingCreate, user: CurrentUser = Depends(get_current_user)):
    svc.validate_pair(user.db, str(body.farm_id), str(body.female_id), str(body.male_id))
    data = dump(body)
    # Server computes the estimate; the client cannot supply it.
    data["expected_kidding_date"] = svc.estimate_kidding_date(body.mating_date).isoformat()
    data["outcome"] = "pending"
    row = BreedingRepo(user.db).create(data)
    log_activity(user.id, "breeding.created", "breeding", row["id"], row["farm_id"])
    return _out(row)


@router.get("/{record_id}", response_model=BreedingOut)
def get_breeding(record_id: UUID, user: CurrentUser = Depends(get_current_user)):
    return _out(BreedingRepo(user.db).get(str(record_id)))


@router.patch("/{record_id}", response_model=BreedingOut)
def update_breeding(record_id: UUID, body: BreedingUpdate, user: CurrentUser = Depends(get_current_user)):
    repo = BreedingRepo(user.db)
    current = repo.get(str(record_id))
    data = dump(body, exclude_unset=True)
    if "mating_date" in data:
        if body.mating_date and body.mating_date > date.today():
            raise HTTPException(422, "mating_date cannot be in the future")
        data["expected_kidding_date"] = svc.estimate_kidding_date(body.mating_date).isoformat()
    if data.get("pregnancy_confirmed") and not data.get("pregnancy_confirmed_date") and not current["pregnancy_confirmed_date"]:
        data["pregnancy_confirmed_date"] = date.today().isoformat()
    if data.get("pregnancy_confirmed") and "outcome" not in data and current["outcome"] == "pending":
        data["outcome"] = "pregnant"
    row = repo.update(str(record_id), data)
    log_activity(user.id, "breeding.updated", "breeding", row["id"], row["farm_id"])
    return _out(row)


@router.post("/{record_id}/kidding", status_code=201)
def record_kidding(record_id: UUID, body: KiddingRecord, user: CurrentUser = Depends(get_current_user)):
    """Record the birth and create the kids as livestock linked to dam and sire."""
    record = BreedingRepo(user.db).get(str(record_id))
    result = svc.register_kidding(user.db, record, body)
    log_activity(user.id, "breeding.kidding_recorded", "breeding", str(record_id), record["farm_id"])
    return {**_out(result)}

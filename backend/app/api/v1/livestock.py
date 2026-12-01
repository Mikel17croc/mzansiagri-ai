from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from app.api.deps import Pagination, dump, pagination
from app.core.security import CurrentUser, get_current_user
from app.repositories.base import BreedingRepo, HealthRepo, LivestockRepo
from app.schemas.breeding import BreedingOut
from app.schemas.common import UUID, Page
from app.schemas.health import HealthOut
from app.schemas.livestock import LivestockCreate, LivestockOut, LivestockUpdate
from app.services.activity import log_activity

router = APIRouter(prefix="/livestock", tags=["livestock"])

SortField = Literal["tag_id", "name", "breed", "date_of_birth", "current_weight_kg", "created_at"]


@router.get("", response_model=Page[LivestockOut])
def list_livestock(
    farm_id: UUID | None = None,
    q: str | None = Query(None, max_length=60),
    breed: str | None = None,
    sex: Literal["female", "male"] | None = None,
    status: Literal["active", "sold", "deceased", "archived"] | None = None,
    sort: SortField = "tag_id",
    desc: bool = False,
    user: CurrentUser = Depends(get_current_user),
    p: Pagination = Depends(pagination),
):
    items, total = LivestockRepo(user.db).list(
        eq={"farm_id": str(farm_id) if farm_id else None, "breed": breed, "sex": sex, "status": status},
        ilike_or=(["tag_id", "name", "description"], q or ""),
        order=(sort, desc), page=p.page, page_size=p.page_size,
    )
    return Page(items=items, total=total, page=p.page, page_size=p.page_size)


@router.post("", response_model=LivestockOut, status_code=201)
def create_animal(body: LivestockCreate, user: CurrentUser = Depends(get_current_user)):
    repo = LivestockRepo(user.db)
    data = dump(body)
    _check_parents(repo, data)
    row = repo.create(data)  # duplicate (farm_id, tag_id) -> 409 via unique constraint
    log_activity(user.id, "livestock.created", "livestock", row["id"], row["farm_id"])
    return row


@router.get("/{animal_id}", response_model=LivestockOut)
def get_animal(animal_id: UUID, user: CurrentUser = Depends(get_current_user)):
    return LivestockRepo(user.db).get(str(animal_id))


@router.get("/{animal_id}/history")
def animal_history(animal_id: UUID, user: CurrentUser = Depends(get_current_user)):
    """Everything about one animal: health records, breeding (as dam or sire), offspring."""
    aid = str(animal_id)
    animal = LivestockRepo(user.db).get(aid)
    health = user.db.table("health_records").select("*").eq("livestock_id", aid).order("record_date", desc=True).execute().data
    breeding = (user.db.table("breeding_records").select("*")
                .or_(f"female_id.eq.{aid},male_id.eq.{aid}").order("mating_date", desc=True).execute().data)
    offspring = (user.db.table("livestock").select("id,tag_id,name,sex,date_of_birth,status")
                 .or_(f"mother_id.eq.{aid},father_id.eq.{aid}").execute().data)
    parents = []
    for pid in (animal.get("mother_id"), animal.get("father_id")):
        if pid:
            parents.append(user.db.table("livestock").select("id,tag_id,name,sex").eq("id", pid).execute().data)
    return {"health": health, "breeding": breeding, "offspring": offspring,
            "parents": [x[0] for x in parents if x]}


@router.patch("/{animal_id}", response_model=LivestockOut)
def update_animal(animal_id: UUID, body: LivestockUpdate, user: CurrentUser = Depends(get_current_user)):
    repo = LivestockRepo(user.db)
    data = dump(body, exclude_unset=True)
    if data.get("mother_id") or data.get("father_id"):
        if str(animal_id) in (data.get("mother_id"), data.get("father_id")):
            raise HTTPException(422, "An animal cannot be its own parent.")
        current = repo.get(str(animal_id))
        _check_parents(repo, {**data, "farm_id": current["farm_id"]})
    row = repo.update(str(animal_id), data)
    log_activity(user.id, "livestock.updated", "livestock", row["id"], row["farm_id"])
    return row


@router.delete("/{animal_id}", status_code=204)
def delete_animal(animal_id: UUID, hard: bool = False, user: CurrentUser = Depends(get_current_user)):
    """Default: archive (keeps history). hard=true permanently deletes the animal and its linked records."""
    repo = LivestockRepo(user.db)
    if hard:
        repo.delete(str(animal_id))
        log_activity(user.id, "livestock.deleted", "livestock", str(animal_id))
    else:
        row = repo.update(str(animal_id), {"status": "archived"})
        log_activity(user.id, "livestock.archived", "livestock", row["id"], row["farm_id"])
    return Response(status_code=204)


def _check_parents(repo: LivestockRepo, data: dict) -> None:
    for field, sex in (("mother_id", "female"), ("father_id", "male")):
        pid = data.get(field)
        if not pid:
            continue
        parent = repo.get(pid)
        if parent["farm_id"] != data["farm_id"]:
            raise HTTPException(422, f"{field} must belong to the same farm.")
        if parent["sex"] != sex:
            raise HTTPException(422, f"{field} must be a {sex}.")

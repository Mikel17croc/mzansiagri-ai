from datetime import date, timedelta

from fastapi import HTTPException

from app.core.config import get_settings
from app.repositories.base import LivestockRepo, OffspringRepo
from app.schemas.breeding import KiddingRecord


def estimate_kidding_date(mating_date: date) -> date:
    """ESTIMATE ONLY: goat gestation is roughly 150 days (range ~145-155)."""
    return mating_date + timedelta(days=get_settings().goat_gestation_days)


def validate_pair(db, farm_id: str, female_id: str, male_id: str) -> tuple[dict, dict]:
    """Both animals must exist on this farm (RLS already hides other farms), be the right sex and active."""
    repo = LivestockRepo(db)
    female, male = repo.get(female_id), repo.get(male_id)
    if female["farm_id"] != farm_id or male["farm_id"] != farm_id:
        raise HTTPException(422, "Both animals must belong to the selected farm.")
    if female["sex"] != "female":
        raise HTTPException(422, "The selected dam must be a female.")
    if male["sex"] != "male":
        raise HTTPException(422, "The selected sire must be a male.")
    if female["status"] != "active" or male["status"] != "active":
        raise HTTPException(422, "Both animals must be active.")
    return female, male


def register_kidding(db, record: dict, payload: KiddingRecord) -> dict:
    """Store birth details, register each kid as livestock (linked to dam and sire) and link offspring."""
    if payload.birth_date <= date.fromisoformat(record["mating_date"]):
        raise HTTPException(422, "Birth date must be after the mating date.")
    if payload.birth_date > date.today():
        raise HTTPException(422, "Birth date cannot be in the future.")
    if record["outcome"] == "kidded":
        raise HTTPException(409, "Birth has already been recorded for this mating.")

    livestock, offspring = LivestockRepo(db), OffspringRepo(db)
    dam = livestock.get(record["female_id"])
    created = []
    for kid in payload.kids:
        animal = livestock.create({
            "farm_id": record["farm_id"],
            "tag_id": kid.tag_id,
            "name": kid.name,
            "species": dam["species"],
            "breed": dam["breed"],
            "sex": kid.sex,
            "date_of_birth": payload.birth_date.isoformat(),
            "mother_id": record["female_id"],
            "father_id": record["male_id"],
            "status": "active" if kid.survived else "deceased",
            "current_weight_kg": str(kid.birth_weight_kg) if kid.birth_weight_kg else None,
        })
        offspring.create({
            "breeding_id": record["id"], "livestock_id": animal["id"],
            "birth_weight_kg": str(kid.birth_weight_kg) if kid.birth_weight_kg else None,
            "survived": kid.survived,
        })
        created.append(animal)

    update = {
        "actual_birth_date": payload.birth_date.isoformat(),
        "kids_born": len(payload.kids),
        "complications": payload.complications,
        "outcome": "kidded",
        "pregnancy_confirmed": True,
    }
    updated = db.table("breeding_records").update(update).eq("id", record["id"]).execute().data[0]
    updated["offspring"] = created
    return updated

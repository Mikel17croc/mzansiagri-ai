from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import ORM, UUID, Decimal, date, datetime

Outcome = Literal["pending", "pregnant", "kidded", "not_pregnant", "aborted", "lost"]


class BreedingCreate(BaseModel):
    farm_id: UUID
    female_id: UUID
    male_id: UUID
    mating_date: date
    notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def _check(self):
        if self.female_id == self.male_id:
            raise ValueError("female and male must be different animals")
        if self.mating_date > date.today():
            raise ValueError("mating_date cannot be in the future")
        return self


class BreedingUpdate(BaseModel):
    mating_date: date | None = None
    pregnancy_confirmed: bool | None = None
    pregnancy_confirmed_date: date | None = None
    actual_birth_date: date | None = None
    kids_born: int | None = Field(default=None, ge=0, le=8)
    complications: str | None = None
    outcome: Outcome | None = None
    notes: str | None = None


class BreedingOut(ORM):
    id: UUID
    farm_id: UUID
    female_id: UUID
    male_id: UUID
    mating_date: date
    expected_kidding_date: date  # ESTIMATE (mating + ~150 days)
    expected_date_is_estimate: bool = True
    pregnancy_confirmed: bool
    pregnancy_confirmed_date: date | None = None
    actual_birth_date: date | None = None
    kids_born: int | None = None
    complications: str | None = None
    outcome: str
    notes: str | None = None
    created_at: datetime
    updated_at: datetime


class KidCreate(BaseModel):
    tag_id: str = Field(min_length=1, max_length=50)
    name: str | None = None
    sex: Literal["female", "male"]
    birth_weight_kg: Decimal | None = Field(default=None, gt=0, le=15)
    survived: bool = True


class KiddingRecord(BaseModel):
    """Record the birth and register offspring as livestock linked to both parents."""
    birth_date: date
    complications: str | None = None
    kids: list[KidCreate] = Field(default_factory=list, max_length=8)

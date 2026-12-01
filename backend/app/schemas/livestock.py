from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import ORM, UUID, Decimal, date, datetime

Breed = Literal["Boer Goat", "Kalahari Red", "Savanna Goat", "Indigenous Veld Goat", "Saanen", "Toggenburg", "Other"]
Sex = Literal["female", "male"]
AnimalStatus = Literal["active", "sold", "deceased", "archived"]
Ownership = Literal["owned", "leased", "shared"]


class LivestockBase(BaseModel):
    tag_id: str = Field(min_length=1, max_length=50)
    name: str | None = Field(default=None, max_length=100)
    species: Literal["goat", "cattle", "sheep", "other"] = "goat"
    breed: Breed = "Other"
    sex: Sex
    date_of_birth: date | None = None
    acquisition_date: date | None = None
    acquisition_source: str | None = Field(default=None, max_length=200)
    current_weight_kg: Decimal | None = Field(default=None, gt=0, le=2000)
    description: str | None = Field(default=None, max_length=1000)
    mother_id: UUID | None = None
    father_id: UUID | None = None
    ownership_status: Ownership = "owned"
    photo_url: str | None = None
    notes: str | None = Field(default=None, max_length=4000)
    status: AnimalStatus = "active"


class LivestockCreate(LivestockBase):
    farm_id: UUID

    @model_validator(mode="after")
    def _dates(self):
        if self.date_of_birth and self.date_of_birth > date.today():
            raise ValueError("date_of_birth cannot be in the future")
        if self.date_of_birth and self.acquisition_date and self.acquisition_date < self.date_of_birth:
            raise ValueError("acquisition_date cannot be before date_of_birth")
        return self


class LivestockUpdate(BaseModel):
    tag_id: str | None = Field(default=None, min_length=1, max_length=50)
    name: str | None = None
    breed: Breed | None = None
    sex: Sex | None = None
    date_of_birth: date | None = None
    acquisition_date: date | None = None
    acquisition_source: str | None = None
    current_weight_kg: Decimal | None = Field(default=None, gt=0, le=2000)
    description: str | None = None
    mother_id: UUID | None = None
    father_id: UUID | None = None
    ownership_status: Ownership | None = None
    photo_url: str | None = None
    notes: str | None = None
    status: AnimalStatus | None = None


class LivestockOut(ORM):
    id: UUID
    farm_id: UUID
    tag_id: str
    name: str | None = None
    species: str
    breed: str
    sex: str
    date_of_birth: date | None = None
    acquisition_date: date | None = None
    acquisition_source: str | None = None
    current_weight_kg: Decimal | None = None
    description: str | None = None
    mother_id: UUID | None = None
    father_id: UUID | None = None
    ownership_status: str
    photo_url: str | None = None
    notes: str | None = None
    status: str
    created_at: datetime
    updated_at: datetime

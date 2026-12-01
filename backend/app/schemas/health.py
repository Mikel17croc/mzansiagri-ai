from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import ORM, UUID, date, datetime

HealthType = Literal["vaccination", "deworming", "vet_visit", "treatment", "disease", "observation"]


class HealthCreate(BaseModel):
    farm_id: UUID
    livestock_id: UUID
    record_type: HealthType
    title: str = Field(min_length=1, max_length=200)
    symptoms: str | None = Field(default=None, max_length=2000)
    medication: str | None = Field(default=None, max_length=200)
    dosage: str | None = Field(default=None, max_length=200)
    record_date: date
    follow_up_date: date | None = None
    needs_attention: bool = False
    vet_name: str | None = Field(default=None, max_length=150)
    vet_notes: str | None = Field(default=None, max_length=4000)

    @model_validator(mode="after")
    def _check(self):
        if self.follow_up_date and self.follow_up_date < self.record_date:
            raise ValueError("follow_up_date cannot be before record_date")
        return self


class HealthUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    symptoms: str | None = None
    medication: str | None = None
    dosage: str | None = None
    record_date: date | None = None
    follow_up_date: date | None = None
    needs_attention: bool | None = None
    vet_name: str | None = None
    vet_notes: str | None = None
    resolved: bool | None = None


class HealthOut(ORM):
    id: UUID
    farm_id: UUID
    livestock_id: UUID
    record_type: str
    title: str
    symptoms: str | None = None
    medication: str | None = None
    dosage: str | None = None
    record_date: date
    follow_up_date: date | None = None
    needs_attention: bool
    vet_name: str | None = None
    vet_notes: str | None = None
    resolved: bool
    created_at: datetime
    updated_at: datetime

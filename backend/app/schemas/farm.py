from pydantic import BaseModel, Field

from app.schemas.common import ORM, UUID, Decimal, Province, datetime


class FarmCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    province: Province
    municipality: str | None = Field(default=None, max_length=150)
    location: str | None = Field(default=None, max_length=300)
    size_hectares: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    description: str | None = Field(default=None, max_length=2000)
    livestock_categories: list[str] = ["goats"]


class FarmUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=150)
    province: Province | None = None
    municipality: str | None = None
    location: str | None = None
    size_hectares: Decimal | None = Field(default=None, ge=0)
    description: str | None = None
    livestock_categories: list[str] | None = None


class FarmOut(ORM):
    id: UUID
    owner_id: UUID
    name: str
    province: str
    municipality: str | None = None
    location: str | None = None
    size_hectares: Decimal | None = None
    description: str | None = None
    livestock_categories: list[str] = []
    created_at: datetime
    updated_at: datetime

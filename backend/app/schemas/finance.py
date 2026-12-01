from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import ORM, UUID, Decimal, date, datetime

TxType = Literal["income", "expense"]
INCOME_CATEGORIES = ["livestock_sales", "breeding_services", "milk_sales", "other_income"]
EXPENSE_CATEGORIES = [
    "animal_feed", "veterinary", "medication", "livestock_purchases",
    "infrastructure", "labour", "transport", "equipment", "other_expense",
]


class TransactionCreate(BaseModel):
    farm_id: UUID
    livestock_id: UUID | None = None
    type: TxType
    category: str
    description: str | None = Field(default=None, max_length=300)
    amount_zar: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    transaction_date: date
    notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def _category(self):
        allowed = INCOME_CATEGORIES if self.type == "income" else EXPENSE_CATEGORIES
        if self.category not in allowed:
            raise ValueError(f"category '{self.category}' is not valid for {self.type}")
        return self


class TransactionUpdate(BaseModel):
    livestock_id: UUID | None = None
    description: str | None = None
    amount_zar: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    transaction_date: date | None = None
    category: str | None = None
    notes: str | None = None


class TransactionOut(ORM):
    id: UUID
    farm_id: UUID
    livestock_id: UUID | None = None
    type: str
    category: str
    description: str | None = None
    amount_zar: Decimal
    transaction_date: date
    notes: str | None = None
    created_at: datetime
    updated_at: datetime

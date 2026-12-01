from datetime import date, timedelta
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.schemas.breeding import BreedingCreate
from app.schemas.finance import TransactionCreate
from app.schemas.health import HealthCreate
from app.schemas.livestock import LivestockCreate
from app.schemas.misc import ProfileUpdate


def test_income_category_cannot_be_used_for_expense():
    with pytest.raises(ValidationError):
        TransactionCreate(farm_id=uuid4(), type="expense", category="milk_sales", amount_zar="10", transaction_date=date.today())


def test_amount_must_be_positive_and_two_decimals():
    base = dict(farm_id=uuid4(), type="income", category="milk_sales", transaction_date=date.today())
    with pytest.raises(ValidationError):
        TransactionCreate(amount_zar="0", **base)
    with pytest.raises(ValidationError):
        TransactionCreate(amount_zar="10.123", **base)
    assert TransactionCreate(amount_zar="10.12", **base).amount_zar


def test_breeding_same_animal_rejected():
    a = uuid4()
    with pytest.raises(ValidationError):
        BreedingCreate(farm_id=uuid4(), female_id=a, male_id=a, mating_date=date.today())


def test_mating_date_in_future_rejected():
    with pytest.raises(ValidationError):
        BreedingCreate(farm_id=uuid4(), female_id=uuid4(), male_id=uuid4(), mating_date=date.today() + timedelta(days=1))


def test_animal_dob_future_and_acquisition_before_birth_rejected():
    base = dict(farm_id=uuid4(), tag_id="G1", sex="female")
    with pytest.raises(ValidationError):
        LivestockCreate(date_of_birth=date.today() + timedelta(days=2), **base)
    with pytest.raises(ValidationError):
        LivestockCreate(date_of_birth=date(2026, 5, 1), acquisition_date=date(2026, 4, 1), **base)


def test_unknown_breed_rejected():
    with pytest.raises(ValidationError):
        LivestockCreate(farm_id=uuid4(), tag_id="G1", sex="male", breed="Dragon Goat")


def test_followup_before_record_rejected():
    with pytest.raises(ValidationError):
        HealthCreate(farm_id=uuid4(), livestock_id=uuid4(), record_type="vaccination", title="x",
                     record_date=date(2026, 5, 10), follow_up_date=date(2026, 5, 1))


def test_profile_update_ignores_role_escalation_fields():
    body = ProfileUpdate.model_validate({"full_name": "X", "role": "admin", "status": "active"})
    assert "role" not in body.model_dump(exclude_unset=True)
    assert set(body.model_dump(exclude_unset=True)) == {"full_name"}

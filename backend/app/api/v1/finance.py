from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Response

from app.api.deps import Pagination, dump, pagination
from app.core.security import CurrentUser, get_current_user
from app.repositories.base import FinanceRepo, LivestockRepo
from app.schemas.common import UUID, Page
from app.schemas.finance import EXPENSE_CATEGORIES, INCOME_CATEGORIES, TransactionCreate, TransactionOut, TransactionUpdate, TxType
from app.services.activity import log_activity

router = APIRouter(prefix="/finance", tags=["finance"])


@router.get("/categories")
def categories():
    return {"income": INCOME_CATEGORIES, "expense": EXPENSE_CATEGORIES}


@router.get("", response_model=Page[TransactionOut])
def list_transactions(
    farm_id: UUID | None = None,
    type: TxType | None = None,
    category: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    user: CurrentUser = Depends(get_current_user),
    p: Pagination = Depends(pagination),
):
    items, total = FinanceRepo(user.db).list(
        eq={"farm_id": str(farm_id) if farm_id else None, "type": type, "category": category},
        gte={"transaction_date": date_from.isoformat() if date_from else None},
        lte={"transaction_date": date_to.isoformat() if date_to else None},
        order=("transaction_date", True), page=p.page, page_size=p.page_size,
    )
    return Page(items=items, total=total, page=p.page, page_size=p.page_size)


@router.post("", response_model=TransactionOut, status_code=201)
def create_transaction(body: TransactionCreate, user: CurrentUser = Depends(get_current_user)):
    if body.livestock_id:
        animal = LivestockRepo(user.db).get(str(body.livestock_id))
        if animal["farm_id"] != str(body.farm_id):
            raise HTTPException(422, "The animal does not belong to the selected farm.")
    row = FinanceRepo(user.db).create({**dump(body), "created_by": user.id})
    log_activity(user.id, "finance.created", "transaction", row["id"], row["farm_id"])  # no amounts logged
    return row


@router.patch("/{transaction_id}", response_model=TransactionOut)
def update_transaction(transaction_id: UUID, body: TransactionUpdate, user: CurrentUser = Depends(get_current_user)):
    repo = FinanceRepo(user.db)
    current = repo.get(str(transaction_id))
    data = dump(body, exclude_unset=True)
    if "category" in data:
        allowed = INCOME_CATEGORIES if current["type"] == "income" else EXPENSE_CATEGORIES
        if data["category"] not in allowed:
            raise HTTPException(422, f"Category is not valid for {current['type']}.")
    row = repo.update(str(transaction_id), data)
    log_activity(user.id, "finance.updated", "transaction", row["id"], row["farm_id"])
    return row


@router.delete("/{transaction_id}", status_code=204)
def delete_transaction(transaction_id: UUID, user: CurrentUser = Depends(get_current_user)):
    FinanceRepo(user.db).delete(str(transaction_id))
    log_activity(user.id, "finance.deleted", "transaction", str(transaction_id))
    return Response(status_code=204)

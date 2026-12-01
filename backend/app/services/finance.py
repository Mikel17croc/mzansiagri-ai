"""Financial calculations. Single source of truth, used by the API AND the AI assistant.
All figures are ACTUALS from recorded transactions; nothing here is a forecast."""
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal

from app.repositories.base import FinanceRepo


def _d(v) -> Decimal:
    return Decimal(str(v))


def summarise(rows: list[dict]) -> dict:
    income = sum((_d(r["amount_zar"]) for r in rows if r["type"] == "income"), Decimal("0"))
    expenses = sum((_d(r["amount_zar"]) for r in rows if r["type"] == "expense"), Decimal("0"))
    net = income - expenses
    by_cat: dict[str, Decimal] = defaultdict(Decimal)
    for r in rows:
        by_cat[f'{r["type"]}:{r["category"]}'] += _d(r["amount_zar"])
    margin = (net / income * 100).quantize(Decimal("0.1")) if income > 0 else None
    return {
        "total_income": income, "total_expenses": expenses, "net_profit": net,
        "profit_margin_pct": margin,  # None when there is no income (avoid divide-by-zero)
        "is_profitable": net > 0,
        "transaction_count": len(rows),
        "by_category": [{"type": k.split(":")[0], "category": k.split(":")[1], "total": v}
                        for k, v in sorted(by_cat.items())],
    }


def monthly_series(rows: list[dict]) -> list[dict]:
    buckets: dict[str, dict[str, Decimal]] = defaultdict(lambda: {"income": Decimal("0"), "expenses": Decimal("0")})
    for r in rows:
        month = r["transaction_date"][:7]
        key = "income" if r["type"] == "income" else "expenses"
        buckets[month][key] += _d(r["amount_zar"])
    return [{"month": m, "income": v["income"], "expenses": v["expenses"], "net": v["income"] - v["expenses"]}
            for m, v in sorted(buckets.items())]


def fetch_range(db, farm_id: str | None, start: date | None, end: date | None) -> list[dict]:
    q = db.table(FinanceRepo.table).select("*")
    if farm_id:
        q = q.eq("farm_id", farm_id)
    if start:
        q = q.gte("transaction_date", start.isoformat())
    if end:
        q = q.lte("transaction_date", end.isoformat())
    return q.order("transaction_date").limit(10000).execute().data or []


def month_bounds(today: date) -> tuple[date, date]:
    start = today.replace(day=1)
    nxt = (start.replace(day=28) + timedelta(days=4)).replace(day=1)
    return start, nxt - timedelta(days=1)

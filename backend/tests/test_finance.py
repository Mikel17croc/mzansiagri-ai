from datetime import date
from decimal import Decimal

from app.services import finance as fin


def tx(t, cat, amt, d="2026-11-05"):
    return {"type": t, "category": cat, "amount_zar": amt, "transaction_date": d}


def test_net_profit_is_income_minus_expenses():
    s = fin.summarise([tx("income", "livestock_sales", "5000.00"), tx("expense", "animal_feed", "1250.50"),
                       tx("expense", "veterinary", "300.00")])
    assert s["total_income"] == Decimal("5000.00")
    assert s["total_expenses"] == Decimal("1550.50")
    assert s["net_profit"] == Decimal("3449.50")
    assert s["is_profitable"] is True
    assert s["profit_margin_pct"] == Decimal("69.0")


def test_decimal_precision_no_float_drift():
    s = fin.summarise([tx("income", "milk_sales", "0.10"), tx("income", "milk_sales", "0.20")])
    assert s["total_income"] == Decimal("0.30")


def test_no_income_gives_no_margin_instead_of_crash():
    s = fin.summarise([tx("expense", "labour", "100")])
    assert s["profit_margin_pct"] is None and s["net_profit"] == Decimal("-100") and not s["is_profitable"]


def test_empty_is_zero():
    s = fin.summarise([])
    assert s["total_income"] == 0 and s["net_profit"] == 0 and s["transaction_count"] == 0


def test_monthly_series_groups_and_sorts():
    rows = [tx("income", "livestock_sales", "100", "2026-10-30"), tx("expense", "labour", "40", "2026-10-02"),
            tx("income", "milk_sales", "10", "2026-09-15")]
    series = fin.monthly_series(rows)
    assert [m["month"] for m in series] == ["2026-09", "2026-10"]
    assert series[1]["net"] == Decimal("60")


def test_month_bounds_handles_december_and_leap_february():
    assert fin.month_bounds(date(2026, 12, 15)) == (date(2026, 12, 1), date(2026, 12, 31))
    assert fin.month_bounds(date(2028, 2, 10)) == (date(2028, 2, 1), date(2028, 2, 29))

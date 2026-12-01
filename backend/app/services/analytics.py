"""Dashboard statistics, all derived from real records."""
from collections import Counter, defaultdict
from datetime import date, timedelta

from app.services import finance as fin

BREEDING_AGE_DAYS = 210  # ~7 months: an animal counts as breeding-age at or beyond this (or if DOB unknown)


def _is_breeding_age(a: dict, today: date) -> bool:
    dob = a.get("date_of_birth")
    if not dob:
        return True
    return (today - date.fromisoformat(dob)).days >= BREEDING_AGE_DAYS


def livestock_stats(animals: list[dict], today: date | None = None) -> dict:
    today = today or date.today()
    active = [a for a in animals if a["status"] == "active"]
    goats = [a for a in active if a["species"] == "goat"]
    return {
        "total_livestock": len(active),
        "total_goats": len(goats),
        "breeding_females": sum(1 for a in goats if a["sex"] == "female" and _is_breeding_age(a, today)),
        "breeding_males": sum(1 for a in goats if a["sex"] == "male" and _is_breeding_age(a, today)),
        "by_breed": [{"breed": b, "count": c} for b, c in Counter(a["breed"] for a in active).most_common()],
        "by_sex": [{"sex": s, "count": c} for s, c in Counter(a["sex"] for a in active).items()],
        "by_status": [{"status": s, "count": c} for s, c in Counter(a["status"] for a in animals).items()],
    }


def breeding_stats(records: list[dict], today: date | None = None) -> dict:
    today = today or date.today()
    pregnant = [r for r in records if r["pregnancy_confirmed"] and not r["actual_birth_date"]
                and r["outcome"] in ("pending", "pregnant")]
    recent_cut = today - timedelta(days=30)
    recent_births = [r for r in records if r["actual_birth_date"]
                     and date.fromisoformat(r["actual_birth_date"]) >= recent_cut]
    upcoming = sorted(
        (r for r in records if not r["actual_birth_date"] and r["outcome"] in ("pending", "pregnant")
         and date.fromisoformat(r["expected_kidding_date"]) >= today - timedelta(days=14)),
        key=lambda r: r["expected_kidding_date"])
    activity: dict[str, dict[str, int]] = defaultdict(lambda: {"matings": 0, "births": 0})
    for r in records:
        activity[r["mating_date"][:7]]["matings"] += 1
        if r["actual_birth_date"]:
            activity[r["actual_birth_date"][:7]]["births"] += r["kids_born"] or 0
    return {
        "pregnant_animals": len(pregnant),
        "recent_births": sum(r["kids_born"] or 0 for r in recent_births),
        "upcoming_kidding": upcoming[:10],
        "activity_by_month": [{"month": m, **v} for m, v in sorted(activity.items())][-12:],
    }


def health_attention(records: list[dict], today: date | None = None) -> dict:
    today = today or date.today()
    open_flags = [r for r in records if r["needs_attention"] and not r["resolved"]]
    overdue = [r for r in records if not r["resolved"] and r["follow_up_date"]
               and date.fromisoformat(r["follow_up_date"]) < today]
    animals = {r["livestock_id"] for r in open_flags} | {r["livestock_id"] for r in overdue}
    return {"animals_needing_attention": len(animals), "flagged_records": len(open_flags), "overdue_followups": len(overdue)}


def dashboard(db, farm_id: str | None, today: date | None = None) -> dict:
    today = today or date.today()

    def scoped(table: str, order: str | None = None):
        q = db.table(table).select("*")
        if farm_id:
            q = q.eq("farm_id", farm_id)
        return (q.order(order) if order else q).limit(10000).execute().data or []

    animals = scoped("livestock")
    breeding = scoped("breeding_records")
    health = scoped("health_records")
    m_start, m_end = fin.month_bounds(today)
    twelve_ago = (today.replace(day=1) - timedelta(days=330)).replace(day=1)
    tx = fin.fetch_range(db, farm_id, twelve_ago, m_end)
    month_tx = [t for t in tx if m_start.isoformat() <= t["transaction_date"] <= m_end.isoformat()]
    month = fin.summarise(month_tx)

    logs_q = db.table("activity_logs").select("id,action,entity_type,created_at").order("created_at", desc=True).limit(10)
    return {
        "livestock": livestock_stats(animals, today),
        "breeding": breeding_stats(breeding, today),
        "health": health_attention(health, today),
        "finance": {
            "month": m_start.strftime("%Y-%m"),
            "monthly_income": month["total_income"],
            "monthly_expenses": month["total_expenses"],
            "net_profit": month["net_profit"],
            "series": fin.monthly_series(tx),
        },
        "recent_activity": logs_q.execute().data or [],
        "has_data": bool(animals or tx),
    }

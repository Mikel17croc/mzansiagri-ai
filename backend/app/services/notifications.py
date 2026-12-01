"""Generate in-app reminders from real records. Idempotent via notifications.source_key."""
from datetime import date, timedelta

from app.core.db import admin_client

KIDDING_WINDOW_DAYS = 14
FOLLOWUP_WINDOW_DAYS = 7

_HEALTH_TYPE = {"vaccination": "vaccination", "deworming": "deworming"}


def build_reminders(user_id: str, breeding: list[dict], health: list[dict],
                    animal_tags: dict[str, str], today: date | None = None) -> list[dict]:
    today = today or date.today()
    out: list[dict] = []
    for r in breeding:
        if r["actual_birth_date"] or r["outcome"] not in ("pending", "pregnant"):
            continue
        due = date.fromisoformat(r["expected_kidding_date"])
        if today - timedelta(days=7) <= due <= today + timedelta(days=KIDDING_WINDOW_DAYS):
            tag = animal_tags.get(r["female_id"], "a doe")
            out.append({
                "user_id": user_id, "farm_id": r["farm_id"], "type": "kidding",
                "title": f"Kidding expected soon: {tag}",
                "message": f"Estimated kidding date is {due.isoformat()} (an estimate, roughly 150 days after mating). "
                           "Watch closely from a few days before.",
                "due_date": due.isoformat(), "source_key": f"kidding:{r['id']}",
            })
    for h in health:
        if h["resolved"] or not h["follow_up_date"]:
            continue
        due = date.fromisoformat(h["follow_up_date"])
        if due <= today + timedelta(days=FOLLOWUP_WINDOW_DAYS):
            tag = animal_tags.get(h["livestock_id"], "an animal")
            overdue = due < today
            out.append({
                "user_id": user_id, "farm_id": h["farm_id"],
                "type": _HEALTH_TYPE.get(h["record_type"], "vet_followup"),
                "title": f"{'Overdue: ' if overdue else ''}{h['title']} ({tag})",
                "message": f"Follow-up {'was due' if overdue else 'due'} {due.isoformat()}.",
                "due_date": due.isoformat(), "source_key": f"health:{h['id']}:{due.isoformat()}",
            })
    return out


def sync_for_user(user, today: date | None = None) -> int:
    """Read with the user's RLS client, write with the service client (user_id is the verified caller)."""
    breeding = user.db.table("breeding_records").select("*").is_("actual_birth_date", "null").limit(2000).execute().data or []
    health = user.db.table("health_records").select("*").eq("resolved", False).not_.is_("follow_up_date", "null").limit(2000).execute().data or []
    animals = user.db.table("livestock").select("id,tag_id,name").limit(5000).execute().data or []
    tags = {a["id"]: (a.get("name") or a["tag_id"]) for a in animals}
    items = build_reminders(user.id, breeding, health, tags, today)
    if not items:
        return 0
    admin_client().table("notifications").upsert(items, on_conflict="user_id,source_key", ignore_duplicates=True).execute()
    return len(items)

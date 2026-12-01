from datetime import date, timedelta

from app.services import analytics, notifications
from app.services.breeding import estimate_kidding_date

TODAY = date(2026, 11, 30)


def animal(**kw):
    base = dict(id="a", species="goat", breed="Boer Goat", sex="female", status="active", date_of_birth="2025-01-01")
    return {**base, **kw}


def test_kidding_date_is_mating_plus_150_days():
    assert estimate_kidding_date(date(2026, 1, 1)) == date(2026, 5, 31)
    assert estimate_kidding_date(date(2026, 11, 30)) == date(2027, 4, 29)


def test_livestock_stats_counts_only_active_and_respects_breeding_age():
    animals = [
        animal(id="1"), animal(id="2", sex="male"),
        animal(id="3", date_of_birth=(TODAY - timedelta(days=60)).isoformat()),  # kid: not breeding age
        animal(id="4", status="sold"),
        animal(id="5", sex="male", date_of_birth=None),  # unknown DOB counts as breeding age
    ]
    s = analytics.livestock_stats(animals, TODAY)
    assert s["total_livestock"] == 4 and s["total_goats"] == 4
    assert s["breeding_females"] == 1 and s["breeding_males"] == 2


def rec(**kw):
    base = dict(id="r", farm_id="f", female_id="a", male_id="b", mating_date="2026-07-01",
                expected_kidding_date="2026-11-28", pregnancy_confirmed=True, actual_birth_date=None,
                kids_born=None, outcome="pregnant")
    return {**base, **kw}


def test_breeding_stats_pregnant_births_and_upcoming():
    records = [rec(id="1"),
               rec(id="2", actual_birth_date="2026-11-20", kids_born=2, outcome="kidded"),
               rec(id="3", actual_birth_date="2026-01-10", kids_born=3, outcome="kidded", mating_date="2025-08-12")]
    s = analytics.breeding_stats(records, TODAY)
    assert s["pregnant_animals"] == 1
    assert s["recent_births"] == 2  # only the birth within the last 30 days
    assert [r["id"] for r in s["upcoming_kidding"]] == ["1"]


def test_health_attention_counts_distinct_animals():
    h = [dict(livestock_id="a", needs_attention=True, resolved=False, follow_up_date=None),
         dict(livestock_id="a", needs_attention=False, resolved=False, follow_up_date="2026-11-01"),
         dict(livestock_id="b", needs_attention=False, resolved=False, follow_up_date="2026-12-31"),
         dict(livestock_id="c", needs_attention=True, resolved=True, follow_up_date=None)]
    s = analytics.health_attention(h, TODAY)
    assert s["animals_needing_attention"] == 1 and s["overdue_followups"] == 1 and s["flagged_records"] == 1


def test_reminders_are_idempotent_keys_and_windowed():
    breeding = [rec(id="1", expected_kidding_date="2026-12-05"),  # in window
                rec(id="2", expected_kidding_date="2027-03-01"),  # too far away
                rec(id="3", expected_kidding_date="2026-12-05", actual_birth_date="2026-12-01")]  # done
    health = [dict(id="h1", farm_id="f", livestock_id="a", record_type="vaccination", title="CDT booster",
                   follow_up_date="2026-12-02", resolved=False),
              dict(id="h2", farm_id="f", livestock_id="a", record_type="treatment", title="x",
                   follow_up_date="2027-02-01", resolved=False)]
    out = notifications.build_reminders("u", breeding, health, {"a": "Daisy"}, TODAY)
    keys = {n["source_key"] for n in out}
    assert keys == {"kidding:1", "health:h1:2026-12-02"}
    assert next(n for n in out if n["source_key"] == "kidding:1")["message"].lower().count("estimate") >= 1
    again = {n["source_key"] for n in notifications.build_reminders("u", breeding, health, {"a": "Daisy"}, TODAY)}
    assert again == keys

import logging

from app.core.db import admin_client

log = logging.getLogger(__name__)


def log_activity(user_id: str, action: str, entity_type: str | None = None,
                 entity_id: str | None = None, farm_id: str | None = None) -> None:
    """Metadata-only audit trail. Failure must never break the user's request."""
    try:
        admin_client().table("activity_logs").insert({
            "user_id": user_id, "action": action, "entity_type": entity_type,
            "entity_id": entity_id, "farm_id": farm_id,
        }).execute()
    except Exception:  # noqa: BLE001
        log.warning("activity log failed", exc_info=True)

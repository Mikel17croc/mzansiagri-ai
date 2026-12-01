from datetime import date

from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, get_current_user
from app.schemas.common import UUID
from app.services import analytics, finance as fin

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/dashboard")
def dashboard(farm_id: UUID | None = None, user: CurrentUser = Depends(get_current_user)):
    return analytics.dashboard(user.db, str(farm_id) if farm_id else None)


@router.get("/finance")
def finance_analytics(
    farm_id: UUID | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    user: CurrentUser = Depends(get_current_user),
):
    """Actuals only. Period defaults to the current calendar year."""
    today = date.today()
    start = date_from or date(today.year, 1, 1)
    end = date_to or today
    rows = fin.fetch_range(user.db, str(farm_id) if farm_id else None, start, end)
    return {
        "period": {"from": start, "to": end},
        "summary": fin.summarise(rows),
        "monthly": fin.monthly_series(rows),
        "basis": "actual recorded transactions",
    }


@router.get("/livestock")
def livestock_analytics(farm_id: UUID | None = None, user: CurrentUser = Depends(get_current_user)):
    q = user.db.table("livestock").select("*")
    if farm_id:
        q = q.eq("farm_id", str(farm_id))
    return analytics.livestock_stats(q.limit(10000).execute().data or [])

from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.analytics import AnalyticsSummaryResponse
from app.services.analytics_service import compute_analytics_summary
from app.services.time_authority import get_authoritative_now, get_authoritative_today

router = APIRouter()


@router.get("/summary", response_model=AnalyticsSummaryResponse)
def get_productivity_analytics_summary(
    reference_date: Optional[date] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    auth_now = get_authoritative_now(current_user.timezone)
    ref_date = reference_date if reference_date else auth_now.date()
    return compute_analytics_summary(
        db,
        owner_user_id=current_user.id,
        reference_date=ref_date,
        current_time_str=auth_now.strftime("%H:%M"),
    )

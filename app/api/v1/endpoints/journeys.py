"""Authenticated, ownership-scoped REST API router for the Journey & Reality Engine."""
from datetime import date
from typing import List, NoReturn, Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.journey import (
    DayFinalizeResponse,
    DayPlanNoteUpdate,
    DayTargetRequest,
    ExecutionLogUpdate,
    FinalizeOverdueResponse,
    JourneyCreate,
    JourneyDayResponse,
    JourneyDetailResponse,
    JourneyOverviewItem,
    JourneyPauseRequest,
    JourneyPermanentDeleteRequest,
    JourneyPermanentDeleteResponse,
    JourneyRestoreRequest,
    JourneyStatusLiteral,
    JourneyTemplateCreate,
    JourneyTemplateResponse,
    JourneyTemplateUpdate,
    JourneyTimelineResponse,
    JourneyUpdate,
    RescheduleCommitmentRequest,
    RescheduleCommitmentResponse,
    WeeklyIntelligenceResponse,
)
from app.services import journey_service
from app.services.journey_service import (
    JourneyNotFoundError,
    JourneyStateError,
    JourneyValidationError,
)
from app.services.time_authority import get_authoritative_today

router = APIRouter()


def _raise_http_error(exc: Exception) -> NoReturn:
    if isinstance(exc, JourneyNotFoundError):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, JourneyValidationError):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)
        )
    if isinstance(exc, JourneyStateError):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    raise exc


# ---------------------------------------------------------------------------
# Journey Overview & Static Paths
# ---------------------------------------------------------------------------


@router.get("/", response_model=List[JourneyOverviewItem])
def list_journeys(
    journey_status: Optional[JourneyStatusLiteral] = Query(default=None, alias="status"),
    include_archived: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return journey_service.list_journeys(
        db, current_user, status=journey_status, include_archived=include_archived
    )


@router.post("/", response_model=JourneyDetailResponse, status_code=status.HTTP_201_CREATED)
def create_journey(
    payload: JourneyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        journey = journey_service.create_journey(db, current_user, payload)
        return journey_service.get_journey_detail(db, current_user, journey.id)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.post("/finalize-overdue", response_model=FinalizeOverdueResponse)
def finalize_overdue_plans(
    journey_id: Optional[int] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return journey_service.finalize_overdue_day_plans(
            db, current_user, journey_id=journey_id
        )
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.put("/commitments/{commitment_id}/execution", response_model=JourneyDayResponse)
def update_commitment_execution(
    commitment_id: int,
    payload: ExecutionLogUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        commitment = journey_service.record_commitment_execution(
            db, current_user, commitment_id, payload
        )
        return journey_service.get_day_view(
            db, current_user, commitment.journey_id, target_date=commitment.plan_date
        )
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.post(
    "/commitments/{commitment_id}/reschedule",
    response_model=RescheduleCommitmentResponse,
)
def reschedule_commitment(
    commitment_id: int,
    payload: RescheduleCommitmentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        source, dest = journey_service.reschedule_commitment(
            db, current_user, commitment_id, payload
        )
        source_day = journey_service.get_day_view(
            db, current_user, source.journey_id, target_date=source.plan_date
        )
        return RescheduleCommitmentResponse(
            source_day=source_day,
            destination_commitment_id=dest.id,
            destination_date=dest.plan_date,
        )
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


# ---------------------------------------------------------------------------
# Journey Detail, Lifecycle, Archive & Permanent Deletion
# ---------------------------------------------------------------------------


@router.get("/{journey_id}", response_model=JourneyDetailResponse)
def get_journey_detail(
    journey_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return journey_service.get_journey_detail(db, current_user, journey_id)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.patch("/{journey_id}", response_model=JourneyDetailResponse)
def update_journey(
    journey_id: int,
    payload: JourneyUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        journey_service.update_journey(db, current_user, journey_id, payload)
        return journey_service.get_journey_detail(db, current_user, journey_id)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.delete("/{journey_id}", response_model=JourneyDetailResponse)
def archive_journey(
    journey_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Default deletion action: archives the journey while preserving all historical records."""
    try:
        journey_service.archive_journey(db, current_user, journey_id)
        return journey_service.get_journey_detail(db, current_user, journey_id)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.post("/{journey_id}/restore", response_model=JourneyDetailResponse)
def restore_journey(
    journey_id: int,
    payload: Optional[JourneyRestoreRequest] = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        effective_status = payload.restore_status if payload is not None else "active"
        journey_service.restore_journey(
            db, current_user, journey_id, restore_status=effective_status
        )
        return journey_service.get_journey_detail(db, current_user, journey_id)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.delete("/{journey_id}/permanent", response_model=JourneyPermanentDeleteResponse)
def permanently_delete_journey(
    journey_id: int,
    payload: JourneyPermanentDeleteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        journey_service.permanently_delete_journey(
            db,
            current_user,
            journey_id,
            confirm_permanent=payload.confirm_permanent,
            confirm_title=payload.confirm_title,
        )
        return JourneyPermanentDeleteResponse(deleted=True, journey_id=journey_id)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.post("/{journey_id}/pause", response_model=JourneyDetailResponse)
def pause_journey(
    journey_id: int,
    payload: Optional[JourneyPauseRequest] = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        reason = payload.reason if payload is not None else None
        journey_service.pause_journey(db, current_user, journey_id, reason=reason)
        return journey_service.get_journey_detail(db, current_user, journey_id)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.post("/{journey_id}/resume", response_model=JourneyDetailResponse)
def resume_journey(
    journey_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        journey_service.resume_journey(db, current_user, journey_id)
        return journey_service.get_journey_detail(db, current_user, journey_id)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


# ---------------------------------------------------------------------------
# Commitment Templates
# ---------------------------------------------------------------------------


@router.get("/{journey_id}/templates", response_model=List[JourneyTemplateResponse])
def list_templates(
    journey_id: int,
    include_retired: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return journey_service.list_templates(
            db, current_user, journey_id, include_retired=include_retired
        )
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.post(
    "/{journey_id}/templates",
    response_model=JourneyTemplateResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_template(
    journey_id: int,
    payload: JourneyTemplateCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        tpl = journey_service.create_template(db, current_user, journey_id, payload)
        return JourneyTemplateResponse.model_validate(tpl)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.patch("/{journey_id}/templates/{template_id}", response_model=JourneyTemplateResponse)
def update_template(
    journey_id: int,
    template_id: int,
    payload: JourneyTemplateUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        tpl = journey_service.update_template(
            db, current_user, journey_id, template_id, payload
        )
        return JourneyTemplateResponse.model_validate(tpl)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.delete("/{journey_id}/templates/{template_id}", response_model=JourneyTemplateResponse)
def retire_template(
    journey_id: int,
    template_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        tpl = journey_service.retire_template(db, current_user, journey_id, template_id)
        return JourneyTemplateResponse.model_validate(tpl)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


# ---------------------------------------------------------------------------
# Daily Reality, Materialization, Finalization, Weekly Intelligence & Timeline
# ---------------------------------------------------------------------------


@router.get("/{journey_id}/day", response_model=JourneyDayResponse)
def get_day_view(
    journey_id: int,
    target_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return journey_service.get_day_view(
            db, current_user, journey_id, target_date=target_date
        )
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.post("/{journey_id}/day/materialize", response_model=JourneyDayResponse)
def materialize_day_plan(
    journey_id: int,
    payload: Optional[DayTargetRequest] = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        requested_date = payload.target_date if payload is not None else None
        plan = journey_service.materialize_day_plan(
            db, current_user, journey_id, target_date=requested_date
        )
        return journey_service.get_day_view(
            db, current_user, journey_id, target_date=plan.plan_date
        )
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.patch("/{journey_id}/day/note", response_model=JourneyDayResponse)
def update_day_note(
    journey_id: int,
    payload: DayPlanNoteUpdate,
    target_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        resolved_date = target_date or get_authoritative_today(current_user)
        plan = journey_service.update_day_plan_note(
            db, current_user, journey_id, resolved_date, payload
        )
        return journey_service.get_day_view(
            db, current_user, journey_id, target_date=plan.plan_date
        )
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.post("/{journey_id}/day/finalize", response_model=DayFinalizeResponse)
def finalize_day_plan(
    journey_id: int,
    payload: Optional[DayTargetRequest] = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        resolved_date = (
            payload.target_date
            if payload is not None and payload.target_date is not None
            else get_authoritative_today(current_user)
        )
        plan, marked_missed = journey_service.finalize_day_plan(
            db, current_user, journey_id, resolved_date
        )
        day_view = journey_service.get_day_view(
            db, current_user, journey_id, target_date=plan.plan_date
        )
        return DayFinalizeResponse(day=day_view, marked_missed_count=marked_missed)
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.get("/{journey_id}/intelligence/weekly", response_model=WeeklyIntelligenceResponse)
def get_weekly_intelligence(
    journey_id: int,
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return journey_service.get_weekly_intelligence(
            db, current_user, journey_id, end_date=end_date
        )
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)


@router.get("/{journey_id}/timeline", response_model=JourneyTimelineResponse)
def get_timeline(
    journey_id: int,
    anchor_date: Optional[date] = Query(default=None),
    window_days: int = Query(default=14, ge=1, le=60),
    include_upcoming: int = Query(default=1, ge=0, le=14),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return journey_service.get_timeline(
            db,
            current_user,
            journey_id,
            anchor_date=anchor_date,
            window_days=window_days,
            include_upcoming=include_upcoming,
        )
    except (JourneyNotFoundError, JourneyValidationError, JourneyStateError) as exc:
        _raise_http_error(exc)

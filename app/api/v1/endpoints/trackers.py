from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.tracker import (
    TrackerCreate,
    TrackerUpdate,
    TrackerLogCreate,
    TrackerLogResponse,
    TrackerResponse,
    TrackerActivityResponse,
)
from app.services.tracker_service import (
    create_tracker,
    get_tracker,
    list_trackers,
    update_tracker,
    delete_tracker,
    log_tracker_value,
    delete_tracker_log,
    build_tracker_response,
    build_tracker_activity_response,
)
from app.services.time_authority import get_authoritative_today

router = APIRouter()


@router.post("/", response_model=TrackerResponse, status_code=status.HTTP_201_CREATED)
def create_new_tracker(
    payload: TrackerCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tracker = create_tracker(db, payload, owner_user_id=current_user.id)
    loaded = get_tracker(db, tracker.id, owner_user_id=current_user.id) or tracker
    return build_tracker_response(loaded, reference_date=get_authoritative_today(current_user))


@router.get("/", response_model=List[TrackerResponse])
def get_all_trackers(
    include_archived: bool = Query(False),
    reference_date: Optional[date] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trackers = list_trackers(
        db, owner_user_id=current_user.id, include_archived=include_archived
    )
    ref = reference_date or get_authoritative_today(current_user)
    return [build_tracker_response(t, reference_date=ref) for t in trackers]


@router.get("/{tracker_id}/activity", response_model=TrackerActivityResponse)
def get_tracker_activity(
    tracker_id: int,
    days: int = Query(180, ge=30, le=365),
    reference_date: Optional[date] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tracker = get_tracker(db, tracker_id, owner_user_id=current_user.id)
    if not tracker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tracker not found")
    ref = reference_date or get_authoritative_today(current_user)
    return build_tracker_activity_response(tracker, days=days, reference_date=ref)


@router.patch("/{tracker_id}", response_model=TrackerResponse)
def update_existing_tracker(
    tracker_id: int,
    payload: TrackerUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tracker = get_tracker(db, tracker_id, owner_user_id=current_user.id)
    if not tracker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tracker not found")
    updated = update_tracker(db, tracker, payload)
    return build_tracker_response(updated, reference_date=get_authoritative_today(current_user))


@router.delete("/{tracker_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_tracker(
    tracker_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tracker = get_tracker(db, tracker_id, owner_user_id=current_user.id)
    if not tracker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tracker not found")
    delete_tracker(db, tracker)


@router.post("/{tracker_id}/log", response_model=TrackerLogResponse, status_code=status.HTTP_201_CREATED)
def log_entry(
    tracker_id: int,
    payload: TrackerLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tracker = get_tracker(db, tracker_id, owner_user_id=current_user.id)
    if not tracker:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tracker not found")
    return log_tracker_value(db, tracker, payload)


@router.delete("/logs/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_tracker_log(
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = delete_tracker_log(db, log_id, owner_user_id=current_user.id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tracker log not found")

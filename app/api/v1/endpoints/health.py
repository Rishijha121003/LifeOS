"""Authenticated endpoints for Health routines, workout logs, and wellness check-ins."""
import json
from datetime import date
from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, require_owned_resource
from app.db.session import get_db
from app.models.health import HealthCheckin, HealthRoutine, HealthRoutineLog, WorkoutLog
from app.models.user import User
from app.schemas.health import (
    HealthCheckinResponse,
    HealthCheckinUpsert,
    HealthRoutineCreate,
    HealthRoutineLogRequest,
    HealthRoutineResponse,
    HealthRoutineUpdate,
    WorkoutCreate,
    WorkoutExercise,
    WorkoutResponse,
)
from app.services.time_authority import get_authoritative_today, get_utc_now

router = APIRouter()


def _serialize_routine(r: HealthRoutine, today: date) -> HealthRoutineResponse:
    items = json.loads(r.items_json or "[]")
    today_log = next((lg for lg in r.logs if lg.log_date == today), None)
    completed_items = json.loads(today_log.completed_items_json or "[]") if today_log else []
    return HealthRoutineResponse(
        id=r.id,
        title=r.title,
        routine_type=r.routine_type,
        items=items,
        archived=r.archived,
        today_completed_items=completed_items,
        today_completed=bool(today_log.completed) if today_log else False,
        created_at=r.created_at,
        updated_at=r.updated_at,
    )


@router.get("/routines", response_model=List[HealthRoutineResponse])
def list_routines(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = get_authoritative_today(current_user)
    stmt = (
        select(HealthRoutine)
        .options(selectinload(HealthRoutine.logs))
        .where(HealthRoutine.owner_user_id == current_user.id, HealthRoutine.archived == False)
        .order_by(HealthRoutine.id.asc())
    )
    return [_serialize_routine(r, today) for r in db.scalars(stmt).all()]


@router.post("/routines", response_model=HealthRoutineResponse, status_code=status.HTTP_201_CREATED)
def create_routine(
    payload: HealthRoutineCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = get_authoritative_today(current_user)
    routine = HealthRoutine(
        owner_user_id=current_user.id,
        title=payload.title,
        routine_type=payload.routine_type,
        items_json=json.dumps([i.strip() for i in payload.items if i.strip()]),
    )
    db.add(routine)
    db.commit()
    db.refresh(routine)
    return _serialize_routine(routine, today)


@router.patch("/routines/{routine_id}", response_model=HealthRoutineResponse)
def update_routine(
    routine_id: int,
    payload: HealthRoutineUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = get_authoritative_today(current_user)
    routine = require_owned_resource(
        db, HealthRoutine, routine_id, current_user, detail="Routine not found"
    )
    data = payload.model_dump(exclude_unset=True)
    if "items" in data and data["items"] is not None:
        routine.items_json = json.dumps([i.strip() for i in data.pop("items") if i.strip()])
    for k, v in data.items():
        setattr(routine, k, v)
    routine.updated_at = get_utc_now()
    db.commit()
    db.refresh(routine)
    return _serialize_routine(routine, today)


@router.post("/routines/{routine_id}/log", response_model=HealthRoutineResponse)
def log_routine_progress(
    routine_id: int,
    payload: HealthRoutineLogRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = get_authoritative_today(current_user)
    routine = require_owned_resource(
        db, HealthRoutine, routine_id, current_user, detail="Routine not found"
    )
    log = db.scalars(
        select(HealthRoutineLog).where(
            HealthRoutineLog.routine_id == routine.id,
            HealthRoutineLog.log_date == payload.log_date,
        )
    ).first()
    if log:
        log.completed_items_json = json.dumps(payload.completed_items)
        log.completed = payload.completed
    else:
        log = HealthRoutineLog(
            routine_id=routine.id,
            log_date=payload.log_date,
            completed_items_json=json.dumps(payload.completed_items),
            completed=payload.completed,
        )
        db.add(log)
    db.commit()
    db.refresh(routine)
    return _serialize_routine(routine, today)


@router.delete("/routines/{routine_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_routine(
    routine_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    routine = require_owned_resource(
        db, HealthRoutine, routine_id, current_user, detail="Routine not found"
    )
    db.delete(routine)
    db.commit()


def _serialize_workout(w: WorkoutLog) -> WorkoutResponse:
    raw = json.loads(w.exercises_json or "[]")
    return WorkoutResponse(
        id=w.id,
        workout_date=w.workout_date,
        title=w.title,
        workout_type=w.workout_type,
        duration_minutes=w.duration_minutes,
        intensity=w.intensity,
        exercises=[WorkoutExercise(**ex) for ex in raw],
        notes=w.notes,
        created_at=w.created_at,
    )


@router.get("/workouts", response_model=List[WorkoutResponse])
def list_workouts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(WorkoutLog)
        .where(WorkoutLog.owner_user_id == current_user.id)
        .order_by(WorkoutLog.workout_date.desc(), WorkoutLog.id.desc())
        .limit(30)
    )
    return [_serialize_workout(w) for w in db.scalars(stmt).all()]


@router.post("/workouts", response_model=WorkoutResponse, status_code=status.HTTP_201_CREATED)
def create_workout(
    payload: WorkoutCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    w = WorkoutLog(
        owner_user_id=current_user.id,
        workout_date=payload.workout_date,
        title=payload.title.strip(),
        workout_type=payload.workout_type.strip().lower(),
        duration_minutes=payload.duration_minutes,
        intensity=payload.intensity,
        exercises_json=json.dumps([ex.model_dump() for ex in payload.exercises]),
        notes=payload.notes,
    )
    db.add(w)
    db.commit()
    db.refresh(w)
    return _serialize_workout(w)


@router.delete("/workouts/{workout_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_workout(
    workout_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    w = require_owned_resource(db, WorkoutLog, workout_id, current_user, detail="Workout not found")
    db.delete(w)
    db.commit()


@router.get("/checkins", response_model=List[HealthCheckinResponse])
def list_checkins(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(HealthCheckin)
        .where(HealthCheckin.owner_user_id == current_user.id)
        .order_by(HealthCheckin.checkin_date.desc(), HealthCheckin.id.desc())
        .limit(14)
    )
    return list(db.scalars(stmt).all())


@router.put("/checkins", response_model=HealthCheckinResponse)
def upsert_checkin(
    payload: HealthCheckinUpsert,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.scalars(
        select(HealthCheckin).where(
            HealthCheckin.owner_user_id == current_user.id,
            HealthCheckin.checkin_date == payload.checkin_date,
        )
    ).first()
    if existing:
        existing.energy_level = payload.energy_level
        existing.mood = payload.mood
        existing.sleep_hours = payload.sleep_hours
        existing.water_liters = payload.water_liters
        existing.notes = payload.notes
        existing.updated_at = get_utc_now()
        db.commit()
        db.refresh(existing)
        return existing

    checkin = HealthCheckin(
        owner_user_id=current_user.id,
        checkin_date=payload.checkin_date,
        energy_level=payload.energy_level,
        mood=payload.mood,
        sleep_hours=payload.sleep_hours,
        water_liters=payload.water_liters,
        notes=payload.notes,
    )
    db.add(checkin)
    db.commit()
    db.refresh(checkin)
    return checkin

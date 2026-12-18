from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_owned_resource
from app.db.session import get_db
from app.models.goal import Goal
from app.models.user import User
from app.schemas.note import (
    StickyNoteCreate,
    StickyNoteUpdate,
    StickyNoteResponse,
    NoteChecklistItemCreate,
    NoteChecklistItemUpdate,
    NoteChecklistItemResponse,
    ConvertChecklistItemToTaskRequest,
    ConvertChecklistItemToTaskResponse,
)
from app.services import note_service

router = APIRouter()


@router.get("/", response_model=List[StickyNoteResponse])
def list_notes(
    archived: bool = Query(False),
    color: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    planned_date: Optional[date] = Query(None),
    category: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return note_service.list_notes(
        db,
        owner_user_id=current_user.id,
        archived=archived,
        color=color,
        search=search,
        planned_date=planned_date,
        category=category,
    )


@router.post("/", response_model=StickyNoteResponse, status_code=status.HTTP_201_CREATED)
def create_note(
    payload: StickyNoteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return note_service.create_note(db, payload, owner_user_id=current_user.id)


@router.get("/{note_id}", response_model=StickyNoteResponse)
def get_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = note_service.get_note(db, note_id, owner_user_id=current_user.id)
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return note


@router.patch("/{note_id}", response_model=StickyNoteResponse)
def update_note(
    note_id: int,
    payload: StickyNoteUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = note_service.get_note(db, note_id, owner_user_id=current_user.id)
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return note_service.update_note(db, note, payload)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = note_service.get_note(db, note_id, owner_user_id=current_user.id)
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    note_service.delete_note(db, note)


@router.post("/{note_id}/duplicate", response_model=StickyNoteResponse, status_code=status.HTTP_201_CREATED)
def duplicate_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = note_service.get_note(db, note_id, owner_user_id=current_user.id)
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return note_service.duplicate_note(db, note)


@router.post("/{note_id}/items", response_model=NoteChecklistItemResponse, status_code=status.HTTP_201_CREATED)
def add_checklist_item(
    note_id: int,
    payload: NoteChecklistItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = note_service.get_note(db, note_id, owner_user_id=current_user.id)
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return note_service.add_checklist_item(db, note, payload)


@router.patch("/items/{item_id}", response_model=NoteChecklistItemResponse)
def update_checklist_item(
    item_id: int,
    payload: NoteChecklistItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = note_service.get_checklist_item(db, item_id, owner_user_id=current_user.id)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Checklist item not found")
    return note_service.update_checklist_item(db, item, payload)


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_checklist_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = note_service.get_checklist_item(db, item_id, owner_user_id=current_user.id)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Checklist item not found")
    note_service.delete_checklist_item(db, item)


@router.post("/items/{item_id}/convert-to-task", response_model=ConvertChecklistItemToTaskResponse, status_code=status.HTTP_201_CREATED)
def convert_item_to_task(
    item_id: int,
    payload: ConvertChecklistItemToTaskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = note_service.get_checklist_item(db, item_id, owner_user_id=current_user.id)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Checklist item not found")
    if payload.goal_id is not None:
        require_owned_resource(db, Goal, payload.goal_id, current_user, detail="Goal not found")
    updated_item, created_task = note_service.convert_checklist_item_to_task(
        db, item, payload, owner_user_id=current_user.id
    )
    return ConvertChecklistItemToTaskResponse(item=updated_item, task=created_task)

"""Authenticated endpoints for Long-Form Notebook Entries and Vision Board."""
import json
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_owned_resource
from app.db.session import get_db
from app.models.notes_extended import NotebookEntry, VisionBoardItem
from app.models.user import User
from app.schemas.notes_extended import (
    NotebookEntryCreate,
    NotebookEntryResponse,
    NotebookEntryUpdate,
    VisionBoardItemCreate,
    VisionBoardItemResponse,
)
from app.services.time_authority import get_utc_now

router = APIRouter()


def _serialize_entry(e: NotebookEntry) -> NotebookEntryResponse:
    return NotebookEntryResponse(
        id=e.id,
        title=e.title,
        content=e.content,
        entry_type=e.entry_type,
        folder=e.folder,
        tags=json.loads(e.tags_json or "[]"),
        pinned=e.pinned,
        archived=e.archived,
        created_at=e.created_at,
        updated_at=e.updated_at,
    )


@router.get("/entries", response_model=List[NotebookEntryResponse])
def list_entries(
    entry_type: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(NotebookEntry)
        .where(NotebookEntry.owner_user_id == current_user.id, NotebookEntry.archived == False)
        .order_by(NotebookEntry.pinned.desc(), NotebookEntry.updated_at.desc(), NotebookEntry.id.desc())
    )
    if entry_type:
        stmt = stmt.where(NotebookEntry.entry_type == entry_type.strip().lower())
    entries = list(db.scalars(stmt).all())
    if search and search.strip():
        q = search.strip().lower()
        entries = [
            e
            for e in entries
            if q in e.title.lower() or q in e.content.lower() or q in e.folder.lower()
        ]
    return [_serialize_entry(e) for e in entries]


@router.post("/entries", response_model=NotebookEntryResponse, status_code=status.HTTP_201_CREATED)
def create_entry(
    payload: NotebookEntryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = NotebookEntry(
        owner_user_id=current_user.id,
        title=payload.title.strip(),
        content=payload.content,
        entry_type=payload.entry_type,
        folder=payload.folder.strip(),
        tags_json=json.dumps([t.strip() for t in payload.tags if t.strip()]),
        pinned=payload.pinned,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return _serialize_entry(entry)


@router.patch("/entries/{entry_id}", response_model=NotebookEntryResponse)
def update_entry(
    entry_id: int,
    payload: NotebookEntryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = require_owned_resource(
        db, NotebookEntry, entry_id, current_user, detail="Notebook entry not found"
    )
    data = payload.model_dump(exclude_unset=True)
    if "tags" in data and data["tags"] is not None:
        entry.tags_json = json.dumps([t.strip() for t in data.pop("tags") if t.strip()])
    for k, v in data.items():
        setattr(entry, k, v)
    entry.updated_at = get_utc_now()
    db.commit()
    db.refresh(entry)
    return _serialize_entry(entry)


@router.delete("/entries/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entry(
    entry_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = require_owned_resource(
        db, NotebookEntry, entry_id, current_user, detail="Notebook entry not found"
    )
    db.delete(entry)
    db.commit()


@router.get("/vision-board", response_model=List[VisionBoardItemResponse])
def list_vision_board(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(VisionBoardItem)
        .where(VisionBoardItem.owner_user_id == current_user.id)
        .order_by(VisionBoardItem.id.desc())
    )
    return list(db.scalars(stmt).all())


@router.post("/vision-board", response_model=VisionBoardItemResponse, status_code=status.HTTP_201_CREATED)
def create_vision_item(
    payload: VisionBoardItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = VisionBoardItem(
        owner_user_id=current_user.id,
        title=payload.title.strip(),
        caption=payload.caption,
        category=payload.category.strip(),
        image_url=payload.image_url,
        accent_color=payload.accent_color,
        target_date=payload.target_date,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/vision-board/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vision_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = require_owned_resource(
        db, VisionBoardItem, item_id, current_user, detail="Vision item not found"
    )
    db.delete(item)
    db.commit()

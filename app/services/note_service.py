from datetime import date, datetime, timezone
from typing import List, Optional, Tuple
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select, func

from app.models.note import StickyNote, NoteChecklistItem
from app.models.task import Task
from app.schemas.note import (
    StickyNoteCreate,
    StickyNoteUpdate,
    NoteChecklistItemCreate,
    NoteChecklistItemUpdate,
    ConvertChecklistItemToTaskRequest,
)

ROTATION_PRESETS = [-1.4, 1.1, -0.8, 1.4, -1.1, 0.7]


def list_notes(
    db: Session,
    owner_user_id: int,
    archived: bool = False,
    color: Optional[str] = None,
    search: Optional[str] = None,
    planned_date: Optional[date] = None,
    category: Optional[str] = None,
) -> List[StickyNote]:
    stmt = (
        select(StickyNote)
        .options(selectinload(StickyNote.checklist_items))
        .where(StickyNote.owner_user_id == owner_user_id, StickyNote.archived == archived)
    )
    if color:
        stmt = stmt.where(StickyNote.color == color.lower().strip())
    if planned_date is not None:
        stmt = stmt.where(StickyNote.planned_date == planned_date)
    if category and category.strip():
        stmt = stmt.where(func.lower(StickyNote.category) == category.strip().lower())

    stmt = stmt.order_by(StickyNote.pinned.desc(), StickyNote.updated_at.desc(), StickyNote.id.desc())
    notes = list(db.scalars(stmt).all())

    if search and search.strip():
        q = search.strip().lower()
        filtered = []
        for note in notes:
            in_title = q in (note.title or "").lower()
            in_content = q in (note.content or "").lower()
            in_category = q in (note.category or "").lower()
            in_items = any(q in (item.text or "").lower() for item in note.checklist_items)
            if in_title or in_content or in_category or in_items:
                filtered.append(note)
        return filtered

    return notes


def get_note(db: Session, note_id: int, owner_user_id: int) -> Optional[StickyNote]:
    stmt = (
        select(StickyNote)
        .options(selectinload(StickyNote.checklist_items))
        .where(StickyNote.id == note_id, StickyNote.owner_user_id == owner_user_id)
    )
    return db.scalars(stmt).first()


def create_note(db: Session, payload: StickyNoteCreate, owner_user_id: int) -> StickyNote:
    active_count = int(
        db.scalar(
            select(func.count(StickyNote.id)).where(
                StickyNote.owner_user_id == owner_user_id, StickyNote.archived == False
            )
        )
        or 0
    )
    max_z = int(
        db.scalar(
            select(func.coalesce(func.max(StickyNote.z_index), 0)).where(
                StickyNote.owner_user_id == owner_user_id, StickyNote.archived == False
            )
        )
        or 0
    )

    col = active_count % 2
    row = active_count // 2
    default_x = 24 + col * 304 + (row % 2) * 10
    default_y = 24 + row * 308

    note = StickyNote(
        owner_user_id=owner_user_id,
        title=payload.title.strip() if payload.title else "",
        content=payload.content,
        color=payload.color,
        pinned=payload.pinned,
        archived=False,
        planned_date=payload.planned_date,
        category=payload.category,
        pos_x=payload.pos_x if payload.pos_x is not None else default_x,
        pos_y=payload.pos_y if payload.pos_y is not None else default_y,
        width=payload.width if payload.width is not None else 244,
        height=payload.height if payload.height is not None else 248,
        z_index=payload.z_index if payload.z_index is not None else (max_z + 1),
        rotation=(
            payload.rotation
            if payload.rotation is not None
            else ROTATION_PRESETS[active_count % len(ROTATION_PRESETS)]
        ),
    )
    db.add(note)
    if payload.checklist_items:
        db.flush()
        for idx, item_in in enumerate(payload.checklist_items):
            item = NoteChecklistItem(
                note_id=note.id,
                text=item_in.text,
                checked=item_in.checked,
                order_index=item_in.order_index if item_in.order_index else idx,
            )
            db.add(item)
    db.commit()

    return get_note(db, note.id, owner_user_id)  # type: ignore[return-value]


def update_note(db: Session, note: StickyNote, payload: StickyNoteUpdate) -> StickyNote:
    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        if field == "title" and val is not None:
            val = val.strip()
        setattr(note, field, val)
    note.updated_at = datetime.now(timezone.utc)
    db.commit()
    return get_note(db, note.id, note.owner_user_id)  # type: ignore[return-value]


def delete_note(db: Session, note: StickyNote) -> None:
    db.delete(note)
    db.commit()


def duplicate_note(db: Session, source: StickyNote) -> StickyNote:
    owner_user_id = source.owner_user_id
    active_count = int(
        db.scalar(
            select(func.count(StickyNote.id)).where(
                StickyNote.owner_user_id == owner_user_id, StickyNote.archived == False
            )
        )
        or 0
    )
    max_z = int(
        db.scalar(
            select(func.coalesce(func.max(StickyNote.z_index), 0)).where(
                StickyNote.owner_user_id == owner_user_id, StickyNote.archived == False
            )
        )
        or 0
    )
    base_title = (source.title or "").strip()
    new_title = f"{base_title} (Copy)" if base_title else ""

    copy_note = StickyNote(
        owner_user_id=owner_user_id,
        title=new_title,
        content=source.content,
        color=source.color,
        pinned=False,
        archived=False,
        planned_date=source.planned_date,
        category=source.category,
        pos_x=(source.pos_x or 24) + 28,
        pos_y=(source.pos_y or 24) + 28,
        width=source.width or 264,
        height=source.height or 248,
        z_index=max_z + 1,
        rotation=ROTATION_PRESETS[active_count % len(ROTATION_PRESETS)],
    )
    db.add(copy_note)
    db.commit()
    db.refresh(copy_note)

    if source.checklist_items:
        for idx, item in enumerate(source.checklist_items):
            db.add(
                NoteChecklistItem(
                    note_id=copy_note.id,
                    text=item.text,
                    checked=item.checked,
                    order_index=item.order_index if item.order_index is not None else idx,
                    converted_task_id=None,
                )
            )
        db.commit()

    return get_note(db, copy_note.id, owner_user_id)  # type: ignore[return-value]


def get_checklist_item(
    db: Session, item_id: int, owner_user_id: int
) -> Optional[NoteChecklistItem]:
    stmt = (
        select(NoteChecklistItem)
        .join(StickyNote, NoteChecklistItem.note_id == StickyNote.id)
        .where(NoteChecklistItem.id == item_id, StickyNote.owner_user_id == owner_user_id)
    )
    return db.scalars(stmt).first()


def add_checklist_item(
    db: Session, note: StickyNote, payload: NoteChecklistItemCreate
) -> NoteChecklistItem:
    max_order = db.scalar(
        select(func.coalesce(func.max(NoteChecklistItem.order_index), -1)).where(
            NoteChecklistItem.note_id == note.id
        )
    )
    next_order = payload.order_index if payload.order_index > 0 else (int(max_order or -1) + 1)

    item = NoteChecklistItem(
        note_id=note.id,
        text=payload.text,
        checked=payload.checked,
        order_index=next_order,
    )
    db.add(item)
    note.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(item)
    return item


def update_checklist_item(
    db: Session, item: NoteChecklistItem, payload: NoteChecklistItemUpdate
) -> NoteChecklistItem:
    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(item, field, val)
    if item.note:
        item.note.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(item)
    return item


def delete_checklist_item(db: Session, item: NoteChecklistItem) -> None:
    if item.note:
        item.note.updated_at = datetime.now(timezone.utc)
    db.delete(item)
    db.commit()


def convert_checklist_item_to_task(
    db: Session,
    item: NoteChecklistItem,
    payload: ConvertChecklistItemToTaskRequest,
    owner_user_id: int,
) -> Tuple[NoteChecklistItem, Task]:
    if item.converted_task_id is not None:
        existing_task = db.scalars(
            select(Task).where(
                Task.id == item.converted_task_id, Task.owner_user_id == owner_user_id
            )
        ).first()
        if existing_task is not None:
            return item, existing_task

    note_title = item.note.title.strip() if item.note and item.note.title else ""
    default_desc = f"From sticky note: {note_title}" if note_title else None
    target_due_date = (
        payload.due_date
        if payload.due_date is not None
        else (item.note.planned_date if item.note else None)
    )

    max_plan_order = 0
    if target_due_date is not None:
        max_order_val = db.scalar(
            select(func.coalesce(func.max(Task.plan_order), -1)).where(
                Task.owner_user_id == owner_user_id,
                Task.due_date == target_due_date,
            )
        )
        max_plan_order = int(max_order_val if max_order_val is not None else -1) + 1

    task = Task(
        owner_user_id=owner_user_id,
        title=item.text,
        description=payload.description if payload.description is not None else default_desc,
        due_date=target_due_date,
        due_time=payload.due_time,
        time_block=payload.time_block,
        plan_order=max_plan_order,
        original_due_date=target_due_date,
        priority=payload.priority,
        estimated_duration_minutes=payload.estimated_duration_minutes,
        goal_id=payload.goal_id,
        completed=False,
        skipped=False,
    )
    db.add(task)
    db.flush()

    item.converted_task_id = task.id
    if item.note:
        item.note.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    db.refresh(item)
    return item, task

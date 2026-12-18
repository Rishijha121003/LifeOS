import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import type {
  StickyNote,
  StickyNoteCreatePayload,
  StickyNoteUpdatePayload,
  NoteColor,
  NoteChecklistItem,
  ConvertChecklistToTaskPayload,
} from '../../types/note';
import type { TimeBlock } from '../../types/task';
import { formatRelativeDayLabel, formatShortDate } from '../../utils/date';
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  Calendar,
  CalendarDays,
  Check,
  Copy,
  GripHorizontal,
  GripVertical,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  StickyNote as StickyNoteIcon,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { FormFooter, LifeOSFormModal } from '../forms';

export interface ChecklistDragPayload {
  itemId: number;
  noteId: number;
  text: string;
  plannedDate: string | null;
}

type FullBoardTab = 'all' | 'pinned' | 'today' | 'tomorrow' | 'upcoming' | 'archived';
type CompactBoardFilter = 'all' | 'selected' | 'pinned' | 'unassigned';

interface StickyPinboardProps {
  mode: 'full' | 'compact';
  notes: StickyNote[];
  archivedNotes?: StickyNote[];
  planDate?: string;
  todayStr: string;
  tomorrowStr: string;
  onCreateNote: (payload: StickyNoteCreatePayload) => Promise<void>;
  onUpdateNote: (noteId: number, payload: StickyNoteUpdatePayload) => Promise<void>;
  onDeleteNote: (noteId: number) => Promise<void>;
  onDuplicateNote: (noteId: number) => Promise<void>;
  onAddChecklistItem: (noteId: number, text: string) => Promise<void>;
  onToggleChecklistItem: (item: NoteChecklistItem) => Promise<void>;
  onDeleteChecklistItem: (itemId: number) => Promise<void>;
  onConvertChecklistToTask: (itemId: number, payload: ConvertChecklistToTaskPayload) => Promise<void>;
  onStartChecklistDrag?: (payload: ChecklistDragPayload | null) => void;
  onGoToPlanner?: () => void;
  onOpenAddNoteModal?: () => void;
}

const PINBOARD_COLORS: { id: NoteColor; label: string }[] = [
  { id: 'yellow', label: 'Yellow' },
  { id: 'pink', label: 'Soft pink' },
  { id: 'blue', label: 'Sky blue' },
  { id: 'sage', label: 'Sage green' },
  { id: 'lavender', label: 'Lavender' },
  { id: 'peach', label: 'Peach' },
];

const PRESET_CATEGORIES = ['Personal', 'Study', 'Projects', 'Ideas'];

const BLOCK_OPTIONS: { id: TimeBlock; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
];

interface ContextMenuState {
  noteId: number;
  x: number;
  y: number;
}

interface PinboardNoteItemProps {
  note: StickyNote;
  mode: 'full' | 'compact';
  planDate: string;
  todayStr: string;
  tomorrowStr: string;
  resolvedX: number;
  resolvedY: number;
  maxZIndex: number;
  canvasWidth: number;
  isSelected: boolean;
  onSelect: (noteId: number) => void;
  onBringToFront: (note: StickyNote) => void;
  onDragStateChange: (dragging: boolean) => void;
  onOpenContextMenu: (noteId: number, clientX: number, clientY: number) => void;
  onRequestDelete: (note: StickyNote) => void;
  onUpdateNote: (noteId: number, payload: StickyNoteUpdatePayload) => Promise<void>;
  onDuplicateNote: (noteId: number) => Promise<void>;
  onAddChecklistItem: (noteId: number, text: string) => Promise<void>;
  onToggleChecklistItem: (item: NoteChecklistItem) => Promise<void>;
  onDeleteChecklistItem: (itemId: number) => Promise<void>;
  onConvertChecklistToTask: (itemId: number, payload: ConvertChecklistToTaskPayload) => Promise<void>;
  onStartChecklistDrag?: (payload: ChecklistDragPayload | null) => void;
}

const PinboardNoteItem: React.FC<PinboardNoteItemProps> = ({
  note,
  mode,
  planDate,
  todayStr,
  tomorrowStr,
  resolvedX,
  resolvedY,
  maxZIndex,
  canvasWidth,
  isSelected,
  onSelect,
  onBringToFront,
  onDragStateChange,
  onOpenContextMenu,
  onRequestDelete,
  onUpdateNote,
  onDuplicateNote,
  onAddChecklistItem,
  onToggleChecklistItem,
  onDeleteChecklistItem,
  onConvertChecklistToTask,
  onStartChecklistDrag,
}) => {
  const [title, setTitle] = useState(note.title || '');
  const [content, setContent] = useState(note.content || '');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [newItemText, setNewItemText] = useState('');
  const [addingItem, setAddingItem] = useState(false);

  const [draftPos, setDraftPos] = useState<{ x: number; y: number } | null>(null);
  const [draftSize, setDraftSize] = useState<{ width: number; height: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [customDateDraft, setCustomDateDraft] = useState(note.planned_date || planDate);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [customCategoryDraft, setCustomCategoryDraft] = useState(note.category || '');
  const [convertingItemId, setConvertingItemId] = useState<number | null>(null);
  const [convertTargetDate, setConvertTargetDate] = useState(note.planned_date || planDate);
  const [converting, setConverting] = useState(false);

  const debounceRef = useRef<number | null>(null);
  const lastSavedRef = useRef({ title: note.title || '', content: note.content || '' });
  const dragStateRef = useRef<{
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const resizeStateRef = useRef<{
    startClientX: number;
    startClientY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useEffect(() => {
    setTitle(note.title || '');
    setContent(note.content || '');
    lastSavedRef.current = { title: note.title || '', content: note.content || '' };
  }, [note.id, note.title, note.content]);

  useEffect(() => {
    setCustomDateDraft(note.planned_date || planDate);
  }, [note.planned_date, planDate]);

  useEffect(() => {
    setCustomCategoryDraft(note.category || '');
  }, [note.category]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const currentWidth = draftSize ? draftSize.width : note.width;
  const currentHeight = draftSize ? draftSize.height : note.height;
  const currentX = draftPos ? draftPos.x : resolvedX;
  const currentY = draftPos ? draftPos.y : resolvedY;

  const flushSave = async (nextTitle: string, nextContent: string) => {
    if (
      nextTitle === lastSavedRef.current.title &&
      nextContent === lastSavedRef.current.content
    ) {
      return;
    }
    setSaveState('saving');
    try {
      await onUpdateNote(note.id, { title: nextTitle, content: nextContent });
      lastSavedRef.current = { title: nextTitle, content: nextContent };
      setSaveState('saved');
      window.setTimeout(() => setSaveState('idle'), 1300);
    } catch {
      setSaveState('idle');
    }
  };

  const scheduleAutoSave = (nextTitle: string, nextContent: string) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    setSaveState('saving');
    debounceRef.current = window.setTimeout(() => {
      flushSave(nextTitle, nextContent);
    }, 500);
  };

  const handleDragPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, input, textarea, select')) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelect(note.id);
    onBringToFront(note);
    onDragStateChange(true);
    setIsDragging(true);
    dragStateRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: currentX,
      origY: currentY,
    };
    setDraftPos({ x: currentX, y: currentY });
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    const dx = e.clientX - dragStateRef.current.startClientX;
    const dy = e.clientY - dragStateRef.current.startClientY;
    const maxAllowedX = Math.max(12, canvasWidth - currentWidth - 12);
    const nextX = Math.min(maxAllowedX, Math.max(12, Math.round(dragStateRef.current.origX + dx)));
    const nextY = Math.max(18, Math.round(dragStateRef.current.origY + dy));
    setDraftPos({ x: nextX, y: nextY });
  };

  const handleDragPointerUp = async (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if capture released
    }
    const finalPos = draftPos;
    dragStateRef.current = null;
    setIsDragging(false);
    onDragStateChange(false);
    if (finalPos && (finalPos.x !== note.pos_x || finalPos.y !== note.pos_y)) {
      const nextZ = note.z_index < maxZIndex ? maxZIndex + 1 : note.z_index;
      await onUpdateNote(note.id, {
        pos_x: finalPos.x,
        pos_y: finalPos.y,
        z_index: nextZ,
      });
    }
    setDraftPos(null);
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelect(note.id);
    onBringToFront(note);
    setIsResizing(true);
    resizeStateRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      origW: note.width,
      origH: note.height,
    };
    setDraftSize({ width: note.width, height: note.height });
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeStateRef.current) return;
    const dx = e.clientX - resizeStateRef.current.startClientX;
    const dy = e.clientY - resizeStateRef.current.startClientY;
    const maxW = Math.min(460, Math.max(210, canvasWidth - currentX - 12));
    const nextW = Math.min(maxW, Math.max(210, Math.round(resizeStateRef.current.origW + dx)));
    const nextH = Math.min(540, Math.max(200, Math.round(resizeStateRef.current.origH + dy)));
    setDraftSize({ width: nextW, height: nextH });
  };

  const handleResizePointerUp = async (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeStateRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const finalSize = draftSize;
    resizeStateRef.current = null;
    setIsResizing(false);
    if (finalSize && (finalSize.width !== note.width || finalSize.height !== note.height)) {
      await onUpdateNote(note.id, {
        width: finalSize.width,
        height: finalSize.height,
      });
    }
    setDraftSize(null);
  };

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemText.trim() || addingItem) return;
    setAddingItem(true);
    try {
      await onAddChecklistItem(note.id, newItemText.trim());
      setNewItemText('');
    } finally {
      setAddingItem(false);
    }
  };

  const handleAssignDate = async (nextDate: string | null) => {
    setShowDatePicker(false);
    if (nextDate === (note.planned_date || null)) return;
    await onUpdateNote(note.id, { planned_date: nextDate });
  };

  const handleAssignCategory = async (nextCategory: string | null) => {
    setShowCategoryPicker(false);
    const cleaned = nextCategory && nextCategory.trim() ? nextCategory.trim() : null;
    if (cleaned === (note.category || null)) return;
    await onUpdateNote(note.id, { category: cleaned });
  };

  const handleConvert = async (itemId: number, block: TimeBlock) => {
    if (converting) return;
    setConverting(true);
    try {
      await onConvertChecklistToTask(itemId, {
        due_date: convertTargetDate || note.planned_date || planDate,
        time_block: block,
        priority: 'medium',
        estimated_duration_minutes: 30,
      });
      setConvertingItemId(null);
    } finally {
      setConverting(false);
    }
  };

  const dateChipLabel = note.planned_date
    ? note.planned_date === todayStr
      ? 'Today'
      : note.planned_date === tomorrowStr
      ? 'Tomorrow'
      : formatShortDate(note.planned_date)
    : 'No date';

  const interacting = isDragging || isResizing;

  return (
    <article
      className={`pinboard-note sticky-color-${note.color} ${note.pinned ? 'is-pinned' : ''} ${
        isSelected ? 'is-selected' : ''
      } ${interacting ? 'is-interacting' : ''}`}
      style={{
        left: `${currentX}px`,
        top: `${currentY}px`,
        width: `${currentWidth}px`,
        minHeight: `${currentHeight}px`,
        zIndex: interacting ? maxZIndex + 30 : note.z_index,
        transform: interacting ? 'rotate(0deg) scale(1.018)' : `rotate(${note.rotation}deg)`,
      }}
      onMouseDown={() => {
        onSelect(note.id);
        onBringToFront(note);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSelect(note.id);
        onOpenContextMenu(note.id, e.clientX, e.clientY);
      }}
      aria-label={title || 'Sticky note'}
    >
      {/* Physical Push-Pin / Tack */}
      <button
        type="button"
        className={`pinboard-tack ${note.pinned ? 'is-pinned' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          onUpdateNote(note.id, { pinned: !note.pinned });
        }}
        title={note.pinned ? 'Pinned (click to unpin)' : 'Click to pin note'}
        aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
      >
        <span className="pinboard-tack-head" />
      </button>

      {/* Top Drag Strip */}
      <div
        className="pinboard-note-dragbar"
        onPointerDown={handleDragPointerDown}
        onPointerMove={handleDragPointerMove}
        onPointerUp={handleDragPointerUp}
        onPointerCancel={handleDragPointerUp}
        title="Drag note anywhere on board"
      >
        <span className="pinboard-drag-dots" aria-hidden="true">
          <GripHorizontal size={13} />
        </span>

        <div className="pinboard-meta-chips">
          <button
            type="button"
            className={`pinboard-date-chip ${note.planned_date ? 'has-date' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setShowCategoryPicker(false);
              setShowDatePicker((prev) => !prev);
            }}
            title="Associate note with Today, Tomorrow, or any date"
          >
            <Calendar size={10} /> {dateChipLabel}
          </button>

          <button
            type="button"
            className={`pinboard-category-chip ${note.category ? 'has-cat' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setShowDatePicker(false);
              setShowCategoryPicker((prev) => !prev);
            }}
            title="Set category label"
          >
            <Tag size={9} /> {note.category || 'Tag'}
          </button>
        </div>

        <div className="pinboard-note-top-right">
          {saveState !== 'idle' && (
            <span className="sticky-save-badge">
              {saveState === 'saving' ? 'Saving' : 'Saved'}
            </span>
          )}
          <button
            type="button"
            className={`sticky-icon-btn pinboard-sm-btn ${note.pinned ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onUpdateNote(note.id, { pinned: !note.pinned });
            }}
            title={note.pinned ? 'Unpin note' : 'Pin note'}
            aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
          >
            <Pin size={12} />
          </button>
          <button
            type="button"
            className="sticky-icon-btn pinboard-sm-btn"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(note.id);
              onOpenContextMenu(note.id, e.clientX, e.clientY);
            }}
            title="More actions"
            aria-label="Note actions menu"
          >
            <MoreHorizontal size={13} />
          </button>
        </div>
      </div>

      {/* Date Association Popover */}
      {showDatePicker && (
        <div className="pinboard-date-popover" onClick={(e) => e.stopPropagation()}>
          <div className="pinboard-date-quick-row">
            <button
              type="button"
              className={`recovery-choice-btn ${note.planned_date === todayStr ? 'active' : ''}`}
              onClick={() => handleAssignDate(todayStr)}
            >
              Today
            </button>
            <button
              type="button"
              className={`recovery-choice-btn ${note.planned_date === tomorrowStr ? 'active' : ''}`}
              onClick={() => handleAssignDate(tomorrowStr)}
            >
              Tomorrow
            </button>
            <button
              type="button"
              className={`recovery-choice-btn ${!note.planned_date ? 'active' : ''}`}
              onClick={() => handleAssignDate(null)}
            >
              No date
            </button>
          </div>
          <div className="pinboard-custom-date-row">
            <input
              type="date"
              className="sticky-convert-input"
              value={customDateDraft}
              onChange={(e) => setCustomDateDraft(e.target.value)}
              aria-label="Custom date for note"
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => customDateDraft && handleAssignDate(customDateDraft)}
            >
              Set
            </button>
          </div>
        </div>
      )}

      {/* Category Label Popover */}
      {showCategoryPicker && (
        <div className="pinboard-date-popover" onClick={(e) => e.stopPropagation()}>
          <div className="pinboard-date-quick-row">
            {PRESET_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`recovery-choice-btn ${
                  (note.category || '').toLowerCase() === cat.toLowerCase() ? 'active' : ''
                }`}
                onClick={() => handleAssignCategory(cat)}
              >
                {cat}
              </button>
            ))}
            {note.category && (
              <button
                type="button"
                className="recovery-choice-btn"
                onClick={() => handleAssignCategory(null)}
              >
                Clear
              </button>
            )}
          </div>
          <form
            className="pinboard-custom-date-row"
            onSubmit={(e) => {
              e.preventDefault();
              handleAssignCategory(customCategoryDraft);
            }}
          >
            <input
              type="text"
              className="sticky-convert-input"
              placeholder="Custom category..."
              value={customCategoryDraft}
              maxLength={40}
              onChange={(e) => setCustomCategoryDraft(e.target.value)}
              aria-label="Custom category name"
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Save
            </button>
          </form>
        </div>
      )}

      {/* Title */}
      <input
        type="text"
        className="pinboard-note-title"
        placeholder="Note title..."
        value={title}
        onChange={(e) => {
          const val = e.target.value;
          setTitle(val);
          scheduleAutoSave(val, content);
        }}
        onBlur={() => {
          if (debounceRef.current) window.clearTimeout(debounceRef.current);
          flushSave(title, content);
        }}
        aria-label="Sticky note title"
      />

      {/* Multiline Body */}
      <textarea
        className="pinboard-note-body"
        placeholder="Jot down an idea, study point, or plan..."
        rows={2}
        value={content}
        onChange={(e) => {
          const val = e.target.value;
          setContent(val);
          scheduleAutoSave(title, val);
        }}
        onBlur={() => {
          if (debounceRef.current) window.clearTimeout(debounceRef.current);
          flushSave(title, content);
        }}
        aria-label="Sticky note content"
      />

      {/* Checklist Section */}
      <div className="pinboard-checklist">
        {note.checklist_items.map((item) => {
          const isPickerOpen = convertingItemId === item.id;
          const isDraggableToPlanner = mode === 'compact' && !item.converted_task_id;
          return (
            <div key={item.id} className="sticky-check-item-wrap">
              <div
                className={`sticky-check-row ${item.checked ? 'is-checked' : ''} ${
                  isDraggableToPlanner ? 'is-draggable' : ''
                }`}
                draggable={isDraggableToPlanner}
                onDragStart={(e) => {
                  if (!isDraggableToPlanner) return;
                  const payload: ChecklistDragPayload = {
                    itemId: item.id,
                    noteId: note.id,
                    text: item.text,
                    plannedDate: note.planned_date || null,
                  };
                  e.dataTransfer.effectAllowed = 'copyMove';
                  e.dataTransfer.setData('application/x-lifeos-checklist-item', JSON.stringify(payload));
                  e.dataTransfer.setData('text/plain', item.text);
                  onStartChecklistDrag?.(payload);
                }}
                onDragEnd={() => {
                  onStartChecklistDrag?.(null);
                }}
                title={isDraggableToPlanner ? 'Drag into Morning, Afternoon, or Evening to plan' : undefined}
              >
                {isDraggableToPlanner && (
                  <span className="checklist-drag-grip" aria-hidden="true">
                    <GripVertical size={11} />
                  </span>
                )}

                <button
                  type="button"
                  className={`sticky-check-box ${item.checked ? 'checked' : ''}`}
                  onClick={() => onToggleChecklistItem(item)}
                  aria-label={item.checked ? `Uncheck ${item.text}` : `Check ${item.text}`}
                >
                  <Check size={10} strokeWidth={2.6} />
                </button>

                <span className="sticky-check-text">{item.text}</span>

                {item.converted_task_id ? (
                  <span className="sticky-planned-chip" title="Linked to a LifeOS task">
                    Planned
                  </span>
                ) : (
                  <button
                    type="button"
                    className="sticky-convert-btn"
                    title="Convert to LifeOS task"
                    aria-label={`Convert ${item.text} to task`}
                    onClick={() => {
                      setConvertTargetDate(note.planned_date || planDate);
                      setConvertingItemId(isPickerOpen ? null : item.id);
                    }}
                  >
                    <ArrowUpRight size={12} />
                  </button>
                )}

                <button
                  type="button"
                  className="sticky-item-del-btn"
                  title="Remove checklist item"
                  aria-label={`Delete ${item.text}`}
                  onClick={() => onDeleteChecklistItem(item.id)}
                >
                  <X size={11} />
                </button>
              </div>

              {isPickerOpen && !item.converted_task_id && (
                <div className="pinboard-convert-row">
                  <div className="pinboard-convert-top">
                    <span className="pinboard-convert-label">
                      Plan on {formatRelativeDayLabel(convertTargetDate, todayStr)}:
                    </span>
                    <input
                      type="date"
                      className="pinboard-mini-date"
                      value={convertTargetDate}
                      onChange={(e) => e.target.value && setConvertTargetDate(e.target.value)}
                      aria-label="Target task date"
                    />
                  </div>
                  <div className="pinboard-convert-blocks">
                    {BLOCK_OPTIONS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className="reminder-action-chip"
                        disabled={converting}
                        onClick={() => handleConvert(item.id, b.id)}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <form className="sticky-add-item-form" onSubmit={handleAddChecklist}>
          <input
            type="text"
            className="sticky-add-item-input"
            placeholder="+ Checklist item..."
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
            disabled={addingItem}
            aria-label="Add checklist item"
          />
          {newItemText.trim() && (
            <button
              type="submit"
              className="sticky-add-item-btn"
              disabled={addingItem}
              aria-label="Add item"
            >
              <Plus size={12} />
            </button>
          )}
        </form>
      </div>

      {/* Bottom Toolbar: Color Palette + Duplicate / Archive / Delete */}
      <div className="pinboard-note-footer">
        <div className="sticky-color-dots" role="group" aria-label="Change sticky note color">
          {PINBOARD_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`sticky-color-dot dot-${c.id} ${note.color === c.id ? 'selected' : ''}`}
              onClick={() => onUpdateNote(note.id, { color: c.id })}
              title={c.label}
              aria-label={`Set color ${c.label}`}
            />
          ))}
        </div>

        <div className="pinboard-footer-btns">
          <button
            type="button"
            className="sticky-icon-btn pinboard-sm-btn"
            onClick={(e) => {
              e.stopPropagation();
              onDuplicateNote(note.id);
            }}
            title="Duplicate note"
            aria-label="Duplicate note"
          >
            <Copy size={11} />
          </button>
          <button
            type="button"
            className="sticky-icon-btn pinboard-sm-btn"
            onClick={(e) => {
              e.stopPropagation();
              onUpdateNote(note.id, { archived: !note.archived });
            }}
            title={note.archived ? 'Restore note' : 'Archive note'}
            aria-label={note.archived ? 'Restore note' : 'Archive note'}
          >
            {note.archived ? <ArchiveRestore size={11} /> : <Archive size={11} />}
          </button>
          <button
            type="button"
            className="sticky-icon-btn pinboard-sm-btn danger"
            onClick={(e) => {
              e.stopPropagation();
              onRequestDelete(note);
            }}
            title="Delete sticky note"
            aria-label="Delete sticky note"
          >
            <Trash2 size={11} />
          </button>
        </div>
      </div>

      {/* Live Resize Dimensions Indicator */}
      {isResizing && (
        <div className="pinboard-size-badge">
          {currentWidth} × {currentHeight}
        </div>
      )}

      {/* Folded Corner Resize Handle */}
      <div
        className="pinboard-resize-handle"
        onPointerDown={handleResizePointerDown}
        onPointerMove={handleResizePointerMove}
        onPointerUp={handleResizePointerUp}
        onPointerCancel={handleResizePointerUp}
        title="Drag corner to resize note"
        aria-label="Resize note"
      />
    </article>
  );
};

export const StickyPinboard: React.FC<StickyPinboardProps> = ({
  mode,
  notes,
  archivedNotes = [],
  planDate,
  todayStr,
  tomorrowStr,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onDuplicateNote,
  onAddChecklistItem,
  onToggleChecklistItem,
  onDeleteChecklistItem,
  onConvertChecklistToTask,
  onStartChecklistDrag,
  onGoToPlanner,
  onOpenAddNoteModal,
}) => {
  const effectivePlanDate = planDate || tomorrowStr;

  // Board organization & filter state
  const [fullTab, setFullTab] = useState<FullBoardTab>('all');
  const [compactFilter, setCompactFilter] = useState<CompactBoardFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [colorFilter, setColorFilter] = useState<'all' | NoteColor>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Selection, drag feedback, context menu & delete confirmation
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null);
  const [isAnyNoteDragging, setIsAnyNoteDragging] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [notePendingDelete, setNotePendingDelete] = useState<StickyNote | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [canvasWidth, setCanvasWidth] = useState<number>(mode === 'full' ? 1160 : 640);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (el.clientWidth > 0) setCanvasWidth(el.clientWidth);
    };
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(updateWidth);
      obs.observe(el);
      return () => obs.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const activeNotes = useMemo(() => notes.filter((n) => !n.archived), [notes]);
  const allCombinedNotes = useMemo(
    () => [...activeNotes, ...archivedNotes],
    [activeNotes, archivedNotes]
  );

  // Discover presets + any custom categories present on notes
  const availableCategories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of PRESET_CATEGORIES) {
      seen.set(p.toLowerCase(), p);
    }
    for (const n of allCombinedNotes) {
      const cat = (n.category || '').trim();
      if (cat && !seen.has(cat.toLowerCase())) {
        seen.set(cat.toLowerCase(), cat);
      }
    }
    return Array.from(seen.values());
  }, [allCombinedNotes]);

  const tabCounts = useMemo(
    () => ({
      all: activeNotes.length,
      pinned: activeNotes.filter((n) => n.pinned).length,
      today: activeNotes.filter((n) => n.planned_date === todayStr).length,
      tomorrow: activeNotes.filter((n) => n.planned_date === tomorrowStr).length,
      upcoming: activeNotes.filter((n) => Boolean(n.planned_date && n.planned_date > todayStr)).length,
      archived: archivedNotes.length,
    }),
    [activeNotes, archivedNotes, todayStr, tomorrowStr]
  );

  const visibleNotes = useMemo(() => {
    let base: StickyNote[];
    if (mode === 'full') {
      if (fullTab === 'archived') base = archivedNotes;
      else if (fullTab === 'pinned') base = activeNotes.filter((n) => n.pinned);
      else if (fullTab === 'today') base = activeNotes.filter((n) => n.planned_date === todayStr);
      else if (fullTab === 'tomorrow') base = activeNotes.filter((n) => n.planned_date === tomorrowStr);
      else if (fullTab === 'upcoming')
        base = activeNotes.filter((n) => Boolean(n.planned_date && n.planned_date > todayStr));
      else base = activeNotes;
    } else {
      if (compactFilter === 'selected')
        base = activeNotes.filter((n) => n.planned_date === effectivePlanDate);
      else if (compactFilter === 'pinned') base = activeNotes.filter((n) => n.pinned);
      else if (compactFilter === 'unassigned') base = activeNotes.filter((n) => !n.planned_date);
      else base = activeNotes;
    }

    const q = searchQuery.trim().toLowerCase();
    return base.filter((n) => {
      if (colorFilter !== 'all' && n.color !== colorFilter) return false;
      if (
        categoryFilter !== 'all' &&
        (n.category || '').trim().toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      const inTitle = (n.title || '').toLowerCase().includes(q);
      const inContent = (n.content || '').toLowerCase().includes(q);
      const inCategory = (n.category || '').toLowerCase().includes(q);
      const inItems = n.checklist_items.some((i) => i.text.toLowerCase().includes(q));
      return inTitle || inContent || inCategory || inItems;
    });
  }, [
    mode,
    fullTab,
    compactFilter,
    activeNotes,
    archivedNotes,
    todayStr,
    tomorrowStr,
    effectivePlanDate,
    searchQuery,
    colorFilter,
    categoryFilter,
  ]);

  const maxZIndex = useMemo(
    () => allCombinedNotes.reduce((max, n) => Math.max(max, n.z_index || 1), 1),
    [allCombinedNotes]
  );

  const resolvedLayout = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>();
    const fitting: StickyNote[] = [];
    const overflow: StickyNote[] = [];

    for (const n of visibleNotes) {
      const maxX = Math.max(12, canvasWidth - (n.width || 264) - 14);
      if ((n.pos_x || 0) <= maxX) fitting.push(n);
      else overflow.push(n);
    }

    for (const n of fitting) {
      map.set(n.id, {
        x: Math.max(12, n.pos_x || 24),
        y: Math.max(18, n.pos_y || 24),
      });
    }

    if (overflow.length > 0) {
      const startY = fitting.reduce(
        (max, n) => Math.max(max, (n.pos_y || 24) + (n.height || 248) + 52),
        24
      );
      const cols = Math.max(1, Math.min(2, Math.floor((canvasWidth - 20) / 280)));
      const colStep =
        cols === 1 ? 0 : Math.min(312, Math.max(276, Math.floor((canvasWidth - 36) / cols)));

      overflow
        .slice()
        .sort((a, b) => (a.pos_y || 0) - (b.pos_y || 0) || (a.pos_x || 0) - (b.pos_x || 0))
        .forEach((n, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          map.set(n.id, {
            x: cols === 1 ? 18 : 24 + col * colStep + (row % 2) * 8,
            y: startY + row * 308,
          });
        });
    }

    return map;
  }, [visibleNotes, canvasWidth]);

  const minBoardHeight = mode === 'full' ? 700 : 640;
  const canvasHeight = useMemo(() => {
    const maxBottom = visibleNotes.reduce((max, n) => {
      const pos = resolvedLayout.get(n.id);
      const y = pos ? pos.y : n.pos_y || 24;
      return Math.max(max, y + (n.height || 248) + 74);
    }, minBoardHeight);
    return Math.max(minBoardHeight, maxBottom);
  }, [visibleNotes, resolvedLayout, minBoardHeight]);

  const handleBringToFront = useCallback(
    (note: StickyNote) => {
      if ((note.z_index || 1) < maxZIndex) {
        onUpdateNote(note.id, { z_index: maxZIndex + 1 }).catch(() => {});
      }
    },
    [maxZIndex, onUpdateNote]
  );

  const handleCreateColorNote = useCallback(
    async (color: NoteColor) => {
      const count = activeNotes.length;
      const maxCols = mode === 'full' ? 4 : 2;
      const cols = Math.max(1, Math.min(maxCols, Math.floor((canvasWidth - 20) / 282)));
      const col = count % cols;
      const row = Math.floor(count / cols);
      const defaultWidth = cols === 1 ? Math.min(320, Math.max(240, canvasWidth - 40)) : 264;
      const colStep =
        cols === 1 ? 0 : Math.min(312, Math.max(276, Math.floor((canvasWidth - 40) / cols)));
      const defaultX = cols === 1 ? 20 : 24 + col * colStep + (row % 2) * 8;
      const defaultY = 24 + row * 308;
      const rotations = [-1.4, 1.1, -0.8, 1.4, -1.1, 0.7];

      let defaultDate: string | null = null;
      if (mode === 'full') {
        if (fullTab === 'today') defaultDate = todayStr;
        else if (fullTab === 'tomorrow' || fullTab === 'upcoming') defaultDate = tomorrowStr;
      } else if (compactFilter === 'selected') {
        defaultDate = effectivePlanDate;
      }

      const defaultCategory = categoryFilter !== 'all' ? categoryFilter : null;

      await onCreateNote({
        title: '',
        content: '',
        color,
        pinned: mode === 'full' && fullTab === 'pinned',
        planned_date: defaultDate,
        category: defaultCategory,
        pos_x: Math.max(14, defaultX),
        pos_y: defaultY,
        width: defaultWidth,
        height: 248,
        z_index: maxZIndex + 1,
        rotation: rotations[count % rotations.length],
      });
    },
    [
      activeNotes.length,
      mode,
      canvasWidth,
      fullTab,
      compactFilter,
      todayStr,
      tomorrowStr,
      effectivePlanDate,
      categoryFilter,
      maxZIndex,
      onCreateNote,
    ]
  );

  const selectedNote = useMemo(
    () => allCombinedNotes.find((n) => n.id === selectedNoteId) || null,
    [allCombinedNotes, selectedNoteId]
  );

  const contextMenuNote = useMemo(
    () => (contextMenu ? allCombinedNotes.find((n) => n.id === contextMenu.noteId) || null : null),
    [allCombinedNotes, contextMenu]
  );

  // Close context menu on outside click
  useEffect(() => {
    if (!contextMenu) return;
    const handleOutside = () => setContextMenu(null);
    window.addEventListener('click', handleOutside);
    return () => window.removeEventListener('click', handleOutside);
  }, [contextMenu]);

  // Keyboard shortcuts: N (new), P (pin), D (duplicate), Delete/Backspace (delete confirm), Esc (close)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
        setNotePendingDelete(null);
        setSelectedNoteId(null);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;

      const lower = e.key.toLowerCase();
      if (lower === 'n') {
        e.preventDefault();
        handleCreateColorNote('yellow');
      } else if (lower === 'p' && selectedNote) {
        e.preventDefault();
        onUpdateNote(selectedNote.id, { pinned: !selectedNote.pinned });
      } else if (lower === 'd' && selectedNote) {
        e.preventDefault();
        onDuplicateNote(selectedNote.id);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNote) {
        e.preventDefault();
        setNotePendingDelete(selectedNote);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNote, handleCreateColorNote, onUpdateNote, onDuplicateNote]);

  const handleConfirmDelete = async () => {
    if (!notePendingDelete || deleting) return;
    setDeleting(true);
    try {
      await onDeleteNote(notePendingDelete.id);
      if (selectedNoteId === notePendingDelete.id) setSelectedNoteId(null);
      setNotePendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section
      className={`pinboard-shell ${mode === 'full' ? 'is-full-mode' : 'is-compact-mode'}`}
      aria-label="Sticky Notes Pinboard"
    >
      {/* Header */}
      <div className="pinboard-header">
        <div className="pinboard-title-row">
          <div>
            <h2 className={mode === 'full' ? 'view-page-title' : 'pinboard-heading'}>
              {mode === 'full' ? 'Sticky Notes Pinboard' : 'Sticky Notes Board'}
            </h2>
            <p className="pinboard-subheading">
              {mode === 'full'
                ? 'Capture ideas, drag notes anywhere, organize by category or day, and turn checklist items into planned tasks.'
                : 'Drag checklist items straight into Morning, Afternoon, or Evening — or rearrange notes freely.'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {mode === 'full' && onGoToPlanner && (
              <button type="button" className="cc-btn-secondary" onClick={onGoToPlanner}>
                <CalendarDays size={14} /> Open Planner
              </button>
            )}
            <button
              type="button"
              className="cc-btn-primary"
              onClick={() => (onOpenAddNoteModal ? onOpenAddNoteModal() : handleCreateColorNote('yellow'))}
            >
              <Plus size={14} /> Add Note
            </button>
          </div>
        </div>

        {/* Full Mode Organization Tabs + Search */}
        {mode === 'full' && (
          <div className="pinboard-org-bar">
            <div className="pinboard-filter-chips" role="tablist" aria-label="Board organization">
              {(
                [
                  { id: 'all', label: `All Notes (${tabCounts.all})` },
                  { id: 'pinned', label: `Pinned (${tabCounts.pinned})` },
                  { id: 'today', label: `Today (${tabCounts.today})` },
                  { id: 'tomorrow', label: `Tomorrow (${tabCounts.tomorrow})` },
                  { id: 'upcoming', label: `Upcoming (${tabCounts.upcoming})` },
                  { id: 'archived', label: `Archived (${tabCounts.archived})` },
                ] as { id: FullBoardTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={fullTab === tab.id}
                  className={`filter-tab ${fullTab === tab.id ? 'active' : ''}`}
                  onClick={() => setFullTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="notes-search-box">
              <Search size={14} className="text-muted" />
              <input
                type="text"
                className="notes-search-input"
                placeholder="Search notes, checklists, tags..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search sticky notes"
              />
            </div>
          </div>
        )}

        {/* Toolbar: Compact Filters OR Full Categories + Color Filter + Quick Swatches */}
        <div className="pinboard-toolbar">
          {mode === 'compact' ? (
            <div className="pinboard-filter-chips" role="tablist" aria-label="Filter notes">
              <button
                type="button"
                className={`filter-tab ${compactFilter === 'all' ? 'active' : ''}`}
                onClick={() => setCompactFilter('all')}
              >
                All ({activeNotes.length})
              </button>
              <button
                type="button"
                className={`filter-tab ${compactFilter === 'selected' ? 'active' : ''}`}
                onClick={() => setCompactFilter('selected')}
              >
                For {formatRelativeDayLabel(effectivePlanDate, todayStr)}
              </button>
              <button
                type="button"
                className={`filter-tab ${compactFilter === 'pinned' ? 'active' : ''}`}
                onClick={() => setCompactFilter('pinned')}
              >
                Pinned
              </button>
              <button
                type="button"
                className={`filter-tab ${compactFilter === 'unassigned' ? 'active' : ''}`}
                onClick={() => setCompactFilter('unassigned')}
              >
                No date
              </button>
              {availableCategories.length > 0 && (
                <select
                  className="pinboard-category-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                >
                  <option value="all">All tags</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : (
            <div className="pinboard-full-filters">
              <div className="pinboard-filter-chips" aria-label="Filter by category">
                <button
                  type="button"
                  className={`filter-tab ${categoryFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setCategoryFilter('all')}
                >
                  All tags
                </button>
                {availableCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`filter-tab ${categoryFilter === cat ? 'active' : ''}`}
                    onClick={() => setCategoryFilter(categoryFilter === cat ? 'all' : cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="pinboard-color-filter" aria-label="Filter by color">
                <button
                  type="button"
                  className={`filter-tab ${colorFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setColorFilter('all')}
                >
                  All colors
                </button>
                {PINBOARD_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`pinboard-swatch-btn dot-${c.id} ${
                      colorFilter === c.id ? 'is-active-filter' : ''
                    }`}
                    onClick={() => setColorFilter(colorFilter === c.id ? 'all' : c.id)}
                    title={`Filter ${c.label}`}
                    aria-label={`Filter by ${c.label}`}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="pinboard-quick-swatches" aria-label="Pin a new note by color">
            <span className="pinboard-swatch-label">Pin new:</span>
            {PINBOARD_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`pinboard-swatch-btn dot-${c.id}`}
                onClick={() => handleCreateColorNote(c.id)}
                title={`New ${c.label.toLowerCase()} sticky note`}
                aria-label={`Create ${c.label} sticky note`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Physical-Style Dotted Cork/Paper Pinboard Canvas */}
      <div
        ref={canvasRef}
        className={`pinboard-canvas ${mode === 'full' ? 'is-full-canvas' : ''} ${
          isAnyNoteDragging ? 'is-note-dragging' : ''
        }`}
        style={{ minHeight: `${canvasHeight}px` }}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setSelectedNoteId(null);
        }}
      >
        {visibleNotes.length === 0 ? (
          <div className="pinboard-empty-state">
            <div className="empty-icon-wrapper">
              <StickyNoteIcon size={28} />
            </div>
            <h4>
              {fullTab === 'archived' && mode === 'full'
                ? 'No archived notes'
                : 'Your pinboard is clear'}
            </h4>
            <p>
              {searchQuery || colorFilter !== 'all' || categoryFilter !== 'all'
                ? 'No sticky notes match your current search, tag, or color filters.'
                : fullTab === 'archived' && mode === 'full'
                ? 'Notes you archive stay safely stored here and can be restored anytime.'
                : 'Pin colorful sticky notes anywhere on the board, organize them freely, and convert checklist items into tasks.'}
            </p>
            {!(fullTab === 'archived' && mode === 'full') && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleCreateColorNote('yellow')}
              >
                <Plus size={14} /> Pin first sticky note
              </button>
            )}
          </div>
        ) : (
          <div className="pinboard-notes-layer">
            {visibleNotes.map((note) => {
              const pos = resolvedLayout.get(note.id) || { x: note.pos_x, y: note.pos_y };
              return (
                <PinboardNoteItem
                  key={note.id}
                  note={note}
                  mode={mode}
                  planDate={effectivePlanDate}
                  todayStr={todayStr}
                  tomorrowStr={tomorrowStr}
                  resolvedX={pos.x}
                  resolvedY={pos.y}
                  maxZIndex={maxZIndex}
                  canvasWidth={canvasWidth}
                isSelected={selectedNoteId === note.id}
                onSelect={setSelectedNoteId}
                onBringToFront={handleBringToFront}
                onDragStateChange={setIsAnyNoteDragging}
                onOpenContextMenu={(noteId, x, y) => setContextMenu({ noteId, x, y })}
                onRequestDelete={setNotePendingDelete}
                onUpdateNote={onUpdateNote}
                onDuplicateNote={onDuplicateNote}
                onAddChecklistItem={onAddChecklistItem}
                onToggleChecklistItem={onToggleChecklistItem}
                onDeleteChecklistItem={onDeleteChecklistItem}
                  onConvertChecklistToTask={onConvertChecklistToTask}
                  onStartChecklistDrag={onStartChecklistDrag}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Subtle Keyboard Shortcuts Footer Hint */}
      <div className="pinboard-kbd-hint">
        <span>
          Shortcuts: <kbd>N</kbd> new note · <kbd>P</kbd> pin · <kbd>D</kbd> duplicate ·{' '}
          <kbd>Del</kbd> delete · Right-click any note for more actions
        </span>
      </div>

      {/* Floating Context Menu */}
      {contextMenu && contextMenuNote && (
        <div
          className="pinboard-context-menu"
          style={{
            left: `${Math.min(contextMenu.x, window.innerWidth - 210)}px`,
            top: `${Math.min(contextMenu.y, window.innerHeight - 250)}px`,
          }}
          role="menu"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="pinboard-context-item"
            onClick={() => {
              onUpdateNote(contextMenuNote.id, { pinned: !contextMenuNote.pinned });
              setContextMenu(null);
            }}
          >
            <Pin size={13} /> {contextMenuNote.pinned ? 'Unpin note' : 'Pin note'}
          </button>
          <button
            type="button"
            className="pinboard-context-item"
            onClick={() => {
              onDuplicateNote(contextMenuNote.id);
              setContextMenu(null);
            }}
          >
            <Copy size={13} /> Duplicate note
          </button>
          <button
            type="button"
            className="pinboard-context-item"
            onClick={() => {
              onUpdateNote(contextMenuNote.id, { archived: !contextMenuNote.archived });
              setContextMenu(null);
            }}
          >
            {contextMenuNote.archived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
            {contextMenuNote.archived ? 'Restore from archive' : 'Archive note'}
          </button>
          <div className="pinboard-context-sep" />
          <button
            type="button"
            className="pinboard-context-item"
            onClick={() => {
              onUpdateNote(contextMenuNote.id, { planned_date: todayStr });
              setContextMenu(null);
            }}
          >
            <Calendar size={13} /> Associate with Today
          </button>
          <button
            type="button"
            className="pinboard-context-item"
            onClick={() => {
              onUpdateNote(contextMenuNote.id, { planned_date: tomorrowStr });
              setContextMenu(null);
            }}
          >
            <CalendarDays size={13} /> Associate with Tomorrow
          </button>
          {contextMenuNote.planned_date && (
            <button
              type="button"
              className="pinboard-context-item"
              onClick={() => {
                onUpdateNote(contextMenuNote.id, { planned_date: null });
                setContextMenu(null);
              }}
            >
              <X size={13} /> Clear date
            </button>
          )}
          <div className="pinboard-context-sep" />
          <button
            type="button"
            className="pinboard-context-item danger"
            onClick={() => {
              setNotePendingDelete(contextMenuNote);
              setContextMenu(null);
            }}
          >
            <Trash2 size={13} /> Delete note...
          </button>
        </div>
      )}

      {/* Confirmation Dialog for Destructive Delete */}
      <LifeOSFormModal
        isOpen={Boolean(notePendingDelete)}
        onClose={() => !deleting && setNotePendingDelete(null)}
        variant="note"
        badgeIcon={<Trash2 size={16} />}
        badgeTone="rose"
        size="compact"
        title="Delete Sticky Note?"
        subtitle="This note and its checklist items will be removed."
        disabled={deleting}
        labelledBy="delete-note-modal-title"
      >
        {notePendingDelete && (
          <>
            <div className="lfm-item-card" style={{ fontSize: 13.5, color: '#3D344F', lineHeight: 1.5 }}>
              Are you sure you want to delete{' '}
              <strong>&ldquo;{notePendingDelete.title.trim() || 'Untitled note'}&rdquo;</strong>?
              Existing LifeOS tasks already converted from it will remain in your planner.
            </div>
            <FormFooter
              onCancel={() => setNotePendingDelete(null)}
              primaryType="button"
              primaryLabel={deleting ? 'Deleting...' : 'Delete Note'}
              primaryVariant="danger"
              showPrimaryArrow={false}
              onPrimaryClick={handleConfirmDelete}
              submitting={deleting}
            />
          </>
        )}
      </LifeOSFormModal>
    </section>
  );
};

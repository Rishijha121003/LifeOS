import React, { useState, useEffect, useRef } from 'react';
import type {
  StickyNote,
  StickyNoteUpdatePayload,
  NoteColor,
  NoteChecklistItem,
  ConvertChecklistToTaskPayload,
} from '../../types/note';
import type { PriorityLevel, TimeBlock } from '../../types/task';
import { addDays, getTodayLocalDate } from '../../utils/date';
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  Check,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

interface StickyNoteCardProps {
  note: StickyNote;
  onUpdateNote: (noteId: number, payload: StickyNoteUpdatePayload) => Promise<void>;
  onDeleteNote: (noteId: number) => Promise<void>;
  onAddChecklistItem: (noteId: number, text: string) => Promise<void>;
  onToggleChecklistItem: (item: NoteChecklistItem) => Promise<void>;
  onDeleteChecklistItem: (itemId: number) => Promise<void>;
  onConvertToTask: (itemId: number, payload: ConvertChecklistToTaskPayload) => Promise<void>;
}

const NOTE_COLORS: { id: NoteColor; label: string }[] = [
  { id: 'yellow', label: 'Yellow' },
  { id: 'pink', label: 'Soft pink' },
  { id: 'blue', label: 'Sky blue' },
  { id: 'sage', label: 'Sage green' },
  { id: 'lavender', label: 'Lavender' },
  { id: 'peach', label: 'Peach' },
];

export const StickyNoteCard: React.FC<StickyNoteCardProps> = ({
  note,
  onUpdateNote,
  onDeleteNote,
  onAddChecklistItem,
  onToggleChecklistItem,
  onDeleteChecklistItem,
  onConvertToTask,
}) => {
  const [title, setTitle] = useState(note.title || '');
  const [content, setContent] = useState(note.content || '');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [newItemText, setNewItemText] = useState('');
  const [addingItem, setAddingItem] = useState(false);

  // Convert checklist item popover state
  const [convertingItemId, setConvertingItemId] = useState<number | null>(null);
  const [convertDate, setConvertDate] = useState<string>(addDays(getTodayLocalDate(), 1));
  const [convertBlock, setConvertBlock] = useState<TimeBlock | ''>('morning');
  const [convertPriority, setConvertPriority] = useState<PriorityLevel>('medium');
  const [converting, setConverting] = useState(false);

  const debounceRef = useRef<number | null>(null);
  const lastSavedRef = useRef({ title: note.title || '', content: note.content || '' });

  useEffect(() => {
    setTitle(note.title || '');
    setContent(note.content || '');
    lastSavedRef.current = { title: note.title || '', content: note.content || '' };
  }, [note.id, note.title, note.content]);

  const flushSave = async (nextTitle: string, nextContent: string) => {
    if (
      nextTitle === lastSavedRef.current.title &&
      nextContent === lastSavedRef.current.content
    ) {
      return;
    }
    setSaveState('saving');
    try {
      await onUpdateNote(note.id, {
        title: nextTitle,
        content: nextContent,
      });
      lastSavedRef.current = { title: nextTitle, content: nextContent };
      setSaveState('saved');
      window.setTimeout(() => setSaveState('idle'), 1500);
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

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const handleAddItem = async (e: React.FormEvent) => {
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

  const handleConvertSubmit = async (e: React.FormEvent, itemId: number) => {
    e.preventDefault();
    setConverting(true);
    try {
      await onConvertToTask(itemId, {
        due_date: convertDate || null,
        time_block: convertBlock || null,
        priority: convertPriority,
        estimated_duration_minutes: 30,
      });
      setConvertingItemId(null);
    } finally {
      setConverting(false);
    }
  };

  return (
    <article
      className={`sticky-note-card sticky-color-${note.color} ${note.pinned ? 'is-pinned' : ''}`}
      aria-label={title || 'Sticky note'}
    >
      <div className="sticky-note-top">
        <input
          type="text"
          className="sticky-note-title-input"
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
          aria-label="Note title"
        />

        <div className="sticky-note-top-actions">
          {saveState !== 'idle' && (
            <span className="sticky-save-badge">
              {saveState === 'saving' ? 'Saving...' : 'Saved'}
            </span>
          )}
          <button
            type="button"
            className={`sticky-icon-btn ${note.pinned ? 'active' : ''}`}
            onClick={() => onUpdateNote(note.id, { pinned: !note.pinned })}
            title={note.pinned ? 'Unpin note' : 'Pin note'}
            aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
          >
            <Pin size={14} />
          </button>
        </div>
      </div>

      <textarea
        className="sticky-note-textarea"
        placeholder="Jot down a thought, plan, or snippet..."
        rows={3}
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
        aria-label="Note description"
      />

      {/* Checklist items */}
      <div className="sticky-checklist-section">
        {note.checklist_items.map((item) => {
          const isConverting = convertingItemId === item.id;
          return (
            <div key={item.id} className="sticky-check-item-wrap">
              <div className={`sticky-check-row ${item.checked ? 'is-checked' : ''}`}>
                <button
                  type="button"
                  className={`sticky-check-box ${item.checked ? 'checked' : ''}`}
                  onClick={() => onToggleChecklistItem(item)}
                  aria-label={item.checked ? `Uncheck ${item.text}` : `Check ${item.text}`}
                >
                  <Check size={11} strokeWidth={2.5} />
                </button>

                <span className="sticky-check-text">{item.text}</span>

                {item.converted_task_id ? (
                  <span className="sticky-planned-chip">Planned</span>
                ) : (
                  <button
                    type="button"
                    className="sticky-convert-btn"
                    title="Plan as LifeOS task"
                    aria-label={`Convert ${item.text} to task`}
                    onClick={() => {
                      setConvertDate(addDays(getTodayLocalDate(), 1));
                      setConvertBlock('morning');
                      setConvertPriority('medium');
                      setConvertingItemId(isConverting ? null : item.id);
                    }}
                  >
                    <ArrowUpRight size={13} />
                  </button>
                )}

                <button
                  type="button"
                  className="sticky-item-del-btn"
                  title="Remove item"
                  aria-label={`Delete ${item.text}`}
                  onClick={() => onDeleteChecklistItem(item.id)}
                >
                  <X size={12} />
                </button>
              </div>

              {isConverting && (
                <form
                  className="sticky-convert-popover"
                  onSubmit={(e) => handleConvertSubmit(e, item.id)}
                >
                  <div className="sticky-convert-title">Plan as task</div>
                  <div className="sticky-convert-fields">
                    <input
                      type="date"
                      className="sticky-convert-input"
                      value={convertDate}
                      onChange={(e) => setConvertDate(e.target.value)}
                      aria-label="Target date"
                    />
                    <select
                      className="sticky-convert-input"
                      value={convertBlock}
                      onChange={(e) => setConvertBlock(e.target.value as TimeBlock | '')}
                      aria-label="Time block"
                    >
                      <option value="morning">Morning</option>
                      <option value="afternoon">Afternoon</option>
                      <option value="evening">Evening</option>
                      <option value="">Anytime</option>
                    </select>
                    <select
                      className="sticky-convert-input"
                      value={convertPriority}
                      onChange={(e) => setConvertPriority(e.target.value as PriorityLevel)}
                      aria-label="Priority"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                  <div className="sticky-convert-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setConvertingItemId(null)}
                      disabled={converting}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={converting}
                    >
                      {converting ? 'Adding...' : 'Add to plan'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}

        <form className="sticky-add-item-form" onSubmit={handleAddItem}>
          <input
            type="text"
            className="sticky-add-item-input"
            placeholder="+ Add checklist item..."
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
              aria-label="Save checklist item"
            >
              <Plus size={13} />
            </button>
          )}
        </form>
      </div>

      {/* Footer: Colors, Archive, Delete */}
      <div className="sticky-note-footer">
        <div className="sticky-color-dots" role="group" aria-label="Note color">
          {NOTE_COLORS.map((c) => (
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

        <div className="sticky-note-footer-actions">
          <button
            type="button"
            className="sticky-icon-btn"
            onClick={() => onUpdateNote(note.id, { archived: !note.archived })}
            title={note.archived ? 'Restore note' : 'Archive note'}
            aria-label={note.archived ? 'Restore note' : 'Archive note'}
          >
            {note.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
          </button>
          <button
            type="button"
            className="sticky-icon-btn danger"
            onClick={() => onDeleteNote(note.id)}
            title="Delete note"
            aria-label="Delete note"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </article>
  );
};

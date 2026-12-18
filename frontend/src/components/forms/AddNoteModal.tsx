import React, { useEffect, useState } from 'react';
import type { NoteColor, StickyNote, StickyNoteCreatePayload, StickyNoteUpdatePayload } from '../../types/note';
import { Check, StickyNote as StickyNoteIcon, Trash2 } from 'lucide-react';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from './LifeOSFormModal';

export const NOTE_COLOR_SWATCHES: { id: NoteColor; label: string; bg: string }[] = [
  { id: 'yellow', label: 'Soft Yellow', bg: '#F7DF74' },
  { id: 'pink', label: 'Soft Pink', bg: '#F8BDD4' },
  { id: 'lavender', label: 'Lavender', bg: '#D4C1FA' },
  { id: 'blue', label: 'Sky Blue', bg: '#B4DAFA' },
  { id: 'sage', label: 'Sage Green', bg: '#BEEBBE' },
  { id: 'peach', label: 'Peach', bg: '#FAD0AC' },
];

interface AddNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  noteToEdit?: StickyNote | null;
  defaultColor?: NoteColor;
  onCreateNote: (payload: StickyNoteCreatePayload) => Promise<void>;
  onUpdateNote: (id: number, payload: StickyNoteUpdatePayload) => Promise<void>;
  onDeleteNote?: (id: number) => Promise<void>;
  onOpenBoard?: () => void;
}

export const AddNoteModal: React.FC<AddNoteModalProps> = ({
  isOpen,
  onClose,
  noteToEdit,
  defaultColor = 'yellow',
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onOpenBoard,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState<NoteColor>(defaultColor);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (noteToEdit) {
      setTitle(noteToEdit.title || '');
      setContent(noteToEdit.content ?? '');
      setColor(noteToEdit.color || 'yellow');
    } else {
      setTitle('');
      setContent('');
      setColor(defaultColor);
    }
    setError(null);
  }, [isOpen, noteToEdit, defaultColor]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (!cleanTitle && !cleanContent) {
      setError('Please write a note title or message.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (noteToEdit) {
        await onUpdateNote(noteToEdit.id, {
          title: cleanTitle,
          content: cleanContent,
          color,
        });
      } else {
        await onCreateNote({
          title: cleanTitle,
          content: cleanContent,
          color,
          pinned: false,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!noteToEdit || !onDeleteNote || submitting) return;
    setSubmitting(true);
    try {
      await onDeleteNote(noteToEdit.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete note.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="note"
      badgeIcon={<StickyNoteIcon size={17} />}
      title={noteToEdit ? 'Edit Note' : 'Add Note'}
      subtitle="Capture your thoughts"
      disabled={submitting}
      labelledBy="lfm-note-modal-title"
    >
      <form onSubmit={handleSubmit} className="lfm-form">
        <FormErrorBanner message={error} />

        <FormField label="Title" htmlFor="lfm-note-title" optional>
          <input
            id="lfm-note-title"
            type="text"
            className="lfm-input"
            placeholder="e.g. Build LifeOS idea..."
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            disabled={submitting}
          />
        </FormField>

        <FormField label="Note" htmlFor="lfm-note-content">
          <textarea
            id="lfm-note-content"
            className="lfm-textarea is-note-pad"
            placeholder="Write your note..."
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (error) setError(null);
            }}
            rows={4}
            disabled={submitting}
            autoFocus
          />
        </FormField>

        <div className="lfm-color-swatches" role="radiogroup" aria-label="Note pastel color">
          {NOTE_COLOR_SWATCHES.map((sw) => (
            <button
              key={sw.id}
              type="button"
              className={`lfm-swatch ${color === sw.id ? 'active' : ''}`}
              style={{ backgroundColor: sw.bg }}
              onClick={() => setColor(sw.id)}
              aria-label={sw.label}
              aria-checked={color === sw.id}
              role="radio"
              disabled={submitting}
            >
              {color === sw.id && <Check size={12} strokeWidth={3} aria-hidden="true" />}
            </button>
          ))}
        </div>

        <FormFooter
          onCancel={onClose}
          primaryLabel={submitting ? 'Saving...' : noteToEdit ? 'Save Note' : 'Add Note'}
          submitting={submitting}
          leftSlot={
            noteToEdit || onOpenBoard ? (
              <>
                {noteToEdit && onDeleteNote && (
                  <button
                    type="button"
                    className="lfm-btn-soft-danger"
                    onClick={handleDelete}
                    disabled={submitting}
                    aria-label="Delete note"
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                )}
                {onOpenBoard && (
                  <button
                    type="button"
                    className="lfm-pill-choice"
                    onClick={() => {
                      onClose();
                      onOpenBoard();
                    }}
                    disabled={submitting}
                  >
                    Open Pinboard
                  </button>
                )}
              </>
            ) : undefined
          }
        />
      </form>
    </LifeOSFormModal>
  );
};

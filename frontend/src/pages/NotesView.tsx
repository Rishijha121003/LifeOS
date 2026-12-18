import React, { useEffect, useState } from 'react';
import type {
  StickyNote,
  StickyNoteCreatePayload,
  StickyNoteUpdatePayload,
  NoteColor,
  NoteChecklistItem,
  ConvertChecklistToTaskPayload,
} from '../types/note';
import { AddNoteModal } from '../components/forms';
import {
  createNotebookEntry,
  createVisionItem,
  deleteNotebookEntry,
  deleteVisionItem,
  fetchNotebookEntries,
  fetchVisionBoard,
  updateNotebookEntry,
  type NotebookEntry,
  type VisionBoardItem,
} from '../api/hybrid';

interface NotesViewProps {
  notes: StickyNote[];
  archivedNotes: StickyNote[];
  onCreateNote: (input: NoteColor | StickyNoteCreatePayload) => Promise<void>;
  onUpdateNote: (noteId: number, payload: StickyNoteUpdatePayload) => Promise<void>;
  onDeleteNote: (noteId: number) => Promise<void>;
  onDuplicateNote: (noteId: number) => Promise<void>;
  onAddChecklistItem: (noteId: number, text: string) => Promise<void>;
  onToggleChecklistItem: (item: NoteChecklistItem) => Promise<void>;
  onDeleteChecklistItem: (itemId: number) => Promise<void>;
  onConvertToTask: (itemId: number, payload: ConvertChecklistToTaskPayload) => Promise<void>;
  onGoToPlanner: () => void;
}

function getStitchCardStyle(color: NoteColor, index: number): {
  card: string;
  eyebrow: string;
  title: string;
  body: string;
  meta: string;
} {
  if (color === 'pink' || color === 'yellow' || index === 0) {
    return {
      card: 'bg-accent-soft border border-accent/40',
      eyebrow: 'text-accent-text',
      title: 'text-on-accent-soft',
      body: 'text-on-accent-soft/90',
      meta: 'text-on-accent-soft/80',
    };
  }
  if (color === 'blue') {
    return {
      card: 'bg-tertiary-soft border border-outline',
      eyebrow: 'text-on-tertiary-soft',
      title: 'text-on-tertiary-soft',
      body: 'text-on-tertiary-soft/90',
      meta: 'text-on-tertiary-soft/80',
    };
  }
  return {
    card: 'bg-surface border border-outline',
    eyebrow: 'text-on-surface-muted',
    title: 'text-on-surface',
    body: 'text-on-surface-muted',
    meta: 'text-on-surface-muted',
  };
}

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onToggleChecklistItem,
}) => {
  const [isAddNoteOpen, setIsAddNoteOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<StickyNote | null>(null);
  const [mode, setMode] = useState<'pinboard' | 'notebook' | 'vision'>('pinboard');

  // Notebook state
  const [entries, setEntries] = useState<NotebookEntry[]>([]);
  const [search, setSearch] = useState('');
  const [entryTypeFilter, setEntryTypeFilter] = useState<string>('');
  const [nbTitle, setNbTitle] = useState('');
  const [nbContent, setNbContent] = useState('');
  const [nbType, setNbType] = useState<'note' | 'idea' | 'journal'>('note');
  const [nbFolder, setNbFolder] = useState('General');

  // Vision Board state
  const [visionItems, setVisionItems] = useState<VisionBoardItem[]>([]);
  const [vTitle, setVTitle] = useState('');
  const [vCaption, setVCaption] = useState('');
  const [vCategory, setVCategory] = useState('Career');

  useEffect(() => {
    fetchNotebookEntries({
      entry_type: entryTypeFilter || undefined,
      search: search.trim() || undefined,
    })
      .then(setEntries)
      .catch(() => {});
  }, [mode, search, entryTypeFilter]);

  useEffect(() => {
    fetchVisionBoard().then(setVisionItems).catch(() => {});
  }, []);

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nbTitle.trim()) return;
    const created = await createNotebookEntry({
      title: nbTitle.trim(),
      content: nbContent,
      entry_type: nbType,
      folder: nbFolder.trim() || 'General',
    });
    setEntries((prev) => [created, ...prev]);
    setNbTitle('');
    setNbContent('');
  };

  const handleCreateVision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vTitle.trim()) return;
    const created = await createVisionItem({
      title: vTitle.trim(),
      caption: vCaption.trim() || undefined,
      category: vCategory,
      accent_color: 'lavender',
    });
    setVisionItems((prev) => [created, ...prev]);
    setVTitle('');
    setVCaption('');
  };

  const activePins = notes.filter((n) => !n.archived);

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-gutter-lg">
      {/* Burnt-Orange Gradient Header */}
      <header
        aria-label="Notes workspace header"
        className="bg-gradient-to-r from-accent-deep via-accent-deep to-sidebar text-on-accent-deep rounded-xl px-gutter-lg py-gutter-lg lg:px-gutter-xl flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs max-w-xl">
          <span className="font-mono text-mono-sm text-on-accent-deep uppercase tracking-wider tabular-nums">
            Thinking &amp; Synthesis · {activePins.length + entries.length} Active Notes
          </span>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-accent-deep text-balance">
            Notes &amp; Pinboard
          </h1>
          <p className="font-body text-body-md text-on-accent-deep text-pretty">
            Keep fleeting thoughts on the pinboard, long-form essays in the notebook, and 2026 direction on your vision board.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditingNote(null);
              setMode('pinboard');
              setIsAddNoteOpen(true);
            }}
            className="inline-flex items-center gap-gutter-xs bg-sidebar-surface text-on-sidebar border border-sidebar-border font-label text-label-sm px-gutter-md py-2.5 rounded-full hover:bg-sidebar transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">push_pin</span>
            <span>New Pin</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('notebook')}
            className="inline-flex items-center justify-center gap-gutter-sm bg-surface text-on-surface font-label text-label-lg px-gutter-lg py-2.5 rounded-full hover:bg-surface-subtle transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px] text-accent-text" aria-hidden="true">edit_document</span>
            <span>New Note</span>
          </button>
        </div>
      </header>

      {/* Sub-Navigation Pills */}
      <nav aria-label="Notes sub-views" className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-outline pb-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist">
          {(
            [
              { id: 'pinboard', label: 'Sticky Pinboard', icon: 'push_pin' },
              { id: 'notebook', label: 'Notebook', icon: 'menu_book' },
              { id: 'vision', label: 'Vision Board', icon: 'auto_awesome' },
            ] as const
          ).map((t) => {
            const active = mode === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(t.id)}
                className={
                  active
                    ? 'inline-flex items-center gap-gutter-xs bg-sidebar text-on-sidebar font-label text-label-sm px-gutter-md py-2 rounded-full'
                    : 'inline-flex items-center gap-gutter-xs text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle font-label text-label-sm px-gutter-md py-2 rounded-full'
                }
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
          {activePins.length} pinned · {entries.length} entries
        </span>
      </nav>

      {/* Pinboard Mode — Exact Stitch 65% / 35% Asymmetric Layout */}
      {mode === 'pinboard' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* LEFT 8 COLS: Sticky Pinboard 2-Col Card Grid */}
          <section className="lg:col-span-8 flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-on-surface">Sticky Pinboard</h2>
              <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                {activePins.length} pinned
              </span>
            </header>

            {activePins.length === 0 ? (
              <div className="bg-surface border border-dashed border-outline-strong rounded-lg p-gutter-xl flex flex-col items-start gap-gutter-sm">
                <p className="font-body text-body-md text-on-surface-muted">
                  No sticky pins yet. Create your first pin to capture fleeting thoughts.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingNote(null);
                    setIsAddNoteOpen(true);
                  }}
                  className="inline-flex items-center gap-1 bg-sidebar text-on-sidebar font-label text-label-sm px-gutter-md py-2 rounded-full"
                >
                  + New Pin
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {activePins.map((note, idx) => {
                  const style = getStitchCardStyle(note.color, idx);
                  return (
                    <article
                      key={note.id}
                      className={`${style.card} rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md min-h-[168px]`}
                    >
                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <span className={`font-mono text-mono-sm uppercase tracking-wider ${style.eyebrow}`}>
                            {note.category || 'PIN'}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit ${note.title || 'note'}`}
                              onClick={() => {
                                setEditingNote(note);
                                setIsAddNoteOpen(true);
                              }}
                              className={`p-1 rounded hover:bg-black/5 ${style.meta}`}
                            >
                              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">edit</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${note.title || 'note'}`}
                              onClick={() => void onDeleteNote(note.id)}
                              className={`p-1 rounded hover:bg-black/5 ${style.meta}`}
                            >
                              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">delete</span>
                            </button>
                          </div>
                        </div>

                        <h3 className={`font-title text-title-lg ${style.title}`}>
                          {note.title || 'Untitled Note'}
                        </h3>
                        {note.content && (
                          <p className={`font-body text-body-md ${style.body}`}>
                            {note.content}
                          </p>
                        )}
                        {note.checklist_items.length > 0 && (
                          <div className="flex flex-col gap-1 pt-1">
                            {note.checklist_items.slice(0, 4).map((item) => (
                              <label key={item.id} className="inline-flex items-center gap-2 cursor-pointer text-body-md">
                                <input
                                  type="checkbox"
                                  checked={item.checked}
                                  onChange={() => void onToggleChecklistItem(item)}
                                  className="w-4 h-4 rounded-sm border-outline-strong text-accent"
                                />
                                <span className={item.checked ? 'line-through opacity-60' : ''}>{item.text}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>

                      <span className={`font-mono text-mono-sm ${style.meta}`}>
                        {new Date(note.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* RIGHT 4 COLS: Dark 2026 Vision Board + White Notebook */}
          <aside aria-label="Notebook and Vision Board" className="lg:col-span-4 flex flex-col gap-gutter-lg">
            <section
              onClick={() => setMode('vision')}
              className="bg-sidebar text-on-sidebar border border-sidebar-border rounded-xl p-gutter-lg flex flex-col gap-gutter-md cursor-pointer hover:bg-sidebar-surface transition-colors duration-state-change"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-md text-on-sidebar">2026 Vision Board</h2>
                <span className="w-2 h-2 rounded-full bg-accent inline-block" aria-hidden="true" />
              </div>
              <p className="font-headline text-headline-md text-on-sidebar">
                {visionItems[0]
                  ? `“${visionItems[0].caption || visionItems[0].title}”`
                  : '“Build fewer, deeper things with unhurried mornings.”'}
              </p>
              <div className="flex flex-wrap gap-gutter-xs">
                {(visionItems.length > 0
                  ? Array.from(new Set(visionItems.map((v) => v.category))).slice(0, 3)
                  : ['Craft', 'Vitality', 'Calm Focus']
                ).map((tag) => (
                  <span
                    key={tag}
                    className="bg-sidebar-surface border border-sidebar-border text-on-sidebar-muted font-label text-label-sm px-gutter-sm py-1 rounded-full"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </section>

            <section className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-on-surface">Notebook</h2>
                <button
                  type="button"
                  onClick={() => setMode('notebook')}
                  className="font-mono text-mono-sm text-on-surface-muted hover:text-on-surface"
                >
                  Recent
                </button>
              </header>
              {entries.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  No notebook entries yet. Click Notebook to write an essay or journal entry.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-outline">
                  {entries.slice(0, 4).map((entry) => {
                    const words = entry.content.trim() ? entry.content.trim().split(/\s+/).length : 0;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => setMode('notebook')}
                        className="py-gutter-sm first:pt-0 last:pb-0 text-left flex flex-col gap-0.5 hover:opacity-80"
                      >
                        <span className="font-title text-title-md text-on-surface">{entry.title}</span>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {words} words · {entry.folder || entry.entry_type}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </aside>

          <AddNoteModal
            isOpen={isAddNoteOpen}
            onClose={() => {
              setIsAddNoteOpen(false);
              setEditingNote(null);
            }}
            noteToEdit={editingNote}
            onCreateNote={async (payload) => onCreateNote(payload)}
            onUpdateNote={onUpdateNote}
          />
        </div>
      )}

      {/* Notebook Mode */}
      {mode === 'notebook' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-5 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Write Note, Idea, or Journal Entry</h2>
            <form className="flex flex-col gap-gutter-md" onSubmit={handleCreateEntry}>
              <input
                type="text"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={nbTitle}
                onChange={(e) => setNbTitle(e.target.value)}
                placeholder="Entry title"
                required
              />
              <div className="grid grid-cols-2 gap-gutter-sm">
                <select
                  className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                  value={nbType}
                  onChange={(e) => setNbType(e.target.value as 'note' | 'idea' | 'journal')}
                >
                  <option value="note">Notebook Note</option>
                  <option value="idea">Idea / Thought</option>
                  <option value="journal">Journal</option>
                </select>
                <input
                  type="text"
                  className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                  value={nbFolder}
                  onChange={(e) => setNbFolder(e.target.value)}
                  placeholder="Folder (General, DSA...)"
                />
              </div>
              <textarea
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                rows={6}
                value={nbContent}
                onChange={(e) => setNbContent(e.target.value)}
                placeholder="Write freely..."
              />
              <button
                type="submit"
                className="bg-sidebar text-on-sidebar font-label text-label-lg px-gutter-lg py-2.5 rounded-full self-start"
              >
                Save Entry
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-on-surface">Saved Entries ({entries.length})</h2>
              <div className="flex items-center gap-gutter-xs">
                <input
                  type="text"
                  className="rounded-full border border-outline bg-surface px-3 py-1.5 text-body-md"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notes..."
                />
                <select
                  className="rounded-full border border-outline bg-surface px-3 py-1.5 text-body-md"
                  value={entryTypeFilter}
                  onChange={(e) => setEntryTypeFilter(e.target.value)}
                >
                  <option value="">All</option>
                  <option value="note">Notes</option>
                  <option value="idea">Ideas</option>
                  <option value="journal">Journal</option>
                </select>
              </div>
            </div>

            {entries.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">No entries match your filter yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-outline">
                {entries.map((entry) => (
                  <li key={entry.id} className="py-gutter-sm flex items-start justify-between gap-gutter-md">
                    <div className="flex flex-col gap-1">
                      <span className="font-title text-title-md text-on-surface">{entry.title}</span>
                      <span className="font-mono text-mono-sm text-on-surface-muted">
                        {entry.entry_type} · {entry.folder}
                      </span>
                      {entry.content && (
                        <p className="font-body text-body-md text-on-surface-muted">{entry.content}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-gutter-xs shrink-0">
                      <button
                        type="button"
                        className="font-label text-label-sm bg-surface-subtle px-gutter-sm py-1 rounded-full"
                        onClick={async () => {
                          const updated = await updateNotebookEntry(entry.id, { pinned: !entry.pinned });
                          setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
                        }}
                      >
                        {entry.pinned ? 'Unpin' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        className="font-label text-label-sm text-status-overdue-text"
                        onClick={async () => {
                          await deleteNotebookEntry(entry.id);
                          setEntries((prev) => prev.filter((e) => e.id !== entry.id));
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Vision Board Mode */}
      {mode === 'vision' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-5 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Add to Vision Board</h2>
            <form className="flex flex-col gap-gutter-md" onSubmit={handleCreateVision}>
              <input
                type="text"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={vTitle}
                onChange={(e) => setVTitle(e.target.value)}
                placeholder="Vision title (e.g. Build LifeOS & Ship FastAPI SaaS)"
                required
              />
              <input
                type="text"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={vCaption}
                onChange={(e) => setVCaption(e.target.value)}
                placeholder="Why this matters (optional)"
              />
              <select
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={vCategory}
                onChange={(e) => setVCategory(e.target.value)}
              >
                <option value="Career">Career</option>
                <option value="Health">Health</option>
                <option value="Lifestyle">Lifestyle</option>
                <option value="Learning">Learning</option>
              </select>
              <button
                type="submit"
                className="bg-sidebar text-on-sidebar font-label text-label-lg px-gutter-lg py-2.5 rounded-full self-start"
              >
                Pin Vision
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Vision Board</h2>
            {visionItems.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">
                Pin your core aspirations, milestones, and focus themes here.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {visionItems.map((v) => (
                  <article key={v.id} className="bg-sidebar text-on-sidebar rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-accent uppercase">{v.category}</span>
                      <button
                        type="button"
                        className="font-label text-label-sm text-on-sidebar-muted hover:text-on-sidebar"
                        onClick={async () => {
                          await deleteVisionItem(v.id);
                          setVisionItems((prev) => prev.filter((it) => it.id !== v.id));
                        }}
                      >
                        Delete
                      </button>
                    </div>
                    <strong className="font-headline text-headline-md text-on-sidebar">{v.title}</strong>
                    {v.caption && <p className="font-body text-body-md text-on-sidebar-muted">{v.caption}</p>}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

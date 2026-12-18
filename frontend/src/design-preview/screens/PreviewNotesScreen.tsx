import React, { useState } from 'react';
import { Archive, ArrowRight, Check, Pin, Plus, Search } from 'lucide-react';
import { SAMPLE_NOTES } from '../previewData';
import type { PreviewModalTrigger } from '../PreviewShell';

export const PreviewNotesScreen: React.FC<{ onOpenModal: (m: PreviewModalTrigger) => void }> = ({
  onOpenModal,
}) => {
  const [filterTab, setFilterTab] = useState<'all' | 'pinned' | 'today' | 'tomorrow' | 'archived'>('all');
  const [colorFilter, setColorFilter] = useState<string>('all');

  const colorDots = [
    { id: 'c-yellow', label: 'Yellow', bg: '#F7DF74' },
    { id: 'c-pink', label: 'Pink', bg: '#F8BDD4' },
    { id: 'c-lavender', label: 'Lavender', bg: '#D4C1FA' },
    { id: 'c-blue', label: 'Sky Blue', bg: '#B4DAFA' },
    { id: 'c-sage', label: 'Sage Green', bg: '#BEEBBE' },
    { id: 'c-peach', label: 'Peach', bg: '#FAD0AC' },
  ];

  const visibleNotes = SAMPLE_NOTES.filter((n) => {
    if (filterTab === 'pinned' && !n.pinned) return false;
    if (filterTab === 'today' && n.dateTag !== 'Today') return false;
    if (filterTab === 'tomorrow' && n.dateTag !== 'Tomorrow') return false;
    if (colorFilter !== 'all' && n.color !== colorFilter) return false;
    return true;
  });

  return (
    <div className="dp-page">
      <div className="dp-page-header">
        <div className="dp-page-title-block">
          <h1 className="dp-page-title">
            Notes Board <span className="dp-demo-pill">Illustrative Preview</span>
          </h1>
          <p className="dp-page-subtitle">Capture thoughts on pastel sticky notes, pin priorities, and convert ideas into tasks.</p>
        </div>

        <button type="button" className="dp-btn-primary" onClick={() => onOpenModal({ type: 'note' })}>
          <Plus size={15} /> <span>Add Note</span> <ArrowRight size={14} />
        </button>
      </div>

      {/* Clean Toolbar: Search, Organization Filters & Pastel Color Dots */}
      <div className="dp-toolbar-card">
        <div className="dp-chip-row">
          <div className="dp-blush-search">
            <Search size={14} style={{ color: '#7D748E' }} />
            <input type="text" placeholder="Search sticky notes..." readOnly />
          </div>

          {(['all', 'pinned', 'today', 'tomorrow', 'archived'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              className={`dp-chip ${filterTab === tab ? 'active' : ''}`}
              onClick={() => setFilterTab(tab)}
              style={{ textTransform: 'capitalize' }}
            >
              {tab}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#6E667E' }}>Colors:</span>
          {colorDots.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`lfm-swatch ${colorFilter === d.id ? 'active' : ''}`}
              style={{ backgroundColor: d.bg, width: 22, height: 22 }}
              onClick={() => setColorFilter(colorFilter === d.id ? 'all' : d.id)}
              aria-label={d.label}
            />
          ))}
        </div>
      </div>

      {/* Freeform Warm Ivory Dot-Grid Canvas */}
      <div className="dp-pinboard-canvas">
        <div className="dp-pinboard-masonry">
          {visibleNotes.map((note) => (
            <article
              key={note.id}
              className={`dp-sticky-card ${note.color}`}
              style={{ transform: `rotate(${note.rotate})` }}
            >
              <span className="dp-sticky-tack" aria-hidden="true" />
              <div className="dp-sticky-head">
                <span className="dp-sticky-cat">{note.category} · {note.dateTag}</span>
                <div className="dp-sticky-actions">
                  <Pin size={13} style={{ opacity: note.pinned ? 1 : 0.4 }} />
                  <Archive size={13} style={{ opacity: 0.55 }} />
                </div>
              </div>

              <h3 className="dp-sticky-title">{note.title}</h3>
              <p className="dp-sticky-text">{note.body}</p>

              {note.checklist.length > 0 && (
                <div className="dp-sticky-checklist">
                  {note.checklist.map((item, idx) => (
                    <div key={idx} className="dp-sticky-check-row">
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 4,
                          background: item.done ? '#2E8B57' : '#FFFFFF',
                          border: item.done ? 'none' : '1.5px solid rgba(31,27,46,0.28)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#FFFFFF',
                        }}
                      >
                        {item.done && <Check size={10} strokeWidth={3} />}
                      </span>
                      <span style={{ textDecoration: item.done ? 'line-through' : 'none', opacity: item.done ? 0.65 : 1 }}>
                        {item.text}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="dp-sticky-footer">
                <button
                  type="button"
                  className="dp-convert-chip"
                  onClick={() => onOpenModal({ type: 'task' })}
                >
                  Convert to Task <ArrowRight size={11} />
                </button>
                <span style={{ fontSize: 11, color: '#5D5472', fontWeight: 600 }}>Auto-saved</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};

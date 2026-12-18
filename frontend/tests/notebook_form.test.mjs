import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

import { resolveModalShellPresentation } from '../src/components/forms/modalAppearance.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_ROOT = path.resolve(__dirname, '..');

async function withViteSsrModules(fn) {
  const server = await createServer({
    root: FRONTEND_ROOT,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  try {
    return await fn(server);
  } finally {
    await server.close();
  }
}

describe('Notebook Spiral Modal Variant', () => {
  it('resolves default and notebook shell classes without breaking existing callers', () => {
    const def = resolveModalShellPresentation({ size: 'default' });
    assert.deepEqual(def, {
      surfaceVariant: 'default',
      dialogClassName: 'lfm-dialog',
      hasNotebookSpine: false,
    });

    const compactDefault = resolveModalShellPresentation({ size: 'compact' });
    assert.deepEqual(compactDefault, {
      surfaceVariant: 'default',
      dialogClassName: 'lfm-dialog is-compact',
      hasNotebookSpine: false,
    });

    const notebookWide = resolveModalShellPresentation({
      size: 'wide',
      surfaceVariant: 'notebook',
    });
    assert.deepEqual(notebookWide, {
      surfaceVariant: 'notebook',
      dialogClassName: 'lfm-dialog is-wide is-notebook',
      hasNotebookSpine: true,
    });
  });

  it('renders notebook spiral variant centrally while preserving default appearance and designated form contents', async () => {
    await withViteSsrModules(async (server) => {
      const { LifeOSFormModal } = await server.ssrLoadModule(
        '/src/components/forms/LifeOSFormModal.tsx',
      );
      const { JourneyFormModal } = await server.ssrLoadModule(
        '/src/components/journeys/JourneyFormModal.tsx',
      );
      const { CommitmentTemplateModal } = await server.ssrLoadModule(
        '/src/components/journeys/CommitmentTemplateModal.tsx',
      );
      const { DayNoteModal } = await server.ssrLoadModule(
        '/src/components/journeys/DayNoteModal.tsx',
      );
      const { DailyReviewModal } = await server.ssrLoadModule(
        '/src/components/dashboard/DailyReviewModal.tsx',
      );
      const { PermanentDeleteModal } = await server.ssrLoadModule(
        '/src/components/journeys/PermanentDeleteModal.tsx',
      );

      // 1. Default variant remains backward compatible with zero notebook markup
      const defaultHtml = renderToStaticMarkup(
        React.createElement(
          LifeOSFormModal,
          {
            isOpen: true,
            onClose: () => {},
            variant: 'task',
            badgeIcon: React.createElement('span', null, '*'),
            title: 'Standard Task Modal',
          },
          React.createElement('p', null, 'Inner task body'),
        ),
      );
      assert.ok(defaultHtml.includes('data-surface-variant="default"'));
      assert.ok(!defaultHtml.includes('is-notebook'));
      assert.ok(!defaultHtml.includes('lfm-notebook-spine'));
      assert.ok(defaultHtml.includes('lfm-side-panel tone-lavender'));
      assert.ok(defaultHtml.includes('Inner task body'));

      // 2. Explicit notebook variant adds stationary aria-hidden spiral spine + paper surface
      const notebookHtml = renderToStaticMarkup(
        React.createElement(
          LifeOSFormModal,
          {
            isOpen: true,
            onClose: () => {},
            variant: 'goal',
            surfaceVariant: 'notebook',
            badgeIcon: React.createElement('span', null, '*'),
            title: 'Notebook Modal',
          },
          React.createElement('p', null, 'Stationery body'),
        ),
      );
      assert.ok(notebookHtml.includes('data-surface-variant="notebook"'));
      assert.ok(notebookHtml.includes('lfm-dialog is-notebook'));
      assert.ok(notebookHtml.includes('<div class="lfm-notebook-spine" aria-hidden="true"></div>'));
      assert.ok(notebookHtml.includes('class="lfm-dialog-surface"'));
      assert.ok(notebookHtml.includes('lfm-side-panel tone-lavender'));
      assert.ok(notebookHtml.includes('Stationery body'));

      // 3. Create Journey modal uses notebook variant, keeps lavender illustration panel, and preserves fields & order
      const journeyHtml = renderToStaticMarkup(
        React.createElement(JourneyFormModal, {
          isOpen: true,
          onClose: () => {},
          editingJourney: null,
          authoritativeToday: '2026-12-08',
          goals: [],
          onCreate: async () => {},
          onUpdate: async () => {},
        }),
      );
      assert.ok(journeyHtml.includes('data-surface-variant="notebook"'));
      assert.ok(journeyHtml.includes('lfm-notebook-spine'));
      assert.ok(journeyHtml.includes('lfm-side-panel tone-lavender'));

      const orderedLabels = [
        'Journey Title',
        'Primary Category',
        'Description / Intention',
        'Horizon Mode',
        'Accent Color',
        'Target Active Days',
        'Calendar Deadline',
        'Initial Daily Commitments',
        'Create Journey',
      ];
      let lastIndex = -1;
      for (const label of orderedLabels) {
        const idx = journeyHtml.indexOf(label);
        assert.ok(idx > lastIndex, `Expected "${label}" after previous field (idx=${idx}, prev=${lastIndex})`);
        lastIndex = idx;
      }

      // 4. Commitment Template, Day Note, and Daily Review opt into notebook styling
      const templateHtml = renderToStaticMarkup(
        React.createElement(CommitmentTemplateModal, {
          isOpen: true,
          onClose: () => {},
          journeyTitle: 'Developer Journey',
          templates: [],
          onCreateTemplate: async () => {},
          onUpdateTemplate: async () => {},
          onRetireTemplate: async () => {},
        }),
      );
      assert.ok(templateHtml.includes('data-surface-variant="notebook"'));
      assert.ok(templateHtml.includes('lfm-notebook-spine'));

      const dayNoteHtml = renderToStaticMarkup(
        React.createElement(DayNoteModal, {
          isOpen: true,
          onClose: () => {},
          targetDate: '2026-12-08',
          initialBiggestWin: null,
          initialQuickNote: null,
          onSave: async () => {},
        }),
      );
      assert.ok(dayNoteHtml.includes('data-surface-variant="notebook"'));
      assert.ok(dayNoteHtml.includes('lfm-notebook-spine'));

      const reviewHtml = renderToStaticMarkup(
        React.createElement(DailyReviewModal, {
          isOpen: true,
          reviewDate: '2026-12-08',
          reviewSummary: null,
          onClose: () => {},
          onSubmitted: async () => {},
          showToast: () => {},
        }),
      );
      assert.ok(reviewHtml.includes('data-surface-variant="notebook"'));
      assert.ok(reviewHtml.includes('lfm-notebook-spine'));

      // 5. Confirmation/utility modals remain on default variant (not applied indiscriminately)
      const deleteHtml = renderToStaticMarkup(
        React.createElement(PermanentDeleteModal, {
          isOpen: true,
          onClose: () => {},
          journey: { id: 1, title: 'Sample Journey' },
          onConfirmDelete: async () => {},
        }),
      );
      assert.ok(deleteHtml.includes('data-surface-variant="default"'));
      assert.ok(!deleteHtml.includes('lfm-notebook-spine'));
    });
  });

  it('defines stationary spiral CSS, encoded SVG tile, responsive breakpoints, and reduced-motion rules', async () => {
    const css = await fs.readFile(
      path.join(FRONTEND_ROOT, 'src/styles/lifeos_forms.css'),
      'utf8',
    );
    assert.ok(css.includes('.lfm-dialog.is-notebook'));
    assert.ok(css.includes('.lfm-notebook-spine'));
    assert.ok(css.includes('position: absolute;'));
    assert.ok(css.includes('data:image/svg+xml'));
    assert.ok(css.includes('@media (max-width: 900px)'));
    assert.ok(css.includes('@media (max-width: 640px)'));
    assert.ok(css.includes('.jrn-tpl-inline-grid'));
    assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));

    // Ensure SVG data URL uses %23 instead of raw unescaped #
    const spineMatch = css.match(/\.lfm-notebook-spine\s*\{[\s\S]*?\}/);
    assert.ok(spineMatch, 'Expected .lfm-notebook-spine rule');
    const urlLine = spineMatch[0].match(/background-image:\s*url\(([^)]+)\)/);
    assert.ok(urlLine, 'Expected SVG data URL background-image');
    assert.ok(!urlLine[1].includes('#'), 'SVG data URL must URL-encode # as %23');
  });
});


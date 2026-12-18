import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

import {
  buildTrackerGridColumns,
  formatTrackerAmount,
  getTrackerCellStyle,
  readTrackerGridVisible,
  writeTrackerGridVisible,
} from '../src/utils/trackerGridHelpers.ts';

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

describe('Tracker Contribution Grid Helpers', () => {
  it('aligns daily points into Monday–Sunday columns with month labels and formats amounts', () => {
    assert.equal(formatTrackerAmount(2.5, 'Hours'), '2.5 Hours');
    assert.equal(formatTrackerAmount(4, 'Count'), '4 Count');

    const days = [
      { date: '2026-12-07', total: 0, intensity_level: 0, log_count: 0 },
      { date: '2026-12-08', total: 1, intensity_level: 1, log_count: 1 },
      { date: '2026-12-09', total: 2, intensity_level: 2, log_count: 1 },
      { date: '2026-12-10', total: 3, intensity_level: 3, log_count: 1 },
      { date: '2026-12-11', total: 4, intensity_level: 4, log_count: 2 },
      { date: '2026-12-12', total: 0, intensity_level: 0, log_count: 0 },
    ];
    const cols = buildTrackerGridColumns(days);
    assert.equal(cols.length, 1);
    assert.equal(cols[0].weekStartIso, '2026-12-07');
    assert.equal(cols[0].monthLabel, 'Dec');
    assert.equal(cols[0].days.length, 7);
    assert.equal(cols[0].days[4]?.intensity_level, 4);
    assert.equal(cols[0].days[6], null);

    const lvl0 = getTrackerCellStyle(0, '#7C3AED');
    const lvl4 = getTrackerCellStyle(4, '#7C3AED');
    assert.equal(lvl0.backgroundColor, '#EAE4F0');
    assert.ok(lvl4.backgroundColor.startsWith('rgba(124, 58, 237,'));
  });

  it('persists optional grid visibility safely per tracker when storage exists', () => {
    const store = new Map();
    const prevStorage = globalThis.localStorage;
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    };
    try {
      assert.equal(readTrackerGridVisible(7), true);
      writeTrackerGridVisible(7, false);
      assert.equal(readTrackerGridVisible(7), false);
      writeTrackerGridVisible(7, true);
      assert.equal(readTrackerGridVisible(7), true);
    } finally {
      globalThis.localStorage = prevStorage;
    }
  });
});

describe('Habits Micro-Strip, Tracker Contribution Grid & Clean Sidebar', () => {
  it('renders 7-day HabitMicroStrip with clear completed vs incomplete states', async () => {
    await withViteSsrModules(async (server) => {
      const { HabitMicroStrip } = await server.ssrLoadModule(
        '/src/components/habits/HabitMicroStrip.tsx',
      );
      const dates = [
        '2026-12-06',
        '2026-12-07',
        '2026-12-08',
        '2026-12-09',
        '2026-12-10',
        '2026-12-11',
        '2026-12-12',
      ];
      const markup = renderToStaticMarkup(
        React.createElement(HabitMicroStrip, {
          dates,
          completedDates: ['2026-12-07', '2026-12-10', '2026-12-12'],
          todayStr: '2026-12-12',
          habitTitle: 'Morning Walk',
          onToggleDate: () => {},
        }),
      );
      assert.ok(markup.includes('Last 7 days'));
      assert.ok(markup.includes('3/7'));
      assert.ok(markup.includes('Morning Walk on 2026-12-12: Completed'));
      assert.ok(markup.includes('Morning Walk on 2026-12-08: Not completed'));
    });
  });

  it('renders optional TrackerContributionGrid and sidebar without Consistency tab', async () => {
    await withViteSsrModules(async (server) => {
      const { TrackerContributionGrid } = await server.ssrLoadModule(
        '/src/components/trackers/TrackerContributionGrid.tsx',
      );
      const { CreativeSidebar } = await server.ssrLoadModule(
        '/src/components/dashboard/CreativeSidebar.tsx',
      );
      const { HabitsView } = await server.ssrLoadModule('/src/pages/HabitsView.tsx');

      const habitsMarkup = renderToStaticMarkup(
        React.createElement(HabitsView, {
          showToast: () => {},
        }),
      );
      assert.ok(habitsMarkup.includes('Habits &amp; Routines'));
      assert.ok(!habitsMarkup.includes("This Week's Completion Matrix"));
      assert.ok(!habitsMarkup.includes('Monthly Habit Performance'));
      assert.ok(!habitsMarkup.includes('cc-kpi-row'));
      assert.ok(!habitsMarkup.includes('Best Active Streak'));
      assert.ok(!habitsMarkup.includes('Contribution Grid'));

      const gridMarkup = renderToStaticMarkup(
        React.createElement(TrackerContributionGrid, {
          activity: {
            tracker_id: 3,
            tracker_name: 'Daily DSA Practice',
            unit: 'Hours',
            target_value: 2,
            color: '#7C3AED',
            start_date: '2026-12-07',
            end_date: '2026-12-12',
            active_days: 3,
            total_value: 5.5,
            days: [
              { date: '2026-12-07', total: 0, intensity_level: 0, log_count: 0 },
              { date: '2026-12-08', total: 1, intensity_level: 2, log_count: 1 },
              { date: '2026-12-09', total: 2, intensity_level: 4, log_count: 1 },
              { date: '2026-12-10', total: 0, intensity_level: 0, log_count: 0 },
              { date: '2026-12-11', total: 2.5, intensity_level: 4, log_count: 2 },
              { date: '2026-12-12', total: 0, intensity_level: 0, log_count: 0 },
            ],
          },
          loading: false,
          rangeDays: 180,
          onChangeRangeDays: () => {},
          selectedDate: '2026-12-12',
          onSelectDate: () => {},
        }),
      );
      assert.ok(gridMarkup.includes('active days'));
      assert.ok(gridMarkup.includes('5.5 Hours'));
      assert.ok(gridMarkup.includes('Dec'));
      assert.ok(gridMarkup.includes('Less'));
      assert.ok(gridMarkup.includes('More'));

      const sidebarMarkup = renderToStaticMarkup(
        React.createElement(CreativeSidebar, {
          activeTab: 'habits',
          onSelectTab: () => {},
          mobileOpen: false,
          onCloseMobile: () => {},
          onOpenDailyReview: () => {},
        }),
      );
      assert.ok(sidebarMarkup.includes('Today'));
      assert.ok(sidebarMarkup.includes('Day'));
      assert.ok(sidebarMarkup.includes('Health'));
      assert.ok(sidebarMarkup.includes('Notes'));
      assert.ok(sidebarMarkup.includes('LifeOS AI'));
      assert.ok(sidebarMarkup.includes('Reports'));
      assert.ok(!sidebarMarkup.includes('Money'));
      assert.ok(!sidebarMarkup.includes('Consistency'));

      const { MobileNav } = await server.ssrLoadModule('/src/components/dashboard/MobileNav.tsx');
      const mobileMarkup = renderToStaticMarkup(
        React.createElement(MobileNav, {
          activeTab: 'today',
          onSelectTab: () => {},
        }),
      );
      assert.ok(mobileMarkup.includes('Today'));
      assert.ok(mobileMarkup.includes('LifeOS AI'));
      assert.ok(mobileMarkup.includes('Reports'));
      assert.ok(!mobileMarkup.includes('Money'));

      const { CaptureAssistantModal } = await server.ssrLoadModule('/src/components/dashboard/CaptureAssistantModal.tsx');
      const quickActionsMarkup = renderToStaticMarkup(
        React.createElement(CaptureAssistantModal, {
          isOpen: true,
          onClose: () => {},
          onCaptured: async () => {},
        }),
      );
      assert.ok(quickActionsMarkup.includes('Quick Actions'));
      assert.ok(quickActionsMarkup.includes('What would you like to do?'));
      assert.ok(quickActionsMarkup.includes('Add Task'));
      assert.ok(quickActionsMarkup.includes('Start Focus'));
      assert.ok(quickActionsMarkup.includes('Add Event'));
      assert.ok(quickActionsMarkup.includes('Quick Note'));
      assert.ok(quickActionsMarkup.includes('Daily Check-in'));
      assert.ok(quickActionsMarkup.includes('Ask LifeOS AI'));
      assert.ok(quickActionsMarkup.includes('Upcoming'));
      assert.ok(!quickActionsMarkup.includes('Expense'));
      assert.ok(!quickActionsMarkup.includes('Idea'));

      const { SettingsView } = await server.ssrLoadModule('/src/pages/SettingsView.tsx');
      const settingsMarkup = renderToStaticMarkup(
        React.createElement(SettingsView, {
          userName: 'Rishi',
          onSaveUserName: () => {},
          workspaceCounts: { tasks: 4, notes: 2, habits: 3, goals: 1 },
          onExportWorkspace: () => {},
          onBackToLanding: () => {},
          showToast: () => {},
        }),
      );
      assert.ok(settingsMarkup.includes('Profile &amp; Account'));
      assert.ok(settingsMarkup.includes('Appearance'));
      assert.ok(settingsMarkup.includes('Preferences'));
      assert.ok(settingsMarkup.includes('Notifications &amp; Reminders'));
      assert.ok(settingsMarkup.includes('Privacy &amp; Data'));
      assert.ok(settingsMarkup.includes('Connected Apps'));
      assert.ok(settingsMarkup.includes('About LifeOS'));

      const { default: Hero03 } = await server.ssrLoadModule('/src/components/originkit/hero-03.tsx');
      const heroMarkup = renderToStaticMarkup(React.createElement(Hero03));
      assert.ok(heroMarkup.includes('Your Life, Thoughtfully Organized.'));
      assert.ok(heroMarkup.includes('Get Started'));
      assert.ok(heroMarkup.includes('Explore LifeOS'));
      assert.ok(heroMarkup.includes('LifeOS'));
      assert.ok(!heroMarkup.includes('LUXE'));
      assert.ok(!heroMarkup.includes('Elevating Portraits'));

      const fs = await import('node:fs');
      const perspectiveSource = fs.readFileSync(
        path.resolve(FRONTEND_ROOT, 'src/components/originkit/ui/hero-03/perspective-background.tsx'),
        'utf8',
      );
      const overlaySource = fs.readFileSync(
        path.resolve(FRONTEND_ROOT, 'src/components/originkit/ui/hero-03/gallery-overlay.tsx'),
        'utf8',
      );
      for (const file of [
        'lifeos-sticky-notes.svg',
        'lifeos-daily-planner.svg',
        'lifeos-habit-tracking.svg',
        'lifeos-goals-journeys.svg',
        'lifeos-tasks.svg',
        'lifeos-reflection.svg',
      ]) {
        assert.ok(perspectiveSource.includes(file), `perspective-background missing ${file}`);
        assert.ok(overlaySource.includes(file), `gallery-overlay missing ${file}`);
      }
      assert.ok(!perspectiveSource.includes('portraits-portrait'));
      assert.ok(!overlaySource.includes('portraits-portrait'));

      const { LandingView } = await server.ssrLoadModule('/src/pages/LandingView.tsx');
      const landingMarkup = renderToStaticMarkup(
        React.createElement(LandingView, { onEnterApp: () => {} }),
      );
      assert.ok(landingMarkup.includes('Your Life, Thoughtfully Organized.'));
      assert.ok(landingMarkup.includes('Six calm spaces, designed as one.'));
      assert.ok(landingMarkup.includes('Plan → Execute → Capture → Reflect → Improve'));
      assert.ok(landingMarkup.includes('Built around the whole person.'));
      assert.ok(landingMarkup.includes('Thoughtful details for real life.'));
      assert.ok(landingMarkup.includes('Make room for a more'));
      assert.ok(landingMarkup.includes('Get Started Free'));
    });
  });
});

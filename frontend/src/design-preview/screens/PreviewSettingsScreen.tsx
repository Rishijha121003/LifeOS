import React, { useState } from 'react';
import {
  Bell,
  Check,
  Database,
  Info,
  Keyboard,
  Monitor,
  Moon,
  Palette,
  Settings as SettingsIcon,
  Sliders,
  Sun,
  User,
} from 'lucide-react';
import { FormField, FormFooter, FormIllustration } from '../../components/forms';

type SettingsSection = 'general' | 'appearance' | 'notifications' | 'privacy' | 'shortcuts' | 'about';

export const PreviewSettingsScreen: React.FC = () => {
  const [section, setSection] = useState<SettingsSection>('general');
  const [theme, setTheme] = useState<'light' | 'dark' | 'auto'>('light');
  const [accent, setAccent] = useState<string>('#A288F9');
  const [notifDaily, setNotifDaily] = useState(true);
  const [notifHabit, setNotifHabit] = useState(true);

  const navs: { id: SettingsSection; label: string; icon: React.ReactNode }[] = [
    { id: 'general', label: 'General & Profile', icon: <Sliders size={15} /> },
    { id: 'appearance', label: 'Appearance', icon: <Palette size={15} /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell size={15} /> },
    { id: 'privacy', label: 'Privacy & Data', icon: <Database size={15} /> },
    { id: 'shortcuts', label: 'Keyboard Shortcuts', icon: <Keyboard size={15} /> },
    { id: 'about', label: 'About LifeOS', icon: <Info size={15} /> },
  ];

  const accentSwatches = ['#A288F9', '#F6B1C9', '#F9BEA0', '#FAD97F', '#B8E9C9', '#B2D9FC'];

  return (
    <div className="dp-page">
      <div className="dp-page-header">
        <div className="dp-page-title-block">
          <h1 className="dp-page-title">
            Settings <span className="dp-demo-pill">Illustrative Preview</span>
          </h1>
          <p className="dp-page-subtitle">Personalize theme, notifications, profile preferences, and keyboard shortcuts.</p>
        </div>
      </div>

      {/* Matches Reference 2 Two-Pane Lavender + Cream-Blush Settings System */}
      <div className="lfm-settings-card" style={{ maxWidth: 960, minHeight: 490 }}>
        <aside className="lfm-settings-nav-pane" style={{ width: 240 }}>
          <div className="lfm-settings-hero-icon">
            <FormIllustration variant="settings" />
          </div>
          <nav className="lfm-settings-nav-list">
            {navs.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`lfm-settings-nav-item ${section === item.id ? 'active' : ''}`}
                onClick={() => setSection(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        <div className="lfm-settings-main-pane">
          <div>
            <header className="lfm-header">
              <div className="lfm-header-left">
                <span className="lfm-badge-icon badge-lavender"><SettingsIcon size={16} /></span>
                <div className="lfm-header-titles">
                  <h2 className="lfm-title">
                    {navs.find((n) => n.id === section)?.label}
                  </h2>
                  <p className="lfm-subtitle">Customize your LifeOS experience</p>
                </div>
              </div>
            </header>

            <div className="lfm-form" style={{ gap: 16 }}>
              {section === 'general' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }} className="lfm-item-card">
                    <span className="cc-avatar-btn" style={{ width: 46, height: 46, fontSize: 17 }}>R</span>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: '#1F192E' }}>Rishi</div>
                      <div style={{ fontSize: 12.5, color: '#7D748E' }}>Personal Workspace · Morning start 7:00 AM</div>
                    </div>
                  </div>

                  <div className="lfm-row-2">
                    <FormField label="Display Name" htmlFor="dp-set-name" required>
                      <div className="lfm-input-with-icon">
                        <span className="lfm-prefix-icon"><User size={14} /></span>
                        <input id="dp-set-name" className="lfm-input" defaultValue="Rishi" />
                      </div>
                    </FormField>
                    <FormField label="Start of Week" htmlFor="dp-set-week">
                      <select id="dp-set-week" className="lfm-select" defaultValue="Monday">
                        <option>Monday</option>
                        <option>Sunday</option>
                      </select>
                    </FormField>
                  </div>

                  <FormField label="Default Landing Tab">
                    <select className="lfm-select" defaultValue="Home Dashboard">
                      <option>Home Dashboard</option>
                      <option>Daily Planner</option>
                      <option>Notes Board</option>
                    </select>
                  </FormField>
                </>
              )}

              {section === 'appearance' && (
                <>
                  <FormField label="Theme">
                    <div className="lfm-theme-cards">
                      <button type="button" className={`lfm-theme-card ${theme === 'light' ? 'active' : ''}`} onClick={() => setTheme('light')}>
                        <Sun size={14} style={{ color: '#F59E0B' }} /> Light
                      </button>
                      <button type="button" className={`lfm-theme-card ${theme === 'dark' ? 'active' : ''}`} onClick={() => setTheme('dark')}>
                        <Moon size={14} style={{ color: '#6D28D9' }} /> Dark
                      </button>
                      <button type="button" className={`lfm-theme-card ${theme === 'auto' ? 'active' : ''}`} onClick={() => setTheme('auto')}>
                        <Monitor size={14} /> Auto
                      </button>
                    </div>
                  </FormField>

                  <FormField label="Accent Color">
                    <div className="lfm-color-swatches">
                      {accentSwatches.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          className={`lfm-swatch ${accent === hex ? 'active' : ''}`}
                          style={{ backgroundColor: hex }}
                          onClick={() => setAccent(hex)}
                        >
                          {accent === hex && <Check size={12} strokeWidth={3} />}
                        </button>
                      ))}
                    </div>
                  </FormField>
                </>
              )}

              {section === 'notifications' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <label className="lfm-item-card lfm-checkbox-label" style={{ justifyContent: 'space-between' }}>
                    <span>Evening Daily Review Reminder (9:00 PM)</span>
                    <input type="checkbox" className="lfm-checkbox" checked={notifDaily} onChange={() => setNotifDaily(!notifDaily)} />
                  </label>
                  <label className="lfm-item-card lfm-checkbox-label" style={{ justifyContent: 'space-between' }}>
                    <span>Unfinished Habit Check-in Nudge</span>
                    <input type="checkbox" className="lfm-checkbox" checked={notifHabit} onChange={() => setNotifHabit(!notifHabit)} />
                  </label>
                </div>
              )}

              {section === 'privacy' && (
                <div className="lfm-meta-grid">
                  <div className="lfm-meta-card">
                    <span className="lfm-meta-label">Local Storage</span>
                    <span className="lfm-meta-value" style={{ color: '#1F8A4C' }}>Private SQLite Engine</span>
                  </div>
                  <div className="lfm-meta-card">
                    <span className="lfm-meta-label">Data Export</span>
                    <span className="lfm-meta-value">JSON / CSV Ready</span>
                  </div>
                </div>
              )}

              {section === 'shortcuts' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    ['⌘ K / Ctrl + K', 'Open Global Workspace Search'],
                    ['Esc', 'Close active modal or dialog'],
                    ['Enter', 'Quick-save task or checklist item'],
                  ].map(([key, desc]) => (
                    <div key={key} className="lfm-item-card" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <strong style={{ color: '#5B3FD9' }}>{key}</strong>
                      <span style={{ color: '#4D4361' }}>{desc}</span>
                    </div>
                  ))}
                </div>
              )}

              {section === 'about' && (
                <div className="lfm-item-card" style={{ fontSize: 13.5, lineHeight: 1.55, color: '#3E3552' }}>
                  <strong>LifeOS — Personal Operating System</strong> (Creative Canvas Edition). Built to unify daily planning, sticky thinking, habit consistency, personal trackers, long-term goals, and reflection inside one calm workspace.
                </div>
              )}
            </div>
          </div>

          <FormFooter
            onCancel={() => {}}
            primaryType="button"
            primaryLabel="Save Changes"
            onPrimaryClick={() => {}}
          />
        </div>
      </div>
    </div>
  );
};

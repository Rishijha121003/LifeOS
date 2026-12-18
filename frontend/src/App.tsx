import React, { useEffect, useState } from 'react';
import type { ActiveTab } from './types/task';
import { LandingView } from './pages/LandingView';
import { AppLayout } from './components/dashboard/AppLayout';
import { PwaStatusBar } from './components/pwa/PwaStatusBar';
import { DesignPreviewShowcase } from './design-preview/DesignPreviewShowcase';
import { parseRouteFromSearch, syncTabToBrowserUrl } from './utils/urlRoute';
import './styles/tokens.css';
import './styles/globals.css';
import './styles/app_ui.css';
import './styles/lifeos_forms.css';

export const App: React.FC = () => {
  const initial = parseRouteFromSearch(window.location.search);
  const [currentScreen, setCurrentScreen] = useState<'landing' | 'app'>(initial.screen);
  const [entryTab, setEntryTab] = useState<ActiveTab>(initial.tab);

  useEffect(() => {
    const savedTheme = localStorage.getItem('lifeos_theme_pref');
    const prefersDark =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle(
      'dark',
      savedTheme === 'dark' || (savedTheme === 'system' && prefersDark),
    );
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const next = parseRouteFromSearch(window.location.search);
      setEntryTab(next.tab);
      setCurrentScreen(next.screen);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (initial.isDesignPreview) {
    return <DesignPreviewShowcase />;
  }

  const handleEnterApp = (tab: ActiveTab = 'dashboard') => {
    syncTabToBrowserUrl(tab, 'push');
    setEntryTab(tab);
    setCurrentScreen('app');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleBackToLanding = () => {
    syncTabToBrowserUrl(null, 'push');
    setCurrentScreen('landing');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (currentScreen === 'landing') {
    return (
      <>
        <PwaStatusBar />
        <LandingView onEnterApp={handleEnterApp} />
      </>
    );
  }

  return (
    <>
      <PwaStatusBar />
      <AppLayout
        initialTab={entryTab}
        onTabChange={setEntryTab}
        onBackToLanding={handleBackToLanding}
      />
    </>
  );
};

export default App;

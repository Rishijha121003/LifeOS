import React, { useState } from 'react';
import '../styles/creative_dashboard.css';
import './design_preview.css';
import type { PreviewScreenId } from './previewData';
import { PREVIEW_SCREENS } from './previewData';
import { PreviewShell, type PreviewModalTrigger } from './PreviewShell';
import { PreviewHomeScreen } from './screens/PreviewHomeScreen';
import { PreviewPlannerScreen } from './screens/PreviewPlannerScreen';
import { PreviewNotesScreen } from './screens/PreviewNotesScreen';
import { PreviewHabitsScreen } from './screens/PreviewHabitsScreen';
import { PreviewTrackersScreen } from './screens/PreviewTrackersScreen';
import { PreviewGoalsScreen } from './screens/PreviewGoalsScreen';
import { PreviewProgressScreen } from './screens/PreviewProgressScreen';
import { PreviewSettingsScreen } from './screens/PreviewSettingsScreen';
import { PreviewMobileScreen } from './screens/PreviewMobileScreen';

function getInitialScreen(): { screen: PreviewScreenId; clean: boolean } {
  const params = new URLSearchParams(window.location.search);
  const rawScreen = params.get('screen') as PreviewScreenId | null;
  const validIds = PREVIEW_SCREENS.map((s) => s.id);
  const screen = rawScreen && validIds.includes(rawScreen) ? rawScreen : 'home';
  const clean = params.get('chrome') === 'clean';
  return { screen, clean };
}

export const DesignPreviewShowcase: React.FC = () => {
  const initial = getInitialScreen();
  const [activeScreen, setActiveScreen] = useState<PreviewScreenId>(initial.screen);
  const [activeFormModal, setActiveFormModal] = useState<PreviewModalTrigger>(null);

  const handleSelectScreen = (id: PreviewScreenId) => {
    setActiveScreen(id);
    const url = new URL(window.location.href);
    url.searchParams.set('preview', 'design');
    url.searchParams.set('screen', id);
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const renderScreen = () => {
    switch (activeScreen) {
      case 'home':
        return (
          <PreviewHomeScreen
            onOpenModal={setActiveFormModal}
            onNavigateScreen={(id) => handleSelectScreen(id)}
          />
        );
      case 'planner':
        return <PreviewPlannerScreen onOpenModal={setActiveFormModal} />;
      case 'notes':
        return <PreviewNotesScreen onOpenModal={setActiveFormModal} />;
      case 'habits':
        return <PreviewHabitsScreen onOpenModal={setActiveFormModal} />;
      case 'trackers':
        return <PreviewTrackersScreen onOpenModal={setActiveFormModal} />;
      case 'goals':
        return <PreviewGoalsScreen onOpenModal={setActiveFormModal} />;
      case 'progress':
        return <PreviewProgressScreen onOpenModal={setActiveFormModal} />;
      case 'settings':
        return <PreviewSettingsScreen />;
      case 'mobile':
        return <PreviewMobileScreen />;
      default:
        return null;
    }
  };

  return (
    <PreviewShell
      activeScreen={activeScreen}
      onSelectScreen={handleSelectScreen}
      hidePreviewBar={initial.clean}
      onOpenFormModal={setActiveFormModal}
      activeFormModal={activeFormModal}
      onCloseFormModal={() => setActiveFormModal(null)}
    >
      {renderScreen()}
    </PreviewShell>
  );
};

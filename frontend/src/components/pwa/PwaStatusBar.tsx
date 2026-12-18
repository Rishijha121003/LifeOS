import React, { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PwaStatusBar: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installDismissed, setInstallDismissed] = useState<boolean>(false);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    let refreshing = false;
    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((registration) => {
          if (registration.waiting) {
            setWaitingWorker(registration.waiting);
          }
          registration.addEventListener('updatefound', () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(installing);
              }
            });
          });
        })
        .catch(() => {
          // Non-fatal in unsupported contexts
        });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      }
    };
  }, []);

  const handleApplyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  };

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    } else {
      setInstallDismissed(true);
    }
  };

  if (!isOffline && !waitingWorker && (!installPrompt || installDismissed)) {
    return null;
  }

  return (
    <div className="fixed top-3 right-3 left-3 sm:left-auto z-50 flex flex-col gap-2 items-end pointer-events-none">
      {isOffline && (
        <div
          role="status"
          className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-status-overdue-bg text-status-overdue-text border border-status-overdue-text/20 shadow-md text-xs font-medium"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            wifi_off
          </span>
          <span>Offline — Changes will not sync until you reconnect.</span>
        </div>
      )}

      {waitingWorker && (
        <div
          role="status"
          className="pointer-events-auto inline-flex items-center gap-3 px-4 py-2 rounded-full bg-sidebar text-on-sidebar border border-accent shadow-lg text-xs font-medium"
        >
          <span>New LifeOS update available</span>
          <button
            type="button"
            onClick={handleApplyUpdate}
            className="px-3 py-1 rounded-full bg-accent text-on-accent-deep font-semibold hover:opacity-90"
          >
            Refresh
          </button>
        </div>
      )}

      {installPrompt && !installDismissed && (
        <div className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-surface text-on-surface border border-outline shadow-lg text-xs font-medium">
          <span className="material-symbols-outlined text-[16px] text-accent-text" aria-hidden="true">
            install_mobile
          </span>
          <span>Install LifeOS app</span>
          <button
            type="button"
            onClick={handleInstallClick}
            className="px-3 py-1 rounded-full bg-sidebar text-on-sidebar font-medium"
          >
            Install
          </button>
          <button
            type="button"
            aria-label="Dismiss install prompt"
            onClick={() => setInstallDismissed(true)}
            className="text-on-surface-muted hover:text-on-surface px-1"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
};

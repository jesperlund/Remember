import { useCallback, useEffect, useState } from 'react';

// Chrome/Edge/Samsung Internet fire this when the app is installable. It can fire
// before React mounts, so capture it at module load.
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

export type Platform = 'ios' | 'android' | 'other';

export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS 13+ reports itself as a Mac, but has a touch screen.
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(ua) || iPadOS) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

export function isInstalled(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

const DISMISS_KEY = 'remember.installDismissed';

export function useInstall() {
  const [, force] = useState(0);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);

  const platform = detectPlatform();
  const installed = isInstalled();
  // iOS and Android always get a button (with instructions as fallback).
  // Elsewhere (desktop) only show it when the browser says it can install.
  const available = !installed && !dismissed && (platform !== 'other' || deferred !== null);

  /** Returns 'prompted' if the native install dialog was shown, else 'manual' (show instructions). */
  const install = useCallback(async (): Promise<'prompted' | 'manual'> => {
    if (!deferred) return 'manual';
    const ev = deferred;
    deferred = null;
    await ev.prompt();
    await ev.userChoice.catch(() => {});
    notify();
    return 'prompted';
  }, []);

  const dismiss = useCallback(() => {
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
    setDismissed(true);
  }, []);

  return { available, platform, install, dismiss };
}

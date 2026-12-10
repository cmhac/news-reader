import { useCallback, useEffect, useState } from 'react';
import type { SettingsApi, Theme } from '../data/settingsApi';
import { applyDisplayMode, cachedTheme, cacheTheme, deviceStorage } from './displayMode';

export interface DisplayState {
  theme: Theme;
  /** Applies the mode at once, remembers it here and saves it to the account. */
  choose(theme: Theme): void;
  /** The last save to the account failed; the mode still applies on this device. */
  saveFailed: boolean;
}

/** The reader's display mode: the device's copy first, then the account's once signed in. */
export function useDisplayMode(settings: SettingsApi, signedIn: boolean): DisplayState {
  const [theme, setTheme] = useState<Theme>(() => cachedTheme(deviceStorage()) ?? 'system');
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    applyDisplayMode(document.documentElement, window.location.search, theme);
  }, [theme]);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    settings.theme().then(
      (saved) => {
        if (live && saved) {
          setTheme(saved);
          cacheTheme(deviceStorage(), saved);
        }
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [settings, signedIn]);

  const choose = useCallback(
    (next: Theme) => {
      setTheme(next);
      cacheTheme(deviceStorage(), next);
      setSaveFailed(false);
      settings.saveTheme(next).catch(() => setSaveFailed(true));
    },
    [settings],
  );

  return { theme, choose, saveFailed };
}

import { useCallback, useEffect, useState } from 'react';
import type { SettingsApi, Theme } from '../data/settingsApi';
import { readRecord, writeRecord, type EreaderRecord } from '../ereader/record';
import { applyDisplayMode, cachedTheme, cacheTheme, deviceStorage } from './displayMode';

export interface DisplayState {
  /** The mode in use on this device: E-reader while the app's own switch is on (spec 087). */
  theme: Theme;
  /** Applies the mode at once, remembers it here and saves it to the account. */
  choose(theme: Theme): void;
  /** The last save to the account failed; the mode still applies on this device. */
  saveFailed: boolean;
  /** The account's mode has been read (or could not be), or the reader is signed out. */
  settled: boolean;
  /**
   * Spec 087: switches this device (only) to E-reader, once. False when it switched before or
   * E-reader is already on, which also counts as done.
   */
  switchToEreader(): boolean;
  /** Undoes the switch: the mode chosen before comes back on this device. */
  undoEreader(): void;
}

/** The reader's display mode: the device's copy first, then the account's once signed in. */
export function useDisplayMode(settings: SettingsApi, signedIn: boolean): DisplayState {
  const [chosen, setChosen] = useState<Theme>(() => cachedTheme(deviceStorage()) ?? 'system');
  const [record, setRecord] = useState<EreaderRecord>(() => readRecord(deviceStorage()));
  const [saveFailed, setSaveFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const theme: Theme = record === 'on' ? 'eink' : chosen;

  useEffect(() => {
    applyDisplayMode(document.documentElement, window.location.search, theme);
  }, [theme]);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    settings.theme().then(
      (saved) => {
        if (!live) return;
        if (saved) {
          setChosen(saved);
          cacheTheme(deviceStorage(), saved);
        }
        setLoaded(true);
      },
      () => live && setLoaded(true),
    );
    return () => {
      live = false;
    };
  }, [settings, signedIn]);

  const done = useCallback(() => {
    writeRecord(deviceStorage(), 'done');
    setRecord('done');
  }, []);

  const choose = useCallback(
    (next: Theme) => {
      // A choice in Settings ends the app's own switch on this device.
      if (readRecord(deviceStorage()) === 'on') done();
      setChosen(next);
      cacheTheme(deviceStorage(), next);
      setSaveFailed(false);
      settings.saveTheme(next).catch(() => setSaveFailed(true));
    },
    [settings, done],
  );

  const switchToEreader = useCallback(() => {
    if (readRecord(deviceStorage()) !== null) return false;
    if (chosen === 'eink') {
      done();
      return false;
    }
    writeRecord(deviceStorage(), 'on');
    setRecord('on');
    return true;
  }, [chosen, done]);

  return {
    theme,
    choose,
    saveFailed,
    settled: !signedIn || loaded,
    switchToEreader,
    undoEreader: done,
  };
}

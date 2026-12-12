import { afterEach, describe, expect, it } from 'vitest';
import {
  applyDisplayMode,
  cachedTheme,
  cacheTheme,
  deviceStorage,
  effectiveMode,
  MODE_KEY,
} from './displayMode';

const root = document.documentElement;

afterEach(() => {
  root.removeAttribute('data-mode');
  localStorage.clear();
});

describe('display mode', () => {
  it('finds the device storage, or none where the browser refuses it', () => {
    expect(deviceStorage()).toBe(window.localStorage);
    const refusing = {
      get localStorage(): Storage {
        throw new DOMException('denied', 'SecurityError');
      },
    };
    expect(deviceStorage(refusing)).toBeNull();
  });

  it('lets ?mode= win, then the chosen mode, and follows the device for system', () => {
    expect(effectiveMode('?mode=dark', 'eink')).toBe('dark');
    expect(effectiveMode('', 'eink')).toBe('eink');
    expect(effectiveMode('', 'system')).toBeNull();
    expect(effectiveMode('?mode=nope', null)).toBeNull();
  });

  it('sets or clears data-mode on the root', () => {
    applyDisplayMode(root, '', 'light');
    expect(root.getAttribute('data-mode')).toBe('light');
    // Spec 053: the window colour follows the mode.
    expect(document.querySelector('meta[name="theme-color"][data-nr-mode]')).toHaveProperty(
      'content',
      '#f1f2ee',
    );
    applyDisplayMode(root, '', 'system');
    expect(root.hasAttribute('data-mode')).toBe(false);
    expect(document.querySelector('meta[name="theme-color"][data-nr-mode]')).toBeNull();
  });

  it('remembers the chosen mode on the device', () => {
    expect(cachedTheme(localStorage)).toBeNull();
    cacheTheme(localStorage, 'dark');
    expect(localStorage.getItem(MODE_KEY)).toBe('dark');
    expect(cachedTheme(localStorage)).toBe('dark');
    localStorage.setItem(MODE_KEY, 'neon');
    expect(cachedTheme(localStorage)).toBeNull();
    expect(cachedTheme(null)).toBeNull();
  });

  it('survives storage that refuses', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(cachedTheme(broken)).toBeNull();
    expect(() => cacheTheme(broken, 'eink')).not.toThrow();
  });
});

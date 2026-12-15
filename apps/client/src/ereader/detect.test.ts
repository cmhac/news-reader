import { describe, expect, it } from 'vitest';
import { detectEreader, isEreaderModel, modelFromUserAgent, type DetectEnv } from './detect';

describe('isEreaderModel', () => {
  it('knows e-reader models from KOReader’s device table, in any case', () => {
    for (const model of [
      'Poke5P',
      'poke5s',
      'Poke6',
      'NoteAir3C',
      'noteair2p',
      'NovaAir2',
      'Nova3Color',
      'Palma2',
      'palma2_pro_c',
      'Page',
      'Leaf2',
      'Go6',
      'go103_2lumi',
      'TabUltraC',
      'MaxLumi',
      'tolino epos 3',
      'PB632',
      'ainote',
    ])
      expect(isEreaderModel(model)).toBe(true);
  });

  it('does not match phones, tablets or empty models', () => {
    for (const model of [
      'Pixel 8',
      'SM-S918B',
      'K',
      'Redmi Note 12',
      'iPhone',
      'Nokia G50',
      '',
      null,
      undefined,
    ])
      expect(isEreaderModel(model)).toBe(false);
  });
});

describe('modelFromUserAgent', () => {
  it('reads the model a WebView reports', () => {
    expect(
      modelFromUserAgent(
        'Mozilla/5.0 (Linux; Android 11; Poke5P Build/RKQ1.211119.001; wv) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
      ),
    ).toBe('Poke5P');
    expect(modelFromUserAgent('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36')).toBe('K');
  });

  it('finds nothing outside Android', () => {
    expect(modelFromUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBeNull();
  });
});

describe('detectEreader', () => {
  const env = (over: Partial<DetectEnv> = {}): DetectEnv => ({
    search: '',
    userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36',
    ...over,
  });

  it('obeys ?ereader=1 and ?ereader=0', async () => {
    expect(await detectEreader(env({ search: '?ereader=1' }))).toBe(true);
    expect(
      await detectEreader(
        env({ search: '?ereader=0', userAgent: 'Mozilla/5.0 (Linux; Android 11; Poke5P Build/x)' }),
      ),
    ).toBe(false);
  });

  it('uses the model Chrome reports on request', async () => {
    const uaData = { getHighEntropyValues: async () => ({ model: 'Poke5P' }) };
    expect(await detectEreader(env({ userAgentData: uaData }))).toBe(true);
  });

  it('falls back to the user agent when Chrome refuses or reports a phone', async () => {
    const refusing = { getHighEntropyValues: async () => Promise.reject(new Error('no')) };
    expect(
      await detectEreader(
        env({
          userAgentData: refusing,
          userAgent: 'Mozilla/5.0 (Linux; Android 11; NoteAir3C Build/x; wv)',
        }),
      ),
    ).toBe(true);
    const phone = { getHighEntropyValues: async () => ({ model: 'Pixel 8' }) };
    expect(await detectEreader(env({ userAgentData: phone }))).toBe(false);
  });

  it('accepts a screen that reports slow updates', async () => {
    const slow = (q: string) => ({ matches: q === '(update: slow)' });
    expect(await detectEreader(env({ matchMedia: slow }))).toBe(true);
    expect(await detectEreader(env({ matchMedia: () => ({ matches: false }) }))).toBe(false);
  });

  it('reads the browser by default', async () => {
    window.history.replaceState(null, '', '/feed?ereader=1');
    expect(await detectEreader()).toBe(true);
    window.history.replaceState(null, '', '/');
    expect(await detectEreader()).toBe(false);
    const matchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', { value: undefined, configurable: true });
    try {
      expect(await detectEreader()).toBe(false);
    } finally {
      Object.defineProperty(window, 'matchMedia', { value: matchMedia, configurable: true });
    }
  });
});

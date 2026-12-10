import { describe, expect, it } from 'vitest';
import { APP_ID, APP_NAME, WEB_DIR, capacitorConfig } from './capacitorConfig';

describe('app identity (spec 027, data-model App identity)', () => {
  it('is shared by every shell', () => {
    expect(APP_ID).toBe('io.chrishacker.newsreader');
    expect(APP_NAME).toBe('News reader');
    expect(WEB_DIR).toBe('dist');
  });
});

describe('capacitorConfig', () => {
  it('turns web view debugging on for test and debug builds', () => {
    const c = capacitorConfig({});
    expect(c).toMatchObject({ appId: APP_ID, appName: APP_NAME, webDir: WEB_DIR });
    expect(c.android?.webContentsDebuggingEnabled).toBe(true);
    expect(c.ios?.webContentsDebuggingEnabled).toBe(true);
  });

  it('turns it off for release builds', () => {
    const c = capacitorConfig({ NR_RELEASE: '1' });
    expect(c.android?.webContentsDebuggingEnabled).toBe(false);
    expect(c.ios?.webContentsDebuggingEnabled).toBe(false);
  });

  it('never lets outside sites load inside the shell or a remote address replace the bundle', () => {
    const c = capacitorConfig({});
    expect(c.server?.allowNavigation).toBeUndefined();
    expect(c.server?.url).toBeUndefined();
  });
});

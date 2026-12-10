import { describe, expect, it } from 'vitest';
import { APP_ORIGIN, externalTarget, isAppUrl, resolveAsset, webRoot } from './rules.js';

describe('isAppUrl', () => {
  it('accepts only the app origin', () => {
    expect(APP_ORIGIN).toBe('app://news-reader');
    expect(isAppUrl('app://news-reader/')).toBe(true);
    expect(isAppUrl('app://news-reader/privacy')).toBe(true);
    expect(isAppUrl('app://other/')).toBe(false);
    expect(isAppUrl('https://news-reader/')).toBe(false);
    expect(isAppUrl('file:///etc/passwd')).toBe(false);
    expect(isAppUrl('not a url')).toBe(false);
  });
});

describe('externalTarget', () => {
  it('passes http and https links only', () => {
    expect(externalTarget('https://www.example.com/a')).toBe('https://www.example.com/a');
    expect(externalTarget('http://example.com/')).toBe('http://example.com/');
    expect(externalTarget('file:///tmp/x')).toBeNull();
    expect(externalTarget('javascript:alert(1)')).toBeNull();
    expect(externalTarget('mailto:a@b.c')).toBeNull();
    expect(externalTarget('nonsense')).toBeNull();
  });
});

describe('resolveAsset', () => {
  const root = '/srv/web';
  it('maps files inside the root', () => {
    expect(resolveAsset(root, 'app://news-reader/assets/index-1.js')).toBe(
      '/srv/web/assets/index-1.js',
    );
    expect(resolveAsset(root, 'app://news-reader/favicon.svg?v=2')).toBe('/srv/web/favicon.svg');
  });
  it('serves index.html for app routes', () => {
    expect(resolveAsset(root, 'app://news-reader/')).toBe('/srv/web/index.html');
    expect(resolveAsset(root, 'app://news-reader/feed/letter/abc')).toBe('/srv/web/index.html');
    expect(resolveAsset(root, 'app://news-reader/sign-in?next=%2Ffeed')).toBe(
      '/srv/web/index.html',
    );
  });
  it('refuses paths outside the root and other origins', () => {
    // The URL parser resolves encoded dots itself, so this stays inside the root.
    expect(resolveAsset(root, 'app://news-reader/%2e%2e/%2e%2e/etc/passwd.txt')).toBe(
      '/srv/web/etc/passwd.txt',
    );
    expect(resolveAsset(root, 'app://news-reader/%E0%A4%A.js')).toBeNull();
    expect(resolveAsset(root, 'app://news-reader/..%2F..%2Fsecret.js')).toBeNull();
    expect(resolveAsset(root, 'app://other/index.html')).toBeNull();
    expect(resolveAsset(root, '%%%')).toBeNull();
  });
});

describe('webRoot', () => {
  it('prefers NR_WEB_ROOT', () => {
    expect(webRoot({ NR_WEB_ROOT: '/x/dist' }, true, '/res', '/app/dist')).toBe('/x/dist');
  });
  it('uses the packaged resources folder', () => {
    expect(webRoot({}, true, '/res', '/app/dist')).toBe('/res/web');
  });
  it('uses the client build next to the package in development', () => {
    expect(webRoot({}, false, '/res', '/repo/apps/desktop/dist')).toBe('/repo/apps/client/dist');
  });
});

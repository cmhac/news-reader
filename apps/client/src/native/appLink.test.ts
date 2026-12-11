import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_LINK_RETURN, APP_LINK_SCHEME, inShell, parseAppLink, shellKind } from './appLink';

describe('shellKind', () => {
  it('phones are native, the desktop shell serves app:, everything else is a browser', () => {
    expect(shellKind('https:', true)).toBe('phone');
    expect(shellKind('app:', false)).toBe('desktop');
    expect(shellKind('https:', false)).toBe('browser');
    expect(shellKind()).toBe('browser');
    expect(inShell()).toBe(false);
  });
});

describe('parseAppLink', () => {
  it('names the return after the app id', () => {
    expect(APP_LINK_SCHEME).toBe('io.chrishacker.newsreader');
    expect(APP_LINK_RETURN).toBe('io.chrishacker.newsreader://sign-in');
  });

  it('accepts a sign-in return with a code or an error, in the query or the fragment', () => {
    expect(parseAppLink(`${APP_LINK_RETURN}?code=abc-123_x.y`)).toEqual({
      search: '?code=abc-123_x.y',
      hash: '',
    });
    expect(parseAppLink(`${APP_LINK_RETURN}/?error=access_denied`)).toEqual({
      search: '?error=access_denied',
      hash: '',
    });
    expect(parseAppLink(`${APP_LINK_RETURN}#error_code=otp_expired`)).toEqual({
      search: '',
      hash: '#error_code=otp_expired',
    });
  });

  it('reads the link the same way in older Android web views', () => {
    // Before Chrome 130, a web view read no host in io.chrishacker.newsreader://sign-in, so the
    // Android smoke test never saw its app link; the address is read as an https one instead.
    expect(parseAppLink('IO.ChrisHacker.NewsReader://sign-in?code=abc')).toEqual({
      search: '?code=abc',
      hash: '',
    });
  });

  it.each([
    'not a url',
    'io.chrishacker.newsreader:sign-in?code=abc',
    'io.chrishacker.newsreader://',
    'io.chrishacker.newsreader://user@sign-in?code=abc',
    'io.chrishacker.newsreader://sign-in:8080?code=abc',
    'https://news-reader-dev.vercel.app/sign-in?code=abc',
    'other.app://sign-in?code=abc',
    'io.chrishacker.newsreader://settings?code=abc',
    'io.chrishacker.newsreader://sign-in/extra?code=abc',
    'io.chrishacker.newsreader://sign-in',
    'io.chrishacker.newsreader://sign-in?next=/feed',
    'io.chrishacker.newsreader://sign-in?code=',
    'io.chrishacker.newsreader://sign-in?code=a%20b',
    `io.chrishacker.newsreader://sign-in?code=${'a'.repeat(513)}`,
  ])('ignores %s', (url) => {
    expect(parseAppLink(url)).toBeNull();
  });
});

describe('the dev allow-list', () => {
  it('lets Supabase return to the app link and keeps the website addresses', () => {
    const config = readFileSync(join(__dirname, '../../../../supabase/config.jsonc'), 'utf8');
    const dev = config.slice(config.indexOf('"dev"'));
    const devList = dev.slice(dev.indexOf('additional_redirect_urls'), dev.indexOf(']'));
    expect(devList).toContain(`"${APP_LINK_RETURN}"`);
    expect(devList).toContain('"https://news-reader-dev.vercel.app/sign-in"');
    const local = config.slice(config.indexOf('additional_redirect_urls'));
    expect(local.slice(0, local.indexOf(']'))).toContain(`"${APP_LINK_RETURN}"`);
  });
});

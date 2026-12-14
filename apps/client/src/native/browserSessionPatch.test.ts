import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Spec 056: the Android side of @capacitor/browser is patched (patches/@capacitor__browser@*.patch)
// so every Custom Tab launches with a live session, which keeps App Links such as the NYT app's in
// the tab (contracts/browser-session.md). These checks read the installed plugin sources, so an
// install without the patch fails here before the Android smoke test runs.
const dir = resolve(
  __dirname,
  '../../node_modules/@capacitor/browser/android/src/main/java/com/capacitorjs/plugins/browser',
);
const browser = readFileSync(resolve(dir, 'Browser.java'), 'utf8');
const plugin = readFileSync(resolve(dir, 'BrowserPlugin.java'), 'utf8');

/** The body of the first method or anonymous override whose signature matches `signature`. */
function body(source: string, signature: RegExp): string {
  const match = signature.exec(source);
  if (!match) throw new Error(`No method matching ${String(signature)}`);
  let i = source.indexOf('{', match.index);
  const start = i;
  let depth = 0;
  for (; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(start + 1, i);
  }
  throw new Error(`Unbalanced braces after ${String(signature)}`);
}

describe('browser plugin keeps a live Custom Tabs session (spec 056)', () => {
  it('stays bound while the app is paused behind the sheet and unbinds when it is destroyed', () => {
    expect(body(plugin, /void handleOnPause\(\)/)).not.toMatch(/unbindService/);
    expect(body(plugin, /void handleOnDestroy\(\)/)).toMatch(/implementation\.unbindService\(\)/);
    expect(body(plugin, /void handleOnResume\(\)/)).toMatch(/implementation\.bindService\(\)/);
  });

  it('binds only once and remembers it', () => {
    const bind = body(browser, /public boolean bindService\(\)/);
    expect(bind).toMatch(/if \(bound\) return true;/);
    expect(bind).toMatch(/bound = CustomTabsClient\.bindCustomTabsService/);
    expect(body(browser, /public void unbindService\(\)/)).toMatch(/bound = false;/);
  });

  it('makes a fresh session on every connection and drops it when the connection goes', () => {
    const connected = body(browser, /void onCustomTabsServiceConnected\(/);
    expect(connected).toMatch(/customTabsClient = client;/);
    expect(connected).toMatch(/browserSession = null;/);
    for (const lost of [/void onServiceDisconnected\(/, /void onBindingDied\(/]) {
      const b = body(browser, lost);
      expect(b).toMatch(/customTabsClient = null;/);
      expect(b).toMatch(/browserSession = null;/);
    }
  });

  it('makes a new session for every launch, since a closed tab takes its session with it', () => {
    const launch = body(browser, /private void launch\(Uri url, @Nullable Integer toolbarColor\)/);
    expect(launch.indexOf('browserSession = null;')).toBeGreaterThanOrEqual(0);
    expect(launch.indexOf('browserSession = null;')).toBeLessThan(
      launch.indexOf('getCustomTabsSession()'),
    );
  });

  it('replaces a dead binding, which Android never reconnects by itself', () => {
    const died = body(browser, /void onBindingDied\(/);
    expect(died).toMatch(/bound = false;/);
    expect(died).toMatch(/context\.unbindService\(this\);/);
    expect(died.indexOf('context.unbindService(this)')).toBeLessThan(
      died.lastIndexOf('bindService();'),
    );
    expect(died).not.toMatch(/cancelPendingLaunch/);
  });

  it('holds a launch until the connection arrives, for at most 1.5 seconds', () => {
    expect(browser).toMatch(/CONNECT_WAIT_MS = 1500;/);
    const open = body(browser, /public void open\(Uri url, @Nullable Integer toolbarColor\)/);
    expect(open).toMatch(/if \(bound && customTabsClient == null\)/);
    expect(open).toMatch(/handler\.postDelayed\(pendingLaunch, CONNECT_WAIT_MS\)/);
    expect(body(browser, /void onCustomTabsServiceConnected\(/)).toMatch(/runPendingLaunch\(\)/);
  });

  it('keeps the toolbar color, share button and referrer as before (spec 033)', () => {
    const launch = body(browser, /private void launch\(Uri url, @Nullable Integer toolbarColor\)/);
    expect(launch).toMatch(/new CustomTabsIntent\.Builder\(getCustomTabsSession\(\)\)/);
    expect(launch).toMatch(/setShareState\(SHARE_STATE_ON\)/);
    expect(launch).toMatch(/setToolbarColor\(toolbarColor\.intValue\(\)\)/);
    expect(launch).toMatch(/Intent\.EXTRA_REFERRER/);
  });
});

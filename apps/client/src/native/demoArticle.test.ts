import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ArticleState, BridgeWindow } from './articleBridge';
import { installDemoArticle } from './demoArticle';

const rect = { x: 10, y: 20, width: 300, height: 400, visible: true };
const bridgeOf = () =>
  (window as BridgeWindow).nrDesktop?.article as NonNullable<
    NonNullable<BridgeWindow['nrDesktop']>['article']
  >;
const sheet = () => document.querySelector<HTMLElement>('.nr-demo-page');

describe('demo article view', () => {
  afterEach(() => {
    vi.useRealTimers();
    delete (window as BridgeWindow).nrDesktop;
    document.body.innerHTML = '';
  });

  it('loads a sample page at the rectangle, follows its link, and goes back and forward', async () => {
    vi.useFakeTimers();
    installDemoArticle(window, 100);
    const bridge = bridgeOf();
    const states: ArticleState[] = [];
    const stop = bridge.onState((s) => states.push(s));
    await bridge.setRect(rect); // nothing open yet: ignored
    await bridge.open('https://www.tampabay.com/sample/1', rect);
    expect(states.at(-1)).toMatchObject({
      url: 'https://www.tampabay.com/sample/1',
      loading: true,
    });
    expect(sheet()?.style.left).toBe('10px');
    vi.advanceTimersByTime(100);
    expect(states.at(-1)).toMatchObject({ loading: false, canGoBack: false });
    expect(sheet()?.textContent).toContain('www.tampabay.com');

    sheet()?.querySelector('p')?.click(); // not a link: nothing happens
    expect(states.at(-1)?.url).toBe('https://www.tampabay.com/sample/1');
    sheet()?.querySelector('a')?.click();
    vi.advanceTimersByTime(100);
    expect(states.at(-1)).toMatchObject({
      url: 'https://apnews.com/sample/linked-story',
      canGoBack: true,
      canGoForward: false,
    });
    expect(sheet()?.querySelector('a')).toBeNull();

    await bridge.back();
    vi.advanceTimersByTime(100);
    expect(states.at(-1)).toMatchObject({
      url: 'https://www.tampabay.com/sample/1',
      canGoForward: true,
    });
    await bridge.back(); // at the start: no change
    await bridge.forward();
    vi.advanceTimersByTime(100);
    expect(states.at(-1)?.url).toBe('https://apnews.com/sample/linked-story');
    await bridge.forward(); // at the end: no change
    await bridge.reload();
    expect(states.at(-1)?.loading).toBe(true);

    await bridge.setRect({ ...rect, visible: false });
    expect(sheet()?.style.display).toBe('none');
    await bridge.openExternal('https://www.tampabay.com/');
    stop();
    vi.advanceTimersByTime(100);
    await bridge.close();
    expect(sheet()).toBeNull();
    await bridge.close();
    await bridge.reload(); // nothing open: nothing loads
    vi.advanceTimersByTime(100);
    expect(sheet()).toBeNull();
  });

  it('opening again replaces the page and starts a fresh history', async () => {
    vi.useFakeTimers();
    installDemoArticle(window);
    const bridge = bridgeOf();
    await bridge.open('https://www.tampabay.com/sample/1', rect);
    await bridge.open('https://www.latimes.com/sample/2', rect);
    expect(document.querySelectorAll('.nr-demo-page')).toHaveLength(1);
    const states: ArticleState[] = [];
    bridge.onState((s) => states.push(s));
    vi.advanceTimersByTime(1000);
    expect(states.at(-1)).toMatchObject({
      url: 'https://www.latimes.com/sample/2',
      canGoBack: false,
    });
  });

  it('offline: every load reports failed, Try again included', async () => {
    vi.useFakeTimers();
    installDemoArticle(window, 100, true);
    const bridge = bridgeOf();
    const states: ArticleState[] = [];
    bridge.onState((s) => states.push(s));
    await bridge.open('https://www.tampabay.com/sample/1', rect);
    vi.advanceTimersByTime(100);
    expect(states.at(-1)).toMatchObject({ loading: false, failed: true });
    await bridge.reload();
    expect(states.at(-1)).toMatchObject({ loading: true, failed: false });
    vi.advanceTimersByTime(100);
    expect(states.at(-1)?.failed).toBe(true);
  });
});

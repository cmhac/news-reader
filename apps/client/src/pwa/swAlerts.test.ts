import { describe, expect, it, vi } from 'vitest';
import { FALLBACK_BODY, listenAlerts, pushBody, readPush, type AlertScope } from './swAlerts';

const ORIGIN = 'https://news-reader-dev.vercel.app';
const data = (value: unknown) => ({ json: () => value });

describe('readPush (contracts/push-payload.md)', () => {
  it('reads the count and badge choice', () => {
    expect(readPush(data({ count: 3, badge: true, url: '/feed' }))).toEqual({
      count: 3,
      badge: true,
    });
    expect(readPush(data({ count: 1 }))).toEqual({ count: 1, badge: false });
  });

  it('refuses anything else', () => {
    for (const bad of [null, {}, { count: '3' }, { count: 0 }, { count: 2.5 }]) {
      expect(readPush(data(bad))).toBeNull();
    }
    expect(readPush(null)).toBeNull();
    expect(readPush({ json: () => JSON.parse('not json') as unknown })).toBeNull();
  });

  it('says the count in a sentence', () => {
    expect(pushBody(1)).toBe('You have 1 unread newsletter');
    expect(pushBody(4)).toBe('You have 4 unread newsletters');
  });
});

function fakeScope(windows: { url: string; navigate?: boolean }[] = [], badge = true) {
  const listeners: Record<string, (event: unknown) => void> = {};
  const opened: string[] = [];
  const focused: string[] = [];
  const navigated: string[] = [];
  const scope = {
    location: { origin: ORIGIN },
    registration: { showNotification: vi.fn(async () => undefined) },
    navigator: badge ? { setAppBadge: vi.fn(async () => undefined) } : {},
    clients: {
      matchAll: vi.fn(async () =>
        windows.map((w) => ({
          url: w.url,
          focus: async () => focused.push(w.url),
          ...(w.navigate === false ? {} : { navigate: async (url: string) => navigated.push(url) }),
        })),
      ),
      openWindow: vi.fn(async (url: string) => opened.push(url)),
    },
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      listeners[type] = fn;
    },
  };
  listenAlerts(scope as unknown as AlertScope);
  const fire = async (type: string, event: object) => {
    let wait: Promise<unknown> = Promise.resolve();
    listeners[type]?.({ ...event, waitUntil: (p: Promise<unknown>) => (wait = p) });
    await wait;
  };
  return { scope, fire, opened, focused, navigated };
}

describe('push and notification click (spec 102)', () => {
  it('always shows the count, and the badge when chosen', async () => {
    const { scope, fire } = fakeScope();
    await fire('push', { data: data({ count: 3, badge: true, url: '/feed' }) });
    expect(scope.registration.showNotification).toHaveBeenCalledWith('News reader', {
      body: 'You have 3 unread newsletters',
      tag: 'nr-unread',
      icon: '/icons/icon-192.png',
      data: { url: '/feed' },
    });
    expect(scope.navigator.setAppBadge).toHaveBeenCalledWith(3);
  });

  it('never stays silent, even for a message it cannot read', async () => {
    const { scope, fire } = fakeScope();
    await fire('push', { data: null });
    expect(scope.registration.showNotification).toHaveBeenCalledWith(
      'News reader',
      expect.objectContaining({ body: FALLBACK_BODY }),
    );
    expect(scope.navigator.setAppBadge).not.toHaveBeenCalled();
  });

  it('leaves the badge alone without the choice or the API', async () => {
    const off = fakeScope();
    await off.fire('push', { data: data({ count: 2, badge: false }) });
    expect(off.scope.navigator.setAppBadge).not.toHaveBeenCalled();
    const none = fakeScope([], false);
    await none.fire('push', { data: data({ count: 2, badge: true }) });
    expect(none.scope.registration.showNotification).toHaveBeenCalled();
  });

  it('tells an administrator that trending stories stopped, and leaves the badge (spec 141)', async () => {
    const { scope, fire } = fakeScope();
    await fire('push', { data: data({ kind: 'trends_failing', url: '/admin/outlets' }) });
    expect(scope.registration.showNotification).toHaveBeenCalledWith('News reader', {
      body: 'Trending stories stopped working',
      tag: 'nr-trends',
      icon: '/icons/icon-192.png',
      data: { url: '/admin/outlets' },
    });
    expect(scope.navigator.setAppBadge).not.toHaveBeenCalled();
  });

  it('a refused badge still shows the alert', async () => {
    const { scope, fire } = fakeScope();
    (scope.navigator as { setAppBadge: ReturnType<typeof vi.fn> }).setAppBadge.mockRejectedValue(
      new Error('no'),
    );
    await expect(fire('push', { data: data({ count: 2, badge: true }) })).resolves.toBeUndefined();
  });

  it('a click focuses an open window on the feed', async () => {
    const close = vi.fn();
    const { fire, focused, navigated, opened } = fakeScope([
      { url: 'https://other.example/' },
      { url: `${ORIGIN}/settings` },
    ]);
    await fire('notificationclick', { notification: { close } });
    expect(close).toHaveBeenCalled();
    expect(navigated).toEqual(['/feed']);
    expect(focused).toEqual([`${ORIGIN}/settings`]);
    expect(opened).toEqual([]);
  });

  it('a click still focuses when navigating fails', async () => {
    const { fire, focused, scope } = fakeScope([{ url: `${ORIGIN}/feed` }]);
    scope.clients.matchAll.mockResolvedValueOnce([
      {
        url: `${ORIGIN}/feed`,
        focus: async () => focused.push('x'),
        navigate: () => Promise.reject(new Error('no')),
      },
    ] as never);
    await fire('notificationclick', { notification: { close: vi.fn() } });
    expect(focused).toEqual(['x']);
  });

  it('a click focuses a window that cannot navigate', async () => {
    const { fire, focused } = fakeScope([{ url: `${ORIGIN}/feed`, navigate: false }]);
    await fire('notificationclick', { notification: { close: vi.fn() } });
    expect(focused).toEqual([`${ORIGIN}/feed`]);
  });

  it('a click on the trends alert opens Admin, and an address it doesn’t know opens the feed', async () => {
    const { fire, opened } = fakeScope();
    for (const url of ['/admin/outlets', 'https://other.example/']) {
      await fire('notificationclick', { notification: { close: vi.fn(), data: { url } } });
    }
    expect(opened).toEqual(['/admin/outlets', '/feed']);
    const open = fakeScope([{ url: `${ORIGIN}/feed` }]);
    await open.fire('notificationclick', {
      notification: { close: vi.fn(), data: { url: '/admin/outlets' } },
    });
    expect(open.navigated).toEqual(['/admin/outlets']);
  });

  it('a click opens the feed when no window is open', async () => {
    const { fire, opened } = fakeScope();
    await fire('notificationclick', { notification: { close: vi.fn() } });
    expect(opened).toEqual(['/feed']);
  });
});

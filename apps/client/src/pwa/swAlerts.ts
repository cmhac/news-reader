/**
 * Unread newsletter alerts in the service worker (spec 102, contracts/push-payload.md). Every push
 * shows a notification, even a message it cannot read (Safari stops pushes after silent ones).
 */

export const TITLE = 'News reader';
export const TAG = 'nr-unread';
export const FEED = '/feed';
/** Shown when a push cannot be read: still never silent, still no content. */
export const FALLBACK_BODY = 'You have unread newsletters';

/** Trending stories stopped working: only administrators get this one (spec 141). */
export const TRENDS_BODY = 'Trending stories stopped working';
export const TRENDS_TAG = 'nr-trends';
export const TRENDS_URL = '/admin/outlets';

export interface TrendsPush {
  trends: true;
}

export interface Push {
  count: number;
  badge: boolean;
}

/** The message's count and badge choice, or that trending stories failed, or null when it is
 * neither shape. */
export function readPush(data: { json(): unknown } | null | undefined): Push | TrendsPush | null {
  try {
    const value = data?.json() as Record<string, unknown> | undefined;
    if (value?.kind === 'trends_failing') return { trends: true };
    if (!value || typeof value.count !== 'number' || !Number.isInteger(value.count)) return null;
    if (value.count < 1) return null;
    return { count: value.count, badge: value.badge === true };
  } catch {
    return null;
  }
}

export const pushBody = (count: number): string =>
  `You have ${count} unread newsletter${count === 1 ? '' : 's'}`;

interface Waitable {
  waitUntil(promise: Promise<unknown>): void;
}

interface PushEventLike extends Waitable {
  data: { json(): unknown } | null;
}

interface ClickEventLike extends Waitable {
  notification: { close(): void; data?: unknown };
}

interface WindowLike {
  url: string;
  focus(): Promise<unknown>;
  navigate?(url: string): Promise<unknown>;
}

export interface AlertScope {
  location: { origin: string };
  registration: { showNotification(title: string, options: NotificationOptions): Promise<void> };
  navigator: { setAppBadge?(count?: number): Promise<void> };
  clients: {
    matchAll(options: {
      type: 'window';
      includeUncontrolled: boolean;
    }): Promise<readonly WindowLike[]>;
    openWindow(url: string): Promise<unknown>;
  };
  addEventListener(type: 'push', listener: (event: PushEventLike) => void): void;
  addEventListener(type: 'notificationclick', listener: (event: ClickEventLike) => void): void;
}

async function show(scope: AlertScope, push: Push | TrendsPush | null): Promise<void> {
  if (push && 'trends' in push) {
    await scope.registration.showNotification(TITLE, {
      body: TRENDS_BODY,
      tag: TRENDS_TAG,
      icon: '/icons/icon-192.png',
      data: { url: TRENDS_URL },
    });
    return;
  }
  await scope.registration.showNotification(TITLE, {
    body: push ? pushBody(push.count) : FALLBACK_BODY,
    tag: TAG,
    icon: '/icons/icon-192.png',
    data: { url: FEED },
  });
  if (push?.badge && scope.navigator.setAppBadge) {
    await scope.navigator.setAppBadge(push.count).catch(() => undefined);
  }
}

/** The screen a tapped alert opens: only ever one of the two the app itself sets. */
const target = (data: unknown): string =>
  (data as { url?: unknown } | null | undefined)?.url === TRENDS_URL ? TRENDS_URL : FEED;

/** Focuses an open window of the app on the alert's screen, or opens one. */
async function open(scope: AlertScope, url: string): Promise<void> {
  const windows = await scope.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const own = windows.find((w) => w.url.startsWith(scope.location.origin));
  if (!own) {
    await scope.clients.openWindow(url);
    return;
  }
  await own.navigate?.(url).catch(() => undefined);
  await own.focus();
}

export function listenAlerts(scope: AlertScope): void {
  scope.addEventListener('push', (event) => {
    event.waitUntil(show(scope, readPush(event.data)));
  });
  scope.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(open(scope, target(event.notification.data)));
  });
}

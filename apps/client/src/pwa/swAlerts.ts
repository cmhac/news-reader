/**
 * Unread newsletter alerts in the service worker (spec 102, contracts/push-payload.md). Every push
 * shows a notification, even a message it cannot read (Safari stops pushes after silent ones).
 */

export const TITLE = 'News reader';
export const TAG = 'nr-unread';
export const FEED = '/feed';
/** Shown when a push cannot be read: still never silent, still no content. */
export const FALLBACK_BODY = 'You have unread newsletters';

export interface Push {
  count: number;
  badge: boolean;
}

/** The message's count and badge choice, or null when it is not the alert-push shape. */
export function readPush(data: { json(): unknown } | null | undefined): Push | null {
  try {
    const value = data?.json() as Record<string, unknown> | undefined;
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
  notification: { close(): void };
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

async function show(scope: AlertScope, push: Push | null): Promise<void> {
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

/** Focuses an open window of the app on the feed, or opens one. */
async function openFeed(scope: AlertScope): Promise<void> {
  const windows = await scope.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const own = windows.find((w) => w.url.startsWith(scope.location.origin));
  if (!own) {
    await scope.clients.openWindow(FEED);
    return;
  }
  await own.navigate?.(FEED).catch(() => undefined);
  await own.focus();
}

export function listenAlerts(scope: AlertScope): void {
  scope.addEventListener('push', (event) => {
    event.waitUntil(show(scope, readPush(event.data)));
  });
  scope.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(openFeed(scope));
  });
}

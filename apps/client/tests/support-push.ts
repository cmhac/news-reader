import type { Page } from '@playwright/test';

/**
 * Spec 102: stands in for the browser's notification permission and push service, which a test
 * browser cannot reach. `answer` is what the permission prompt returns.
 */
export async function fakePush(
  page: Page,
  opts: { permission?: NotificationPermission; answer?: NotificationPermission } = {},
): Promise<void> {
  await page.addInitScript(
    ({ permission, answer }) => {
      let current = permission;
      Object.defineProperty(Notification, 'permission', { get: () => current });
      Notification.requestPermission = async () => {
        current = answer;
        return answer;
      };
      let sub: object | null = null;
      const pushManager = {
        getSubscription: async () => sub,
        subscribe: async () => {
          sub = {
            endpoint: 'https://push.example.com/send/test-device',
            toJSON: () => ({
              endpoint: 'https://push.example.com/send/test-device',
              keys: { p256dh: 'test-p256dh', auth: 'test-auth' },
            }),
            unsubscribe: async () => {
              sub = null;
              return true;
            },
          };
          return sub;
        },
      };
      Object.defineProperty(Navigator.prototype, 'serviceWorker', {
        get: () => ({
          ready: Promise.resolve({ pushManager }),
          register: async () => ({}),
        }),
      });
    },
    { permission: opts.permission ?? 'default', answer: opts.answer ?? 'granted' },
  );
}

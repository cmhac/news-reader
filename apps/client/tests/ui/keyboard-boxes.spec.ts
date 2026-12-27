import { expect, test, type Locator, type Page } from '@playwright/test';
import { stubAdmin } from '../support-admin';
import { stubSupabase, type Stub } from '../support-supabase';
import { coverWithKeyboard, KEYBOARD, uncover } from '../support-keyboard';
import { findTextBoxes, NOT_TYPED_INTO } from '../support-text-boxes';

/**
 * Spec 135: no text box in the app is covered by the on-screen keyboard. Every box is opened here
 * and checked with both stand-ins. A new box fails the first test until it has a screen below.
 */
test.skip(({ isMobile }) => !isMobile, 'computers have no on-screen keyboard');

interface Screen {
  name: string;
  /** Gets to the screen and returns the part of it that holds the boxes. */
  open: (page: Page) => Promise<Locator>;
  /** The label of every text box in that part, top to bottom. */
  boxes: string[];
}

interface BoxFile {
  /** How many text boxes the file's code has; one of them may draw several on screen. */
  tags: number;
  screens: Screen[];
}

const reader = async (page: Page, path: string, stub: Stub = {}) => {
  await stubSupabase(page, { session: true, ...stub });
  await page.goto(path);
};

/** Some outlets left to follow, so Discover has its search box. */
const UNFOLLOWED = { hidden: ['demo-outlet-1', 'demo-outlet-4', 'demo-outlet-5'] };

/** A connected Gmail account, so Review newsletters has its search box. */
const GMAIL = {
  row: {
    email: 'reader@example.com',
    connected_at: '2026-12-08T12:00:00Z',
    needs_reconnect_since: null,
  },
};

const admin = async (page: Page, path: string) => {
  await stubSupabase(page, { session: true });
  await stubAdmin(page);
  await page.goto(path);
};

const whole = (page: Page) => page.locator('body');

const ui = 'packages/ui/src/components';
const pages = 'apps/client/src/pages';
const topics = 'apps/client/src/topics';

const SOURCES: Record<string, BoxFile> = {
  [`${ui}/SignInPanel/SignInPanel.tsx`]: {
    tags: 2,
    screens: [
      {
        name: 'sign in: email',
        open: async (page) => {
          await stubSupabase(page);
          await page.goto('/sign-in');
          return whole(page);
        },
        boxes: ['Email address'],
      },
      {
        name: 'sign in: emailed code',
        open: async (page) => {
          await stubSupabase(page);
          await page.goto('/sign-in');
          await page.getByLabel('Email address').fill('reader@example.com');
          await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
          await expect(page.getByRole('textbox', { name: /code/i })).toBeVisible();
          return whole(page);
        },
        boxes: ['Code from the email'],
      },
    ],
  },
  [`${ui}/FindBar/FindBar.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'find in a newsletter',
        open: async (page) => {
          await reader(page, '/feed/letter/demo-letter-1');
          await page
            .getByRole('region', { name: /^Newsletter from/ })
            .getByRole('button', { name: 'More actions' })
            .click();
          await page.getByRole('menuitem', { name: 'Find' }).click();
          return page.getByRole('search');
        },
        boxes: ['Find'],
      },
    ],
  },
  [`${topics}/EditTopicsSheet.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'edit topics',
        open: async (page) => {
          await reader(page, '/feed');
          await page.getByRole('button', { name: 'Edit topics' }).click();
          return page.getByRole('dialog', { name: 'Topics' });
        },
        boxes: ['Search topics'],
      },
    ],
  },
  [`${topics}/WrongTopicSheet.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'wrong topic',
        open: async (page) => {
          // Phones reach this by swiping a card; the ⋯ button is the computer's way to the same sheet.
          await page.setViewportSize({ width: 1280, height: 839 });
          await reader(page, '/feed');
          await expect(page.getByRole('navigation', { name: 'Topics' })).toBeVisible();
          await page
            .getByRole('button', { name: /^More actions for/ })
            .last()
            .click();
          await page.getByRole('button', { name: 'Wrong topic…' }).click();
          await page.setViewportSize({ width: 412, height: 839 });
          return page.getByRole('dialog', { name: 'Wrong topic?' });
        },
        boxes: ['Right topic'],
      },
    ],
  },
  [`${pages}/CollectionName.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'new collection',
        open: async (page) => {
          await reader(page, '/saved');
          await page.getByRole('button', { name: 'New collection' }).first().click();
          return page.getByRole('dialog');
        },
        boxes: ['Name'],
      },
    ],
  },
  [`${pages}/Senders.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'review newsletters',
        open: async (page) => {
          await reader(page, '/sources/senders', GMAIL);
          return whole(page);
        },
        boxes: ['Search senders and Gmail'],
      },
    ],
  },
  [`${pages}/sources/SourceList.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'sources',
        open: async (page) => {
          await reader(page, '/sources');
          return whole(page);
        },
        boxes: ['Search sources'],
      },
    ],
  },
  [`${pages}/sources/Discover.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'discover outlets',
        open: async (page) => {
          await reader(page, '/sources/discover', UNFOLLOWED);
          return whole(page);
        },
        boxes: ['Search outlets'],
      },
    ],
  },
  [`${pages}/sources/RequestOutlet.tsx`]: {
    tags: 3,
    screens: [
      {
        name: 'request an outlet',
        open: async (page) => {
          await reader(page, '/sources/discover', UNFOLLOWED);
          await page.getByRole('searchbox', { name: 'Search outlets' }).fill('Houston');
          await page.getByRole('button', { name: /^Request an outlet/ }).click();
          return page.getByRole('region', { name: 'Request an outlet' });
        },
        boxes: ['Outlet name', 'Website', 'Note (optional)'],
      },
    ],
  },
  [`${pages}/admin/InviteSheet.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'admin: invite someone',
        open: async (page) => {
          await admin(page, '/admin/users');
          await page.getByRole('button', { name: '+ Invite' }).click();
          return page.getByRole('dialog', { name: 'Invite someone' });
        },
        boxes: ['Email address'],
      },
    ],
  },
  [`${pages}/admin/ConfirmSheet.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'admin: type a name to confirm',
        open: async (page) => {
          await admin(page, '/admin/outlets/demo-outlet-7');
          await page.getByRole('button', { name: 'Remove outlet…' }).click();
          return page.getByRole('alertdialog');
        },
        boxes: ['Type Newsday to confirm'],
      },
    ],
  },
  [`${pages}/admin/EditOutlet.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'admin: edit outlet',
        open: async (page) => {
          await admin(page, '/admin/outlets/demo-outlet-7/edit');
          return whole(page);
        },
        boxes: ['Outlet name', 'Web domain', 'Homepage'],
      },
    ],
  },
  [`${pages}/admin/AddDomain.tsx`]: {
    tags: 1,
    screens: [
      {
        name: 'admin: add domain',
        open: async (page) => {
          await admin(page, '/admin/outlets/demo-outlet-2/domain');
          return whole(page);
        },
        boxes: ['Domain or section'],
      },
    ],
  },
  [`${pages}/admin/AddOutlet.tsx`]: {
    tags: 2,
    screens: [
      {
        name: 'admin: add outlet',
        open: async (page) => {
          await admin(page, '/admin/outlets');
          await page.getByRole('button', { name: '+ Add outlet' }).click();
          await page.getByLabel('Find the outlet on Bluesky').fill('@houstonchronicle.com');
          await page.getByRole('button', { name: 'Search' }).click();
          await expect(page.getByLabel('Outlet name')).toHaveValue('Houston Chronicle');
          return page.locator('.nr-admin-form');
        },
        boxes: [
          'Find the outlet on Bluesky',
          'Outlet name',
          'Short name (can’t change later)',
          'Web domain',
          'Homepage',
        ],
      },
    ],
  },
};

const TYPED = `textarea, input${NOT_TYPED_INTO.map((t) => `:not([type="${t}"])`).join('')}`;

const labelOf = (box: Locator) =>
  box.evaluate((el: HTMLInputElement) =>
    (el.getAttribute('aria-label') ?? el.labels?.[0]?.textContent ?? '').trim(),
  );

/** Fails unless the whole focused box is above `limit`. */
async function above(box: Locator, limit: number, message: string) {
  await expect(box, message).toBeInViewport({ ratio: 0.99 });
  await expect
    .poll(
      async () => {
        const rect = (await box.boundingBox())!;
        return rect.y + rect.height;
      },
      { message },
    )
    .toBeLessThanOrEqual(limit + 1);
  // Nothing lies over it either, such as the tab bar.
  await expect
    .poll(
      () =>
        box.evaluate((el) => {
          const { left, width, top, bottom } = el.getBoundingClientRect();
          return [top + 2, bottom - 2].every(
            (y) => document.elementFromPoint(left + width / 2, y) === el,
          );
        }),
      { message: `${message}: something lies over it` },
    )
    .toBe(true);
}

test('every text box in the code has a screen here', () => {
  const found = Object.fromEntries(findTextBoxes());
  const listed = Object.fromEntries(
    Object.entries(SOURCES).map(([file, source]) => [file, source.tags]),
  );
  expect(
    found,
    'The text boxes in the code (received) and the list in apps/client/tests/ui/keyboard-boxes.spec.ts ' +
      '(expected) differ. Add a screen for each new box, or remove the entry for a deleted one.',
  ).toEqual(listed);
});

for (const [file, source] of Object.entries(SOURCES))
  for (const screen of source.screens)
    test(`keyboard leaves the box visible: ${screen.name}`, async ({ page }) => {
      const surface = await screen.open(page);
      const boxes = surface.locator(TYPED).filter({ visible: true });
      await expect(boxes.first()).toBeVisible();
      await expect
        .poll(async () => Promise.all((await boxes.all()).map(labelOf)), {
          message: `the text boxes on "${screen.name}" differ from the list for ${file}`,
        })
        .toEqual(screen.boxes);
      const size = page.viewportSize()!;
      for (const [at, label] of screen.boxes.entries()) {
        const box = boxes.nth(at);
        const where = `"${label}" on "${screen.name}" (${file}) is under the keyboard`;

        // The visible area shrinks and the page does not (iPhone).
        await box.focus();
        const visible = await coverWithKeyboard(page);
        await above(box, visible, `${where}: visible area shrunk`);
        await uncover(page);
        await box.blur();

        // The page shrinks, as the viewport tag asks of browsers that can.
        await page.setViewportSize({ width: size.width, height: size.height - KEYBOARD });
        await box.focus();
        await box.scrollIntoViewIfNeeded();
        await above(box, size.height - KEYBOARD, `${where}: page shrunk`);
        await box.blur();
        await page.setViewportSize(size);
      }

      // Moving from box to box with the keyboard already open, down the form and back up.
      if (screen.boxes.length < 2) return;
      const order = [...screen.boxes.keys()];
      await boxes.first().focus();
      const visible = await coverWithKeyboard(page);
      for (const at of [...order, ...order.reverse()]) {
        await boxes.nth(at).focus();
        await above(
          boxes.nth(at),
          visible,
          `"${screen.boxes[at]}" on "${screen.name}" (${file}) is hidden when moved to with the keyboard open`,
        );
      }
    });

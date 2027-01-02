import { describe, expect, it, vi } from 'vitest';
import {
  PAUSE_MS,
  RECORDING_SCRIPTS,
  runScript,
  scriptFor,
  STEP_LIMIT_MS,
  type ScriptLocator,
  type ScriptPage,
} from '../src/recording-scripts.js';

/** A fake page that writes down every call, so a script's actions can be read back. */
function fakePage(box: { x: number; y: number; width: number; height: number } | null = null) {
  const calls: string[] = [];
  const locator = (path: string): ScriptLocator => ({
    first: () => locator(`${path}.first`),
    getByRole: (role, o) => locator(`${path} > ${role}[${o.name}${o.exact === false ? '~' : ''}]`),
    click: async (o) =>
      void calls.push(`click ${path}${o?.force ? ' (forced)' : ''}${o?.button ? ' (right)' : ''}`),
    pressSequentially: async (t) => void calls.push(`type ${t} ${path}`),
    selectOption: async (o) => void calls.push(`select ${o.label} ${path}`),
    scrollIntoViewIfNeeded: async () => undefined,
    boundingBox: async () => box,
  });
  const page: ScriptPage = {
    getByRole: (role, o) => locator(`${role}[${o.name}${o.exact === false ? '~' : ''}]`),
    getByText: (text) => locator(`text[${text}]`),
    waitForTimeout: async (ms) => void calls.push(`wait ${ms}`),
    keyboard: { press: async (k) => void calls.push(`key ${k}`) },
    mouse: {
      wheel: async (_x, y) => void calls.push(`wheel ${y}`),
      move: async (x, y) => void calls.push(`move ${x} ${y}`),
      down: async () => void calls.push('down'),
      up: async () => void calls.push('up'),
    },
    goBack: async () => void calls.push('back'),
  };
  return { page, calls };
}

describe('swiping a popup away (spec 131)', () => {
  it('drags from the text in small moves and lets go', async () => {
    const { page, calls } = fakePage({ x: 10, y: 20, width: 50, height: 20 });
    await runScript(page, [{ swipe: 'Saved', dx: 120 }]);
    const acts = calls.filter((c) => !c.startsWith('wait'));
    expect(acts.slice(0, 2)).toEqual(['move 18 30', 'down']);
    expect(acts.slice(-2)).toEqual(['move 138 30', 'up']);
  });

  it('names the step when there is nothing to swipe', async () => {
    const { page } = fakePage();
    await expect(runScript(page, [{ swipe: 'Saved', dx: 120 }])).rejects.toThrow(
      'nothing to swipe',
    );
  });
});

describe('recording scripts (spec 024)', () => {
  it('runs every kind of step and pauses after each action', async () => {
    const { page, calls } = fakePage();
    await runScript(page, [
      { click: 'Pause', in: '@a.com' },
      { click: 'Turn on', in: 'Stay up to date', inRole: 'dialog' },
      { click: 'Dark True black', role: 'radio' },
      { click: 'Check', exact: false },
      { click: 'Sources ▾', force: true },
      { hold: 'Sample item' },
      { type: 'latimes.com', into: 'Bluesky handle' },
      { type: 'news', into: 'Search senders', role: 'searchbox' },
      { select: 'Chicago Tribune', in: 'Outlet' },
      { key: 'Escape' },
      { scroll: 200 },
      { back: true },
      { wait: 500 },
    ]);
    const pause = `wait ${PAUSE_MS}`;
    expect(calls).toEqual([
      'click group[@a.com] > button[Pause].first',
      pause,
      'click dialog[Stay up to date] > button[Turn on].first',
      pause,
      'click radio[Dark True black].first',
      pause,
      'click button[Check~].first',
      pause,
      'click button[Sources ▾].first (forced)',
      pause,
      'click button[Sample item~].first (right)',
      pause,
      'click textbox[Bluesky handle]',
      'key ControlOrMeta+A',
      'type latimes.com textbox[Bluesky handle]',
      pause,
      'click searchbox[Search senders]',
      'key ControlOrMeta+A',
      'type news searchbox[Search senders]',
      pause,
      'select Chicago Tribune combobox[Outlet]',
      pause,
      'key Escape',
      pause,
      'wheel 200',
      pause,
      'back',
      pause,
      'wait 500',
    ]);
  });

  it('stops at a step that never happens, within the limit, and names it (spec 129)', async () => {
    vi.useFakeTimers();
    try {
      const { page, calls } = fakePage();
      page.keyboard.press = () => new Promise(() => {});
      const failed = expect(
        runScript(page, [{ wait: 1 }, { key: 'Enter' }, { scroll: 1 }]),
      ).rejects.toThrow('step 2 {"key":"Enter"}: not possible within 8 seconds');
      await vi.advanceTimersByTimeAsync(STEP_LIMIT_MS);
      await failed;
      expect(calls).toEqual(['wait 1']);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('names a step the page refuses, with the first line of the reason (spec 129)', async () => {
    const { page } = fakePage();
    page.goBack = async () => {
      throw new Error('no page to go back to\ncall log');
    };
    await expect(runScript(page, [{ back: true }])).rejects.toThrow(
      /^step 1 \{"back":true\}: no page to go back to$/,
    );
  });

  it('covers every state the coordinator asked to see, on routes the app serves', () => {
    const routes = Object.keys(RECORDING_SCRIPTS);
    expect(
      routes.every((r) =>
        ['/sources', '/settings', '/feed', '/saved', '/shared/', '/setup', '/admin/'].some((p) =>
          r.startsWith(p),
        ),
      ),
    ).toBe(true);
    // Spec 033: the in-app article view and its demo routes are gone.
    expect(routes.some((r) => r.includes('demo=article'))).toBe(false);
    expect(routes).toContain('/feed/letter/demo-letter-1?rec=letter-frame');
    expect(routes).toContain('/feed?rec=open-news');
    // Spec 057: the ⋯ menu and the public page.
    expect(routes).toContain('/feed/letter/demo-letter-2?rec=item-menu');
    expect(routes.some((r) => r.startsWith('/shared/') && r.endsWith('rec=public'))).toBe(true);
    // Spec 109: Find in a newsletter.
    expect(routes).toContain('/feed/letter/demo-letter-1?rec=find');
    // Spec 106: search Bluesky accounts by name, a profile, choosing one.
    expect(routes).toContain('/admin/outlets/new?rec=search-accounts');
    // Spec 084: followed outlets, Discover, an outlet's preview.
    expect(routes).toContain('/sources?demo=reader&rec=followed');
    expect(routes).toContain('/sources/discover?demo=discover&rec=discover');
    expect(routes).toContain('/sources/discover/demo-outlet-4?demo=discover&rec=preview');
    // Spec 088: the one-source feed's back button returns to where the source was opened.
    expect(routes).toContain('/sources?demo=reader&rec=back-to-sources');
    expect(routes).toContain('/sources/discover?demo=discover&rec=back-to-discover');
    // Spec 089: the quick fetch after Approve, and Undo stopping it.
    expect(routes).toContain('/sources/senders?rec=fetch-on-approve');
    // Spec 092: review newsletters on Sources, and the banner's way there.
    expect(routes).toContain('/sources?rec=review-newsletters');
    expect(routes).toContain('/feed?rec=review-banner');
    // Spec 095: adding a newsletter the model missed, from Sources through the Gmail search.
    expect(routes).toContain('/sources?rec=add-newsletter');
    // Spec 062: a new reader's setup, with the sample first pass.
    expect(routes).toContain('/setup?demo=onboarding&rec=new-reader');
    // Spec 078: the admin section.
    expect(routes).toContain('/admin/outlets/new?rec=add-outlet');
    expect(routes).toContain('/admin/users?rec=suspend');
    // Spec 124: an outlet's domains and the stories people share.
    expect(routes).toContain('/admin/outlets/demo-outlet-10?rec=domains');
    expect(routes).toContain('/admin/outlets/demo-outlet-2/shared?rec=people-needed');
    expect(routes).toContain('/admin/outlets/demo-outlet-5/shared?rec=remove-story');
    expect(routes).toContain('/sources/discover?demo=discover&rec=request');
    expect(routes).toContain('/sources/request?demo=reader&rec=errors');
    expect(routes).toContain('/admin/requests?rec=requests');
    expect(routes.some((r) => r.startsWith('/sources/add'))).toBe(false);
    expect(routes).toContain('/settings?demo=unsaved&rec=mode-not-saved');
    // Spec 087: E-reader page turns in the feed and a newsletter.
    expect(routes).toContain('/feed?demo=reader&rec=pages');
    expect(routes).toContain('/sources/senders?rec=previews');
    expect(routes).toContain('/sources/senders?rec=search');
    // Spec 122: the one Sources list, Follow on a topic, and Show hidden items. The clips of the
    // feed's removed Sources panel are gone with it.
    expect(routes).toContain('/sources?demo=reader&rec=sources-list');
    expect(routes).toContain('/feed?demo=1&topic=local-government&rec=topic-follow');
    expect(routes).toContain('/settings?rec=show-hidden');
    expect(routes.some((r) => /rec=(source-search|sources-outside|sources-toggle)/.test(r))).toBe(
      false,
    );
    // Spec 100: the bookmark, the Saved page, and stopping following keeping saved ones.
    expect(routes).toContain('/feed/letter/demo-letter-1?rec=save');
    expect(routes).toContain('/saved/all?rec=saved');
    // Spec 110: collections.
    expect(routes).toContain('/saved?rec=collections');
    expect(routes).toContain('/feed?rec=add-to-collection');
    expect(routes).toContain('/saved/c/demo-collection-1?rec=tidy-collection');
    expect(routes).toContain('/feed/letter/demo-letter-4?rec=stop-keeps-saved');
    // Spec 149: queuing from the feed, the Pile, Edit mode, and both on a phone held sideways.
    expect(routes).toContain('/feed?rec=reading-queue');
    expect(routes).toContain('/saved?demo=queue&rec=edit-queue');
    expect(routes).toContain('/feed?demo=queue&rec=sideways-queue');
    expect(scriptFor('/sources?demo=reader&rec=followed')).toBe(
      RECORDING_SCRIPTS['/sources?demo=reader&rec=followed'],
    );
    expect(routes).not.toContain('/sources?rec=outlets');
    expect(routes).not.toContain('/sources?rec=accounts');
    expect(scriptFor('/feed')).toBeUndefined();
  });
});

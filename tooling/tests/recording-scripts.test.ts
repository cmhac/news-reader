import { describe, expect, it } from 'vitest';
import {
  PAUSE_MS,
  RECORDING_SCRIPTS,
  runScript,
  scriptFor,
  type ScriptLocator,
  type ScriptPage,
} from '../src/recording-scripts.js';

/** A fake page that writes down every call, so a script's actions can be read back. */
function fakePage() {
  const calls: string[] = [];
  const locator = (path: string): ScriptLocator => ({
    first: () => locator(`${path}.first`),
    getByRole: (role, o) => locator(`${path} > ${role}[${o.name}${o.exact === false ? '~' : ''}]`),
    click: async () => void calls.push(`click ${path}`),
    pressSequentially: async (t) => void calls.push(`type ${t} ${path}`),
    selectOption: async (o) => void calls.push(`select ${o.label} ${path}`),
    scrollIntoViewIfNeeded: async () => undefined,
  });
  const page: ScriptPage = {
    getByRole: (role, o) => locator(`${role}[${o.name}${o.exact === false ? '~' : ''}]`),
    waitForTimeout: async (ms) => void calls.push(`wait ${ms}`),
    keyboard: { press: async (k) => void calls.push(`key ${k}`) },
    mouse: { wheel: async (_x, y) => void calls.push(`wheel ${y}`) },
  };
  return { page, calls };
}

describe('recording scripts (spec 024)', () => {
  it('runs every kind of step and pauses after each action', async () => {
    const { page, calls } = fakePage();
    await runScript(page, [
      { click: 'Pause', in: '@a.com' },
      { click: 'Dark True black', role: 'radio' },
      { click: 'Check', exact: false },
      { type: 'latimes.com', into: 'Bluesky handle' },
      { select: 'Chicago Tribune', in: 'Outlet' },
      { key: 'Escape' },
      { scroll: 200 },
      { wait: 500 },
    ]);
    const pause = `wait ${PAUSE_MS}`;
    expect(calls).toEqual([
      'click group[@a.com] > button[Pause].first',
      pause,
      'click radio[Dark True black].first',
      pause,
      'click button[Check~].first',
      pause,
      'click textbox[Bluesky handle]',
      'key ControlOrMeta+A',
      'type latimes.com textbox[Bluesky handle]',
      pause,
      'select Chicago Tribune combobox[Outlet]',
      pause,
      'key Escape',
      pause,
      'wheel 200',
      pause,
      'wait 500',
    ]);
  });

  it('covers every state the coordinator asked to see, on routes the app serves', () => {
    const routes = Object.keys(RECORDING_SCRIPTS);
    expect(
      routes.every(
        (r) => r.startsWith('/sources') || r.startsWith('/settings') || r.includes('demo=article'),
      ),
    ).toBe(true);
    expect(routes).toContain('/feed?demo=article&rec=open-article');
    expect(routes).toContain('/feed/article/demo-news-1?demo=article&rec=frame');
    expect(routes).toContain('/feed/article/demo-news-1?demo=article-offline&rec=failed');
    expect(routes).toContain('/sources?demo=reader&rec=hidden');
    expect(routes).toContain('/sources?demo=reader&rec=request');
    expect(routes).toContain('/sources/request?demo=reader&rec=errors');
    expect(routes).toContain('/sources?rec=requests');
    expect(routes.some((r) => r.startsWith('/sources/add'))).toBe(false);
    expect(routes).toContain('/settings?demo=unsaved&rec=mode-not-saved');
    expect(scriptFor('/sources?rec=accounts')).toBe(RECORDING_SCRIPTS['/sources?rec=accounts']);
    expect(scriptFor('/feed')).toBeUndefined();
  });
});

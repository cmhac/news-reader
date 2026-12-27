import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openAdmin } from '../../tests/admin';
import { where } from '../../tests/app';
import type { Run, RunAccount } from '../data/adminApi';
import { demoAdminApi } from '../data/demoAdmin';
import { setWide } from '../test-setup';
import { lastPassLine } from './admin/RunsTab';
import { resultLine, skippedText } from './admin/RunDetail';
import { routeOf } from './Admin';

const NOW = new Date('2026-12-15T15:00:00Z');
const run = (over: Partial<Run> = {}): Run => ({
  id: 'r',
  service: 'news',
  startedAt: '2026-12-15T14:50:00Z',
  finishedAt: '2026-12-15T14:50:38Z',
  status: 'success',
  itemsSeen: 10,
  itemsWritten: 2,
  errorSummary: null,
  failingAccounts: 0,
  ...over,
});

describe('routeOf', () => {
  it('reads the section and the open item from the address', () => {
    expect(routeOf('/admin')).toEqual({ section: 'outlets', errors: false, rest: [] });
    expect(routeOf('/admin/outlets/abc/edit')).toEqual({
      section: 'outlets',
      errors: false,
      rest: ['abc', 'edit'],
    });
    expect(routeOf('/admin/errors/e1')).toEqual({ section: 'runs', errors: true, rest: ['e1'] });
    expect(routeOf('/admin/users')).toEqual({ section: 'users', errors: false, rest: [] });
  });
});

describe('lastPassLine', () => {
  it('says how the latest pass went in one sentence', () => {
    expect(lastPassLine(run(), NOW)).toMatch(/^Last pass .*, took 38 s$/);
    expect(lastPassLine(run({ failingAccounts: 1 }), NOW)).toMatch(/ 1 account failed\.$/);
    expect(lastPassLine(run({ failingAccounts: 2 }), NOW)).toMatch(/ 2 accounts failed\.$/);
    expect(lastPassLine(run({ finishedAt: null, status: 'running' }), NOW)).toMatch(
      /^Running since /,
    );
  });
});

describe('resultLine', () => {
  const result = (over: Partial<RunAccount> = {}): RunAccount => ({
    id: 'x',
    handle: 'a.test',
    outlet: 'A',
    status: 'ok',
    startedAt: NOW.toISOString(),
    finishedAt: NOW.toISOString(),
    postsSeen: 1,
    created: 1,
    updated: 0,
    recorded: 0,
    skipped: {},
    latencyMs: null,
    error: null,
    ...over,
  });

  it('lists only the counts that happened', () => {
    expect(resultLine(result())).toBe('1 post seen · 1 new story');
    expect(
      resultLine(
        result({
          postsSeen: 40,
          created: 3,
          updated: 6,
          recorded: 4,
          skipped: { no_card: 2, reply: 0 },
          latencyMs: 812,
        }),
      ),
    ).toBe(
      '40 posts seen · 3 new stories · 6 updated · 4 posts recorded · 2 skipped (no card) · 0.8 s',
    );
    expect(skippedText({ not_news_link: 1 })).toEqual(['1 skipped (not news link)']);
  });
});

// The Runs tab groups passes by day, and the sample passes are dated up to 41 minutes before
// "now". These tests pin their own clock to midday so the passes always land on "Today", and
// they run again with the computer clock just after midnight UTC to prove that window passes
// (issue 200, spec 107).
const MIDDAY = '2026-12-15T15:00:00Z';
const pinClock = (iso: string) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
};

describe.each([
  { clock: 'its real time', at: null },
  { clock: '00:10 UTC', at: '2026-12-19T00:10:00Z' },
])('Admin: runs by day, computer clock at $clock', ({ at }) => {
  beforeEach(() => {
    if (at) {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(at));
    }
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the latest pass first, then passes by day', async () => {
    pinClock(MIDDAY);
    openAdmin('/admin/runs');
    expect(
      await screen.findByText(/^Last pass .*, took 1 min 0 s\. 1 account failed\.$/),
    ).toBeInTheDocument();
    const today = screen.getByRole('region', { name: 'Today' });
    const rows = within(today).getAllByRole('link');
    expect(rows[0]).toHaveTextContent('News · Bluesky');
    expect(rows[0]).toHaveTextContent('212 posts seen · 9 stories written');
    expect(rows[0]).toHaveTextContent('1 account failed');
    expect(within(today).getByRole('link', { name: /Newsletters · Gmail/ })).toHaveTextContent(
      '198 emails seen · 7 newsletters stored',
    );
    expect(within(today).getByRole('link', { name: /Didn’t finish/ })).toHaveTextContent(
      'Stopped after 10 min with no finish',
    );
    expect(screen.queryByText('205 posts seen', { exact: false })).toBeInTheDocument();
  });

  it('shows passes older than 7 days on request, then asks the server for more', async () => {
    pinClock(MIDDAY);
    openAdmin('/admin/runs');
    const more = await screen.findByRole('button', { name: 'Show older passes' });
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual([
      'Today',
    ]);
    fireEvent.click(more);
    expect(screen.getAllByRole('region')).toHaveLength(2);
    fireEvent.click(more);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Show older passes' })).toBeEnabled(),
    );
  });
});

describe('Admin: runs', () => {
  it('reports a failed load of older passes', async () => {
    const demo = demoAdminApi(new Date());
    openAdmin('/admin/runs', {
      api: {
        runs: (before) =>
          before ? Promise.reject(new Error('Could not reach the server.')) : demo.runs(),
      },
    });
    const more = await screen.findByRole('button', { name: 'Show older passes' });
    fireEvent.click(more);
    fireEvent.click(more);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
  });

  it('says when nothing ran for 7 days', async () => {
    const old = new Date(Date.now() - 10 * 86_400_000);
    openAdmin('/admin/runs', {
      api: {
        runs: async () => [run({ startedAt: old.toISOString(), finishedAt: old.toISOString() })],
      },
    });
    expect(await screen.findByRole('heading', { name: 'Nothing in 7 days' })).toBeInTheDocument();
    expect(screen.getByText(/^Last pass: /)).toBeInTheDocument();
  });

  it('says when nothing ever ran', async () => {
    openAdmin('/admin/runs', { api: { runs: async () => [] } });
    expect(await screen.findByRole('heading', { name: 'Nothing in 7 days' })).toBeInTheDocument();
    expect(screen.queryByText(/^Last pass/)).toBeNull();
  });

  it('says when a pass is running', async () => {
    const now = new Date().toISOString();
    openAdmin('/admin/runs', {
      api: { runs: async () => [run({ startedAt: now, finishedAt: null, status: 'running' })] },
    });
    expect(await screen.findByText(/^Running since /)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Running/ })).toBeInTheDocument();
  });

  it('offers Try again when passes do not load', async () => {
    let fail = true;
    const demo = demoAdminApi(new Date());
    openAdmin('/admin/runs', {
      api: { runs: () => (fail ? Promise.reject(new Error('x')) : demo.runs()) },
    });
    expect(await screen.findByText(/Couldn’t load runs/)).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('region', { name: 'Today' })).toBeInTheDocument();
  });

  it('opens a pass with each account’s result', async () => {
    openAdmin('/admin/runs');
    const today = await screen.findByRole('region', { name: 'Today' });
    fireEvent.click(within(today).getAllByRole('link')[0]!);
    expect(where()).toBe('/admin/runs/run-1');
    expect(await screen.findByText(/^Accounts · 10 · 2 failed$/)).toBeInTheDocument();
    const miami = screen.getByRole('group', { name: 'Miami Herald' });
    expect(miami).toHaveTextContent('⚠ Failed');
    expect(miami).toHaveTextContent('Bluesky answered 502 Bad Gateway');
    expect(screen.getByRole('group', { name: 'Tampa Bay Times' })).toHaveTextContent(
      '⚠ Handle moved',
    );
    expect(screen.getByRole('group', { name: 'Chicago Tribune' })).toHaveTextContent(
      /40 posts seen · 2 new stories · 6 updated · 3 posts recorded · 2 skipped \(no card\) · 0\.8 s/,
    );
    expect(screen.getByText(/News · Bluesky · .* to .* · finished/)).toBeInTheDocument();
    const order = screen.getAllByRole('group').map((g) => g.getAttribute('aria-label'));
    expect(order.slice(0, 2)).toEqual(['Miami Herald', 'Tampa Bay Times']);
  });

  it('shows a pass that did not finish, and one with no account results', async () => {
    openAdmin('/admin/runs/run-4');
    expect(await screen.findByText(/· did not finish$/)).toBeInTheDocument();
    expect(screen.getAllByText('Stopped after 10 min with no finish').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('link', { name: '‹ Runs' }));
    expect(where()).toBe('/admin/runs');
  });

  it('says a gmail pass recorded no account results', async () => {
    openAdmin('/admin/runs/run-3');
    expect(await screen.findByText('No accounts in this pass')).toBeInTheDocument();
  });

  it('draws a skeleton for the pass heading until the passes arrive (spec 130)', async () => {
    openAdmin('/admin/runs/run-1', {
      api: { runs: () => new Promise<never>(() => undefined) },
    });
    expect(await screen.findByRole('heading', { level: 2, name: 'Loading' })).toBeInTheDocument();
  });

  it('names a running pass, and a pass that is not in the list', async () => {
    const now = new Date().toISOString();
    openAdmin('/admin/runs/live', {
      api: {
        runs: async () => [
          run({ id: 'live', startedAt: now, finishedAt: null, status: 'running' }),
        ],
        runAccounts: async () => [],
      },
    });
    expect(await screen.findByText(/· running$/)).toBeInTheDocument();
  });

  it('retries a pass whose results did not load', async () => {
    let fail = true;
    openAdmin('/admin/runs/elsewhere', {
      api: { runAccounts: () => (fail ? Promise.reject(new Error('x')) : Promise.resolve([])) },
    });
    expect(await screen.findByRole('heading', { name: 'Pass' })).toBeInTheDocument();
    expect(await screen.findByText(/Couldn’t load this pass/)).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No accounts in this pass')).toBeInTheDocument();
  });
});

describe('Admin: errors', () => {
  it('lists grouped errors, most recently seen first, and opens one', async () => {
    openAdmin('/admin/runs');
    fireEvent.click(await screen.findByRole('button', { name: /^Errors/ }));
    expect(where()).toBe('/admin/errors');
    expect(await screen.findByRole('button', { name: 'Errors · 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const first = screen.getByRole('link', { name: /HTTPStatusError/ });
    expect(first).toHaveTextContent('New');
    expect(first).toHaveTextContent(/news · bluesky\/client\.py, fetch_author_feed/);
    expect(first).toHaveTextContent(/14 times · first/);
    fireEvent.click(first);
    expect(where()).toBe('/admin/errors/err-1');
    expect(await screen.findByRole('heading', { name: 'HTTPStatusError' })).toBeInTheDocument();
    expect(screen.getByText('14 times')).toBeInTheDocument();
    expect(screen.getByText('None yet')).toBeInTheDocument();
    expect(screen.getByText(/raise_for_status/)).toBeInTheDocument();
    // The Runs tab stays selected while an error is open.
    fireEvent.click(screen.getByRole('link', { name: '‹ Errors' }));
    expect(where()).toBe('/admin/errors');
    fireEvent.click(screen.getByRole('button', { name: 'Passes' }));
    expect(where()).toBe('/admin/runs');
  });

  it('links an error to the pull request fixing it', async () => {
    openAdmin('/admin/errors/err-2');
    expect(await screen.findByRole('link', { name: 'cmhac/news-reader/pull/1' })).toHaveAttribute(
      'href',
      'https://github.com/cmhac/news-reader/pull/1',
    );
    expect(screen.getByText('Fix open')).toBeInTheDocument();
  });

  it('says when an error is no longer recorded, and counts a single time', async () => {
    const demo = demoAdminApi(new Date());
    openAdmin('/admin/errors', {
      api: {
        errors: async () =>
          (await demo.errors()).map((e) => ({ ...e, occurrences: 1, triage: 'odd' })),
      },
    });
    expect(await screen.findAllByText(/^1 time · first/)).toHaveLength(2);
    expect(screen.getAllByText('odd')).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('link', { name: /ReadTimeout/ })[0]!);
    cleanup();
    openAdmin('/admin/errors/gone');
    expect(await screen.findByText('That error is no longer recorded')).toBeInTheDocument();
  });

  it('shows one occurrence on the detail page', async () => {
    const demo = demoAdminApi(new Date());
    openAdmin('/admin/errors/err-1', {
      api: { error: async (id) => ({ ...(await demo.error(id))!, occurrences: 1 }) },
    });
    expect(await screen.findByText('1 time')).toBeInTheDocument();
  });

  it('says when no errors are recorded, and retries a failed error list and detail', async () => {
    let fail = true;
    openAdmin('/admin/errors/err-1', {
      api: {
        errors: () => (fail ? Promise.reject(new Error('x')) : Promise.resolve([])),
        error: () => (fail ? Promise.reject(new Error('x')) : Promise.resolve(null)),
      },
    });
    expect(await screen.findByText(/Couldn’t load this error/)).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('That error is no longer recorded')).toBeInTheDocument();
  });

  it('retries the error list', async () => {
    let fail = true;
    openAdmin('/admin/errors', {
      api: { errors: () => (fail ? Promise.reject(new Error('x')) : Promise.resolve([])) },
    });
    expect(await screen.findByText(/Couldn’t load errors/)).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No errors recorded')).toBeInTheDocument();
  });
});

describe('Admin: runs on a desktop', () => {
  it('marks the open pass and the open error in the list', async () => {
    setWide(true);
    openAdmin('/admin/runs/run-1');
    const today = await screen.findByRole('region', { name: 'Today' });
    expect(within(today).getAllByRole('link')[0]).toHaveAttribute('aria-current', 'true');
    cleanup();
    openAdmin('/admin/errors/err-2');
    expect(await screen.findByRole('link', { name: /^ReadTimeout/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });
});

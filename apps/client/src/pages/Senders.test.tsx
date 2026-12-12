import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { NOW, reader, renderAt, where } from '../../tests/app';
import { demoNewsletterApi } from '../data/demoApi';
import { DEMO_SENDERS } from '../data/demoData';
import { FeedError } from '../data/feedApi';
import type { NewsletterApi } from '../data/sendersApi';
import { AFTER_SIGN_IN, AppStateProvider } from '../shell/AppContext';
import { AppShell } from '../shell/AppShell';
import { setWide } from '../test-setup';
import { OldSendersAddress, SENDERS_PATH, Senders } from './Senders';
import { Sources } from './Sources';

const CONNECTED = {
  email: 'reader@example.com',
  connectedAt: '2026-12-08T12:00:00Z',
  needsReconnectSince: null,
};

const routes = (
  <>
    <Route
      path="/sources/senders"
      element={
        <AppShell>
          <Senders />
        </AppShell>
      }
    />
    <Route
      path="/sources"
      element={
        <AppShell>
          <Sources />
        </AppShell>
      }
    />
    <Route path="/settings/senders" element={<OldSendersAddress />} />
  </>
);

const open = (
  path = '/sources/senders',
  senders: NewsletterApi = demoNewsletterApi(NOW),
  r = reader({ connection: CONNECTED }),
) => renderAt({ path, routes, senders, reader: r });

const list = () => screen.getByRole('tabpanel');
const message = () => document.querySelector('.nr-undo');

describe('Senders', () => {
  it('lists waiting senders newest first with first seen, and counts each group', async () => {
    // First seen is relative to the device clock; pin it to the demo data's time.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    onTestFinished(() => void vi.useRealTimers());
    open();
    expect(screen.getByRole('status', { name: 'Loading senders' })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Approved 2' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Rejected 1' })).toBeInTheDocument();
    const rows = within(list()).getAllByRole('listitem');
    expect(rows).toHaveLength(12);
    expect(rows[0]).toHaveTextContent('Platformer Weekend');
    expect(rows[0]).toHaveTextContent('casey@platformer-weekend.news');
    expect(rows[0]).toHaveTextContent('2 hours ago');
    expect(rows[6]).toHaveTextContent('updates@render.com');
    expect(screen.getByRole('link', { name: /Sources/ })).toHaveAttribute('href', '/sources');
    expect(await screen.findByRole('button', { name: 'Sources 12 senders waiting' })).toBeVisible();
  });

  it('approves and rejects with Undo, and the badge follows at once', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve Platformer Weekend' }));
    expect(message()).toHaveTextContent(/Platformer Weekend approved\. Its newsletters/);
    expect(screen.getByRole('tab', { name: 'Waiting 11' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sources 11 senders waiting' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reject PBS' }));
    expect(message()).toHaveTextContent('PBS rejected.');
    expect(screen.getByRole('tab', { name: 'Rejected 2' })).toBeInTheDocument();
  });

  it('asks before rejecting all waiting, then offers Undo; Cancel and Escape leave them', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Reject all waiting' }));
    let dialog = screen.getByRole('alertdialog', { name: 'Reject all 12 waiting senders?' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reject all waiting' }));
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reject all waiting' }));
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Enter' });
    dialog = screen.getByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject 12' }));
    expect(message()).toHaveTextContent('12 senders rejected');
    expect(await screen.findByText('No senders waiting.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
  });

  it('names one waiting sender in the dialog', async () => {
    const api = demoNewsletterApi(NOW);
    const one: NewsletterApi = {
      ...api,
      list: async () => (await api.list()).filter((s) => s.id === 'demo-waiting-1'),
    };
    open('/sources/senders', one);
    fireEvent.click(await screen.findByRole('button', { name: 'Reject all waiting' }));
    expect(screen.getByRole('alertdialog', { name: 'Reject all 1 waiting sender?' })).toBeVisible();
  });

  it('shows approved senders with stored counts and the image switch, and asks before deleting', async () => {
    const api = demoNewsletterApi(NOW);
    const counted: NewsletterApi = {
      ...api,
      storedCounts: async () => ({ [DEMO_SENDERS[0].id]: 1, [DEMO_SENDERS[1].id]: 7 }),
    };
    const save = vi.spyOn(counted, 'setAlwaysLoad');
    open('/sources/senders?group=approved', counted);
    expect(await screen.findByRole('tab', { name: 'Approved 2' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await within(list()).findByText('1 stored newsletter')).toBeInTheDocument();
    expect(within(list()).getByText('7 stored newsletters')).toBeInTheDocument();
    // Spec 055: the switch sits closed inside each approved sender's settings panel.
    expect(within(list()).queryByRole('switch')).toBeNull();
    expect(within(list()).queryByText('Always load images')).toBeNull();
    const caret = screen.getByRole('button', { name: `Settings for ${DEMO_SENDERS[0].name}` });
    expect(caret).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(caret);
    expect(caret).toHaveAttribute('aria-expanded', 'true');
    expect(within(list()).getAllByRole('switch')).toHaveLength(1);
    const toggle = within(list()).getByRole('switch', { name: 'Always load images' });
    fireEvent.click(toggle);
    expect(save).toHaveBeenCalledWith(DEMO_SENDERS[0].id, true);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(caret);
    expect(within(list()).queryByRole('switch')).toBeNull();
    fireEvent.click(caret);
    expect(within(list()).getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: `Reject ${DEMO_SENDERS[1].name}` }));
    const dialog = screen.getByRole('alertdialog', { name: `Reject ${DEMO_SENDERS[1].name}?` });
    expect(dialog).toHaveTextContent('Its 7 stored newsletters will be deleted');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and delete 7' }));
    expect(
      await screen.findByText(`${DEMO_SENDERS[1].name} rejected. 7 newsletters deleted.`),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `Reject ${DEMO_SENDERS[0].name}` }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Its 1 stored newsletter will be');
  });

  it('shows Counting, never a false zero, before the counts arrive', async () => {
    const api = demoNewsletterApi(NOW);
    open('/sources/senders?group=approved', { ...api, storedCounts: () => new Promise(() => {}) });
    const panel = await screen.findByRole('tabpanel');
    expect((await within(panel).findAllByText('Counting stored newsletters…')).length).toBe(2);
    expect(within(panel).queryByText('0 stored newsletters')).toBeNull();
    fireEvent.click(within(panel).getByRole('button', { name: `Reject ${DEMO_SENDERS[0].name}` }));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('Its stored newsletters will be deleted');
    expect(within(dialog).getByRole('button', { name: 'Reject and delete' })).toBeInTheDocument();
  });

  it('switches groups with the tabs, keeping the group in the address', async () => {
    open();
    fireEvent.click(await screen.findByRole('tab', { name: 'Rejected 1' }));
    expect(where()).toBe('/sources/senders?group=rejected');
    expect(within(list()).getByText('Example Shop Deals')).toBeInTheDocument();
    expect(screen.getByText(/brings back its newsletters from the last 30 days/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Approve Example Shop Deals' }));
    expect(message()).toHaveTextContent('Example Shop Deals approved.');
    expect(await screen.findByText('No rejected senders.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Waiting 12' }));
    expect(where()).toBe('/sources/senders');
  });

  it('says when a group is empty', async () => {
    const api = demoNewsletterApi(NOW);
    open('/sources/senders?group=approved', { ...api, list: async () => [] });
    expect(await screen.findByText('No approved senders.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Waiting 0' }));
    expect(screen.getByText('No senders waiting.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject all waiting' })).toBeNull();
  });

  it('says when the list did not load, offline or not, and tries again', async () => {
    const api = demoNewsletterApi(NOW);
    const list = vi
      .fn<NewsletterApi['list']>()
      .mockRejectedValueOnce(new FeedError('Failed to fetch', true))
      .mockRejectedValueOnce(new Error('boom'))
      .mockImplementation(() => api.list());
    open('/sources/senders', { ...api, list });
    expect(await screen.findByText('Senders did not load.')).toBeInTheDocument();
    expect(screen.getByText(/You are offline/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/The server did not answer/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
  });

  it('says when a change was not saved', async () => {
    const api = demoNewsletterApi(NOW);
    open('/sources/senders', { ...api, decide: () => Promise.reject(new Error('no')) });
    fireEvent.click(await screen.findByRole('button', { name: 'Approve PBS' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That change was not saved.');
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
  });

  it('explains how to connect when Gmail is not connected, and comes back here', async () => {
    const r = reader();
    open('/sources/senders', demoNewsletterApi(NOW), r);
    expect(screen.getByText('Newsletters come from your Gmail.')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Connect Gmail' }));
    expect(sessionStorage.getItem(AFTER_SIGN_IN)).toBe('/sources/senders');
    expect(r.connect).toHaveBeenCalled();
  });

  it('keeps the list when Google stopped the connection, with a way to reconnect', async () => {
    const r = reader({ connection: { ...CONNECTED, needsReconnectSince: '2026-12-10T10:00:00Z' } });
    open('/sources/senders', demoNewsletterApi(NOW), r);
    expect(screen.getByRole('alert')).toHaveTextContent('Google stopped the Gmail connection.');
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Connect Gmail' }));
    expect(r.connect).toHaveBeenCalled();
  });

  it('has no back link beside the desktop sidebar', async () => {
    setWide(true);
    open();
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Sources/ })).toBeNull();
  });

  it('sends the old Settings address to the new one, group kept', async () => {
    open('/settings/senders?group=approved');
    expect(await screen.findByRole('tab', { name: 'Approved 2' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(where()).toBe(`${SENDERS_PATH}?group=approved`);
  });

  it('goes back to Sources, where the senders row opens the screen again', async () => {
    open();
    fireEvent.click(await screen.findByRole('link', { name: /Sources/ }));
    fireEvent.click(await screen.findByRole('link', { name: 'Newsletter senders 12 waiting' }));
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    expect(where()).toBe(SENDERS_PATH);
  });

  it('shows nothing without a ready app', () => {
    render(
      <AppStateProvider value={{ kind: 'error', message: 'x' }}>
        <MemoryRouter>
          <Senders />
        </MemoryRouter>
      </AppStateProvider>,
    );
    expect(screen.queryByRole('heading')).toBeNull();
  });
});

const LABELS = ['Substack', 'beehiiv', 'Newsletter address', 'Says newsletter', 'Mailing list'];

describe('Senders: no detection badges (spec 035 US3)', () => {
  it('shows none of the detection labels in any group', async () => {
    open();
    await screen.findByRole('tab', { name: 'Waiting 12' });
    for (const label of LABELS) expect(screen.queryByText(label)).toBeNull();
    expect(document.querySelector('.nr-chip')).toBeNull();
  });
});

describe('Senders: recent email previews (spec 052)', () => {
  it('has no sender-wide "Open in" link in any group (spec 052)', async () => {
    open();
    await screen.findByRole('tab', { name: 'Waiting 12' });
    for (const tab of ['Waiting 12', 'Approved 2', 'Rejected 1']) {
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      expect(within(list()).queryAllByRole('button', { name: /^Open in/ })).toHaveLength(0);
      expect(within(list()).queryAllByRole('link', { name: /^Open in/ })).toHaveLength(0);
      expect(list()).not.toHaveTextContent(/Open in Gmail/);
    }
  });

  it('links each open preview to Gmail in the connected account, never approved or rejected rows (spec 054)', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Recent emails from PBS' }));
    const emails = await screen.findByRole('list', { name: 'Recent emails' });
    const links = within(emails).getAllByRole('link', { name: /^Open in Gmail: / });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.getAttribute('href')).toMatch(
        /^https:\/\/mail\.google\.com\/mail\/\?authuser=reader%40example\.com#all\/demo-/,
      );
    }
    for (const tab of ['Approved 2', 'Rejected 1']) {
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      expect(within(list()).queryAllByRole('link', { name: /Open in Gmail/ })).toEqual([]);
    }
  });

  it('says what the app keeps until you decide', async () => {
    open();
    expect(
      await screen.findByText(
        'Gmail mail that looks like a newsletter. Until you decide, the app keeps only the subject and first line of a sender’s 5 latest emails. Rejecting a sender deletes them.',
      ),
    ).toBeVisible();
    expect(screen.queryByText(/Nothing from a sender is stored/)).toBeNull();
  });

  it('gives each waiting sender a closed caret, and none to approved or rejected senders', async () => {
    open();
    await screen.findByRole('tab', { name: 'Waiting 12' });
    const carets = within(list()).getAllByRole('button', { name: /^Recent emails from / });
    expect(carets).toHaveLength(12);
    for (const caret of carets) expect(caret).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('tab', { name: 'Approved 2' }));
    expect(within(list()).queryAllByRole('button', { name: /^Recent emails from / })).toEqual([]);
    fireEvent.click(screen.getByRole('tab', { name: 'Rejected 1' }));
    expect(within(list()).queryAllByRole('button', { name: /^Recent emails from / })).toEqual([]);
  });

  it('opens a sender’s recent emails, and Approve, Reject and search still work with it open', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Recent emails from PBS' }));
    const emails = await screen.findByRole('list', { name: 'Recent emails' });
    expect(within(emails).getAllByRole('listitem')).toHaveLength(2);
    expect(
      screen.getByText('Review some examples of recent emails from this sender'),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Approve PBS' }));
    expect(await screen.findByRole('tab', { name: 'Waiting 11' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Recent emails' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Recent emails from Platformer Weekend' }));
    expect(await screen.findByRole('list', { name: 'Recent emails' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search senders' }), {
      target: { value: 'platformer' },
    });
    expect(screen.getByRole('list', { name: 'Recent emails' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reject Platformer Weekend' }));
    expect(await screen.findByRole('tab', { name: 'Waiting 0' })).toBeInTheDocument();
  });

  it('tells you Reject all deletes the previews it kept', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Reject all waiting' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'The app deletes the recent email previews it kept for them.',
    );
  });
});

const search = () => screen.getByRole('searchbox', { name: 'Search senders' });
const type = (text: string) => fireEvent.change(search(), { target: { value: text } });

describe('Senders: search (spec 035 US2)', () => {
  it('filters every group by name or address, counts matches and keeps the text in the address', async () => {
    open();
    await screen.findByRole('tab', { name: 'Waiting 12' });
    expect(search()).toHaveAttribute('placeholder', 'Search senders by name or address');
    type('  NEWS ');
    expect(where()).toBe('/sources/senders?q=++NEWS+');
    expect(screen.getByRole('tab', { name: 'Waiting 3' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Approved 1' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Rejected 0' })).toBeInTheDocument();
    expect(screen.getByText('3 matches for “NEWS”')).toBeInTheDocument();
    const rows = within(list()).getAllByRole('listitem');
    expect(rows.map((r) => r.querySelector('.nr-sender__name')?.textContent)).toEqual([
      'Platformer Weekend',
      'PBS',
      'Chicago Headline Club',
    ]);
    expect(rows[1]?.querySelector('strong')).toHaveTextContent('news');
    expect(screen.queryByRole('button', { name: 'Reject all waiting' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Approved 1' }));
    expect(where()).toBe('/sources/senders?group=approved&q=++NEWS+');
    expect(within(list()).getByText('Platformer')).toBeInTheDocument();
  });

  it('reads the search from the address, says one match, and clears it', async () => {
    open('/sources/senders?q=pbs');
    expect(await screen.findByText('1 match for “pbs”')).toBeInTheDocument();
    expect(search()).toHaveValue('pbs');
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(where()).toBe('/sources/senders');
    expect(search()).toHaveValue('');
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject all waiting' })).toBeInTheDocument();
  });

  it('points to the groups that match when this one does not', async () => {
    open('/sources/senders?q=shop');
    expect(await screen.findByText('No waiting sender matches “shop”.')).toBeInTheDocument();
    expect(screen.getByText('1 match in Rejected.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show Rejected' }));
    expect(where()).toBe('/sources/senders?group=rejected&q=shop');
    expect(list()).toHaveTextContent('Example Shop Deals');
    expect(within(list()).getByText('Shop').tagName).toBe('STRONG');
  });

  it('names every group with matches', async () => {
    open('/sources/senders?group=rejected&q=platformer');
    expect(await screen.findByText('No rejected sender matches “platformer”.')).toBeInTheDocument();
    expect(screen.getByText('1 match in Waiting, 1 match in Approved.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show Waiting' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show Approved' }));
    expect(where()).toBe('/sources/senders?group=approved&q=platformer');
  });

  it('says when nothing matches anywhere and offers to clear', async () => {
    open('/sources/senders?group=approved&q=zzz');
    expect(await screen.findByText('No sender matches “zzz”.')).toBeInTheDocument();
    fireEvent.click(within(list()).getByRole('button', { name: 'Clear search' }));
    expect(where()).toBe('/sources/senders?group=approved');
  });

  it('keeps decisions working on matching senders', async () => {
    open('/sources/senders?q=pbs');
    fireEvent.click(await screen.findByRole('button', { name: 'Approve PBS' }));
    expect(screen.getByRole('tab', { name: 'Approved 1' })).toBeInTheDocument();
    expect(screen.getByText('No waiting sender matches “pbs”.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('tab', { name: 'Waiting 1' })).toBeInTheDocument();
  });

  it('keeps the Always load images switch working on matching senders', async () => {
    const api = demoNewsletterApi(NOW);
    const save = vi.spyOn(api, 'setAlwaysLoad');
    open(`/sources/senders?group=approved&q=${encodeURIComponent(DEMO_SENDERS[0].name)}`, api);
    fireEvent.click(
      await screen.findByRole('button', { name: `Settings for ${DEMO_SENDERS[0].name}` }),
    );
    const toggle = screen.getByRole('switch', { name: 'Always load images' });
    fireEvent.click(toggle);
    expect(save).toHaveBeenCalledWith(DEMO_SENDERS[0].id, true);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
  });

  it('matches a sender without a name by its address, and an all-space search is no search', async () => {
    open('/sources/senders?q=RENDER.com');
    expect(await screen.findByText('1 match for “RENDER.com”')).toBeInTheDocument();
    type('   ');
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeNull();
  });

  it('is not shown before the list loads, on errors, or without Gmail', async () => {
    open('/sources/senders', demoNewsletterApi(NOW), reader({ connection: null }));
    expect(screen.queryByRole('searchbox')).toBeNull();
    const api = demoNewsletterApi(NOW);
    open('/sources/senders', { ...api, list: () => new Promise(() => {}) });
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});

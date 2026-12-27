import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route } from 'react-router-dom';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { NOW, reader, renderAt, where } from '../../tests/app';
import { demoNewsletterApi } from '../data/demoApi';
import { DEMO_SENDERS } from '../data/demoData';
import { FeedError } from '../data/feedApi';
import type { GmailSearchResult, GmailSenderMatch, NewsletterApi } from '../data/sendersApi';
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
    // Spec 092: one name everywhere.
    expect(screen.getByRole('heading', { level: 1, name: 'Review newsletters' })).toBeVisible();
    expect(screen.getByRole('tablist', { name: 'Sender groups' })).toBeInTheDocument();
    const rows = within(list()).getAllByRole('listitem');
    expect(rows).toHaveLength(12);
    expect(rows[0]).toHaveTextContent('Platformer Weekend');
    expect(rows[0]).toHaveTextContent('casey@platformer-weekend.news');
    expect(rows[0]).toHaveTextContent('2 hours ago');
    expect(rows[6]).toHaveTextContent('updates@render.com');
    expect(screen.getByRole('button', { name: 'Back to Sources' })).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Sources 12 newsletters to review' }),
    ).toBeVisible();
  });

  it('approves and rejects with Undo, and the badge follows at once', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve Platformer Weekend' }));
    expect(message()).toHaveTextContent(
      /Platformer Weekend approved\. Getting newsletters from the last 30 days/,
    );
    expect(screen.getByRole('tab', { name: 'Waiting 11' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sources 11 newsletters to review' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reject PBS' }));
    expect(message()).toHaveTextContent('PBS rejected');
    expect(screen.getByRole('tab', { name: 'Rejected 2' })).toBeInTheDocument();
  });

  it('closes the message and keeps the decision (spec 131)', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Reject PBS' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(message()).toBeNull();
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
    expect(await screen.findByText('No senders waiting')).toBeInTheDocument();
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

  it('shows approved senders with stored counts and no image switch, and asks before deleting', async () => {
    const api = demoNewsletterApi(NOW);
    const counted: NewsletterApi = {
      ...api,
      storedCounts: async () => ({ [DEMO_SENDERS[0].id]: 1, [DEMO_SENDERS[1].id]: 9 }),
      savedCounts: async () => ({ [DEMO_SENDERS[0].id]: 1, [DEMO_SENDERS[1].id]: 2 }),
    };
    open('/sources/senders?group=approved', counted);
    expect(await screen.findByRole('tab', { name: 'Approved 2' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await within(list()).findByText('1 newsletter')).toBeInTheDocument();
    expect(within(list()).getByText('9 newsletters')).toBeInTheDocument();
    // Spec 081: no image switch and no settings caret on an approved row.
    expect(within(list()).queryByRole('switch')).toBeNull();
    expect(within(list()).queryByText('Always load images')).toBeNull();
    expect(
      screen.queryByRole('button', { name: `Settings for ${DEMO_SENDERS[0].name}` }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `Reject ${DEMO_SENDERS[1].name}` }));
    const dialog = screen.getByRole('alertdialog', { name: `Reject ${DEMO_SENDERS[1].name}?` });
    expect(dialog).toHaveTextContent(
      'This deletes its 7 newsletters from News reader, except any you saved.',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject and delete 7' }));
    expect(
      await screen.findByText(`Rejected ${DEMO_SENDERS[1].name} and deleted 7 newsletters`),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `Reject ${DEMO_SENDERS[0].name}` }));
    const none = screen.getByRole('alertdialog');
    expect(none).toHaveTextContent('This deletes no newsletters, and any you saved stay.');
    expect(within(none).getByRole('button', { name: 'Reject' })).toBeInTheDocument();
  });

  it('shows Counting, never a false zero, before the counts arrive', async () => {
    const api = demoNewsletterApi(NOW);
    open('/sources/senders?group=approved', { ...api, storedCounts: () => new Promise(() => {}) });
    const panel = await screen.findByRole('tabpanel');
    expect((await within(panel).findAllByText('Counting newsletters…')).length).toBe(2);
    expect(within(panel).queryByText('0 newsletters')).toBeNull();
    fireEvent.click(within(panel).getByRole('button', { name: `Reject ${DEMO_SENDERS[0].name}` }));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent(
      'This deletes its newsletters from News reader, except any you saved.',
    );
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
    expect(await screen.findByText('No rejected senders')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Waiting 12' }));
    expect(where()).toBe('/sources/senders');
  });

  it('says when a group is empty', async () => {
    const api = demoNewsletterApi(NOW);
    open('/sources/senders?group=approved', { ...api, list: async () => [] });
    expect(await screen.findByText('No approved senders')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Waiting 0' }));
    expect(screen.getByText('No senders waiting')).toBeInTheDocument();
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
    expect(await screen.findByText('Couldn’t load senders')).toBeInTheDocument();
    expect(screen.getByText(/You’re offline/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByText(/You’re offline/)).toBeNull());
    expect(screen.getByText('Couldn’t load senders')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
  });

  it('says when a change was not saved', async () => {
    const api = demoNewsletterApi(NOW);
    open('/sources/senders', { ...api, decide: () => Promise.reject(new Error('no')) });
    fireEvent.click(await screen.findByRole('button', { name: 'Approve PBS' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
  });

  it('explains how to connect when Gmail is not connected, and comes back here', async () => {
    const r = reader();
    open('/sources/senders', demoNewsletterApi(NOW), r);
    expect(screen.getByText('Connect Gmail to add newsletters')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Connect Gmail' }));
    expect(sessionStorage.getItem(AFTER_SIGN_IN)).toBe('/sources/senders');
    expect(r.connect).toHaveBeenCalled();
  });

  it('keeps the list when Google stopped the connection, with a way to reconnect', async () => {
    const r = reader({ connection: { ...CONNECTED, needsReconnectSince: '2026-12-10T10:00:00Z' } });
    open('/sources/senders', demoNewsletterApi(NOW), r);
    expect(screen.getByRole('alert')).toHaveTextContent('Reconnect Gmail to get new newsletters');
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Connect Gmail' }));
    expect(r.connect).toHaveBeenCalled();
  });

  it('has the back arrow on a computer too (spec 122)', async () => {
    setWide(true);
    open();
    expect(await screen.findByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to Sources' })).toBeInTheDocument();
  });

  it('goes back past the tabs to the page it was opened from (spec 122)', async () => {
    renderAt({
      path: '/feed',
      routes: (
        <>
          <Route
            path="/feed"
            element={
              <Link to="/sources/senders" state={{ from: '/feed', steps: 1 }}>
                open review
              </Link>
            }
          />
          <Route path="/sources/senders" element={<Senders />} />
        </>
      ),
      reader: reader({ connection: CONNECTED }),
    });
    fireEvent.click(screen.getByRole('link', { name: 'open review' }));
    fireEvent.click(await screen.findByRole('tab', { name: /^Approved/ }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'a' } });
    fireEvent.click(screen.getByRole('button', { name: 'Back to Feed' }));
    expect(where()).toBe('/feed');
  });

  it('sends the old Settings address to the new one, group kept', async () => {
    open('/settings/senders?group=approved');
    expect(await screen.findByRole('tab', { name: 'Approved 2' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(where()).toBe(`${SENDERS_PATH}?group=approved`);
  });

  it('goes back to Sources, where the review row opens the screen again (spec 092)', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Back to Sources' }));
    fireEvent.click(await screen.findByRole('link', { name: /newsletters to review/ }));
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
        'Until you decide, News reader keeps only the subject and first line of a sender’s 5 latest emails. Rejecting deletes them.',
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

  it('opens a sender’s recent emails, and Approve and Reject still work with it open', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Recent emails from PBS' }));
    const emails = await screen.findByRole('list', { name: 'Recent emails' });
    expect(within(emails).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('list', { name: 'Recent emails' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Approve PBS' }));
    expect(await screen.findByRole('tab', { name: 'Waiting 11' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Recent emails' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Recent emails from Platformer Weekend' }));
    expect(await screen.findByRole('list', { name: 'Recent emails' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reject Platformer Weekend' }));
    expect(await screen.findByRole('tab', { name: 'Waiting 10' })).toBeInTheDocument();
  });

  it('tells you Reject all deletes the previews it kept', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Reject all waiting' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'This deletes the email previews kept for them.',
    );
  });
});

const search = () => screen.getByRole('searchbox', { name: 'Search senders and Gmail' });
const type = (text: string) => fireEvent.change(search(), { target: { value: text } });

const HEATMAP: GmailSenderMatch = {
  address: 'am@heatmap.news',
  display_name: 'Heatmap AM',
  newest_at: new Date().toISOString(),
  subjects: ['Morning climate news', 'A new grid record'],
};

/** The sample API with a Gmail search that answers at once. */
function withGmail(result: GmailSearchResult | (() => Promise<GmailSearchResult>)) {
  const api = demoNewsletterApi(NOW);
  const searchGmail = vi.fn(
    async (_term: string, known: (a: string, n: string | null) => boolean) => {
      const found = typeof result === 'function' ? await result() : result;
      return found.status === 'ok'
        ? { ...found, senders: found.senders.filter((m) => !known(m.address, m.display_name)) }
        : found;
    },
  );
  return { api: { ...api, searchGmail, fetchOnApprove: undefined }, searchGmail };
}

const section = (name: string) =>
  screen.getByRole('heading', { name }).closest('div')?.nextElementSibling as HTMLElement;

describe('Senders: search your senders and Gmail (spec 035 US2, spec 095)', () => {
  it('lists your matching senders from every group with their actions, tabs hidden', async () => {
    const { api } = withGmail({ status: 'ok', senders: [] });
    open('/sources/senders', api);
    await screen.findByRole('tab', { name: 'Waiting 12' });
    expect(search()).toHaveAttribute('placeholder', 'Search senders and Gmail');
    expect(
      screen.getByText('Search also checks the last 3 months of your Gmail'),
    ).toBeInTheDocument();
    type('  PLATFORMER ');
    expect(where()).toBe('/sources/senders?q=++PLATFORMER+');
    expect(screen.queryByRole('tablist')).toBeNull();
    const mine = section('Your senders');
    const names = within(mine)
      .getAllByRole('listitem')
      .map((r) => r.querySelector('.nr-sender__name')?.textContent);
    expect(names).toEqual(['Platformer Weekend', 'Platformer']);
    expect(within(mine).getByText('Waiting for review')).toBeInTheDocument();
    expect(within(mine).getAllByText('Following')).toHaveLength(1);
    expect(within(mine).getAllByRole('listitem')[0]?.querySelector('strong')).toHaveTextContent(
      'Platformer',
    );
    fireEvent.click(within(mine).getByRole('button', { name: 'Approve Platformer Weekend' }));
    expect(within(mine).getAllByText('Following')).toHaveLength(2);
  });

  it('offers Add again for a rejected sender', async () => {
    const { api } = withGmail({ status: 'ok', senders: [] });
    open('/sources/senders?q=shop', api);
    const again = await screen.findByRole('button', { name: 'Add again Example Shop Deals' });
    expect(screen.getByText('You rejected it')).toBeInTheDocument();
    fireEvent.click(again);
    expect(await screen.findByText('Following')).toBeInTheDocument();
  });

  it('finds senders new to you in Gmail, adds one with Undo, and announces the counts', async () => {
    const { api, searchGmail } = withGmail({ status: 'ok', senders: [HEATMAP] });
    open('/sources/senders?q=heat', api);
    const gmail = await screen.findByRole('list', { name: 'Recent subjects from Heatmap AM' });
    expect(
      within(gmail)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Morning climate news', 'A new grid record']);
    expect(screen.getByText('None of your senders match “heat”')).toBeInTheDocument();
    expect(screen.getByText('Newest email just now')).toBeInTheDocument();
    expect(screen.getByText('0 of your senders, 1 in your Gmail')).toBeInTheDocument();
    expect(searchGmail.mock.calls[0]?.[0]).toBe('heat');
    fireEvent.click(screen.getByRole('button', { name: 'Add Heatmap AM' }));
    expect(message()).toHaveTextContent(
      'Added Heatmap AM. Newsletters from the last 30 days are on the way.',
    );
    expect(await screen.findAllByText('Following')).toHaveLength(2);
    fireEvent.click(within(message() as HTMLElement).getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('button', { name: 'Add Heatmap AM' })).toBeInTheDocument();
  });

  it('waits for a pause in typing, and Search asks at once', async () => {
    const { api, searchGmail } = withGmail({ status: 'ok', senders: [] });
    open('/sources/senders', api);
    await screen.findByRole('tab', { name: 'Waiting 12' });
    type('h');
    expect(screen.getByText('Enter at least 2 letters to search Gmail')).toBeInTheDocument();
    type('zq');
    expect(screen.getByRole('status', { name: 'Searching your Gmail' })).toBeInTheDocument();
    fireEvent.submit(search().closest('form') as HTMLFormElement);
    expect(searchGmail).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(
        'No matches in the last 3 months of your Gmail. Try part of the address, like the word after the @.',
      ),
    ).toBeInTheDocument();
    type('pbs');
    expect(
      await screen.findByText(
        'No matches in the last 3 months of your Gmail. Try part of the address, like the word after the @.',
      ),
    ).toBeInTheDocument();
  });

  it('shows a nameless Gmail sender by address, with no subjects and an older date', async () => {
    const old = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const { api } = withGmail({
      status: 'ok',
      senders: [{ address: 'zq@letters.test', display_name: null, newest_at: old, subjects: [] }],
    });
    open('/sources/senders?q=zq', api);
    expect(await screen.findByRole('button', { name: 'Add zq@letters.test' })).toBeInTheDocument();
    expect(screen.getByText('Newest email 3 days ago')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: /Recent subjects/ })).toBeNull();
  });

  it('never searches Gmail for one letter, and a newer term replaces an older search', async () => {
    let release: (r: GmailSearchResult) => void = () => {};
    const first = new Promise<GmailSearchResult>((resolve) => {
      release = resolve;
    });
    const answers = [
      () => first,
      async (): Promise<GmailSearchResult> => ({ status: 'ok', senders: [HEATMAP] }),
    ];
    const { api, searchGmail } = withGmail(() =>
      (answers.shift() as () => Promise<GmailSearchResult>)(),
    );
    open('/sources/senders', api);
    await screen.findByRole('tab', { name: 'Waiting 12' });
    type('h');
    fireEvent.submit(search().closest('form') as HTMLFormElement);
    expect(searchGmail).not.toHaveBeenCalled();
    type('zq');
    fireEvent.submit(search().closest('form') as HTMLFormElement);
    type('heat');
    fireEvent.submit(search().closest('form') as HTMLFormElement);
    expect(await screen.findByRole('button', { name: 'Add Heatmap AM' })).toBeInTheDocument();
    release({ status: 'failed' });
    await Promise.resolve();
    expect(screen.queryByText(/Couldn’t search your Gmail/)).toBeNull();
    expect(searchGmail).toHaveBeenCalledTimes(2);
  });

  it('says when Gmail could not be searched, and tries again', async () => {
    let answer: GmailSearchResult = { status: 'failed' };
    const { api, searchGmail } = withGmail(async () => answer);
    open('/sources/senders?q=heat', api);
    expect(await screen.findByText('Couldn’t search your Gmail. Try again.')).toBeInTheDocument();
    answer = { status: 'ok', senders: [HEATMAP] };
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Add Heatmap AM' })).toBeInTheDocument();
    expect(searchGmail).toHaveBeenCalledTimes(2);
  });

  it('asks to connect Gmail again when Google refused', async () => {
    const { api } = withGmail({ status: 'reconnect' });
    const r = reader({ connection: CONNECTED });
    open('/sources/senders?q=heat', api, r);
    fireEvent.click(await screen.findByRole('button', { name: 'Connect Gmail' }));
    expect(r.connect).toHaveBeenCalled();
  });

  it('focuses the search when opened from Sources, and clears it', async () => {
    const { api } = withGmail({ status: 'ok', senders: [] });
    open('/sources/senders?find=1', api);
    await screen.findByRole('tab', { name: 'Waiting 12' });
    await waitFor(() => expect(search()).toHaveFocus());
    type('pbs');
    expect(where()).toBe('/sources/senders?q=pbs&find=1');
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(where()).toBe('/sources/senders?find=1');
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
  });

  it('searches only your senders without a Gmail search', async () => {
    open('/sources/senders?q=RENDER.com', { ...demoNewsletterApi(NOW), searchGmail: undefined });
    const box = await screen.findByRole('searchbox', { name: 'Search senders' });
    expect(box).toHaveAttribute('placeholder', 'Search by name or address');
    expect(document.querySelector('.nr-sender__address')).toHaveTextContent('updates@render.com');
    expect(screen.queryByRole('heading', { name: 'In your Gmail' })).toBeNull();
    expect(screen.queryByText(/Looking for a newsletter/)).toBeNull();
    fireEvent.change(box, { target: { value: '   ' } });
    expect(screen.getByRole('tab', { name: 'Waiting 12' })).toBeInTheDocument();
  });

  it('is not shown before the list loads, on errors, or without Gmail', async () => {
    open('/sources/senders', demoNewsletterApi(NOW), reader({ connection: null }));
    expect(screen.queryByRole('searchbox')).toBeNull();
    const api = demoNewsletterApi(NOW);
    open('/sources/senders', { ...api, list: () => new Promise(() => {}) });
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});

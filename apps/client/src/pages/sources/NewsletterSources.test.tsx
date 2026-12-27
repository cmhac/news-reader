import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { Route } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { NOW, reader, renderAt, where } from '../../../tests/app';
import { demoFeedApi, demoNewsletterApi } from '../../data/demoApi';
import { FeedError } from '../../data/feedApi';
import type { NewsletterApi, Sender } from '../../data/sendersApi';
import { WaitingContext } from '../../senders/useWaitingCount';
import { AFTER_SIGN_IN } from '../../shell/AppContext';
import { Sources } from '../Sources';

const connection = {
  email: 'reader@example.com',
  connectedAt: NOW.toISOString(),
  needsReconnectSince: null,
};

/** Sources with a live waiting count, as the app shell gives it. */
function Shell() {
  const [count, setCount] = useState(12);
  return (
    <WaitingContext.Provider value={{ count, set: setCount, known: true }}>
      <output data-testid="badge">{count}</output>
      <Sources />
    </WaitingContext.Provider>
  );
}

const routes = <Route path="/sources/*" element={<Shell />} />;

function open(
  over: {
    senders?: NewsletterApi;
    connected?: boolean;
    feed?: ReturnType<typeof demoFeedApi>;
  } = {},
) {
  const feed = over.feed ?? demoFeedApi(NOW);
  return renderAt({
    path: '/sources',
    routes,
    feed,
    senders: over.senders ?? demoNewsletterApi(NOW, feed),
    reader: reader({ connection: over.connected === false ? null : connection }),
  });
}

/** The page narrowed to newsletters, once the senders have loaded. */
const yours = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Newsletters' }));
  await waitFor(() =>
    expect(screen.queryByRole('status', { name: 'Loading newsletters' })).toBeNull(),
  );
  return document.querySelector('.nr-sources') as HTMLElement;
};
const reviewRow = () => screen.findByRole('link', { name: /to review/ });

/** A newsletter API with only the given senders. */
function only(list: Sender[], base: NewsletterApi = demoNewsletterApi(NOW)): NewsletterApi {
  return { ...base, list: async () => list, storedCounts: async () => ({}) };
}

const sender = (id: string, status: Sender['status'], name: string): Sender => ({
  id,
  address: `${id}@example.com`,
  display_name: name,
  detected_as: 'other',
  status,
  first_seen_at: NOW.toISOString(),
  decided_at: status === 'pending' ? null : NOW.toISOString(),
});

describe('The review row on Sources (spec 122, US3)', () => {
  it('counts the waiting senders and opens Review newsletters', async () => {
    open();
    const row = await screen.findByRole('link', { name: /12 newsletters to review/ });
    expect(screen.queryByRole('button', { name: /^Approve / })).toBeNull();
    fireEvent.click(row);
    expect(where()).toBe('/sources/senders');
  });

  it('says 1 newsletter in the singular form', async () => {
    open({ senders: only([sender('w1', 'pending', 'One')]) });
    expect(await screen.findByRole('link', { name: /1 newsletter to review/ })).toBeInTheDocument();
  });

  it('is left out when none wait', async () => {
    open({ senders: only([sender('a1', 'approved', 'Kept')]) });
    await yours();
    expect(screen.queryByRole('link', { name: /to review/ })).toBeNull();
  });

  it('shows loading, then an error with Try again when the senders do not load', async () => {
    const base = demoNewsletterApi(NOW);
    let fail: (error: Error) => void = () => undefined;
    const list = vi
      .fn<NewsletterApi['list']>()
      .mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)))
      .mockImplementation(base.list);
    open({ senders: { ...base, list } });
    expect(await screen.findByRole('status', { name: 'Loading newsletters' })).toBeInTheDocument();
    await act(async () => fail(new Error('x')));
    expect(await screen.findByText('Couldn’t load your newsletters')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await reviewRow()).toBeInTheDocument();
  });

  it('keeps plain newsletter rows when Gmail is not connected and nothing waits', async () => {
    function NoneWaiting() {
      return (
        <WaitingContext.Provider value={{ count: 0, set: () => undefined, known: true }}>
          <Sources />
        </WaitingContext.Provider>
      );
    }
    renderAt({
      path: '/sources',
      routes: <Route path="/sources/*" element={<NoneWaiting />} />,
    });
    fireEvent.click(await screen.findByRole('button', { name: /^Platformer\s*\d+ unread/ }));
    expect(screen.queryByRole('link', { name: /to review/ })).toBeNull();
    expect(where()).toMatch(/^\/feed\?sender=/);
  });
});

describe('Missing a newsletter? (spec 095)', () => {
  it('opens the search on Review newsletters, and is not offered without Gmail', async () => {
    open();
    const part = await yours();
    const row = within(part).getByRole('link', { name: /Missing a newsletter\?/ });
    expect(row).toHaveTextContent('Search your Gmail');
    fireEvent.click(row);
    expect(where()).toBe('/sources/senders?find=1');
  });

  it('is left out when Gmail is not connected', async () => {
    open({ connected: false });
    await yours();
    expect(screen.queryByRole('link', { name: /Missing a newsletter/ })).toBeNull();
  });
});

describe('Missing an outlet? (spec 134)', () => {
  const outletBox = () => screen.queryByRole('link', { name: /Missing an outlet\?/ });
  const show = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const newsletterBox = () => screen.queryByRole('link', { name: /Missing a newsletter\?/ });
  const rejected = () =>
    screen.queryByRole('link', { name: /Rejected senders|Review newsletters/ });

  it('replaces the newsletter rows with Outlets on', async () => {
    open();
    await yours();
    show('Outlets');
    expect(outletBox()).toHaveTextContent('Request a new outlet');
    expect(newsletterBox()).toBeNull();
    expect(rejected()).toBeNull();
    fireEvent.click(outletBox()!);
    expect(where()).toBe('/sources/request');
  });

  const reviewBanner = () => screen.queryByRole('link', { name: /to review/ });

  it('shows everything with All on, the newsletter box first', async () => {
    open();
    await yours();
    fireEvent.click(screen.getByRole('button', { name: /^All/ }));
    expect(reviewBanner()).not.toBeNull();
    expect(rejected()).not.toBeNull();
    expect(
      newsletterBox()!.compareDocumentPosition(outletBox()!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('keeps to newsletters with Newsletters on', async () => {
    open();
    await yours();
    show('Newsletters');
    expect(reviewBanner()).not.toBeNull();
    expect(newsletterBox()).not.toBeNull();
    expect(rejected()).not.toBeNull();
    expect(outletBox()).toBeNull();
  });

  it('keeps to outlets with Outlets on', async () => {
    open();
    await yours();
    show('Outlets');
    expect(reviewBanner()).toBeNull();
    expect(outletBox()).not.toBeNull();
    expect(newsletterBox()).toBeNull();
    expect(rejected()).toBeNull();
  });

  it('lists only unread newsletters with Unread on', async () => {
    open();
    await yours();
    show('Unread');
    for (const other of [reviewBanner(), newsletterBox(), rejected(), outletBox()])
      expect(other).toBeNull();
  });

  it('keeps each kind’s errors on its own filters', async () => {
    const senders = { ...demoNewsletterApi(NOW), list: () => Promise.reject(new Error('x')) };
    open({ senders });
    const failed = () => screen.queryByText('Couldn’t load your newsletters');
    await screen.findByText('Couldn’t load your newsletters');
    show('Outlets');
    expect(failed()).toBeNull();
    show('Unread');
    expect(failed()).not.toBeNull();
  });

  it('leaves the Gmail notice off the Outlets filter', async () => {
    const r = reader({ connection: { ...connection, needsReconnectSince: NOW.toISOString() } });
    renderAt({ path: '/sources', routes, reader: r });
    await screen.findByRole('alert');
    show('Outlets');
    expect(screen.queryByText('Reconnect Gmail to get new newsletters')).toBeNull();
    show('Newsletters');
    expect(screen.getByText('Reconnect Gmail to get new newsletters')).toBeInTheDocument();
  });

  it('shows without Gmail', async () => {
    open({ connected: false });
    await yours();
    show('Outlets');
    expect(outletBox()).not.toBeNull();
  });

  it('is offered with the searched name when a search finds nothing', async () => {
    open();
    await yours();
    const search = screen.getByRole('searchbox', { name: 'Search sources' });
    fireEvent.change(search, { target: { value: 'Platformer' } });
    expect(outletBox()).toBeNull();
    fireEvent.change(search, { target: { value: ' Houston & Co ' } });
    fireEvent.click(outletBox()!);
    expect(where()).toBe('/sources/request?name=Houston%20%26%20Co');
  });
});

describe('When things go wrong (spec 092)', () => {
  it('says so when offline', async () => {
    open({
      senders: { ...demoNewsletterApi(NOW), list: () => Promise.reject(new FeedError('x', true)) },
    });
    expect(await screen.findByText(/You’re offline/)).toBeInTheDocument();
  });
});

describe('Gmail needs reconnecting (spec 092 edge case)', () => {
  it('says so at the top, and Connect Gmail returns to Sources', async () => {
    const r = reader({ connection: { ...connection, needsReconnectSince: NOW.toISOString() } });
    renderAt({ path: '/sources', routes, reader: r });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Reconnect Gmail to get new newsletters');
    fireEvent.click(within(alert).getByRole('button', { name: 'Connect Gmail' }));
    expect(r.connect).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem(AFTER_SIGN_IN)).toBe('/sources');
  });
});

describe('Your newsletters (spec 092, US3)', () => {
  it('lists every approved sender A to Z, noting one with no newsletters', async () => {
    const base = demoNewsletterApi(NOW);
    const list = await base.list();
    const extra = sender('a-new', 'approved', 'Aardvark Weekly');
    open({
      senders: {
        ...base,
        list: async () => [...list, extra],
        storedCounts: async (ids) => ({
          ...Object.fromEntries(ids.map((id) => [id, 4])),
          'a-new': 0,
        }),
      },
    });
    const part = await yours();
    const first = part.querySelector('.nr-outlet__open') as HTMLElement;
    expect(first).toHaveAccessibleName(/^Aardvark Weekly\s*No newsletters yet/);
    expect(within(part).getByRole('button', { name: /^Platformer\s*\d+ unread/ })).toBeTruthy();
  });

  it('shows no count once a newsletter is all read', async () => {
    const feed = demoFeedApi(NOW);
    const own = { kind: 'sender', id: 'demo-sender-1' } as const;
    for (const e of [...(await feed.pinned(own)), ...(await feed.page(own)).entries]) {
      await feed.setRead(e.id, true);
    }
    renderAt({
      path: '/sources',
      routes,
      feed,
      senders: demoNewsletterApi(NOW, feed),
      reader: reader({ connection }),
    });
    const part = await yours();
    expect(within(part).getByRole('button', { name: /^Platformer$/ })).toBeTruthy();
  });

  it('says what shows up here when nothing is approved, with a Review newsletters row', async () => {
    open({ senders: only([]) });
    const part = await yours();
    expect(
      within(part).getByText('No newsletters yet. Approve a sender to add one.'),
    ).toBeInTheDocument();
    expect(within(part).getByRole('link', { name: 'Review newsletters' })).toHaveAttribute(
      'href',
      '/sources/senders',
    );
  });

  it('opens a newsletter’s feed with the way back to Sources', async () => {
    open();
    fireEvent.click(
      within(await yours()).getByRole('button', { name: /^Platformer\s*\d+ unread/ }),
    );
    expect(where()).toMatch(/^\/feed\?sender=/);
  });

  it('stops following after the spec 057 confirmation; Cancel changes nothing', async () => {
    const base = demoNewsletterApi(NOW);
    const decide = vi.fn(base.decide);
    open({ senders: { ...base, decide } });
    const part = await yours();
    const rejected = within(part).getByRole('link', { name: 'Rejected senders · 1' });
    expect(rejected).toHaveAttribute('href', '/sources/senders?group=rejected');
    // Mouse: the ⋯ menu (jsdom has no coarse pointer).
    fireEvent.click(within(part).getByRole('button', { name: 'More for Platformer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Stop following Platformer?' });
    expect(dialog).toHaveTextContent(
      'You can follow it again in Sources, under Review newsletters.',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(decide).not.toHaveBeenCalled();
    fireEvent.click(within(part).getByRole('button', { name: 'More for Platformer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Stop following' }),
    );
    expect(decide).toHaveBeenCalledWith([expect.any(String)], 'rejected');
    expect(within(part).queryByRole('button', { name: /^Platformer\s*\d/ })).toBeNull();
    expect(await screen.findByText(/^Rejected Platformer/)).toBeInTheDocument();
    expect(within(part).getByRole('link', { name: 'Rejected senders · 2' })).toBeTruthy();
  });

  it('says the saved newsletters stay when stopping following (spec 100)', async () => {
    open();
    const part = await yours();
    fireEvent.click(within(part).getByRole('button', { name: 'More for Platformer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Stop following Platformer?' });
    expect(
      await within(dialog).findByText('The 2 newsletters you saved stay in Collections'),
    ).toBeInTheDocument();
  });

  it('still asks when the saved count cannot be read (spec 100)', async () => {
    const feed = demoFeedApi(NOW);
    vi.spyOn(feed, 'savedCount').mockRejectedValue(new FeedError('x', true));
    open({ feed });
    const part = await yours();
    fireEvent.click(within(part).getByRole('button', { name: 'More for Platformer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Stop following Platformer?' });
    await act(async () => undefined);
    expect(within(dialog).queryByText(/Saved page/)).toBeNull();
  });
});

describe('Outlets on Sources with Gmail connected (spec 122)', () => {
  it('still stops following an outlet, with Undo', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'More for Miami Herald' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    expect(await screen.findByText('Stopped following Miami Herald')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('After stopping following a newsletter (spec 122)', () => {
  const stop = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'More for Platformer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Stop following' }),
    );
  };

  it('says what was deleted, with no Undo', async () => {
    open();
    await stop();
    expect(await screen.findByText(/^Rejected Platformer/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'More for Platformer' })).toBeNull();
  });

  it('alerts and keeps the row when it was not saved', async () => {
    open({ senders: { ...demoNewsletterApi(NOW), decide: () => Promise.reject(new Error('no')) } });
    await stop();
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(screen.getByRole('button', { name: 'More for Platformer' })).toBeInTheDocument();
  });
});

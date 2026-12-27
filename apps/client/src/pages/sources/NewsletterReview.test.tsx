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

const reviewPart = async () =>
  (await screen.findByRole('heading', { name: 'Review newsletters' })).closest(
    'section',
  ) as HTMLElement;
const yours = async () => {
  const heading = await screen.findByRole('heading', { name: 'Your newsletters' });
  await waitFor(() =>
    expect(screen.queryByRole('status', { name: 'Loading newsletters' })).toBeNull(),
  );
  return heading.closest('section') as HTMLElement;
};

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

describe('Review newsletters on Sources (spec 092, US1)', () => {
  it('opens with the waiting senders: heading, count, 3 newest and See all', async () => {
    open();
    const part = await reviewPart();
    expect(part).toHaveAttribute('id', 'review');
    expect(within(part).getByText('12 waiting')).toBeInTheDocument();
    const rows = within(part).getAllByRole('button', { name: /^Approve / });
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveAccessibleName('Approve Platformer Weekend');
    const all = within(part).getByRole('link', { name: /See all 12 waiting/ });
    expect(all).toHaveAttribute('href', '/sources/senders');
    // The review part comes before Your newsletters and the outlets.
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings.slice(0, 3)).toEqual([
      'Review newsletters',
      'Your newsletters',
      'News outlets',
    ]);
  });

  it('leaves out See all when 3 or fewer wait, and the whole part when none wait', async () => {
    open({
      senders: only([
        sender('w1', 'pending', 'One'),
        sender('w2', 'pending', 'Two'),
        sender('a1', 'approved', 'Kept'),
      ]),
    });
    const part = await reviewPart();
    expect(within(part).getByText('2 waiting')).toBeInTheDocument();
    expect(within(part).queryByRole('link', { name: /See all/ })).toBeNull();
    fireEvent.click(within(part).getByRole('button', { name: 'Approve One' }));
    fireEvent.click(within(part).getByRole('button', { name: 'Reject Two' }));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Review newsletters' })).toBeNull(),
    );
    expect(await yours()).toHaveAttribute('id', 'review');
  });

  it('says 1 waiting in the singular form', async () => {
    open({ senders: only([sender('w1', 'pending', 'One')]) });
    expect(within(await reviewPart()).getByText('1 waiting')).toBeInTheDocument();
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
    expect(await reviewPart()).toBeInTheDocument();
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
    expect(await screen.findByRole('heading', { name: 'Your newsletters' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Review newsletters' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Platformer\s*\d+ unread/ }));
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

describe('When things go wrong (spec 092)', () => {
  it('says so when offline', async () => {
    open({
      senders: { ...demoNewsletterApi(NOW), list: () => Promise.reject(new FeedError('x', true)) },
    });
    expect(await screen.findByText(/You’re offline/)).toBeInTheDocument();
  });

  it('puts a decision back and alerts when it was not saved', async () => {
    open({ senders: { ...demoNewsletterApi(NOW), decide: () => Promise.reject(new Error('no')) } });
    const part = await reviewPart();
    fireEvent.click(within(part).getByRole('button', { name: 'Reject PBS' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(within(part).getByRole('button', { name: 'Reject PBS' })).toBeTruthy();
  });
});

describe('Gmail needs reconnecting (spec 092 edge case)', () => {
  it('says so above the review, and Connect Gmail returns to Sources', async () => {
    const r = reader({ connection: { ...connection, needsReconnectSince: NOW.toISOString() } });
    renderAt({ path: '/sources', routes, reader: r });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Reconnect Gmail to get new newsletters');
    fireEvent.click(within(alert).getByRole('button', { name: 'Connect Gmail' }));
    expect(r.connect).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem(AFTER_SIGN_IN)).toBe('/sources#review');
  });
});

describe('Deciding inline (spec 092, US2)', () => {
  it('approves in one tap: the next sender moves up, counts drop, Undo puts it back', async () => {
    open();
    const part = await reviewPart();
    fireEvent.click(within(part).getByRole('button', { name: 'Approve Platformer Weekend' }));
    expect(within(part).queryByRole('button', { name: 'Approve Platformer Weekend' })).toBeNull();
    expect(within(part).getAllByRole('button', { name: /^Approve / })).toHaveLength(3);
    expect(
      within(part).getByRole('button', { name: 'Approve Chicago Headline Club' }),
    ).toBeTruthy();
    expect(within(part).getByText('11 waiting')).toBeInTheDocument();
    expect(screen.getByTestId('badge')).toHaveTextContent('11');
    // It joins Your newsletters at once (FR-008a).
    expect(within(await yours()).getByRole('button', { name: /^Platformer Weekend/ })).toBeTruthy();
    const status = (await screen.findByText(/^Platformer Weekend approved\./)).closest(
      '[role="status"]',
    ) as HTMLElement;
    fireEvent.click(within(status).getByRole('button', { name: 'Undo' }));
    expect(within(part).getByRole('button', { name: 'Approve Platformer Weekend' })).toBeTruthy();
    expect(screen.getByTestId('badge')).toHaveTextContent('12');
  });

  it('rejects in one tap with Undo', async () => {
    open();
    const part = await reviewPart();
    fireEvent.click(within(part).getByRole('button', { name: 'Reject PBS' }));
    expect(within(part).queryByRole('button', { name: 'Reject PBS' })).toBeNull();
    expect(screen.getByText('PBS rejected')).toBeInTheDocument();
    expect(within(await yours()).getByRole('link', { name: 'Rejected senders · 2' })).toBeTruthy();
  });

  it('opens a waiting sender’s recent emails under its caret', async () => {
    open();
    const part = await reviewPart();
    fireEvent.click(within(part).getAllByRole('button', { name: /recent emails/i })[0] as Element);
    expect(await within(part).findAllByText(/Sample subject/)).not.toHaveLength(0);
  });
});

describe('Your newsletters (spec 092, US3)', () => {
  it('lists every approved sender A to Z with unread or “No newsletters yet”', async () => {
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
    const names = within(part).getAllByRole('button', { name: /^(?!More for)/ });
    expect(names[0]).toHaveAccessibleName(/^Aardvark Weekly\s*No newsletters yet/);
    expect(within(part).getByRole('button', { name: /^Platformer\s*\d+ unread/ })).toBeTruthy();
  });

  it('says No unread once a newsletter is all read', async () => {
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
    expect(within(await yours()).getByText('No unread')).toBeInTheDocument();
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

describe('Getting to the review part (spec 092, FR-001b)', () => {
  it('scrolls #review into view and focuses its heading', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const feed = demoFeedApi(NOW);
    renderAt({
      path: '/sources#review',
      routes,
      feed,
      senders: demoNewsletterApi(NOW, feed),
      reader: reader({ connection }),
    });
    const heading = await screen.findByRole('heading', { name: 'Review newsletters' });
    await act(async () => undefined);
    expect(scroll).toHaveBeenCalled();
    expect(heading).toHaveFocus();
  });
});

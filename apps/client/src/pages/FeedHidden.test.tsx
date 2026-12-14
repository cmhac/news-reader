import { fireEvent, screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NOW, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import type { FeedApi } from '../data/feedApi';
import { FeedScreen } from './Feed';

const routes = <Route path="/feed/*" element={<FeedScreen />} />;

describe('hidden outlets in the feed', () => {
  it('leaves a hidden outlet out of the total and out of the source list (issue #55)', async () => {
    const shown = demoFeedApi(NOW);
    const all = (await shown.unreadCounts()).filter((c) => c.kind !== 'bluesky');
    const chicago = all.find((c) => c.name === 'Chicago Tribune')!;
    // Only newsletters are counted (spec 059); hiding an outlet does not change the number.
    const total = all.filter((c) => c.kind === 'newsletter').reduce((n, c) => n + c.unread, 0);
    renderAt({ path: '/feed', routes, feed: demoFeedApi(NOW, new Set(['demo-outlet-1'])) });
    await screen.findAllByRole('article');
    expect(screen.getByText(new RegExp(`^${total} unread newsletters`))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sources ▾' }));
    const list = screen.getByRole('listbox');
    expect(within(list).queryByRole('option', { name: /Chicago Tribune/ })).toBeNull();
    expect(within(list).queryByText(/hidden from your feed/)).toBeNull();
    // The other sources with items are still there.
    const others = all.filter((c) => c.key !== chicago.key && c.total > 0);
    expect(within(list).getAllByRole('option')).toHaveLength(others.length + 1);
    expect(within(list).getByRole('option', { name: /All sources/ })).toHaveTextContent(
      `${total} unread newsletters`,
    );
  });

  it('keeps a hidden outlet in the list only while the feed shows it, marked as hidden', async () => {
    renderAt({
      path: '/feed?source=demo-outlet-1',
      routes,
      feed: demoFeedApi(NOW, new Set(['demo-outlet-1'])),
    });
    await screen.findAllByRole('article');
    fireEvent.click(screen.getByRole('button', { name: 'Sources ▾' }));
    const option = within(screen.getByRole('listbox')).getByRole('option', {
      name: /Chicago Tribune/,
    });
    expect(option).toHaveAttribute('aria-selected', 'true');
    expect(option).toHaveTextContent('Outlet · hidden from your feed');
  });

  it('says so on a hidden outlet’s own feed, which still shows its items', async () => {
    renderAt({
      path: '/feed?source=demo-outlet-1',
      routes,
      feed: demoFeedApi(NOW, new Set(['demo-outlet-1'])),
    });
    expect(await screen.findAllByRole('article')).not.toHaveLength(0);
    expect(
      screen.getByText(/Chicago Tribune isn’t in your feed. Its items show only here/),
    ).toBeInTheDocument();
  });

  it('says the feed is empty and points to Sources when nothing is chosen (spec 062)', async () => {
    const feed = demoFeedApi(NOW);
    const empty: FeedApi = {
      ...feed,
      page: async () => ({ entries: [], hasMore: false }),
      pinned: async () => [],
      unreadCounts: async () =>
        (await feed.unreadCounts())
          .filter((c) => c.kind === 'outlet')
          .map((c) => ({ ...c, hidden: true })),
    };
    renderAt({ path: '/feed', routes, feed: empty });
    expect(await screen.findByText('Your feed is empty')).toBeInTheDocument();
    expect(
      screen.getByText('You haven’t chosen any news outlets or approved any newsletters yet.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Choose outlets in Sources' }));
    expect(where()).toBe('/sources');
  });

  it('offers to run setup again from the empty feed', async () => {
    const feed = demoFeedApi(NOW);
    const empty: FeedApi = {
      ...feed,
      page: async () => ({ entries: [], hasMore: false }),
      pinned: async () => [],
      unreadCounts: async () =>
        (await feed.unreadCounts()).map((c) => ({ ...c, hidden: c.kind === 'outlet' })),
    };
    renderAt({ path: '/feed', routes, feed: empty });
    expect(await screen.findByText('You haven’t chosen any news outlets yet.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Run setup again' }));
    expect(where()).toBe('/setup');
  });
});

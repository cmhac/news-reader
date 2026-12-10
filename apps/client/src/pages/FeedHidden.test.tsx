import { fireEvent, screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NOW, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import type { FeedApi } from '../data/feedApi';
import { FeedScreen } from './Feed';

const routes = <Route path="/feed/*" element={<FeedScreen />} />;

describe('hidden outlets in the feed', () => {
  it('leaves a hidden outlet out of the total and marks it in the source list', async () => {
    const shown = demoFeedApi(NOW);
    const all = (await shown.unreadCounts()).filter((c) => c.kind !== 'bluesky');
    const miami = all.find((c) => c.name === 'Chicago Tribune')!;
    const total = all.reduce((n, c) => n + c.unread, 0);
    renderAt({ path: '/feed', routes, feed: demoFeedApi(NOW, new Set(['demo-outlet-1'])) });
    await screen.findAllByRole('article');
    expect(screen.getByText(new RegExp(`^${total - miami.unread} unread`))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All sources ▾' }));
    const option = within(screen.getByRole('listbox')).getByRole('option', {
      name: /Chicago Tribune/,
    });
    expect(option).toHaveTextContent('Outlet · hidden from your feed');
    expect(
      within(screen.getByRole('listbox')).getByRole('option', { name: /All sources/ }),
    ).toHaveTextContent(`${total - miami.unread} unread`);
  });

  it('says so on a hidden outlet’s own feed, which still shows its items', async () => {
    renderAt({
      path: '/feed?source=demo-outlet-1',
      routes,
      feed: demoFeedApi(NOW, new Set(['demo-outlet-1'])),
    });
    expect(await screen.findAllByRole('article')).not.toHaveLength(0);
    expect(
      screen.getByText(/You hid Chicago Tribune from your feed. Its items show only here/),
    ).toBeInTheDocument();
  });

  it('points to Sources when every outlet is hidden and nothing else came in', async () => {
    const feed = demoFeedApi(NOW);
    const empty: FeedApi = {
      ...feed,
      page: async () => ({ entries: [], hasMore: false }),
      unreadCounts: async () =>
        (await feed.unreadCounts())
          .filter((c) => c.kind === 'outlet')
          .map((c) => ({ ...c, hidden: true })),
    };
    renderAt({ path: '/feed', routes, feed: empty });
    expect(await screen.findByText('All your outlets are hidden.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sources' }));
    expect(where()).toBe('/sources');
  });
});

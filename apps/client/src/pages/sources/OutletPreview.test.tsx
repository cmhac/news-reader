import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { NOW, renderAt, where } from '../../../tests/app';
import type { CatalogueApi } from '../../data/catalogueApi';
import { demoFeedApi } from '../../data/demoApi';
import { demoCatalogueApi } from '../../data/demoCatalogue';
import type { FeedApi } from '../../data/feedApi';
import { Sources } from '../Sources';

const routes = <Route path="/sources/*" element={<Sources />} />;
const opened = vi.fn();

vi.mock('../../native/openLink', () => ({
  openLink: (url: string) => {
    opened(url);
    return Promise.resolve(false);
  },
}));

function setup(
  id: string,
  hidden: Set<string>,
  over: { catalogue?: Partial<CatalogueApi>; feed?: Partial<FeedApi> } = {},
) {
  const feed = { ...demoFeedApi(NOW, hidden), ...over.feed };
  const catalogue = { ...demoCatalogueApi(NOW, hidden, false), ...over.catalogue };
  return renderAt({ path: `/sources/discover/${id}`, routes, feed, catalogue });
}

describe('Outlet preview (spec 084)', () => {
  it('shows the outlet and its recent stories, newest first, with a Follow bar', async () => {
    const hidden = new Set(['demo-outlet-4']);
    setup('demo-outlet-4', hidden);
    expect(await screen.findByRole('heading', { name: 'Tampa Bay Times' })).toBeInTheDocument();
    expect(screen.getByText('tampabay.com')).toBeInTheDocument();
    expect(
      screen.getByText('Recent stories. Follow to see them in your feed.'),
    ).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Recent stories from Tampa Bay Times' });
    expect(list.querySelectorAll('li').length).toBeGreaterThan(0);
    expect(list.querySelector('[aria-haspopup]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Follow Tampa Bay Times' }));
    expect(
      await screen.findByRole('button', {
        name: 'Following Tampa Bay Times. Tap to stop following',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(hidden.has('demo-outlet-4')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back to Discover' }));
    expect(where()).toBe('/sources/discover');
  });

  it('opens a story at the publisher and says when it cannot', async () => {
    setup('demo-outlet-4', new Set(['demo-outlet-4']));
    const list = await screen.findByRole('list', { name: 'Recent stories from Tampa Bay Times' });
    fireEvent.click(list.querySelector('li button') as HTMLElement);
    await waitFor(() => expect(opened).toHaveBeenCalled());
    expect(await screen.findByRole('alert')).toHaveTextContent('This link cannot be opened.');
  });

  it('shows Following for an outlet the reader already follows', async () => {
    setup('demo-outlet-2', new Set());
    expect(
      await screen.findByRole('button', {
        name: 'Following Los Angeles Times. Tap to stop following',
      }),
    ).toBeInTheDocument();
  });

  it('says when an outlet has no stories yet', async () => {
    const hidden = new Set<string>();
    const base = demoFeedApi(NOW, hidden);
    setup('demo-outlet-2', hidden, {
      feed: {
        page: (f, a, o) => base.page(f, a, o).then((p) => ({ ...p, entries: [] })),
        unreadCounts: () => Promise.reject(new Error('x')),
      },
    });
    expect(await screen.findByText('No recent stories yet')).toBeInTheDocument();
  });

  it('shows the error state for an unknown outlet or a failed load', async () => {
    setup('nope', new Set());
    expect(await screen.findByText('This outlet did not load.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Follow/ })).toBeNull();
  });

  it('shows the error state when loading fails', async () => {
    setup('demo-outlet-2', new Set(), {
      catalogue: { outlets: () => Promise.reject(new Error('x')) },
    });
    expect(await screen.findByText('This outlet did not load.')).toBeInTheDocument();
  });

  it('ignores a late answer after leaving', async () => {
    let finish: () => void = () => undefined;
    const base = demoCatalogueApi(NOW, new Set(), false);
    const view = setup('demo-outlet-2', new Set(), {
      catalogue: {
        outlets: () =>
          new Promise((resolve) => {
            finish = () => void base.outlets().then(resolve);
          }),
      },
    });
    view.unmount();
    finish();
    await new Promise((r) => setTimeout(r, 0));
  });
});

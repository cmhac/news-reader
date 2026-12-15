import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, renderAt, where } from '../../../tests/app';
import { CatalogueError, type CatalogueApi } from '../../data/catalogueApi';
import { demoFeedApi } from '../../data/demoApi';
import { demoCatalogueApi } from '../../data/demoCatalogue';
import type { FeedApi } from '../../data/feedApi';
import { Sources } from '../Sources';

const routes = <Route path="/sources/*" element={<Sources />} />;
const opened = vi.fn();

vi.mock('../../native/openLink', () => ({
  openLink: (url: string) => {
    opened(url);
    return Promise.resolve(!url.includes('broken'));
  },
}));

beforeEach(() => opened.mockClear());

function setup(
  hidden: Set<string>,
  over: { catalogue?: Partial<CatalogueApi>; feed?: Partial<FeedApi>; path?: string } = {},
) {
  const feed = { ...demoFeedApi(NOW, hidden), ...over.feed };
  const catalogue = { ...demoCatalogueApi(NOW, hidden, false), ...over.catalogue };
  return renderAt({ path: over.path ?? '/sources/discover', routes, feed, catalogue });
}

const cards = () =>
  screen
    .queryAllByRole('listitem')
    .filter((li) => li.classList.contains('nr-card'))
    .map((li) => li.querySelector('.nr-card__name')?.textContent);
const card = (name: string) =>
  screen.getByText(name, { selector: '.nr-card__name' }).closest('li') as HTMLElement;

describe('Discover outlets (spec 084)', () => {
  it('lists the outlets the reader does not follow A to Z, each with two headlines', async () => {
    setup(new Set(['demo-outlet-5', 'demo-outlet-1', 'demo-outlet-4']));
    expect(await screen.findByRole('heading', { name: 'Discover outlets' })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: '3 outlets you don’t follow · A to Z' }),
    ).toBeInTheDocument();
    expect(cards()).toEqual(['Chicago Tribune', 'Tampa Bay Times', 'The Washington Post']);
    const tribune = card('Chicago Tribune');
    expect(tribune).toHaveTextContent('chicagotribune.com');
    await waitFor(() =>
      expect(
        within(tribune)
          .getAllByRole('button', { name: /\S/ })
          .filter((b) => b.classList.contains('nr-card__story')),
      ).toHaveLength(2),
    );
    expect(within(tribune).getByRole('button', { name: 'Follow Chicago Tribune' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back to Sources' }));
    expect(where()).toBe('/sources');
  });

  it('follows at once and stops again from the same button', async () => {
    const hidden = new Set(['demo-outlet-4']);
    setup(hidden);
    fireEvent.click(await screen.findByRole('button', { name: 'Follow Tampa Bay Times' }));
    const on = await screen.findByRole('button', {
      name: 'Following Tampa Bay Times. Tap to stop following',
    });
    expect(on).toHaveAttribute('aria-pressed', 'true');
    expect(hidden.has('demo-outlet-4')).toBe(false);
    expect(screen.getByText('Tampa Bay Times is in your feed.')).toHaveAttribute('role', 'status');
    expect(cards()).toEqual(['Tampa Bay Times']);
    fireEvent.click(on);
    expect(await screen.findByRole('button', { name: 'Follow Tampa Bay Times' })).toBeEnabled();
    expect(hidden.has('demo-outlet-4')).toBe(true);
    expect(screen.getByText('Tampa Bay Times is out of your feed.')).toHaveAttribute(
      'role',
      'status',
    );
  });

  it('rolls the button back with an alert when following fails', async () => {
    setup(new Set(['demo-outlet-4']), {
      catalogue: { setChosen: () => Promise.reject(new CatalogueError('Not saved, sorry.')) },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Follow Tampa Bay Times' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not saved, sorry.');
    expect(screen.getByRole('button', { name: 'Follow Tampa Bay Times' })).toBeEnabled();
  });

  it('uses a plain message when the failure has none', async () => {
    setup(new Set(['demo-outlet-4']), {
      catalogue: { setChosen: () => Promise.reject(new Error('')) },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Follow Tampa Bay Times' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The change was not saved.');
  });

  it('narrows the cards by name or website and offers a request when nothing matches', async () => {
    setup(new Set(['demo-outlet-1', 'demo-outlet-4', 'demo-outlet-5']));
    const search = await screen.findByRole('searchbox', { name: 'Search outlets' });
    fireEvent.change(search, { target: { value: 'TAMP' } });
    expect(cards()).toEqual(['Tampa Bay Times']);
    expect(screen.getByRole('heading', { name: '1 match “TAMP”' })).toBeInTheDocument();
    expect(where()).toBe('/sources/discover?q=TAMP');
    fireEvent.change(search, { target: { value: ' Houston ' } });
    expect(cards()).toEqual([]);
    expect(screen.getByText('No outlet matches “Houston”.')).toBeInTheDocument();
    expect(screen.getByText('Can’t find “Houston”? Ask us to add it.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Request an outlet/ }));
    expect(where()).toBe('/sources/request?from=discover&name=Houston');
  });

  it('clears the search', async () => {
    setup(new Set(['demo-outlet-1', 'demo-outlet-4']), { path: '/sources/discover?q=tamp' });
    const search = await screen.findByRole('searchbox', { name: 'Search outlets' });
    expect(cards()).toEqual(['Tampa Bay Times']);
    fireEvent.change(search, { target: { value: '' } });
    expect(cards()).toEqual(['Chicago Tribune', 'Tampa Bay Times']);
    expect(where()).toBe('/sources/discover');
  });

  it('says so when the reader follows every outlet, and still offers a request', async () => {
    setup(new Set());
    expect(await screen.findByText('You follow every outlet we have.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Request an outlet/ }));
    expect(where()).toBe('/sources/request?from=discover');
  });

  it('opens a headline at the publisher and says when it cannot', async () => {
    const hidden = new Set(['demo-outlet-4']);
    const base = demoFeedApi(NOW, hidden);
    setup(hidden, {
      feed: {
        page: async (filter, after, options) => {
          const page = await base.page(filter, after, options);
          const [first, second] = page.entries;
          return {
            ...page,
            entries: [
              first!,
              { ...second!, item: { ...second!.item, url: 'https://broken.example/' } },
            ],
          };
        },
      },
    });
    const tampa = await waitFor(() => {
      const el = card('Tampa Bay Times');
      expect(el.querySelectorAll('.nr-card__story')).toHaveLength(2);
      return el;
    });
    const stories = tampa.querySelectorAll<HTMLButtonElement>('.nr-card__story');
    fireEvent.click(stories[0]!);
    await waitFor(() => expect(opened).toHaveBeenCalledOnce());
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(stories[1]!);
    expect(await screen.findByRole('alert')).toHaveTextContent('This link cannot be opened.');
  });

  it('shows a card note when an outlet has no stories or they fail to load', async () => {
    const hidden = new Set(['demo-outlet-1', 'demo-outlet-4']);
    const base = demoFeedApi(NOW, hidden);
    setup(hidden, {
      feed: {
        page: (filter, after, options) =>
          filter.kind === 'source' && filter.id === 'demo-outlet-1'
            ? Promise.reject(new Error('x'))
            : base.page(filter, after, options).then((p) => ({ ...p, entries: [] })),
        unreadCounts: () => Promise.reject(new Error('x')),
      },
    });
    await screen.findByRole('heading', { name: 'Discover outlets' });
    await waitFor(() =>
      expect(card('Chicago Tribune')).toHaveTextContent('Recent stories did not load.'),
    );
    expect(card('Tampa Bay Times')).toHaveTextContent('No recent stories yet');
  });

  it('opens the preview from See recent stories', async () => {
    setup(new Set(['demo-outlet-4']));
    fireEvent.click(await screen.findByRole('button', { name: /^See recent stories/ }));
    expect(where()).toBe('/sources/discover/demo-outlet-4');
  });

  it('leaves out outlets that are no longer collected', async () => {
    const hidden = new Set(['demo-outlet-1', 'demo-outlet-4']);
    const base = demoCatalogueApi(NOW, hidden, false);
    setup(hidden, {
      catalogue: {
        outlets: async () =>
          (await base.outlets()).map((o) =>
            o.id === 'demo-outlet-1' ? { ...o, active: false } : o,
          ),
      },
    });
    await screen.findByRole('heading', { name: '1 outlet you don’t follow · A to Z' });
    expect(cards()).toEqual(['Tampa Bay Times']);
  });

  it('says when the outlets do not load', async () => {
    setup(new Set(), { catalogue: { chosen: () => Promise.reject(new Error('x')) } });
    expect(await screen.findByText('Outlets did not load.')).toBeInTheDocument();
  });
});

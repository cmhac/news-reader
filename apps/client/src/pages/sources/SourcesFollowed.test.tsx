import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOW, renderAt, where } from '../../../tests/app';
import { CatalogueError, type CatalogueApi } from '../../data/catalogueApi';
import { demoFeedApi } from '../../data/demoApi';
import { demoCatalogueApi } from '../../data/demoCatalogue';
import { setCoarse } from '../../test-setup';
import { Sources, UNDO_MS } from '../Sources';

const routes = <Route path="/sources/*" element={<Sources />} />;

function setup(hidden: Set<string>, over: Partial<CatalogueApi> = {}) {
  const catalogue = { ...demoCatalogueApi(NOW, hidden, false), ...over };
  return renderAt({ path: '/sources', routes, feed: demoFeedApi(NOW, hidden), catalogue });
}

/** The page narrowed to outlets, once they have loaded. */
const section = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Outlets' }));
  return document.querySelector('.nr-sources') as HTMLElement;
};
const names = (el: HTMLElement) =>
  Array.from(el.querySelectorAll('.nr-outlet__name')).map((n) => n.textContent);

afterEach(() => vi.useRealTimers());

describe('Outlets that fail to load (spec 134)', () => {
  it('says so on All and Outlets only', async () => {
    setup(new Set(), { outlets: () => Promise.reject(new CatalogueError('x')) });
    const failed = () => screen.queryByText('Couldn’t load your sources');
    await screen.findByText('Couldn’t load your sources');
    for (const [filter, shown] of [
      ['Outlets', true],
      ['Newsletters', false],
      ['Unread', false],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: filter }));
      expect(failed() !== null).toBe(shown);
    }
  });
});

describe('Sources lists only followed outlets (spec 084)', () => {
  it('lists the followed outlets A to Z with an Add button', async () => {
    setup(new Set(['demo-outlet-1', 'demo-outlet-3']));
    const list = await section();
    expect(names(list)).toEqual(['Los Angeles Times', 'Tampa Bay Times', 'The Washington Post']);

    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Request an outlet/ })).toBeNull();
    fireEvent.click(within(list).getByRole('button', { name: 'Add new sources' }));
    expect(where()).toBe('/sources/discover');
  });

  it('shows the empty state when the reader follows none', async () => {
    setup(
      new Set([
        'demo-outlet-1',
        'demo-outlet-2',
        'demo-outlet-3',
        'demo-outlet-4',
        'demo-outlet-5',
      ]),
    );
    const list = await section();
    expect(list).toHaveTextContent('You don’t follow any outlets yet');
    expect(names(list)).toEqual([]);
    const empty = list.querySelector('.nr-outlets-empty') as HTMLElement;
    fireEvent.click(within(empty).getByRole('button', { name: 'Add new sources' }));
    expect(where()).toBe('/sources/discover');
  });

  it('keeps an inactive followed outlet with a "No new stories" note', async () => {
    const base = demoCatalogueApi(NOW, new Set(), false);
    setup(new Set(), {
      outlets: async () =>
        (await base.outlets()).map((o) => (o.id === 'demo-outlet-3' ? { ...o, active: false } : o)),
    });
    const row = (await screen.findByRole('button', { name: /^Miami Herald/ })) as HTMLElement;
    expect(row).toHaveTextContent('No new stories');
  });

  it('closes the Stopped following popup and stays stopped (spec 131)', async () => {
    const hidden = new Set<string>();
    setup(hidden);
    const list = await section();
    fireEvent.click(within(list).getByRole('button', { name: 'More for Miami Herald' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    const bar = (await screen.findByText('Stopped following Miami Herald')).closest('.nr-undo')!;
    fireEvent.click(within(bar as HTMLElement).getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Stopped following Miami Herald')).toBeNull();
    expect(hidden.has('demo-outlet-3')).toBe(true);
  });

  it('stops following from the ⋯ menu, with Undo', async () => {
    const hidden = new Set<string>();
    setup(hidden);
    const list = await section();
    fireEvent.click(within(list).getByRole('button', { name: 'More for Miami Herald' }));
    const menu = screen.getByRole('menu', { name: 'More for Miami Herald' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((m) => m.textContent),
    ).toEqual(['Open its stories', 'Stop following']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Stop following' }));
    await waitFor(() => expect(names(list)).not.toContain('Miami Herald'));
    expect(hidden.has('demo-outlet-3')).toBe(true);
    const undo = screen.getByText('Stopped following Miami Herald').closest('.nr-undo')!;
    fireEvent.click(within(undo as HTMLElement).getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(names(list)).toContain('Miami Herald'));
    expect(hidden.has('demo-outlet-3')).toBe(false);
    expect(await screen.findByText('Following Miami Herald')).toBeInTheDocument();
  });

  it('opens an outlet from the ⋯ menu', async () => {
    setup(new Set());
    fireEvent.click(await screen.findByRole('button', { name: 'More for Los Angeles Times' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open its stories' }));
    expect(where()).toBe('/feed?source=demo-outlet-2');
  });

  it('hides the Undo bar after 6 seconds', async () => {
    setup(new Set());
    fireEvent.click(await screen.findByRole('button', { name: 'More for Miami Herald' }));
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    expect(screen.getByText('Stopped following Miami Herald')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(UNDO_MS);
    });
    expect(screen.queryByText('Stopped following Miami Herald')).toBeNull();
  });

  it('puts the row back with an alert when stopping fails', async () => {
    setup(new Set(), {
      setChosen: () => Promise.reject(new CatalogueError('Couldn’t save. Try again.')),
    });
    const list = await section();
    fireEvent.click(within(list).getByRole('button', { name: 'More for Miami Herald' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(names(list)).toContain('Miami Herald');
    expect(screen.queryByText('Stopped following Miami Herald')).toBeNull();
  });

  it('takes the row out again when Undo fails', async () => {
    let fail = false;
    const hidden = new Set<string>();
    const base = demoCatalogueApi(NOW, hidden, false);
    setup(hidden, {
      setChosen: (id, on) => (fail ? Promise.reject(new Error('')) : base.setChosen(id, on)),
    });
    const list = await section();
    fireEvent.click(within(list).getByRole('button', { name: 'More for Miami Herald' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    await waitFor(() => expect(names(list)).not.toContain('Miami Herald'));
    fail = true;
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(names(list)).not.toContain('Miami Herald');
  });

  it('uses the swipe button on touch screens', async () => {
    setCoarse(true);
    const hidden = new Set<string>();
    setup(hidden);
    const list = await section();
    expect(within(list).queryByRole('button', { name: /^More for/ })).toBeNull();
    fireEvent.click(within(list).getByRole('button', { name: 'Stop following Miami Herald' }));
    await waitFor(() => expect(names(list)).not.toContain('Miami Herald'));
    expect(hidden.has('demo-outlet-3')).toBe(true);
  });
});

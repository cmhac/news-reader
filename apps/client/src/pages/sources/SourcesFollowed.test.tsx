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

const section = async () =>
  (await screen.findByRole('heading', { name: 'News outlets' })).closest('section') as HTMLElement;
const names = (el: HTMLElement) =>
  Array.from(el.querySelectorAll('.nr-outlet__name')).map((n) => n.textContent);

afterEach(() => vi.useRealTimers());

describe('Sources lists only followed outlets (spec 084)', () => {
  it('lists the followed outlets A to Z with a count and Add new sources', async () => {
    setup(new Set(['demo-outlet-1', 'demo-outlet-3']));
    const list = await section();
    expect(names(list)).toEqual(['Los Angeles Times', 'Tampa Bay Times', 'The Washington Post']);
    expect(within(list).getByText('3 outlets')).toBeInTheDocument();
    expect(screen.getByText('Open an outlet to see only its stories.')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Request an outlet/ })).toBeNull();
    fireEvent.click(within(list).getByRole('button', { name: 'Add new sources' }));
    expect(where()).toBe('/sources/discover');
  });

  it('says "1 outlet" for one', async () => {
    setup(new Set(['demo-outlet-1', 'demo-outlet-2', 'demo-outlet-3', 'demo-outlet-4']));
    expect(within(await section()).getByText('1 outlet')).toBeInTheDocument();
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
    expect(list).toHaveTextContent('You don’t follow any news outlets yet.');
    expect(names(list)).toEqual([]);
    fireEvent.click(within(list).getByRole('button', { name: 'Add new sources' }));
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
    const undo = screen.getByText('Miami Herald is out of your feed.').closest('.nr-undo')!;
    fireEvent.click(within(undo as HTMLElement).getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(names(list)).toContain('Miami Herald'));
    expect(hidden.has('demo-outlet-3')).toBe(false);
    expect(await screen.findByText('Miami Herald is in your feed.')).toBeInTheDocument();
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
    expect(screen.getByText('Miami Herald is out of your feed.')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(UNDO_MS);
    });
    expect(screen.queryByText('Miami Herald is out of your feed.')).toBeNull();
  });

  it('puts the row back with an alert when stopping fails', async () => {
    setup(new Set(), {
      setChosen: () => Promise.reject(new CatalogueError('The change was not saved. Try again.')),
    });
    const list = await section();
    fireEvent.click(within(list).getByRole('button', { name: 'More for Miami Herald' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The change was not saved.');
    expect(names(list)).toContain('Miami Herald');
    expect(screen.queryByText('Miami Herald is out of your feed.')).toBeNull();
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
    expect(await screen.findByRole('alert')).toHaveTextContent('The change was not saved.');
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

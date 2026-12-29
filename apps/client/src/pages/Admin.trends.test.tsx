import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openAdmin } from '../../tests/admin';
import { where } from '../../tests/app';

const trending = true;
const site = (name: string) => screen.findByRole('group', { name: `Found in trends: ${name}` });

describe('Admin: trending stories (spec 141)', () => {
  it('says on Outlets and Runs since when they have failed, with the error', async () => {
    openAdmin('/admin', { trending });
    expect(await screen.findByText(/^Trending stories stopped working /)).toBeInTheDocument();
    expect(screen.getByText(/Bluesky answered 502/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Runs' }));
    fireEvent.click(await screen.findByRole('link', { name: 'See the error' }));
    expect(where()).toBe('/admin/errors/err-1');
  });

  it('has no link when no error was recorded, and no notice while they work', async () => {
    const outage = { since: new Date().toISOString(), error: 'Late', errorId: null };
    const view = openAdmin('/admin', {
      api: { trendOutage: async () => ({ ...outage, alertedAt: null }) },
    });
    expect(await screen.findByText('Late')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'See the error' })).toBeNull();
    view.unmount();
    openAdmin('/admin');
    await screen.findByRole('region', { name: /^All outlets/ });
    expect(screen.queryByText(/^Trending stories stopped/)).toBeNull();
  });

  it('shows the outlets and runs when nobody can say whether they work', async () => {
    const api = { trendOutage: () => Promise.reject(new Error('down')) };
    openAdmin('/admin', { api });
    await screen.findByRole('region', { name: /^All outlets/ });
    fireEvent.click(screen.getByRole('link', { name: 'Runs' }));
    expect(await screen.findByRole('region', { name: 'Today' })).toBeInTheDocument();
  });

  it('says which outlets joined by themselves', async () => {
    openAdmin('/admin/outlets/demo-outlet-8', { trending });
    expect(await screen.findByText('Automatically, from a trend')).toBeInTheDocument();
  });

  it('lists the sites that wait, with what was confirmed', async () => {
    openAdmin('/admin/requests', { trending });
    expect(await site('The Baltimore Banner')).toHaveTextContent(
      'Verified by Bluesky, but not listed as news on Wikidata',
    );
    expect(await site('The Guam Daily Post')).toHaveTextContent(
      'Listed as news on Wikidata, but not verified by Bluesky',
    );
    expect(await site('High Country News')).toHaveTextContent(
      'May be the same as High Country News',
    );
  });

  it('opens Add outlet with the account already looked up', async () => {
    openAdmin('/admin/requests', { trending });
    const row = await site('The Baltimore Banner');
    fireEvent.click(within(row).getByRole('button', { name: 'Add outlet' }));
    expect(where()).toBe('/admin/outlets/new?find=thebaltimorebanner.com');
    expect(await screen.findByRole('group', { name: 'Bluesky account' })).toHaveTextContent(
      '@thebaltimorebanner.com',
    );
  });

  it('searches by name when there is no account', async () => {
    openAdmin('/admin/requests', { trending });
    const row = await site('The Guam Daily Post');
    fireEvent.click(within(row).getByRole('button', { name: 'Add outlet' }));
    expect(await screen.findByLabelText('Find the outlet on Bluesky')).toHaveValue(
      'The Guam Daily Post',
    );
  });

  it('dismisses a site, and says so when it is already gone', async () => {
    const { adminApi } = openAdmin('/admin/requests', { trending });
    const dismiss = async (name: string) =>
      fireEvent.click(within(await site(name)).getByRole('button', { name: 'Dismiss' }));
    await dismiss('The Guam Daily Post');
    expect(await screen.findByText('The Guam Daily Post dismissed')).toBeInTheDocument();
    await screen.findByRole('region', { name: 'Found in trends · 2' });
    await adminApi.dismissFoundSite('found-1');
    await adminApi.dismissFoundSite('found-3');
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Dismiss' })[0]).toBeEnabled(),
    );
    await dismiss('The Baltimore Banner');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That site is no longer in the list',
    );
  });

  it('can load the sites again', async () => {
    let tries = 0;
    const foundSites = async () => {
      tries += 1;
      if (tries === 1) throw new Error('down');
      return [];
    };
    openAdmin('/admin/requests', { api: { foundSites } });
    expect(await screen.findByText('Couldn’t load sites found in trends')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByText(/sites found in trends/)).toBeNull());
  });
});

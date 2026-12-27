import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NOW, renderAt, where } from '../../../tests/app';
import { CatalogueError, type CatalogueApi } from '../../data/catalogueApi';
import { demoFeedApi } from '../../data/demoApi';
import { demoCatalogueApi } from '../../data/demoCatalogue';
import { Sources } from '../Sources';

const routes = <Route path="/sources/*" element={<Sources />} />;

function setup(
  over: {
    path?: string;
    admin?: boolean;
    catalogue?: Partial<CatalogueApi>;
  } = {},
) {
  const hidden = new Set<string>();
  const feed = demoFeedApi(NOW, hidden);
  const catalogue = { ...demoCatalogueApi(NOW, hidden), ...over.catalogue };
  return renderAt({
    path: over.path ?? '/sources',
    routes,
    feed,
    catalogue,
    admin: over.admin ?? true,
  });
}

const outlet = async (name: string) =>
  (await screen.findByRole('button', { name: new RegExp(`^${name}`) })).closest(
    '.nr-outlet',
  ) as HTMLElement;

describe('Sources for readers', () => {
  it('shows followed outlets with no account controls and no requests section', async () => {
    setup({ admin: false });
    expect(await outlet('Miami Herald')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add account/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Accounts for/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: /^Requests/ })).toBeNull();
    expect(screen.queryByText('Needs a look')).toBeNull();
  });

  it('has no way to add an outlet or account, for anyone', async () => {
    setup({ path: '/sources/add' });
    await outlet('Miami Herald');
    expect(screen.queryByRole('region', { name: 'Add account' })).toBeNull();
    expect(screen.queryByRole('button', { name: /add account/i })).toBeNull();
  });
});

describe('Sources for the administrator', () => {
  it('shows plain outlet rows with no account controls (spec 071)', async () => {
    setup();
    expect(await outlet('Miami Herald')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Accounts for/ })).toBeNull();
    for (const text of ['Pause', 'Resume', 'Remove', 'Check handle', 'Paused', 'Needs a look']) {
      expect(screen.queryByText(text)).toBeNull();
      expect(screen.queryByRole('button', { name: text })).toBeNull();
    }
    expect(screen.queryByText(/@miamiherald\.com/)).toBeNull();
  });

  it('does not load the account list at all', async () => {
    let called = false;
    setup({
      catalogue: {
        ...({
          accounts: () => {
            called = true;
            return Promise.resolve([]);
          },
        } as object),
      },
    });
    await outlet('Miami Herald');
    expect(called).toBe(false);
  });

  it('still lets the administrator stop following an outlet and open its feed', async () => {
    setup();
    fireEvent.click(await screen.findByRole('button', { name: 'More for Miami Herald' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    expect(await screen.findByText('Stopped following Miami Herald')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Los Angeles Times/ }));
    expect(where()).toBe('/feed?source=demo-outlet-2');
  });
});

describe('Requesting an outlet', () => {
  const fill = (name: string, website: string, note = '') => {
    fireEvent.change(screen.getByRole('textbox', { name: 'Outlet name' }), {
      target: { value: name },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Website' }), {
      target: { value: website },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Note (optional)' }), {
      target: { value: note },
    });
  };
  const send = () => fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
  const reader = (catalogue: Partial<CatalogueApi> = {}) =>
    setup({
      admin: false,
      path: '/sources/request',
      catalogue: { ...demoCatalogueApi(NOW, new Set(), false), ...catalogue },
    });

  it('opens from the end of Discover and sends a request', async () => {
    const hidden = new Set(['demo-outlet-4']);
    renderAt({
      path: '/sources/discover',
      routes,
      feed: demoFeedApi(NOW, hidden),
      catalogue: demoCatalogueApi(NOW, hidden, false),
    });
    fireEvent.click(await screen.findByRole('button', { name: /^Request an outlet/ }));
    expect(where()).toBe('/sources/request?from=discover');
    await screen.findByRole('region', { name: 'Request an outlet' });
    expect(screen.getByRole('textbox', { name: 'Outlet name' })).toHaveFocus();
    const mine = await screen.findByRole('region', { name: 'Your requests' });
    expect(within(mine).getByText('Added')).toBeInTheDocument();
    expect(within(mine).getByText('Not added')).toBeInTheDocument();
    fill('Houston Chronicle', 'https://www.houstonchronicle.com/', 'For Texas politics');
    send();
    expect(
      await screen.findByText('Request sent. We’ll look at adding Houston Chronicle.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Outlet name' })).toHaveValue('');
    const row = (await within(mine).findByText('Houston Chronicle')).closest('li') as HTMLElement;
    expect(row).toHaveTextContent('houstonchronicle.com · sent today');
    expect(row).toHaveTextContent('Waiting');
    // The arrow at the top and the button under the sent request both go back.
    const backs = screen.getAllByRole('button', { name: 'Back to Discover' });
    expect(backs).toHaveLength(2);
    fireEvent.click(backs[0] as HTMLElement);
    expect(where()).toBe('/sources/discover');
  });

  it('starts with the name searched on Discover', async () => {
    setup({ admin: false, path: '/sources/request?from=discover&name=Houston' });
    expect(await screen.findByRole('textbox', { name: 'Outlet name' })).toHaveValue('Houston');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(where()).toBe('/sources/discover');
  });

  it('checks the form before sending', async () => {
    reader();
    await screen.findByRole('region', { name: 'Request an outlet' });
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the outlet’s name');
    fill('Houston Chronicle', 'not a site');
    fireEvent.submit(screen.getByRole('textbox', { name: 'Website' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter a website, such as houstonchronicle.com',
    );
  });

  it('names a listed outlet and offers to open it', async () => {
    reader();
    await screen.findByRole('region', { name: 'Request an outlet' });
    fill('LA Times', 'latimes.com');
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Los Angeles Times is already in the list',
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Open Los Angeles Times' }));
    expect(where()).toBe('/feed?source=demo-outlet-2');
  });

  it('keeps what was typed when the request fails', async () => {
    reader({
      requestOutlet: () => Promise.reject(new CatalogueError('The request was not sent.')),
      outlets: () => Promise.reject(new Error('down')),
    });
    await screen.findByRole('region', { name: 'Request an outlet' });
    fill('Houston Chronicle', 'houstonchronicle.com');
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent('The request was not sent.');
    expect(screen.getByRole('textbox', { name: 'Outlet name' })).toHaveValue('Houston Chronicle');
    expect(screen.queryByRole('button', { name: /^Open / })).toBeNull();
  });

  it('shows no list when the reader has no requests or it does not load', async () => {
    reader({ myRequests: () => Promise.reject(new Error('down')) });
    await screen.findByRole('region', { name: 'Request an outlet' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send request' })).toBeEnabled());
    expect(screen.queryByRole('region', { name: 'Your requests' })).toBeNull();
  });

  it('closes with Cancel or Escape', async () => {
    reader();
    fireEvent.keyDown(await screen.findByRole('region', { name: 'Request an outlet' }), {
      key: 'Tab',
    });
    expect(where()).toBe('/sources/request');
    fireEvent.keyDown(screen.getByRole('region', { name: 'Request an outlet' }), { key: 'Escape' });
    expect(where()).toBe('/sources');
  });
});

describe('Requests moved to the admin section (spec 078)', () => {
  it('shows no waiting requests on Sources, even to an administrator', async () => {
    let asked = false;
    setup({
      catalogue: {
        adminRequests: () => {
          asked = true;
          return Promise.resolve([]);
        },
      },
    });
    expect(await outlet('Miami Herald')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /waiting/ })).toBeNull();
    expect(asked).toBe(false);
  });
});

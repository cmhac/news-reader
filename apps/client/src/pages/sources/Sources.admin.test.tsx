import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NOW, renderAt, where } from '../../../tests/app';
import { DirectoryError, type Directory } from '../../data/bluesky';
import { CatalogueError, type CatalogueApi } from '../../data/catalogueApi';
import { demoFeedApi } from '../../data/demoApi';
import { demoCatalogueApi, demoDirectory } from '../../data/demoCatalogue';
import { Sources } from '../Sources';

const routes = <Route path="/sources/*" element={<Sources />} />;

function setup(
  over: {
    path?: string;
    admin?: boolean;
    catalogue?: Partial<CatalogueApi>;
    directory?: Partial<Directory>;
  } = {},
) {
  const hidden = new Set<string>();
  const feed = demoFeedApi(NOW, hidden);
  const catalogue = { ...demoCatalogueApi(NOW, hidden), ...over.catalogue };
  const directory = { ...demoDirectory(), ...over.directory };
  return renderAt({
    path: over.path ?? '/sources',
    routes,
    feed,
    catalogue,
    directory,
    admin: over.admin ?? true,
  });
}

const outlet = async (name: string) =>
  (await screen.findByRole('button', { name: new RegExp(`^${name}`) })).closest(
    '.nr-outlet',
  ) as HTMLElement;

const expand = async (name: string) => {
  fireEvent.click(await screen.findByRole('button', { name: `Accounts for ${name}` }));
  return outlet(name);
};

describe('Sources for readers', () => {
  it('shows each outlet with an "in my feed" checkbox and no account controls', async () => {
    setup({ admin: false });
    expect(
      await screen.findByRole('checkbox', { name: 'Miami Herald in your feed' }),
    ).toBeChecked();
    expect(screen.getByText('5 of 5 in your feed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add account/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Accounts for/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: /^Requests/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Request an outlet/ })).toBeInTheDocument();
    expect(screen.queryByText('Needs a look')).toBeNull();
  });

  it('has no way to add an outlet or account, for anyone', async () => {
    setup({ path: '/sources/add' });
    await screen.findByRole('heading', { name: 'Outlets' });
    expect(screen.queryByRole('region', { name: 'Add account' })).toBeNull();
    expect(screen.queryByRole('button', { name: /add account/i })).toBeNull();
  });

  it('takes an outlet out of the feed and puts it back (spec 062)', async () => {
    setup({ admin: false });
    const toggle = await screen.findByRole('checkbox', { name: 'Miami Herald in your feed' });
    fireEvent.click(toggle);
    expect(await screen.findByText('Miami Herald is out of your feed.')).toBeInTheDocument();
    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(within(await outlet('Miami Herald')).getByText('Not in your feed')).toBeVisible();
    expect(screen.getByText('4 of 5 in your feed')).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(await screen.findByText('Miami Herald is in your feed.')).toBeInTheDocument();
  });

  it('keeps the server state when choosing fails', async () => {
    setup({
      admin: false,
      catalogue: {
        setChosen: () => Promise.reject(new CatalogueError('The change was not saved. Try again.')),
      },
    });
    const toggle = await screen.findByRole('checkbox', { name: 'Miami Herald in your feed' });
    fireEvent.click(toggle);
    expect(await screen.findByRole('alert')).toHaveTextContent('The change was not saved.');
    expect(toggle).toBeChecked();
  });
});

describe('Sources for the administrator', () => {
  it('flags outlets that need a look or are paused, and shows each account', async () => {
    setup();
    expect(within(await outlet('Miami Herald')).getByText('Needs a look')).toBeInTheDocument();
    expect(within(await outlet('The Washington Post')).getByText('Paused')).toBeInTheDocument();
    const miami = await expand('Miami Herald');
    expect(screen.getByRole('button', { name: 'Accounts for Miami Herald' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(within(miami).getByText('@miamiherald.com')).toBeInTheDocument();
    expect(within(miami).getByText('Proof: handle on the outlet’s domain')).toBeInTheDocument();
    expect(within(miami).getByText(/4 reads in a row failed since/)).toBeInTheDocument();
    const la = await expand('Los Angeles Times');
    expect(within(la).getByText(/No accounts/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Accounts for Los Angeles Times' }));
    expect(screen.queryByText(/No accounts/)).toBeNull();
  });

  it('shows outlets without accounts when the account list does not load', async () => {
    setup({ catalogue: { accounts: () => Promise.reject(new Error('x')) } });
    const miami = await expand('Miami Herald');
    expect(within(miami).getByText(/No accounts/)).toBeInTheDocument();
  });

  it('pauses and resumes an account', async () => {
    setup();
    const miami = await expand('Miami Herald');
    fireEvent.click(within(miami).getByRole('button', { name: 'Pause' }));
    expect(within(miami).getByRole('button', { name: 'Pausing…' })).toBeDisabled();
    expect(await screen.findByText('@miamiherald.com is paused.')).toBeInTheDocument();
    fireEvent.click(await within(miami).findByRole('button', { name: 'Resume' }));
    expect(await screen.findByText('@miamiherald.com is read again.')).toBeInTheDocument();
  });

  it('says when a change is refused and shows what the server holds', async () => {
    setup({
      catalogue: {
        setActive: () =>
          Promise.reject(new CatalogueError('Only an administrator can change sources.')),
      },
    });
    const miami = await expand('Miami Herald');
    fireEvent.click(within(miami).getByRole('button', { name: 'Pause' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only an administrator can change sources.',
    );
    expect(within(miami).getByText('Active')).toBeInTheDocument();
  });

  it('removes an account after a confirmation that says its items stay', async () => {
    setup();
    const miami = await expand('Miami Herald');
    fireEvent.click(within(miami).getByRole('button', { name: 'Remove' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Remove this account?' });
    expect(dialog).toHaveTextContent(/@miamiherald.com will no longer be read. The 194 items/);
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(within(miami).getByRole('button', { name: 'Remove' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove account' }));
    expect(
      await screen.findByText('@miamiherald.com was removed. Its items stay.'),
    ).toBeInTheDocument();
    expect(within(await outlet('Miami Herald')).getByText(/No accounts/)).toBeInTheDocument();
  });

  it('cancels a removal from the backdrop, and reports a failed one', async () => {
    setup({ catalogue: { remove: () => Promise.reject(new Error('')) } });
    const miami = await expand('Miami Herald');
    fireEvent.click(within(miami).getByRole('button', { name: 'Remove' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' })[0]!);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(within(miami).getByRole('button', { name: 'Remove' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The change was not saved.');
  });

  it('checks a changed handle and stores the new one', async () => {
    setup();
    const tampa = await expand('Tampa Bay Times');
    expect(within(tampa).getByText(/Handle changed: it no longer points/)).toBeInTheDocument();
    fireEvent.click(within(tampa).getByRole('button', { name: 'Check handle' }));
    expect(
      await screen.findByText('The account now uses @tampabay.com. Stored, and reading resumes.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(within(tampa).getByText('@tampabay.com')).toBeInTheDocument());
    expect(within(tampa).queryByText(/Handle changed/)).toBeNull();
  });

  it('changes nothing when the handle check finds no answer or Bluesky is down', async () => {
    setup({ directory: { handleOf: async () => null } });
    const tampa = await expand('Tampa Bay Times');
    fireEvent.click(within(tampa).getByRole('button', { name: 'Check handle' }));
    expect(
      await screen.findByText(/Remove it, or add the right account with the command-line tool\./),
    ).toBeInTheDocument();
  });

  it('says Bluesky could not be reached during a handle check', async () => {
    setup({ directory: { resolve: () => Promise.reject(new DirectoryError('unreachable')) } });
    const tampa = await expand('Tampa Bay Times');
    fireEvent.click(within(tampa).getByRole('button', { name: 'Check handle' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Bluesky could not be reached.');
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

  it('opens from the end of the outlet list and sends a request', async () => {
    setup({ admin: false });
    fireEvent.click(await screen.findByRole('button', { name: /^Request an outlet/ }));
    expect(where()).toBe('/sources/request');
    await screen.findByRole('region', { name: 'Request an outlet' });
    expect(screen.getByRole('textbox', { name: 'Outlet name' })).toHaveFocus();
    const mine = await screen.findByRole('region', { name: 'Your requests' });
    expect(within(mine).getByText('Added')).toBeInTheDocument();
    expect(within(mine).getByText('Not added')).toBeInTheDocument();
    fill('Houston Chronicle', 'https://www.houstonchronicle.com/', 'For Texas politics');
    send();
    expect(
      await screen.findByText('Thanks. We’ll look at adding Houston Chronicle.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Outlet name' })).toHaveValue('');
    const row = (await within(mine).findByText('Houston Chronicle')).closest('li') as HTMLElement;
    expect(row).toHaveTextContent('houstonchronicle.com · sent today');
    expect(row).toHaveTextContent('Waiting');
    fireEvent.click(screen.getByRole('button', { name: 'Back to Sources' }));
    expect(where()).toBe('/sources');
  });

  it('checks the form before sending', async () => {
    reader();
    await screen.findByRole('region', { name: 'Request an outlet' });
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent('Type the outlet’s name.');
    fill('Houston Chronicle', 'not a site');
    fireEvent.submit(screen.getByRole('textbox', { name: 'Website' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Type the outlet’s website, such as houstonchronicle.com.',
    );
  });

  it('names a listed outlet and offers to open it', async () => {
    reader();
    await screen.findByRole('region', { name: 'Request an outlet' });
    fill('LA Times', 'latimes.com');
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Los Angeles Times is already in the list. Nothing was sent.',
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
    fireEvent.click(await screen.findByRole('button', { name: /^Request an outlet/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(where()).toBe('/sources');
  });
});

describe('Answering requests (administrator)', () => {
  it('lists waiting requests by website with who asked, above the outlets', async () => {
    setup();
    const section = await screen.findByRole('region', { name: 'Requests · 2 waiting' });
    const houston = within(section).getByRole('group', { name: 'Request: Houston Chronicle' });
    expect(houston).toHaveTextContent('houstonchronicle.com');
    expect(houston).toHaveTextContent('“For Texas politics”');
    expect(houston).toHaveTextContent(/^.*sam@example\.com, Dec 9, /);
    expect(section).toHaveTextContent(
      'Add the outlet with the command-line tool, then mark it Added.',
    );
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings.indexOf('Requests · 2 waiting')).toBeLessThan(headings.indexOf('Outlets'));
  });

  it('marks a website Added or Not added for everyone who asked', async () => {
    setup();
    const section = await screen.findByRole('region', { name: 'Requests · 2 waiting' });
    fireEvent.click(
      within(within(section).getByRole('group', { name: 'Request: Axios Local' })).getByRole(
        'button',
        { name: 'Added' },
      ),
    );
    expect(await screen.findByText('axios.com: the request is marked Added.')).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Requests · 1 waiting' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Not added' }));
    expect(
      await screen.findByText('houstonchronicle.com: the request is marked Not added.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('heading', { name: /^Requests/ })).toBeNull());
  });

  it('says how many requests one answer covered, and reports a refusal', async () => {
    let fail = false;
    setup({
      catalogue: {
        answerRequests: async () => {
          if (fail) throw new CatalogueError('Only an administrator can change sources.');
          return 3;
        },
      },
    });
    const section = await screen.findByRole('region', { name: 'Requests · 2 waiting' });
    fireEvent.click(within(section).getAllByRole('button', { name: 'Added' })[0]!);
    expect(await screen.findByText('axios.com: 3 requests are marked Added.')).toBeInTheDocument();
    fail = true;
    fireEvent.click(within(section).getAllByRole('button', { name: 'Not added' })[0]!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Only an administrator');
  });

  it('shows the outlets when the request list does not load', async () => {
    setup({ catalogue: { adminRequests: () => Promise.reject(new Error('x')) } });
    expect(await screen.findByRole('heading', { name: 'Outlets' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /^Requests/ })).toBeNull();
  });
});

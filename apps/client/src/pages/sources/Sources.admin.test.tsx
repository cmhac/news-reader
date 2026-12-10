import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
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
  it('shows each outlet with a show/hide switch and no account controls', async () => {
    setup({ admin: false });
    expect(
      await screen.findByRole('switch', { name: 'Show Miami Herald in your feed' }),
    ).toBeChecked();
    expect(screen.queryByRole('button', { name: '+ Add account' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Accounts for/ })).toBeNull();
    expect(screen.queryByText('Needs a look')).toBeNull();
  });

  it('does not open the add sheet for a reader', async () => {
    setup({ admin: false, path: '/sources/add' });
    await screen.findByRole('heading', { name: 'Outlets' });
    expect(screen.queryByRole('region', { name: 'Add account' })).toBeNull();
  });

  it('hides an outlet from the feed and shows it again', async () => {
    setup({ admin: false });
    const toggle = await screen.findByRole('switch', { name: 'Show Miami Herald in your feed' });
    fireEvent.click(toggle);
    expect(await screen.findByText('Miami Herald is hidden from your feed.')).toBeInTheDocument();
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'));
    expect(within(await outlet('Miami Herald')).getByText('Hidden from your feed')).toBeVisible();
    fireEvent.click(toggle);
    expect(await screen.findByText('Miami Herald is back in your feed.')).toBeInTheDocument();
  });

  it('keeps the server state when hiding fails', async () => {
    setup({
      admin: false,
      catalogue: {
        setHidden: () => Promise.reject(new CatalogueError('The change was not saved. Try again.')),
      },
    });
    const toggle = await screen.findByRole('switch', { name: 'Show Miami Herald in your feed' });
    fireEvent.click(toggle);
    expect(await screen.findByRole('alert')).toHaveTextContent('The change was not saved.');
    expect(toggle).toHaveAttribute('aria-checked', 'true');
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
    expect(await screen.findByText(/Remove it, or add the right account/)).toBeInTheDocument();
  });

  it('says Bluesky could not be reached during a handle check', async () => {
    setup({ directory: { resolve: () => Promise.reject(new DirectoryError('unreachable')) } });
    const tampa = await expand('Tampa Bay Times');
    fireEvent.click(within(tampa).getByRole('button', { name: 'Check handle' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Bluesky could not be reached.');
  });
});

describe('Adding an account', () => {
  const type = (value: string) =>
    fireEvent.change(screen.getByRole('textbox', { name: 'Bluesky handle' }), {
      target: { value },
    });
  const check = () => fireEvent.click(screen.getByRole('button', { name: 'Check' }));

  it('opens from the header and adds an account matched by domain', async () => {
    setup();
    fireEvent.click(await screen.findByRole('button', { name: '+ Add account' }));
    expect(where()).toBe('/sources/add');
    const dialog = await screen.findByRole('region', { name: 'Add account' });
    expect(screen.getByRole('textbox', { name: 'Bluesky handle' })).toHaveFocus();
    type('@LATimes.com');
    check();
    const card = await within(dialog).findByRole('group', { name: 'Account found' });
    expect(card).toHaveTextContent('Los Angeles Times');
    expect(card).toHaveTextContent('✓ Handle on the outlet’s domain');
    expect(card).toHaveTextContent('Adds to: Los Angeles Times (matched by domain)');
    fireEvent.click(screen.getByRole('button', { name: 'Add account' }));
    expect(await screen.findByText('Added @latimes.com to Los Angeles Times.')).toBeInTheDocument();
    expect(where()).toBe('/sources');
    expect(within(await outlet('Los Angeles Times')).getByText('@latimes.com')).toBeInTheDocument();
  });

  it('creates a new outlet with the account', async () => {
    setup({ path: '/sources/add' });
    await screen.findByRole('region', { name: 'Add account' });
    type('houstonchronicle.com');
    fireEvent.submit(screen.getByRole('textbox', { name: 'Bluesky handle' }));
    expect(await screen.findByText('New outlet: not in the catalogue yet')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Outlet name' })).toHaveValue('Houston Chronicle');
    expect(screen.getByRole('textbox', { name: 'Web domain' })).toHaveValue('houstonchronicle.com');
    fireEvent.change(screen.getByRole('textbox', { name: 'Homepage' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Yes' }));
    fireEvent.click(screen.getByRole('radio', { name: 'No' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Outlet name' }), {
      target: { value: '' },
    });
    expect(screen.getByRole('button', { name: 'Add outlet and account' })).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Outlet name' }), {
      target: { value: 'Houston Chronicle' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Web domain' }), {
      target: { value: 'chron.com' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Web domain' }), {
      target: { value: 'houstonchronicle.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add outlet and account' }));
    expect(
      await screen.findByText('Added @houstonchronicle.com to Houston Chronicle.'),
    ).toBeInTheDocument();
    expect(await outlet('Houston Chronicle')).toBeTruthy();
  });

  it('asks a second time before adding an account with no proof', async () => {
    setup({ path: '/sources/add' });
    await screen.findByRole('region', { name: 'Add account' });
    type('tribnews.bsky.social');
    check();
    const select = await screen.findByRole('combobox', { name: 'Outlet' });
    expect(screen.getByRole('button', { name: 'Add account' })).toBeDisabled();
    fireEvent.change(select, { target: { value: 'demo-outlet-1' } });
    expect(screen.getByText('No proof')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add account' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No proof this is the outlet’s own account',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add as unverified' }));
    expect(
      await screen.findByText('Added @tribnews.bsky.social to Chicago Tribune.'),
    ).toBeInTheDocument();
  });

  it('can pick a new outlet for a Bluesky-hosted handle', async () => {
    setup({ path: '/sources/add' });
    await screen.findByRole('region', { name: 'Add account' });
    type('sfchronicle.bsky.social');
    check();
    fireEvent.change(await screen.findByRole('combobox', { name: 'Outlet' }), {
      target: { value: '__new__' },
    });
    expect(screen.getByText('✓ Verified by Bluesky')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Web domain' })).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Add outlet and account' })).toBeDisabled();
  });

  it.each([
    ['nosuchoutlet.bsky.social', 'Bluesky has no account with that handle. Nothing was added.'],
    [
      'chicagotribune.com',
      'That account is already listed under Chicago Tribune. Nothing was added.',
    ],
    ['', 'Type a handle first.'],
  ])('refuses %s with a plain message', async (handle, message) => {
    setup({ path: '/sources/add' });
    await screen.findByRole('region', { name: 'Add account' });
    type(handle);
    check();
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('offers to check again when Bluesky is down', async () => {
    setup({ path: '/sources/add', directory: { lookUp: () => Promise.reject(new Error('net')) } });
    await screen.findByRole('region', { name: 'Add account' });
    type('offline.example');
    check();
    expect(await screen.findByRole('alert')).toHaveTextContent('Bluesky could not be reached.');
    expect(screen.getByRole('button', { name: 'Check again' })).toBeInTheDocument();
  });

  it('says when the name does not come back', async () => {
    setup({
      path: '/sources/add',
      directory: { lookUp: () => Promise.reject(new DirectoryError('no_name_back')) },
    });
    await screen.findByRole('region', { name: 'Add account' });
    type('x.example');
    check();
    expect(await screen.findByRole('alert')).toHaveTextContent('does not name the handle back');
  });

  it('shows a refusal from the server and keeps the sheet open', async () => {
    setup({
      path: '/sources/add',
      catalogue: {
        addAccount: () =>
          Promise.reject(new CatalogueError('That account is already listed under Miami Herald.')),
      },
    });
    await screen.findByRole('region', { name: 'Add account' });
    type('latimes.com');
    check();
    fireEvent.click(await screen.findByRole('button', { name: 'Add account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already listed under Miami Herald');
    expect(screen.getByRole('region', { name: 'Add account' })).toBeInTheDocument();
  });

  it('starts a blank outlet name when Bluesky shows no display name', async () => {
    setup({
      path: '/sources/add',
      directory: {
        lookUp: async () => ({
          handle: 'newpaper.com',
          did: 'did:plc:newpaper',
          evidence: 'unverified',
          displayName: null,
          avatar: null,
        }),
      },
    });
    await screen.findByRole('region', { name: 'Add account' });
    type('newpaper.com');
    check();
    expect(await screen.findByRole('textbox', { name: 'Outlet name' })).toHaveValue('');
    expect(screen.getByText('newpaper.com', { selector: '.nr-found__name' })).toBeInTheDocument();
  });

  it('closes with Cancel or Escape without storing anything', async () => {
    setup({ path: '/sources/add' });
    fireEvent.keyDown(await screen.findByRole('region', { name: 'Add account' }), { key: 'Tab' });
    expect(screen.getByRole('region', { name: 'Add account' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('region', { name: 'Add account' }), { key: 'Escape' });
    expect(where()).toBe('/sources');
    fireEvent.click(screen.getByRole('button', { name: '+ Add account' }));
    fireEvent.click(
      within(await screen.findByRole('region', { name: 'Add account' })).getByRole('button', {
        name: 'Cancel',
      }),
    );
    expect(screen.queryByRole('region', { name: 'Add account' })).toBeNull();
  });

  it('still checks handles when the outlet list does not load', async () => {
    setup({ path: '/sources/add', catalogue: { outlets: () => Promise.reject(new Error('x')) } });
    await screen.findByRole('region', { name: 'Add account' });
    type('latimes.com');
    check();
    expect(await screen.findByText('New outlet: not in the catalogue yet')).toBeInTheDocument();
  });

  it('ignores an outlet list that arrives after closing', async () => {
    let answer: (v: never[]) => void = () => undefined;
    const view = setup({
      path: '/sources/add',
      catalogue: { outlets: () => new Promise((r) => (answer = r)) },
    });
    view.unmount();
    await act(async () => answer([]));
  });
});

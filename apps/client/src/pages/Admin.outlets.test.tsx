import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { openAdmin, settle } from '../../tests/admin';
import { renderAt, where } from '../../tests/app';
import { AdminError } from '../data/adminApi';
import { DirectoryError } from '../data/bluesky';
import { demoAdminApi } from '../data/demoAdmin';
import { RequestCountContext } from '../shell/useRequestCount';
import { setWide } from '../test-setup';
import { Admin } from './Admin';

const row = (name: string) => screen.findByRole('link', { name: new RegExp(`^${name}`) });
const type = (label: string | RegExp | HTMLElement, value: string) =>
  fireEvent.change(label instanceof HTMLElement ? label : screen.getByLabelText(label), {
    target: { value },
  });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('Admin: who sees it', () => {
  it('sends a reader who is not an administrator to the feed', async () => {
    openAdmin('/admin/outlets', { admin: false });
    expect(await screen.findByText('Feed')).toBeInTheDocument();
    expect(where()).toBe('/feed');
  });

  it('opens on Outlets with the four sections', async () => {
    openAdmin('/admin');
    expect(await screen.findByRole('heading', { name: 'Admin', level: 1 })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Admin sections' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['Outlets', 'Runs', 'Users', 'Requests']);
    expect(within(nav).getByRole('link', { name: 'Outlets' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(await row('Chicago Tribune')).toBeInTheDocument();
  });

  it('treats an unknown section as Outlets', async () => {
    openAdmin('/admin/nothing-here');
    expect(await row('Chicago Tribune')).toBeInTheDocument();
  });
});

describe('Admin: outlets list', () => {
  it('lists outlets that need a look first, with why', async () => {
    openAdmin('/admin/outlets');
    const needs = await screen.findByRole('region', { name: 'Needs a look · 3' });
    const names = within(needs)
      .getAllByRole('link')
      .map((l) => l.querySelector('.nr-admin-row__name')?.textContent);
    expect(names).toEqual(['Miami Herald', 'Tampa Bay Times', 'Newsday']);
    expect(needs).toHaveTextContent('4 reads failed in a row');
    expect(needs).toHaveTextContent('Handle moved');
    expect(needs).toHaveTextContent('Not read: no active account');
    const all = screen.getByRole('region', { name: 'All outlets · 7' });
    expect(within(all).getByRole('link', { name: /^Houston Chronicle/ })).toHaveTextContent(
      'Paused',
    );
    expect(within(all).getByRole('link', { name: /^Los Angeles Times/ })).toHaveTextContent(
      /2 accounts · read .* · last story/,
    );
  });

  it('says when nothing is listed yet', async () => {
    openAdmin('/admin/outlets', { api: { outlets: async () => [], accounts: async () => [] } });
    expect(
      await screen.findByText('No outlets yet. Add the first one from its Bluesky handle.'),
    ).toBeInTheDocument();
  });

  it('offers Try again when the list does not load', async () => {
    let fail = true;
    const api = (await import('../data/demoAdmin')).demoAdminApi(new Date());
    openAdmin('/admin/outlets', {
      api: { outlets: () => (fail ? Promise.reject(new Error('down')) : api.outlets()) },
    });
    expect(await screen.findByText(/Couldn’t load outlets/)).toBeInTheDocument();
    fail = false;
    click('Try again');
    expect(await row('Chicago Tribune')).toBeInTheDocument();
  });

  it('opens Add outlet from the title bar', async () => {
    openAdmin('/admin/outlets');
    fireEvent.click(await screen.findByRole('button', { name: '+ Add outlet' }));
    expect(where()).toBe('/admin/outlets/new');
  });
});

describe('Admin: one outlet', () => {
  it('shows the facts, state and accounts with their health', async () => {
    openAdmin('/admin/outlets/demo-outlet-3');
    expect(await screen.findByRole('heading', { name: 'Miami Herald' })).toBeInTheDocument();
    expect(screen.getByText('miamiherald.com')).toBeInTheDocument();
    expect(screen.getByText('Read every 10 minutes')).toBeInTheDocument();
    const card = screen.getByRole('group', { name: '@miamiherald.com' });
    expect(card).toHaveTextContent('Proof: handle on the outlet’s domain');
    expect(card).toHaveTextContent('4 failed in a row');
    expect(card).toHaveTextContent('The last 4 reads failed. The next pass tries again.');
    expect(screen.getByText(/1,204 stories it brought in/)).toBeInTheDocument();
  });

  it('says a moved handle stopped reading', async () => {
    openAdmin('/admin/outlets/demo-outlet-4');
    expect(await screen.findByText('Not read: handle moved')).toBeInTheDocument();
    expect(screen.getByText(/no longer points at this account/)).toBeInTheDocument();
  });

  it('explains an outlet with no accounts and a paused one', async () => {
    openAdmin('/admin/outlets/demo-outlet-7');
    expect(
      await screen.findByText('No accounts: this outlet is not read. Add its Bluesky account.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Not read: no active account')).toBeInTheDocument();
  });

  it('pauses and resumes the outlet', async () => {
    openAdmin('/admin/outlets/demo-outlet-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Pause outlet' }));
    expect(await screen.findByText('Chicago Tribune is paused.')).toBeInTheDocument();
    expect(await screen.findByText('Paused: not read')).toBeInTheDocument();
    click('Resume outlet');
    expect(await screen.findByText('Chicago Tribune is read again.')).toBeInTheDocument();
  });

  it('reports a refused change and keeps the outlet as it was', async () => {
    openAdmin('/admin/outlets/demo-outlet-1', {
      api: {
        setOutletActive: () => Promise.reject(new AdminError('Only an administrator can do that.')),
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Pause outlet' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only an administrator can do that.',
    );
    expect(screen.getByText('Read every 10 minutes')).toBeInTheDocument();
  });

  it('uses a plain message when a change fails without one', async () => {
    openAdmin('/admin/outlets/demo-outlet-1', {
      api: { setOutletActive: () => Promise.reject(new Error('')) },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Pause outlet' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That did not work. Nothing changed. Try again.',
    );
  });

  it('pauses and resumes one account', async () => {
    openAdmin('/admin/outlets/demo-outlet-2');
    const card = await screen.findByRole('group', { name: '@latimes.com' });
    fireEvent.click(within(card).getByRole('button', { name: 'Pause' }));
    expect(await screen.findByText('@latimes.com is paused.')).toBeInTheDocument();
    const again = await screen.findByRole('group', { name: '@latimes.com' });
    await waitFor(() => expect(again).toHaveTextContent('Paused'));
    fireEvent.click(within(again).getByRole('button', { name: 'Resume' }));
    expect(await screen.findByText('@latimes.com is read again.')).toBeInTheDocument();
  });

  it('shows an account change that failed inside its card', async () => {
    openAdmin('/admin/outlets/demo-outlet-2', {
      api: { setAccountActive: () => Promise.reject(new AdminError('Not allowed.')) },
    });
    const card = await screen.findByRole('group', { name: '@latimes.com' });
    fireEvent.click(within(card).getByRole('button', { name: 'Pause' }));
    expect(await within(card).findByRole('alert')).toHaveTextContent('Not allowed.');
  });

  it('checks a handle that still points at the account', async () => {
    openAdmin('/admin/outlets/demo-outlet-1');
    const card = await screen.findByRole('group', { name: '@chicagotribune.com' });
    fireEvent.click(within(card).getByRole('button', { name: 'Check handle' }));
    expect(
      await within(card).findByText('The handle still points at this account.'),
    ).toBeInTheDocument();
  });

  it('finds where a moved handle went and uses it', async () => {
    openAdmin('/admin/outlets/demo-outlet-4');
    const card = await screen.findByRole('group', { name: '@tampabaytimes.bsky.social' });
    fireEvent.click(within(card).getByRole('button', { name: 'Check handle' }));
    expect(
      await within(card).findByText(
        'The account is now @tampabay.com (proof: handle on the outlet’s domain).',
      ),
    ).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Use @tampabay.com' }));
    expect(await screen.findByText('The account now reads as @tampabay.com.')).toBeInTheDocument();
    expect(await screen.findByText('Read every 10 minutes')).toBeInTheDocument();
  });

  it('says when Bluesky no longer knows the account, or cannot be reached', async () => {
    let answer: () => Promise<string | null> = async () => null;
    openAdmin('/admin/outlets/demo-outlet-1', { api: { handleOf: () => answer() } });
    const card = await screen.findByRole('group', { name: '@chicagotribune.com' });
    fireEvent.click(within(card).getByRole('button', { name: 'Check handle' }));
    expect(await within(card).findByRole('alert')).toHaveTextContent(
      'Bluesky has no account with this id any more.',
    );
    answer = () => Promise.reject(new DirectoryError('unreachable'));
    fireEvent.click(within(card).getByRole('button', { name: 'Check handle' }));
    await waitFor(() =>
      expect(within(card).getByRole('alert')).toHaveTextContent(
        new DirectoryError('unreachable').message,
      ),
    );
    answer = () => Promise.reject(new Error('boom'));
    fireEvent.click(within(card).getByRole('button', { name: 'Check handle' }));
    await waitFor(() =>
      expect(within(card).getByRole('alert')).toHaveTextContent(
        'Bluesky could not be reached. Try again.',
      ),
    );
  });

  it('removes an account after a confirmation, keeping its stories', async () => {
    openAdmin('/admin/outlets/demo-outlet-2');
    const card = await screen.findByRole('group', { name: '@latimesopinion.bsky.social' });
    fireEvent.click(within(card).getByRole('button', { name: 'Remove' }));
    const sheet = screen.getByRole('alertdialog', { name: 'Remove @latimesopinion.bsky.social?' });
    expect(within(sheet).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Remove account' }));
    expect(
      await screen.findByText('@latimesopinion.bsky.social is removed. Its stories stay.'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: '@latimesopinion.bsky.social' })).toBeNull(),
    );
  });

  it('closes a confirmation with Escape, Close or the backdrop', async () => {
    openAdmin('/admin/outlets/demo-outlet-2');
    const card = await screen.findByRole('group', { name: '@latimes.com' });
    const open = () => fireEvent.click(within(card).getByRole('button', { name: 'Remove' }));
    open();
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    open();
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Enter' });
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    click('Close');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    open();
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' })[0]!);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('keeps the sheet open with the reason when removing fails', async () => {
    openAdmin('/admin/outlets/demo-outlet-2', {
      api: {
        removeAccount: () => Promise.reject(new AdminError('That account is no longer listed.')),
      },
    });
    const card = await screen.findByRole('group', { name: '@latimes.com' });
    fireEvent.click(within(card).getByRole('button', { name: 'Remove' }));
    click('Remove account');
    const sheet = screen.getByRole('alertdialog');
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'That account is no longer listed.',
    );
  });

  it('removes an outlet only after its name is typed', async () => {
    openAdmin('/admin/outlets/demo-outlet-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove outlet…' }));
    const sheet = screen.getByRole('alertdialog', { name: 'Remove Chicago Tribune?' });
    expect(sheet).toHaveTextContent('its account and the 9 stories it brought in');
    click('Close');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    click('Remove outlet…');
    const again = screen.getByRole('alertdialog', { name: 'Remove Chicago Tribune?' });
    const go = within(again).getByRole('button', { name: 'Remove outlet' });
    expect(go).toBeDisabled();
    const input = within(again).getByLabelText('Type Chicago Tribune to confirm');
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: 'chicago tribune' } });
    expect(go).toBeDisabled();
    fireEvent.change(input, { target: { value: ' Chicago Tribune ' } });
    fireEvent.click(go);
    expect(await screen.findByText('Chicago Tribune is removed.')).toBeInTheDocument();
    expect(where()).toBe('/admin/outlets');
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: /^Chicago Tribune/ })).toBeNull(),
    );
  });

  it('counts one story and several accounts in the remove text', async () => {
    const demo = (await import('../data/demoAdmin')).demoAdminApi(new Date());
    openAdmin('/admin/outlets/demo-outlet-2', {
      api: {
        outlets: async () =>
          (await demo.outlets()).map((o) =>
            o.id === 'demo-outlet-2' ? { ...o, itemCount: 1 } : o,
          ),
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Remove outlet…' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'its 2 accounts and the 1 story it brought in',
    );
  });

  it('says when the outlet is not listed (or the list failed)', async () => {
    openAdmin('/admin/outlets/nope');
    expect(await screen.findByText('That outlet is no longer listed.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: '‹ Outlets' }));
    expect(where()).toBe('/admin/outlets');
  });

  it('shows the list beside the open outlet on a desktop', async () => {
    setWide(true);
    openAdmin('/admin/outlets/demo-outlet-3');
    expect(await screen.findByRole('heading', { name: 'Miami Herald' })).toBeInTheDocument();
    const open = await screen.findAllByRole('link', { name: /^Miami Herald/ });
    expect(open.some((l) => l.getAttribute('aria-current') === 'true')).toBe(true);
    click('Pause outlet');
    expect(await screen.findByText('Miami Herald is paused.')).toBeInTheDocument();
  });

  it('shows an empty pane beside the list when nothing is open on a desktop', async () => {
    setWide(true);
    const { container } = openAdmin('/admin/outlets');
    await row('Chicago Tribune');
    expect(container.querySelector('.nr-admin__detail--empty')).not.toBeNull();
  });
});

describe('Admin: add an outlet', () => {
  const lookUp = async (handle: string) => {
    type('Find the outlet on Bluesky', handle);
    click('Search');
    await settle();
  };

  it('looks up a handle, shows its activity and fills in the details', async () => {
    openAdmin('/admin/outlets/new');
    expect(await screen.findByRole('button', { name: 'Search' })).toBeDisabled();
    await lookUp('@houstonchronicle.com');
    const found = screen.getByRole('group', { name: 'Bluesky account' });
    expect(found).toHaveTextContent('Houston Chronicle');
    expect(found).toHaveTextContent('New outlet');
    expect(screen.getByText('38 of its last 50 posts link a story.')).toBeInTheDocument();
    expect(screen.getAllByText('City council approves flood plan').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Outlet name')).toHaveValue('Houston Chronicle');
    expect(screen.getByLabelText('Short name (can’t change later)')).toHaveValue(
      'houston-chronicle',
    );
    expect(screen.getByLabelText('Web domain')).toHaveValue('houstonchronicle.com');
  });

  it('stops when the account already belongs to an outlet', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText('Find the outlet on Bluesky');
    await lookUp('tampabay.com');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'That account is already listed under Tampa Bay Times. Nothing was added.',
    );
    expect(screen.queryByRole('button', { name: 'Add outlet' })).toBeNull();
  });

  it('adds a new outlet with its account, after confirming no proof', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText('Find the outlet on Bluesky');
    await lookUp('chicagotribune.com');
    expect(screen.getByRole('group', { name: 'Bluesky account' })).toHaveTextContent(
      'handle on the outlet’s domain',
    );
    type('Outlet name', 'Chicago Tribune Two');
    type('Short name (can’t change later)', 'chicago-two');
    fireEvent.click(screen.getByRole('radio', { name: 'Yes' }));
    type('Web domain', 'other.com');
    expect(screen.getByText('⚠ No proof')).toBeInTheDocument();
    click('Add outlet');
    const ask = await screen.findByRole('alert');
    expect(ask).toHaveTextContent('the handle is not on other.com');
    click('Cancel');
    expect(screen.queryByText(/Add it as unverified\?/)).toBeNull();
    click('Add outlet');
    click('Add as unverified');
    expect(
      await screen.findByText('Chicago Tribune Two is added. The next pass reads it.'),
    ).toBeInTheDocument();
    expect(where()).toMatch(/^\/admin\/outlets\/demo-outlet-\d+$/);
  });

  it('says a quiet account would bring in no stories, and when activity did not load', async () => {
    let quiet = true;
    const demo = (await import('../data/demoAdmin')).demoAdminApi(new Date());
    openAdmin('/admin/outlets/new', {
      api: { activity: (did) => (quiet ? demo.activity(did) : Promise.reject(new Error('x'))) },
    });
    await screen.findByLabelText('Find the outlet on Bluesky');
    await lookUp('heraldsports.bsky.social');
    expect(screen.getByText(/None of its last 50 posts link a story/)).toBeInTheDocument();
    quiet = false;
    await lookUp('heraldsports.bsky.social');
    expect(
      screen.getByText('Bluesky did not show its recent posts. You can still add it.'),
    ).toBeInTheDocument();
  });

  it('explains a handle that is not found, or Bluesky being out of reach', async () => {
    openAdmin('/admin/outlets/new', {
      api: {
        lookUp: async (h) => {
          if (h === 'boom.example') throw new Error('network');
          throw new DirectoryError('not_found');
        },
      },
    });
    await screen.findByLabelText('Find the outlet on Bluesky');
    await lookUp('@nobody.example');
    expect(screen.getByRole('alert')).toHaveTextContent(new DirectoryError('not_found').message);
    await lookUp('boom.example');
    expect(screen.getByRole('alert')).toHaveTextContent('Bluesky could not be reached. Try again.');
  });

  it('takes back a new outlet when its account could not be added', async () => {
    const removeOutlet = vi.fn().mockResolvedValue(undefined);
    openAdmin('/admin/outlets/new', {
      api: {
        addAccount: () =>
          Promise.reject(new AdminError('That Bluesky account already belongs to X.')),
        removeOutlet,
      },
    });
    await screen.findByLabelText('Find the outlet on Bluesky');
    await lookUp('houstonchronicle.com');
    type('Short name (can’t change later)', 'houston-two');
    click('Add outlet');
    expect(
      await screen.findByText('That Bluesky account already belongs to X.'),
    ).toBeInTheDocument();
    expect(removeOutlet).toHaveBeenCalledWith(
      expect.stringMatching(/^demo-outlet-/),
      'Houston Chronicle',
    );
  });

  it('reports a failed save with a plain message when it has none', async () => {
    openAdmin('/admin/outlets/new', { api: { saveOutlet: () => Promise.reject(new Error('')) } });
    await screen.findByLabelText('Find the outlet on Bluesky');
    await lookUp('chicagotribune.com');
    type('Outlet name', 'Another');
    type('Short name (can’t change later)', 'another');
    click('Add outlet');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That did not work. Nothing changed.',
    );
  });

  it('cancels back to the list', async () => {
    openAdmin('/admin/outlets/new');
    await screen.findByLabelText('Find the outlet on Bluesky');
    await lookUp('chicagotribune.com');
    click('Cancel');
    expect(where()).toBe('/admin/outlets');
  });

  it('shows the account picture when Bluesky has one', async () => {
    const demo = (await import('../data/demoAdmin')).demoAdminApi(new Date());
    const { container } = openAdmin('/admin/outlets/new', {
      api: {
        lookUp: async (h) => ({ ...(await demo.lookUp(h)), avatar: 'https://cdn.example/a.jpg' }),
      },
    });
    await screen.findByLabelText('Find the outlet on Bluesky');
    await lookUp('houstonchronicle.com');
    expect(container.querySelector('img.nr-admin-found__avatar')).toHaveAttribute(
      'src',
      'https://cdn.example/a.jpg',
    );
  });
});

describe('Admin: add an account to an outlet', () => {
  it('adds a second account from its handle', async () => {
    openAdmin('/admin/outlets/demo-outlet-6');
    fireEvent.click(await screen.findByRole('button', { name: '+ Add account' }));
    expect(where()).toBe('/admin/outlets/demo-outlet-6/account');
    expect(screen.getByRole('heading', { name: 'Add account' })).toBeInTheDocument();
    type('Find the outlet on Bluesky', 'houstonchronicle.com');
    click('Search');
    await settle();
    expect(screen.getByRole('group', { name: 'Bluesky account' })).toHaveTextContent(
      'Adds to: Houston Chronicle',
    );
    expect(screen.queryByLabelText('Outlet name')).toBeNull();
    click('Add account');
    expect(
      await screen.findByText('@houstonchronicle.com is added to Houston Chronicle.'),
    ).toBeInTheDocument();
    expect(where()).toBe('/admin/outlets/demo-outlet-6');
  });

  it('goes back to the outlet on Cancel', async () => {
    openAdmin('/admin/outlets/demo-outlet-6/account');
    type('Find the outlet on Bluesky', 'houstonchronicle.com');
    click('Search');
    await settle();
    click('Cancel');
    expect(where()).toBe('/admin/outlets/demo-outlet-6');
  });
});

describe('Admin: edit an outlet', () => {
  it('saves the details and keeps the short name', async () => {
    openAdmin('/admin/outlets/demo-outlet-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    expect(where()).toBe('/admin/outlets/demo-outlet-1/edit');
    expect(screen.getByText('chicago-tribune (can’t change)')).toBeInTheDocument();
    type('Outlet name', 'Chicago Tribune ');
    type('Web domain', 'chicagotribune.com');
    type('Homepage', 'https://www.chicagotribune.com/news/');
    fireEvent.click(screen.getByRole('radio', { name: 'Yes' }));
    click('Save');
    expect(await screen.findByText('Chicago Tribune is saved.')).toBeInTheDocument();
    expect(where()).toBe('/admin/outlets/demo-outlet-1');
    expect(screen.getByText('https://www.chicagotribune.com/news/')).toBeInTheDocument();
  });

  it('shows the reason when saving is refused, and cancels', async () => {
    openAdmin('/admin/outlets/demo-outlet-1/edit');
    await screen.findByLabelText('Web domain');
    type('Web domain', 'nodots');
    click('Save');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /outlet needs a name, a homepage and a domain/i,
    );
    click('Cancel');
    expect(where()).toBe('/admin/outlets/demo-outlet-1');
  });

  it('says when the outlet is gone', async () => {
    openAdmin('/admin/outlets/nope/edit');
    expect(await screen.findByText('That outlet is no longer listed.')).toBeInTheDocument();
  });
});

describe('Admin: less common outlet cases', () => {
  it('draws nothing outside a ready app', () => {
    const { container } = render(
      <MemoryRouter>
        <Admin />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the waiting request count on the Requests section', async () => {
    renderAt({
      path: '/admin/outlets',
      admin: true,
      routes: (
        <Route
          path="/admin/*"
          element={
            <RequestCountContext.Provider value={{ count: 2, set: () => undefined }}>
              <Admin />
            </RequestCountContext.Provider>
          }
        />
      ),
    });
    expect(
      await screen.findByRole('link', { name: /^Requests\s*2\s*waiting$/ }),
    ).toBeInTheDocument();
  });

  it('says one read failed', async () => {
    const demo = demoAdminApi(new Date());
    openAdmin('/admin/outlets/demo-outlet-3', {
      api: {
        accounts: async () =>
          (await demo.accounts()).map((a) => ({ ...a, failures: Math.min(a.failures, 1) })),
      },
    });
    expect(await screen.findByText(/The last read failed\./)).toBeInTheDocument();
  });

  it('offers Try again on an outlet or its edit page when outlets did not load', async () => {
    let fail = true;
    const demo = demoAdminApi(new Date());
    openAdmin('/admin/outlets/demo-outlet-1/edit', {
      api: { outlets: () => (fail ? Promise.reject(new Error('x')) : demo.outlets()) },
    });
    expect(await screen.findByText(/Couldn’t load this outlet/)).toBeInTheDocument();
    fail = false;
    click('Try again');
    expect(await screen.findByRole('heading', { name: 'Edit outlet' })).toBeInTheDocument();
    cleanup();
    fail = true;
    openAdmin('/admin/outlets/demo-outlet-1', {
      api: { outlets: () => (fail ? Promise.reject(new Error('x')) : demo.outlets()) },
    });
    expect(await screen.findByText(/Couldn’t load this outlet/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '‹ Outlets' })).toBeInTheDocument();
    fail = false;
    click('Try again');
    expect(await screen.findByRole('heading', { name: 'Chicago Tribune' })).toBeInTheDocument();
  });

  it('names an account without a display name by its handle, and cards without a time', async () => {
    const demo = demoAdminApi(new Date());
    openAdmin('/admin/outlets/new', {
      api: {
        lookUp: async (h) => ({ ...(await demo.lookUp(h)), displayName: null }),
        activity: async () => ({
          posts: 1,
          linkCards: 1,
          newest: [{ title: 'Undated story', url: 'https://x.test/a', at: '' }],
          topHost: 'x.test',
        }),
      },
    });
    type(await screen.findByLabelText('Find the outlet on Bluesky'), 'houstonchronicle.com');
    click('Search');
    await settle();
    expect(screen.getByRole('group', { name: 'Bluesky account' })).toHaveTextContent(
      /^houstonchronicle\.com@houstonchronicle\.com/,
    );
    expect(screen.getByText('Undated story').parentElement).toHaveTextContent(/^Undated story$/);
    type('Web domain', '');
    type('Short name (can’t change later)', 'houston-two');
    click('Add outlet');
    expect(await screen.findByRole('alert')).toHaveTextContent('the handle is not on its domain');
  });

  it('still reports the first failure when taking back the new outlet fails too', async () => {
    openAdmin('/admin/outlets/new', {
      api: {
        addAccount: () => Promise.reject(new AdminError('No account.')),
        removeOutlet: () => Promise.reject(new Error('also down')),
      },
    });
    type(await screen.findByLabelText('Find the outlet on Bluesky'), 'houstonchronicle.com');
    click('Search');
    await settle();
    type('Short name (can’t change later)', 'houston-two');
    click('Add outlet');
    expect(await screen.findByText('No account.')).toBeInTheDocument();
  });
});

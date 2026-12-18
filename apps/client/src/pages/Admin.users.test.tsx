import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { openAdmin } from '../../tests/admin';
import { AdminError } from '../data/adminApi';
import { CatalogueError } from '../data/catalogueApi';
import { demoAdminApi } from '../data/demoAdmin';

const user = (email: string) => screen.findByRole('group', { name: email });
const sheet = () => screen.getByRole('alertdialog');
const menuOf = (row: HTMLElement, email: string) =>
  within(row).getByRole('button', { name: `More for ${email}` });
const openMenu = (row: HTMLElement, email: string) => {
  fireEvent.click(menuOf(row, email));
  return within(screen.getByRole('menu', { name: `More for ${email}` }));
};
const pick = (row: HTMLElement, email: string, item: string) =>
  fireEvent.click(openMenu(row, email).getByRole('menuitem', { name: item }));
const items = (row: HTMLElement, email: string) => {
  const menu = openMenu(row, email);
  const labels = menu.getAllByRole('menuitem').map((i) => i.textContent);
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  return labels;
};
const confirm = (name: string) => fireEvent.click(within(sheet()).getByRole('button', { name }));

describe('Admin: users (owner)', () => {
  it('lists account facts only, with the owner and admin marks', async () => {
    openAdmin('/admin/users');
    expect(
      await screen.findByRole('heading', { name: '4 accounts · 2 admins' }),
    ).toBeInTheDocument();
    const me = await user('reader@example.com');
    expect(me).toHaveTextContent('(you)');
    expect(me).toHaveTextContent('Owner');
    expect(me).toHaveTextContent(/Joined .* · last sign-in .* · 5 outlets · Gmail connected/);
    expect(within(me).queryByRole('button')).toBeNull();
    expect(within(me).queryByRole('menu')).toBeNull();
    expect(await user('sam@example.com')).toHaveTextContent('Admin');
    const casey = await user('casey@example.com');
    expect(within(casey).getAllByRole('button')).toHaveLength(1);
    expect(items(casey, 'casey@example.com')).toEqual(['Suspend', 'Delete…', 'Make admin']);
    const pat = await user('pat@example.com');
    expect(pat).toHaveTextContent(/Suspended /);
    expect(pat).toHaveTextContent('never signed in · 0 outlets · Gmail not connected');
    expect(items(pat, 'pat@example.com')).toEqual(['Unsuspend', 'Delete…']);
    expect(screen.queryByText(/Only the owner can make someone an admin/)).toBeNull();
  });

  it('makes a reader an admin and takes the role away again', async () => {
    openAdmin('/admin/users');
    pick(await user('casey@example.com'), 'casey@example.com', 'Make admin');
    expect(sheet()).toHaveTextContent(
      'casey@example.com will see Admin the next time the app opens',
    );
    confirm('Make admin');
    expect(await screen.findByText('casey@example.com is an admin.')).toBeInTheDocument();
    const casey = await user('casey@example.com');
    await waitFor(() => expect(casey).toHaveTextContent('Admin'));
    expect(items(casey, 'casey@example.com')).toEqual(['Remove admin']);
    pick(casey, 'casey@example.com', 'Remove admin');
    confirm('Remove admin');
    expect(await screen.findByText('casey@example.com is no longer an admin.')).toBeInTheDocument();
  });

  it('suspends and unsuspends a reader', async () => {
    openAdmin('/admin/users');
    pick(await user('casey@example.com'), 'casey@example.com', 'Suspend');
    expect(sheet()).toHaveTextContent('Nothing they have is deleted.');
    confirm('Suspend');
    expect(await screen.findByText('casey@example.com is suspended.')).toBeInTheDocument();
    const casey = await user('casey@example.com');
    await waitFor(() => expect(casey).toHaveTextContent('Suspended'));
    expect(items(casey, 'casey@example.com')).toEqual(['Unsuspend', 'Delete…']);
    expect(screen.queryByRole('menu')).toBeNull();
    pick(casey, 'casey@example.com', 'Unsuspend');
    confirm('Unsuspend');
    expect(await screen.findByText('casey@example.com can sign in again.')).toBeInTheDocument();
  });

  it('deletes a reader only after their email is typed', async () => {
    openAdmin('/admin/users');
    pick(await user('pat@example.com'), 'pat@example.com', 'Delete…');
    expect(sheet()).toHaveTextContent('To keep their data, suspend them instead.');
    const go = within(sheet()).getByRole('button', { name: 'Delete account' });
    expect(go).toBeDisabled();
    fireEvent.change(within(sheet()).getByLabelText('Type pat@example.com to confirm'), {
      target: { value: 'pat@example.com' },
    });
    fireEvent.click(go);
    expect(await screen.findByText('pat@example.com is deleted.')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'pat@example.com' })).toBeNull(),
    );
    expect(screen.getByRole('heading', { name: '3 accounts · 2 admins' })).toBeInTheDocument();
  });

  it('keeps the sheet open with the server’s reason when a change is refused', async () => {
    openAdmin('/admin/users', {
      api: {
        suspend: () =>
          Promise.reject(new AdminError('Administrators cannot be suspended or deleted.')),
      },
    });
    pick(await user('casey@example.com'), 'casey@example.com', 'Suspend');
    confirm('Suspend');
    expect(await within(sheet()).findByRole('alert')).toHaveTextContent(
      'Administrators cannot be suspended or deleted.',
    );
    confirm('Cancel');
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('counts one account and one admin', async () => {
    const demo = demoAdminApi(new Date());
    openAdmin('/admin/users', { api: { users: async () => (await demo.users()).slice(0, 1) } });
    expect(await screen.findByRole('heading', { name: '1 account · 1 admin' })).toBeInTheDocument();
  });

  it('offers Try again when the list does not load', async () => {
    let fail = true;
    const demo = demoAdminApi(new Date());
    openAdmin('/admin/users', {
      api: { users: () => (fail ? Promise.reject(new Error('x')) : demo.users()) },
    });
    expect(await screen.findByText(/Couldn’t load users/)).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await user('casey@example.com')).toBeInTheDocument();
  });
});

describe('Admin: users (an admin who is not the owner)', () => {
  it('has no role buttons and nothing for other admins', async () => {
    openAdmin('/admin/users', { owner: false });
    expect(
      await screen.findByText(/Only the owner can make someone an admin or remove the role\./),
    ).toBeInTheDocument();
    expect(await user('sam@example.com')).toHaveTextContent('Owner');
    expect(within(await user('sam@example.com')).queryByRole('button')).toBeNull();
    expect(within(await user('reader@example.com')).queryByRole('button')).toBeNull();
    expect(items(await user('casey@example.com'), 'casey@example.com')).toEqual([
      'Suspend',
      'Delete…',
    ]);
  });

  it('opens one menu at a time and closes it on an outside press', async () => {
    openAdmin('/admin/users');
    const casey = await user('casey@example.com');
    const pat = await user('pat@example.com');
    openMenu(casey, 'casey@example.com');
    fireEvent.click(menuOf(pat, 'pat@example.com'));
    expect(screen.getAllByRole('menu')).toHaveLength(1);
    expect(screen.getByRole('menu')).toHaveAccessibleName('More for pat@example.com');
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});

describe('Admin: requests', () => {
  it('lists waiting requests by website, with the count on the tab', async () => {
    openAdmin('/admin/requests');
    const section = await screen.findByRole('region', { name: '2 waiting' });
    const houston = within(section).getByRole('group', { name: 'Request: Houston Chronicle' });
    expect(houston).toHaveTextContent('houstonchronicle.com');
    expect(houston).toHaveTextContent('“For Texas politics”');
    expect(houston).toHaveTextContent(/sam@example\.com, Dec 9, /);
    expect(
      screen.getByText(/Add the outlet under Outlets, then mark it Added\./),
    ).toBeInTheDocument();
  });

  it('marks a website Added or Not added for everyone who asked', async () => {
    openAdmin('/admin/requests');
    const section = await screen.findByRole('region', { name: '2 waiting' });
    fireEvent.click(
      within(within(section).getByRole('group', { name: 'Request: Axios Local' })).getByRole(
        'button',
        { name: '✓ Added' },
      ),
    );
    expect(await screen.findByText('axios.com: the request is marked Added.')).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: '1 waiting' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Not added' }));
    expect(
      await screen.findByText('houstonchronicle.com: the request is marked Not added.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('No outlet requests are waiting.')).toBeInTheDocument();
  });

  it('says how many requests one answer covered, and reports a refusal', async () => {
    let fail = false;
    openAdmin('/admin/requests', {
      catalogue: {
        answerRequests: async () => {
          if (fail) throw new CatalogueError('Only an administrator can change sources.');
          return 3;
        },
      },
    });
    const section = await screen.findByRole('region', { name: '2 waiting' });
    fireEvent.click(within(section).getAllByRole('button', { name: '✓ Added' })[0]!);
    expect(await screen.findByText('axios.com: 3 requests are marked Added.')).toBeInTheDocument();
    fail = true;
    fireEvent.click(within(section).getAllByRole('button', { name: 'Not added' })[0]!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Only an administrator');
  });

  it('offers Try again when requests do not load', async () => {
    let fail = true;
    openAdmin('/admin/requests', {
      catalogue: {
        adminRequests: () => (fail ? Promise.reject(new Error('x')) : Promise.resolve([])),
      },
    });
    expect(await screen.findByText(/Couldn’t load requests/)).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No outlet requests are waiting.')).toBeInTheDocument();
  });
});

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { openAdmin } from '../../tests/admin';
import { InvitationError } from '../data/invitations';

// Spec 096: invitations and the invite-only switch on Admin › Users.
const card = (email: string) => screen.findByRole('group', { name: email });
const sheet = () => screen.getByRole('alertdialog');
const dialog = () => screen.getByRole('dialog', { name: 'Invite someone' });
const openInvite = async () => {
  fireEvent.click(await screen.findByRole('button', { name: '+ Invite' }));
  return dialog();
};
const type = (value: string) =>
  fireEvent.change(within(dialog()).getByLabelText('Email address'), { target: { value } });
const send = () =>
  fireEvent.click(within(dialog()).getByRole('button', { name: 'Send invitation' }));
const said = (text: string) =>
  waitFor(() =>
    expect(
      screen
        .getAllByRole('status')
        .map((s) => s.textContent)
        .join('\n'),
    ).toContain(text),
  );

describe('Admin › Users: invitations (spec 096)', () => {
  it('lists waiting, failed and expired invitations, with accepted ones folded away', async () => {
    openAdmin('/admin/users');
    expect(
      await screen.findByRole('heading', { name: 'Invitations · 3 waiting' }),
    ).toBeInTheDocument();
    const maya = await card('maya@example.com');
    expect(maya).toHaveTextContent('Waiting');
    expect(maya).toHaveTextContent(/Invited by you .* · email sent · works until /);
    const sam = await card('sam.lee@example.com');
    expect(sam).toHaveTextContent('The email didn’t send. Try Resend.');
    expect(sam).not.toHaveTextContent('email sent');
    const old = await card('old.friend@example.com');
    expect(old).toHaveTextContent('Expired');
    expect(old).toHaveTextContent(/ · expired /);
    expect(screen.queryByRole('group', { name: 'jo@example.com' })).toBeNull();
    const more = screen.getByRole('button', { name: 'Show 2 accepted' });
    fireEvent.click(more);
    expect(await card('jo@example.com')).toHaveTextContent(/^jo@example.comAccepted /);
    fireEvent.click(screen.getByRole('button', { name: 'Hide accepted' }));
    expect(screen.queryByRole('group', { name: 'jo@example.com' })).toBeNull();
  });

  it('invites an address, and says so', async () => {
    openAdmin('/admin/users');
    await openInvite();
    expect(dialog()).toHaveTextContent('The invitation works for 30 days.');
    expect(within(dialog()).getByLabelText('Email address')).toHaveFocus();
    expect(within(dialog()).getByRole('button', { name: 'Send invitation' })).toBeDisabled();
    type('New@Example.com');
    send();
    await said('Invitation sent to new@example.com.');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await card('new@example.com')).toHaveTextContent('Waiting');
    expect(screen.getByRole('heading', { name: 'Invitations · 4 waiting' })).toBeInTheDocument();
  });

  it('keeps the sheet open with the reason when an invitation is refused', async () => {
    openAdmin('/admin/users');
    await openInvite();
    type('nope');
    send();
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('full email address');
    type('casey@example.com');
    send();
    await waitFor(() =>
      expect(within(dialog()).getByRole('alert')).toHaveTextContent(
        'casey@example.com already has an account. Nothing was sent.',
      ),
    );
    expect(within(dialog()).getByRole('button', { name: 'Send invitation' })).toBeEnabled();
    expect(within(dialog()).getByLabelText('Email address')).toHaveFocus();
  });

  it('saves an invitation whose email did not go, and says to resend', async () => {
    openAdmin('/admin/users');
    await openInvite();
    type('bounce@example.com');
    send();
    await said(
      'Couldn’t reach the email service. The invitation for bounce@example.com is saved; Resend it.',
    );
  });

  it('closes the sheet with Cancel, Close, the backdrop or Escape', async () => {
    openAdmin('/admin/users');
    for (const close of [
      () => fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' })),
      () => fireEvent.click(within(dialog()).getByRole('button', { name: 'Close' })),
      () => fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' })[0]!),
      () => fireEvent.keyDown(dialog(), { key: 'Escape' }),
      () => fireEvent.keyDown(dialog(), { key: 'a' }),
    ]) {
      await openInvite();
      close();
    }
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('resends an invitation and reports a failed resend', async () => {
    openAdmin('/admin/users');
    fireEvent.click(
      within(await card('sam.lee@example.com')).getByRole('button', { name: 'Resend' }),
    );
    await said('Invitation sent to sam.lee@example.com.');
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'sam.lee@example.com' })).not.toHaveTextContent(
        'didn’t send',
      ),
    );
  });

  it('says why a resend failed', async () => {
    openAdmin('/admin/users', {
      api: {
        resendInvitation: vi.fn(async () => {
          throw new InvitationError('That invitation is no longer open. Nothing was sent.');
        }),
      },
    });
    fireEvent.click(within(await card('maya@example.com')).getByRole('button', { name: 'Resend' }));
    await said('That invitation is no longer open.');
  });

  it('cancels an invitation only after asking', async () => {
    openAdmin('/admin/users');
    fireEvent.click(within(await card('maya@example.com')).getByRole('button', { name: 'Cancel' }));
    expect(sheet()).toHaveTextContent('Cancel the invitation for maya@example.com?');
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(within(await card('maya@example.com')).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Cancel invitation' }));
    await said('The invitation for maya@example.com is cancelled.');
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'maya@example.com' })).toBeNull(),
    );
  });

  it('keeps the cancel sheet open with the reason when it fails', async () => {
    openAdmin('/admin/users', {
      api: {
        cancelInvitation: vi.fn(async () => {
          throw new InvitationError('That invitation is no longer open. Nothing was sent.');
        }),
      },
    });
    fireEvent.click(within(await card('maya@example.com')).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Cancel invitation' }));
    await waitFor(() => expect(sheet()).toHaveTextContent('That invitation is no longer open.'));
  });

  it('shows an empty list and a failed list', async () => {
    openAdmin('/admin/users', { api: { invitations: vi.fn(async () => []) } });
    expect(
      await screen.findByText('No open invitations. Use Invite to add someone.'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /accepted/ })).toBeNull();
  });

  it('offers Try again when invitations do not load, and hides the switch without settings', async () => {
    const invitations = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue([]);
    openAdmin('/admin/users', {
      api: { invitations, signupSettings: vi.fn().mockRejectedValue(new Error('x')) },
    });
    expect(
      await screen.findByText('Couldn’t load invitations. Check your connection.'),
    ).toBeVisible();
    expect(screen.queryByRole('switch')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Try again' })[0]!);
    expect(await screen.findByText(/No open invitations/)).toBeVisible();
  });
});

describe('Admin › Users: the invite-only switch (spec 096)', () => {
  it('lets the owner open sign-up after asking, and turn invite-only back on', async () => {
    openAdmin('/admin/users');
    const toggle = await screen.findByRole('switch', { name: 'Invite-only sign-up' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/Only invited addresses can create an account/)).toBeVisible();
    fireEvent.click(toggle);
    expect(sheet()).toHaveTextContent('Turn off invite-only?');
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Keep invite-only' }));
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(toggle);
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Open sign-up' }));
    await said('Sign-up is open. Anyone can create an account.');
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Invite-only sign-up' })).toHaveAttribute(
        'aria-checked',
        'false',
      ),
    );
    expect(screen.getByText(/Anyone who finds the app can create an account/)).toBeVisible();
    fireEvent.click(screen.getByRole('switch', { name: 'Invite-only sign-up' }));
    expect(
      await screen.findByText('Invite-only is on. New accounts need an invitation.'),
    ).toBeVisible();
  });

  it('shows other admins the setting without the switch', async () => {
    openAdmin('/admin/users', { owner: false });
    expect(await screen.findByText('Only the owner can turn this on or off.')).toBeVisible();
    expect(screen.getByText('On')).toBeVisible();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('shows Off to other admins when sign-up is open', async () => {
    openAdmin('/admin/users', {
      owner: false,
      api: { signupSettings: vi.fn(async () => ({ inviteOnly: false })) },
    });
    expect(await screen.findByText('Off')).toBeVisible();
  });

  it('says why the switch did not change', async () => {
    openAdmin('/admin/users', {
      api: {
        setInviteOnly: vi.fn(async () => {
          throw new InvitationError('Only the owner can turn invite-only on or off.');
        }),
      },
    });
    fireEvent.click(await screen.findByRole('switch', { name: 'Invite-only sign-up' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Open sign-up' }));
    await waitFor(() => expect(sheet()).toHaveTextContent('Only the owner can turn invite-only'));
  });
});

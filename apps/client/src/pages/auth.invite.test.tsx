import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeClient, googleSession, type FakeClient } from '../../tests/fakes';
import { App } from '../App';
import { demoServices } from '../data/backend';

// Spec 096 on the reader's side, through the whole app against a fake Supabase client.
let fake: FakeClient;

const tokenFor = (email: string) =>
  vi.fn(
    async () =>
      new Response(
        JSON.stringify({ scope: 'https://www.googleapis.com/auth/gmail.readonly', email }),
      ),
  );

beforeEach(() => {
  window.sessionStorage.clear();
  fake = fakeClient();
  vi.stubGlobal('fetch', tokenFor('maya@example.com'));
});

const start = (path: string) => {
  window.history.replaceState({}, '', path);
  return render(<App backend={{ kind: 'supabase', client: fake.client, ...demoServices() }} />);
};
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))));
const signal = async (event: string, session: ReturnType<typeof googleSession> | null) => {
  await act(async () => fake.emit(event, session));
  await settle();
};
const maya = () => {
  const session = googleSession({ provider_refresh_token: null });
  (session.user as { email?: string }).email = 'maya@example.com';
  (session.user as { identities?: unknown }).identities = [
    { provider: 'email', identity_data: { email: 'maya@example.com' } },
  ];
  return session;
};

describe('the invitation email’s sign-in page', () => {
  it('says you’re invited, fills in the address and opens Google on it', async () => {
    start('/sign-in?invite=Maya%40Example.com');
    await signal('INITIAL_SESSION', null);
    expect(screen.getByRole('heading', { name: 'You’re invited' })).toBeInTheDocument();
    expect(screen.getByText('maya@example.com', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveValue('maya@example.com');
    expect(window.sessionStorage.getItem('invite-for')).toBe('maya@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() =>
      expect(fake.auth.signInWithOAuth).toHaveBeenCalledWith({
        provider: 'google',
        options: expect.objectContaining({
          queryParams: expect.objectContaining({ login_hint: 'maya@example.com' }),
        }),
      }),
    );
  });

  it('ignores an invite value that is not an address', async () => {
    start('/sign-in?invite=nope');
    await signal('INITIAL_SESSION', null);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveValue('');
  });

  it('explains a wrong Google account after coming back', async () => {
    window.sessionStorage.setItem('invite-for', 'maya@example.com');
    start('/sign-in?error=server_error&error_description=invite_only%3Aother%40gmail.com');
    await signal('INITIAL_SESSION', null);
    expect(screen.getByRole('heading', { name: 'You’re invited' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Your invitation is for maya@example.com, but you chose other@gmail.com',
    );
  });
});

describe('uninvited sign-up', () => {
  it('refuses the sign-in email with the invite-only notice', async () => {
    fake.auth.signInWithOtp.mockResolvedValueOnce({
      error: Object.assign(new Error('invite_only:ana@example.com'), { status: 403 }),
    });
    start('/sign-in');
    await signal('INITIAL_SESSION', null);
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'News reader is invite-only, and there’s no invitation for ana@example.com.',
      ),
    );
    expect(screen.getByRole('alert')).not.toHaveTextContent('Couldn’t send the email');
    expect(screen.getByLabelText('Email address')).toHaveValue('ana@example.com');
  });

  it('explains a Google account with no invitation', async () => {
    start('/sign-in#error=server_error&error_description=invite_only%3Aana.b%40gmail.com');
    await signal('INITIAL_SESSION', null);
    expect(screen.getByRole('status')).toHaveTextContent(
      'there’s no invitation for the Google account ana.b@gmail.com.',
    );
  });
});

describe('Gmail is only the reader’s own address', () => {
  it('opens Google on the own address and refuses another account on the way back', async () => {
    start('/settings');
    await signal('INITIAL_SESSION', maya());
    fireEvent.click(screen.getByRole('button', { name: 'Connect Gmail' }));
    await waitFor(() =>
      expect(fake.auth.linkIdentity).toHaveBeenCalledWith({
        provider: 'google',
        options: expect.objectContaining({
          queryParams: expect.objectContaining({ login_hint: 'maya@example.com' }),
        }),
      }),
    );
    vi.stubGlobal('fetch', tokenFor('other@gmail.com'));
    await signal('USER_UPDATED', { ...maya(), provider_refresh_token: 'r' } as never);
    expect(screen.getByRole('status')).toHaveTextContent(
      'You chose other@gmail.com. Connect maya@example.com instead',
    );
    expect(fake.rpc).not.toHaveBeenCalledWith('connect_gmail', expect.anything());
  });

  it('reads a refused second account as the wrong Gmail, and forgets it on sign-out', async () => {
    window.sessionStorage.setItem('gmail-for', 'maya@example.com');
    start('/settings?error=server_error&error_description=invite_only%3Aother%40gmail.com');
    await signal('INITIAL_SESSION', maya());
    expect(screen.getByRole('status')).toHaveTextContent(
      'You chose other@gmail.com. Connect maya@example.com instead',
    );
    window.sessionStorage.setItem('gmail-for', 'maya@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(fake.auth.signOut).toHaveBeenCalled());
    await settle();
    expect(window.sessionStorage.getItem('gmail-for')).toBeNull();
  });

  it('says another account when the refusal names none', async () => {
    window.sessionStorage.setItem('gmail-for', 'maya@example.com');
    start('/settings?error=server_error&error_description=invite_only%3A');
    await signal('INITIAL_SESSION', maya());
    expect(screen.getByRole('status')).toHaveTextContent('You chose another account.');
  });
});

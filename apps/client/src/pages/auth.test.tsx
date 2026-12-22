import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeClient, googleSession, type FakeClient } from '../../tests/fakes';
import { App } from '../App';
import { demoServices } from '../data/backend';
import { AFTER_SIGN_IN } from '../shell/AppContext';

// Sign-in and Gmail controls against a fake Supabase client, through the whole app.
let fake: FakeClient;

const granted = () =>
  vi.fn(
    async () =>
      new Response(JSON.stringify({ scope: 'https://www.googleapis.com/auth/gmail.readonly' })),
  );

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState({}, '', '/sign-in');
  fake = fakeClient();
  vi.stubGlobal('fetch', granted());
});

const start = (path = '/sign-in') => {
  window.history.replaceState({}, '', path);
  return render(<App backend={{ kind: 'supabase', client: fake.client, ...demoServices() }} />);
};
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))));
const signal = async (event: string, session: ReturnType<typeof googleSession> | null) => {
  await act(async () => fake.emit(event, session));
  await settle();
};
const toSettings = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /^Settings/ }));
  await settle();
};

describe('sign-in page', () => {
  it('waits for the session, then shows Google, the email link and the unverified-app note', async () => {
    start();
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
    await signal('INITIAL_SESSION', null);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Email me a sign-in link' })).toBeInTheDocument();
    expect(screen.getByText(/unverified/)).toBeInTheDocument();
  });

  it('signs in with Google, saves the Gmail connection and goes to the feed', async () => {
    start();
    await signal('INITIAL_SESSION', null);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() => expect(fake.auth.signInWithOAuth).toHaveBeenCalled());
    fake.setRow({
      email: 'chris@gmail.com',
      connected_at: '2026-12-09T12:00:00Z',
      needs_reconnect_since: null,
    });
    await signal('SIGNED_IN', googleSession());
    expect(fake.rpc).toHaveBeenCalledWith(
      'connect_gmail',
      expect.objectContaining({ gmail_email: 'chris@gmail.com' }),
    );
    expect(window.location.pathname).toBe('/feed');
    await toSettings();
    expect(screen.getByRole('status')).toHaveTextContent('Gmail connected: chris@gmail.com');
    expect(
      screen.getByText('chris@gmail.com', { selector: '.nr-settings__email' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Disconnect Gmail' })).toBeInTheDocument();
    // The reconnect message and button show only after Google stops the connection.
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Connect Gmail' })).toBeNull();
  });

  it('returns to where the reader was headed', async () => {
    start('/sources');
    await signal('INITIAL_SESSION', null);
    expect(window.location.pathname).toBe('/sign-in');
    await signal('SIGNED_IN', googleSession());
    expect(window.location.pathname).toBe('/sources');
    expect(sessionStorage.getItem(AFTER_SIGN_IN)).toBeNull();
  });

  it('says Gmail was not connected when Google gave no token', async () => {
    start();
    await signal('INITIAL_SESSION', null);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() => expect(fake.auth.signInWithOAuth).toHaveBeenCalled());
    await signal('SIGNED_IN', googleSession({ provider_refresh_token: null }));
    await toSettings();
    expect(screen.getByRole('status')).toHaveTextContent('Gmail wasn’t connected');
    expect(fake.rpc).not.toHaveBeenCalled();
    expect(screen.getByText('Connect Gmail to add newsletters to your feed')).toBeInTheDocument();
  });

  it('sends an email link and says to check email', async () => {
    start();
    await signal('INITIAL_SESSION', null);
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'a@b.co' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Check your email'));
    expect(screen.getByRole('status')).toHaveTextContent('a@b.co');
    expect(fake.auth.signInWithOtp).toHaveBeenCalled();
  });

  it('signs in with the code from the email (spec 053)', async () => {
    start();
    await signal('INITIAL_SESSION', null);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'a@b.co' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    const field = await screen.findByLabelText('Code from the email');
    fireEvent.change(field, { target: { value: '123 456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with code' }));
    await waitFor(() =>
      expect(fake.auth.verifyOtp).toHaveBeenCalledWith({
        email: 'a@b.co',
        token: '123456',
        type: 'email',
      }),
    );
    fake.auth.verifyOtp.mockResolvedValueOnce({
      error: Object.assign(new Error('x'), { status: 403 }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with code' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('That code didn’t work.'),
    );
  });

  it('reports a failed link without claiming it was sent', async () => {
    fake.auth.signInWithOtp.mockResolvedValueOnce({ error: new Error('x') });
    start();
    await signal('INITIAL_SESSION', null);
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'a@b.co' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t send the email'),
    );
    expect(screen.queryByText('Check your email')).toBeNull();
  });

  it('shows an expired link message and clears the address', async () => {
    start('/sign-in#error=access_denied&error_code=otp_expired');
    await signal('INITIAL_SESSION', null);
    expect(screen.getByRole('status')).toHaveTextContent('That link no longer works');
    expect(window.location.hash).toBe('');
  });

  it('says the account is suspended after the server refused it (spec 078)', async () => {
    start('/sign-in?suspended=1');
    await signal('INITIAL_SESSION', null);
    expect(
      screen.getByText(/This account is suspended\. Nothing was deleted\./),
    ).toBeInTheDocument();
  });

  it('shows declined consent', async () => {
    start('/sign-in?error=access_denied');
    await signal('INITIAL_SESSION', null);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Gmail wasn’t connected because permission was declined',
    );
  });
});

describe('settings', () => {
  it('connects Gmail later and comes back to settings', async () => {
    start('/settings');
    await signal('INITIAL_SESSION', {
      ...googleSession(),
      provider_refresh_token: null,
      user: { id: 'u', email: 'me@x.co' },
    } as never);
    expect(screen.getByText('me@x.co', { selector: '.nr-settings__email' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Connect Gmail' }));
    await waitFor(() => expect(fake.auth.linkIdentity).toHaveBeenCalled());
    expect(sessionStorage.getItem(AFTER_SIGN_IN)).toBe('/settings');
  });

  it('flags a connection that needs reconnecting', async () => {
    fake.setRow({
      email: 'a@gmail.com',
      connected_at: '2026-12-09T12:00:00Z',
      needs_reconnect_since: '2026-12-10T00:00:00Z',
    });
    start('/settings');
    await signal('INITIAL_SESSION', googleSession());
    expect(screen.getByRole('alert')).toHaveTextContent('Reconnect Gmail to get new newsletters');
    expect(screen.getByRole('button', { name: 'Connect Gmail' })).toBeInTheDocument();
  });

  it('disconnects after saying newsletters go too, then shows not connected', async () => {
    fake.setRow({
      email: 'a@gmail.com',
      connected_at: '2026-12-09T12:00:00Z',
      needs_reconnect_since: null,
    });
    start('/settings');
    await signal('INITIAL_SESSION', googleSession());
    fake.setRow(null);
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect Gmail' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Disconnect Gmail?' });
    expect(dialog).toHaveTextContent(
      'deletes your newsletters, including saved ones, and your sender list',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(fake.rpc).not.toHaveBeenCalledWith('disconnect_gmail');
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect Gmail' }));
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Gmail disconnected'));
    expect(fake.rpc).toHaveBeenCalledWith('disconnect_gmail');
    expect(
      await screen.findByText('Connect Gmail to add newsletters to your feed'),
    ).toBeInTheDocument();
  });

  it('signs out to the sign-in page and unsubscribes on unmount', async () => {
    const { unmount } = start('/settings');
    await signal('INITIAL_SESSION', googleSession());
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(fake.auth.signOut).toHaveBeenCalled());
    await signal('SIGNED_OUT', null);
    expect(window.location.pathname).toBe('/sign-in');
    unmount();
    expect(fake.unsubscribe).toHaveBeenCalled();
  });
});

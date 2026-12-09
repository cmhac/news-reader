import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeClient, googleSession, type FakeClient } from '../../tests/fakes';
import { SignIn } from './SignIn';

let fake: FakeClient;
const getClient = vi.fn();
vi.mock('../auth/supabase', () => ({ getClient: () => getClient() }));
vi.mock('@ionic/react', () => {
  type Kids = { children: ReactNode };
  return {
    IonPage: ({ children }: Kids) => <div>{children}</div>,
    IonHeader: ({ children }: Kids) => <div>{children}</div>,
    IonToolbar: ({ children }: Kids) => <div>{children}</div>,
    IonTitle: ({ children }: Kids) => <h1>{children}</h1>,
    IonContent: ({ children }: Kids) => <main>{children}</main>,
  };
});

const granted = () =>
  vi.fn(
    async () =>
      new Response(JSON.stringify({ scope: 'https://www.googleapis.com/auth/gmail.readonly' })),
  );

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState({}, '', '/sign-in');
  fake = fakeClient();
  getClient.mockReset();
  getClient.mockReturnValue(fake.client);
  vi.stubGlobal('fetch', granted());
});

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))));
const signal = async (event: string, session: ReturnType<typeof googleSession> | null) => {
  await act(async () => fake.emit(event, session));
  await settle();
};

describe('SignIn page', () => {
  it('says which setting is missing when not configured', () => {
    getClient.mockImplementation(() => {
      throw new Error('Missing configuration: VITE_SUPABASE_URL');
    });
    render(<SignIn />);
    expect(screen.getByRole('alert')).toHaveTextContent('Missing configuration: VITE_SUPABASE_URL');
  });

  it('shows loading, then the signed-out controls with the unverified-app note', async () => {
    render(<SignIn />);
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    await signal('INITIAL_SESSION', null);
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Email me a link' })).toBeInTheDocument();
    expect(screen.getByText(/unverified app/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connect Gmail' })).toBeNull();
  });

  it('signs in with Google, then saves the connection and shows the address', async () => {
    render(<SignIn />);
    await signal('INITIAL_SESSION', null);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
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
    expect(screen.getByRole('status')).toHaveTextContent('Gmail connected: chris@gmail.com.');
    expect(screen.getByText(/Signed in as chris@gmail.com/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Disconnect Gmail' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connect Gmail' })).toBeNull();
  });

  it('tells the reader Gmail was not connected when Google gave no token', async () => {
    render(<SignIn />);
    await signal('INITIAL_SESSION', null);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
    await waitFor(() => expect(fake.auth.signInWithOAuth).toHaveBeenCalled());
    await signal('SIGNED_IN', googleSession({ provider_refresh_token: null }));
    expect(screen.getByRole('status')).toHaveTextContent('Gmail was not connected');
    expect(fake.rpc).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Connect Gmail' })).toBeInTheDocument();
    expect(screen.getByText('Gmail is not connected.')).toBeInTheDocument();
  });

  it('does not report a connection result on an ordinary reload', async () => {
    render(<SignIn />);
    await signal('INITIAL_SESSION', googleSession());
    expect(screen.queryByRole('status')).toBeNull();
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('sends an email link and says to check email', async () => {
    render(<SignIn />);
    await signal('INITIAL_SESSION', null);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'a@b.co' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a link' }));
    await waitFor(() =>
      expect(screen.getByText('Check your email for the sign-in link.')).toBeInTheDocument(),
    );
    expect(fake.auth.signInWithOtp).toHaveBeenCalled();
  });

  it('reports a failed link without claiming it was sent', async () => {
    fake.auth.signInWithOtp.mockResolvedValueOnce({ error: new Error('x') });
    render(<SignIn />);
    await signal('INITIAL_SESSION', null);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'a@b.co' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a link' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Could not send the link'),
    );
    expect(screen.queryByText('Check your email for the sign-in link.')).toBeNull();
  });

  it('shows an expired link message and clears the address', async () => {
    window.history.replaceState({}, '', '/sign-in#error=access_denied&error_code=otp_expired');
    render(<SignIn />);
    await signal('INITIAL_SESSION', null);
    expect(screen.getByRole('status')).toHaveTextContent('That link is no longer valid');
    expect(window.location.hash).toBe('');
  });

  it('shows declined consent', async () => {
    window.history.replaceState({}, '', '/sign-in?error=access_denied');
    render(<SignIn />);
    await signal('INITIAL_SESSION', null);
    expect(screen.getByRole('status')).toHaveTextContent('Gmail permission was declined');
  });

  it('a link sign-in has no Gmail connection, then connects later and shows the address', async () => {
    render(<SignIn />);
    await signal('INITIAL_SESSION', {
      ...googleSession(),
      provider_refresh_token: null,
      user: { id: 'u', email: 'me@x.co' },
    } as never);
    expect(screen.getByText(/Signed in as me@x.co/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Connect Gmail' }));
    await waitFor(() => expect(fake.auth.linkIdentity).toHaveBeenCalled());
  });

  it('flags a connection that needs reconnecting', async () => {
    fake.setRow({
      email: 'a@gmail.com',
      connected_at: '2026-12-09T12:00:00Z',
      needs_reconnect_since: '2026-12-10T00:00:00Z',
    });
    render(<SignIn />);
    await signal('INITIAL_SESSION', googleSession());
    expect(screen.getByRole('alert')).toHaveTextContent('Connect Gmail again');
    expect(screen.getByRole('button', { name: 'Connect Gmail' })).toBeInTheDocument();
  });

  it('disconnects after saying newsletters go too, then shows not connected', async () => {
    fake.setRow({
      email: 'a@gmail.com',
      connected_at: '2026-12-09T12:00:00Z',
      needs_reconnect_since: null,
    });
    render(<SignIn />);
    await signal('INITIAL_SESSION', googleSession());
    expect(
      screen.getByText('Disconnecting also removes your stored newsletters.'),
    ).toBeInTheDocument();
    fake.setRow(null);
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect Gmail' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Gmail disconnected'));
    expect(fake.rpc).toHaveBeenCalledWith('disconnect_gmail');
    await waitFor(() => expect(screen.getByText('Gmail is not connected.')).toBeInTheDocument());
  });

  it('signs out and unsubscribes on unmount', async () => {
    const { unmount } = render(<SignIn />);
    await signal('INITIAL_SESSION', googleSession());
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(fake.auth.signOut).toHaveBeenCalled());
    unmount();
    expect(fake.unsubscribe).toHaveBeenCalled();
  });
});

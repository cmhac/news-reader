import { useState, type FormEvent } from 'react';
import { useConnection } from '../auth/useConnection';
import { getClient } from '../auth/supabase';
import { Page } from './Page';
import './bare.css';

/** Bare connect page: not the designed sign-in screens. */
export function SignIn() {
  let configError: string | null = null;
  let client: ReturnType<typeof getClient> | null = null;
  try {
    client = getClient();
  } catch (error) {
    configError = (error as Error).message;
  }
  return (
    <Page title="Sign in">
      {client ? <Controls client={client} /> : <p role="alert">{configError}</p>}
    </Page>
  );
}

function Controls({ client }: { client: ReturnType<typeof getClient> }) {
  const state = useConnection(client);
  const [email, setEmail] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    state.sendLink(email);
  };

  if (state.loading) {
    return <p>Loading…</p>;
  }
  const { connection } = state;
  return (
    <div className="bare">
      {state.message && <p role="status">{state.message}</p>}
      {state.signedInAs === null ? (
        <>
          <p>Gmail is not connected. Sign in to begin.</p>
          <p>
            Google may show an “unverified app” warning. This app has not been through Google’s
            review yet; choose Advanced, then continue.
          </p>
          <button type="button" className="primary" onClick={state.signInWithGoogle}>
            Sign in with Google
          </button>
          <form onSubmit={submit}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <button type="submit">Email me a link</button>
          </form>
          {state.linkSent && <p role="status">Check your email for the sign-in link.</p>}
        </>
      ) : (
        <>
          <p>Signed in as {state.signedInAs}.</p>
          {connection ? (
            <>
              <p>
                Gmail connected: {connection.email}, since{' '}
                {new Date(connection.connectedAt).toLocaleString()}.
              </p>
              {connection.needsReconnectSince && (
                <p role="alert">Google stopped the connection. Connect Gmail again.</p>
              )}
              {connection.needsReconnectSince && (
                <button type="button" className="primary" onClick={state.connect}>
                  Connect Gmail
                </button>
              )}
              <button type="button" onClick={state.disconnect}>
                Disconnect Gmail
              </button>
              <p>Disconnecting also removes your stored newsletters.</p>
            </>
          ) : (
            <>
              <p>Gmail is not connected.</p>
              <button type="button" className="primary" onClick={state.connect}>
                Connect Gmail
              </button>
            </>
          )}
          <button type="button" onClick={state.signOut}>
            Sign out
          </button>
        </>
      )}
    </div>
  );
}

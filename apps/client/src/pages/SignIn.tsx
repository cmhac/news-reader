import { Button } from '@news-reader/ui';
import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { ConfigError } from '../shell/ConfigError';
import { AFTER_SIGN_IN, useApp } from '../shell/AppContext';

/** The styled sign-in page. Signed-in readers go on to where they were headed. */
export function SignIn() {
  const app = useApp();
  const [email, setEmail] = useState('');
  if (app.kind === 'error') return <ConfigError message={app.message} />;
  const { reader, demo } = app;
  if (reader.loading) return <main className="nr-signin" aria-busy="true" />;
  // The sample app stays on this page so the layout checks can see it.
  if (reader.signedInAs !== null && !demo) {
    const target = sessionStorage.getItem(AFTER_SIGN_IN) ?? '/feed';
    sessionStorage.removeItem(AFTER_SIGN_IN);
    return <Navigate to={target} replace />;
  }
  const submit = (event: FormEvent) => {
    event.preventDefault();
    reader.sendLink(email);
  };
  return (
    <main className="nr-signin">
      <p className="nr-label">News reader</p>
      <h1 className="nr-signin__title">Your outlets and newsletters, newest first.</h1>
      <p className="nr-text">Sign in to see your feed.</p>
      {reader.message ? (
        <p role="status" className="nr-message">
          {reader.message}
        </p>
      ) : null}
      <Button variant="primary" onClick={reader.signInWithGoogle}>
        Sign in with Google
      </Button>
      <p className="nr-signin__note">
        Google may warn that the app is unverified. It has not been through Google’s review yet:
        choose Advanced, then continue.
      </p>
      <form onSubmit={submit}>
        <label htmlFor="email">Or get a sign-in link by email</label>
        <input
          id="email"
          className="nr-input"
          type="email"
          required
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Button type="submit">Email me a link</Button>
        {reader.linkSent ? (
          <p role="status" className="nr-text">
            Check your email for the sign-in link.
          </p>
        ) : null}
      </form>
    </main>
  );
}

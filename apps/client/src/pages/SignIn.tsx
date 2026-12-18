import { useEffect } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { invitedAddress, rememberInvite } from '../auth/inviteOnly';
import { AFTER_SIGN_IN, useApp } from '../shell/AppContext';
import { PublicPage } from './PublicPage';
import { SignInArea } from './SignInArea';

const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The invited address from the invitation email's button, or the one kept across Google (spec 096). */
function useInvited(params: URLSearchParams): string | undefined {
  const fromLink = (params.get('invite') ?? '').trim().toLowerCase();
  const valid = ADDRESS.test(fromLink) ? fromLink : '';
  useEffect(() => {
    if (valid) rememberInvite(valid);
  }, [valid]);
  return valid || invitedAddress() || undefined;
}

/** The sign-in page (spec 026 US2). Signed-in readers go on to where they were headed. */
export function SignIn() {
  const app = useApp();
  const [params] = useSearchParams();
  const suspended = params.get('suspended') === '1';
  const invited = useInvited(params);
  if (app.kind === 'ready') {
    const { reader, demo } = app;
    if (reader.loading) return <div className="nr-public" aria-busy="true" />;
    // The sample app stays on this page so the layout checks can see it.
    if (reader.signedInAs !== null && !demo) {
      const target = sessionStorage.getItem(AFTER_SIGN_IN) ?? '/feed';
      sessionStorage.removeItem(AFTER_SIGN_IN);
      return <Navigate to={target} replace />;
    }
  }
  return (
    <PublicPage footer="about">
      <div className="nr-signin-page">
        {invited ? (
          <>
            <h1 className="nr-public__title">You’re invited</h1>
            <p className="nr-public__dek">
              Create your account with <strong>{invited}</strong>: continue with that Google
              account, or get a sign-in email.
            </p>
          </>
        ) : (
          <>
            <h1 className="nr-public__title">Sign in</h1>
            <p className="nr-public__dek">
              Your outlets and newsletters are waiting, newest first.
            </p>
          </>
        )}
        {suspended ? (
          <p role="status" className="nr-message">
            This account is suspended. Nothing in it was deleted. Ask the person who runs the app to
            restore it.
          </p>
        ) : null}
        <SignInArea app={app} invited={invited} />
      </div>
    </PublicPage>
  );
}

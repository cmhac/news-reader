import { Navigate, useSearchParams } from 'react-router-dom';
import { AFTER_SIGN_IN, useApp } from '../shell/AppContext';
import { PublicPage } from './PublicPage';
import { SignInArea } from './SignInArea';

/** The sign-in page (spec 026 US2). Signed-in readers go on to where they were headed. */
export function SignIn() {
  const app = useApp();
  const [params] = useSearchParams();
  const suspended = params.get('suspended') === '1';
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
        <h1 className="nr-public__title">Sign in</h1>
        <p className="nr-public__dek">Your outlets and newsletters are waiting, newest first.</p>
        {suspended ? (
          <p role="status" className="nr-message">
            This account is suspended. Nothing in it was deleted. Ask the person who runs the app to
            restore it.
          </p>
        ) : null}
        <SignInArea app={app} />
      </div>
    </PublicPage>
  );
}

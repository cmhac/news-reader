import { Navigate } from 'react-router-dom';
import { useApp } from '../shell/AppContext';
import { ExampleFeed } from './ExampleFeed';
import { PublicPage } from './PublicPage';
import { SignInArea } from './SignInArea';

const POINTS = [
  {
    title: 'News from the source',
    body: 'Stories come from outlets’ official Bluesky accounts: the posts where they share their own links.',
  },
  {
    title: 'Your newsletters, kept private',
    body: 'Connect Gmail and approve the senders you want. News reader keeps only their newsletters, plus a short preview while you decide. Other mail is never stored.',
  },
  {
    title: 'Read at the publisher',
    body: 'Every story opens on the outlet’s own site, where your subscriptions and sign-ins work. No article text is copied.',
  },
];

/** The public front page (spec 026 US1, US3). */
export function Landing() {
  const app = useApp();
  if (app.kind === 'ready') {
    if (app.reader.loading) return <div className="nr-public" aria-busy="true" />;
    // The sample app stays here so the layout checks and recordings can see the page.
    if (app.reader.signedInAs !== null && !app.demo) return <Navigate to="/feed" replace />;
  }
  return (
    <PublicPage wide>
      <div className="nr-landing">
        <div className="nr-landing__intro">
          <p className="nr-public__kicker">A personal news reader</p>
          <h1 className="nr-landing__title">Your news outlets and newsletters in one feed</h1>

          <div className="nr-landing__signin">
            <SignInArea app={app} />
          </div>
        </div>
        <div className="nr-landing__example">
          <ExampleFeed />
        </div>
      </div>
      <section className="nr-landing__how" aria-labelledby="nr-how">
        <h2 id="nr-how" className="nr-public__kicker nr-landing__how-title">
          How it works
        </h2>
        <ol className="nr-landing__points">
          {POINTS.map((p) => (
            <li key={p.title} className="nr-landing__point">
              <h3>{p.title}</h3>
              <p>{p.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </PublicPage>
  );
}

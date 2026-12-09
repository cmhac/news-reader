import { Link } from 'react-router-dom';
import { Page } from './Page';
import './bare.css';

export function Privacy() {
  return (
    <Page title="Privacy policy">
      <div className="bare">
        <h2>What we read from Gmail</h2>
        <p>
          If you connect Gmail, News reader asks for read-only access to your mailbox. It can never
          send, change or delete your email. It looks at your incoming messages to find newsletters.
          Messages that are not newsletters are discarded after the check and are never stored.
        </p>
        <h2>What we store</h2>
        <p>
          The first time a sender looks like a newsletter, it waits for your decision. Only
          newsletters from senders you approve are stored, for you alone. If you reject a sender,
          its stored newsletters are deleted at once. Your Google access credential is stored
          encrypted and is never shown to anyone, including you.
        </p>
        <h2>Images</h2>
        <p>Remote images in newsletters stay hidden until you allow them.</p>
        <h2>Disconnecting and deleting your data</h2>
        <p>
          Choose Disconnect Gmail on the <Link to="/sign-in">sign-in page</Link>. This deletes the
          stored credential, your Gmail connection and your stored newsletters immediately. You can
          also remove access at any time in your Google account settings.
        </p>
        <h2>The “unverified app” warning</h2>
        <p>
          Google shows a warning because this app has not yet been through Google’s review for apps
          that read Gmail. It does not mean anything is wrong with your account. The app is limited
          to a small number of people until the review is complete.
        </p>
      </div>
    </Page>
  );
}

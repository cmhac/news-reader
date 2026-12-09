import { Link } from 'react-router-dom';
import { Page } from './Page';
import './bare.css';

export function Home() {
  return (
    <Page title="News reader">
      <div className="bare">
        <p>
          News reader is a personal news and newsletter reader. It brings the sources you follow,
          and the newsletters you choose, into one list, newest first.
        </p>
        <p>
          <Link to="/sign-in">Sign in</Link> · <Link to="/privacy">Privacy policy</Link>
        </p>
      </div>
    </Page>
  );
}

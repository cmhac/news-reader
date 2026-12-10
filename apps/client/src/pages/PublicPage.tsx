import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './public.css';

interface PublicPageProps {
  children: ReactNode;
  /** The header's Privacy policy link (left out on the policy itself). */
  privacyInHeader?: boolean;
  /** The footer's first item: the app's name on the front page, a link back to it elsewhere. */
  footer?: 'name' | 'about';
  wide?: boolean;
}

/** The frame of the public pages (spec 026): wordmark header, main, footer with the privacy link. */
export function PublicPage({
  children,
  privacyInHeader = true,
  footer = 'name',
  wide = false,
}: PublicPageProps) {
  return (
    <div className="nr-public">
      <header className="nr-public__bar">
        <Link to="/" className="nr-public__wordmark">
          News reader
        </Link>
        {privacyInHeader ? (
          <Link to="/privacy" className="nr-public__link">
            Privacy policy
          </Link>
        ) : null}
      </header>
      <main className={`nr-public__main${wide ? ' nr-public__main--wide' : ''}`}>{children}</main>
      <footer className="nr-public__footer">
        {footer === 'name' ? (
          <span>News reader</span>
        ) : (
          <Link to="/" className="nr-public__link">
            About News reader
          </Link>
        )}
        <Link to="/privacy" className="nr-public__link">
          Privacy policy
        </Link>
      </footer>
    </div>
  );
}

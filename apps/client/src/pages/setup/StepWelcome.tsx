import { MailIcon } from '@news-reader/ui';
import type { ReactNode } from 'react';

const Icon = ({ children }: { children: ReactNode }) => (
  <span className="nr-setup__icon" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="nr-icon">
      {children}
    </svg>
  </span>
);

/** Step 1: what the app is, in three points (spec 062 FR-007). */
export function StepWelcome() {
  return (
    <>
      <h1 className="nr-setup__title">Welcome to News reader</h1>
      <p className="nr-setup__dek">
        Three quick steps and your feed is ready. You can skip any of them.
      </p>
      <ul className="nr-setup__points">
        <li className="nr-setup__point">
          <Icon>
            <path d="M4 6h16M4 12h16M4 18h10" />
          </Icon>
          <div>
            <p className="nr-setup__pointtitle">One feed, newest first</p>
            <p className="nr-setup__pointtext">
              News and your newsletters arrive together. Nothing is ranked or hidden from you.
            </p>
          </div>
        </li>
        <li className="nr-setup__point">
          <span className="nr-setup__icon" aria-hidden="true">
            <MailIcon />
          </span>
          <div>
            <p className="nr-setup__pointtitle">Two kinds, two colors</p>
            <p className="nr-setup__pointtext">
              <span className="nr-setup__news">Blue</span> marks news from outlets.{' '}
              <span className="nr-setup__letters">Red</span> marks newsletters from your Gmail.
            </p>
          </div>
        </li>
        <li className="nr-setup__point">
          <Icon>
            <rect x="4" y="4" width="7" height="7" />
            <rect x="13" y="4" width="7" height="7" />
            <rect x="4" y="13" width="7" height="7" />
            <rect x="13" y="13" width="7" height="7" />
          </Icon>
          <div>
            <p className="nr-setup__pointtitle">Sources is yours</p>
            <p className="nr-setup__pointtext">
              Choose outlets and approve newsletter senders there, any time.
            </p>
          </div>
        </li>
      </ul>
    </>
  );
}

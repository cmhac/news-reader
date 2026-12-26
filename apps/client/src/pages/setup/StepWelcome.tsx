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
      <p className="nr-setup__dek">Set up your feed in a few steps. You can skip any of them.</p>
      <ul className="nr-setup__points">
        <li className="nr-setup__point">
          <Icon>
            <path d="M4 6h16M4 12h16M4 18h10" />
          </Icon>
          <div>
            <p className="nr-setup__pointtitle">News and newsletters in one feed</p>
          </div>
        </li>
        <li className="nr-setup__point">
          <span className="nr-setup__icon" aria-hidden="true">
            <MailIcon />
          </span>
          <div>
            <p className="nr-setup__pointtitle">Colors show the type</p>
            <p className="nr-setup__pointtext">
              <span className="nr-setup__news">Blue</span> is news.{' '}
              <span className="nr-setup__letters">Red</span> is newsletters.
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
            <p className="nr-setup__pointtitle">Change it in Sources</p>
            <p className="nr-setup__pointtext">Choose outlets and review newsletters</p>
          </div>
        </li>
      </ul>
    </>
  );
}

import type { ReactNode } from 'react';
import '../state.css';

export interface ErrorStateProps {
  title: string;
  body?: string;
  actions?: ReactNode;
  /** "inline" is a banner for one failed source; "page" replaces the content, for example when offline. */
  tone?: 'inline' | 'page';
}

export function ErrorState({ title, body, actions, tone = 'page' }: ErrorStateProps) {
  const content = (
    <>
      {tone === 'inline' ? (
        <p className="nr-state__strong">{title}</p>
      ) : (
        <h2 className="nr-state__title">{title}</h2>
      )}
      {body ? <p className="nr-state__body">{body}</p> : null}
      {actions ? <div className="nr-state__actions">{actions}</div> : null}
    </>
  );
  return tone === 'inline' ? (
    <div role="status" className="nr-state nr-state--inline">
      {content}
    </div>
  ) : (
    <section className="nr-state nr-state--page">{content}</section>
  );
}

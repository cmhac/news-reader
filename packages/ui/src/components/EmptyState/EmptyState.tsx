import type { ReactNode } from 'react';
import '../state.css';

export interface EmptyStateProps {
  title: string;
  body?: string;
  actions?: ReactNode;
}

/** A calm "nothing here" state that says what the reader can do next. */
export function EmptyState({ title, body, actions }: EmptyStateProps) {
  return (
    <section className="nr-state nr-state--page">
      <h2 className="nr-state__title">{title}</h2>
      {body ? <p className="nr-state__body">{body}</p> : null}
      {actions ? <div className="nr-state__actions">{actions}</div> : null}
    </section>
  );
}

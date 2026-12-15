import type { SourceLogoKind } from '@news-reader/ui';

/** The unread count's class: bold in the source's type colour when there is something unread. */
export const countClass = (unread: number, kind: SourceLogoKind) =>
  unread > 0 ? `nr-count nr-count--some nr-count--${kind}` : 'nr-count';

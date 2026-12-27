/**
 * Where a one-source feed was opened from (spec 088). Sources and the outlet request page pass this
 * as the navigation state; the feed's back button reads it. It lives in the browser's history entry,
 * so a reload keeps it and the server never sees it.
 */
export type OriginPage = '/feed' | '/sources' | '/sources/discover';

export interface Origin {
  /** The page the back button returns to. */
  from: OriginPage;
  /** History entries between that page and the current feed entry. */
  steps: number;
}

const PAGES: readonly string[] = ['/feed', '/sources', '/sources/discover'];

/** The origin in a location's state, or null when there is none or it is not well formed. */
export function originFrom(state: unknown): Origin | null {
  if (typeof state !== 'object' || state === null) return null;
  const { from, steps } = state as { from?: unknown; steps?: unknown };
  if (typeof from !== 'string' || !PAGES.includes(from)) return null;
  if (typeof steps !== 'number' || !Number.isInteger(steps) || steps < 1) return null;
  return { from: from as OriginPage, steps };
}

/** The state for a navigation that adds one more history entry inside the same one-source feed. */
export const carry = (origin: Origin | null): Origin | undefined =>
  origin ? { ...origin, steps: origin.steps + 1 } : undefined;

/** The back button's accessible name. With no origin it goes to the full feed (spec 122). */
export const originLabel = (origin: Origin | null): string =>
  origin?.from === '/sources'
    ? 'Back to Sources'
    : origin?.from === '/sources/discover'
      ? 'Back to Discover'
      : 'Back to Feed';

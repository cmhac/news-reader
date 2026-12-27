export type Place = 'feed' | 'sources' | 'saved' | 'settings';
export const PLACES: readonly { id: Place; label: string }[] = [
  { id: 'feed', label: 'Feed' },
  { id: 'sources', label: 'Sources' },
  /** Saved newsletters (spec 100). */
  { id: 'saved', label: 'Collections' },
  { id: 'settings', label: 'Settings' },
];

export type Place = 'feed' | 'sources' | 'settings';
export const PLACES: readonly { id: Place; label: string }[] = [
  { id: 'feed', label: 'Feed' },
  { id: 'sources', label: 'Sources' },
  { id: 'settings', label: 'Settings' },
];

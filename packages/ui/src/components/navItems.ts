export type Place = 'feed' | 'sources' | 'saved' | 'settings' | 'admin';
export const PLACES: readonly { id: Place; label: string }[] = [
  { id: 'feed', label: 'Feed' },
  { id: 'sources', label: 'Sources' },
  /** Saved newsletters (spec 100). */
  { id: 'saved', label: 'Collections' },
  { id: 'settings', label: 'Settings' },
];
/** Shown after the other places, only to administrators (spec 078). */
export const ADMIN_PLACE: { id: Place; label: string } = { id: 'admin', label: 'Admin' };

/** The places to show: the admin place is added for administrators. */
export const placesFor = (admin: boolean) => (admin ? [...PLACES, ADMIN_PLACE] : PLACES);

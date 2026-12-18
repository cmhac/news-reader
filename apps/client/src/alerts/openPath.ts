/** Opens an app route by address: a tapped alert opens the feed (spec 102). */
export function openPath(path: string, location: Pick<Location, 'assign'> = window.location): void {
  location.assign(path);
}

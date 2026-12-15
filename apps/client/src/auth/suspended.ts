/** Suspended accounts (spec 078 research R2). The database refuses every Data API call from a
 * suspended reader with hint `suspended`, and Auth refuses a banned user with code `user_banned`.
 * Either one signs the reader out on this device and opens the sign-in page with a plain note. */

export const SUSPENDED_PATH = '/sign-in?suspended=1';

/** True when an error body says this account is suspended. */
export function saysSuspended(body: unknown): boolean {
  if (typeof body !== 'object' || body === null) return false;
  const b = body as Record<string, unknown>;
  return b.hint === 'suspended' || b.code === 'user_banned' || b.error_code === 'user_banned';
}

/** Wraps fetch so a refused, suspended request calls `onSuspended` once. Every response is
 * returned unchanged; only failed JSON answers are read, from a copy. */
export function suspensionFetch(base: typeof fetch, onSuspended: () => void): typeof fetch {
  let told = false;
  return async (input, init) => {
    const response = await base(input, init);
    if (!told && !response.ok && response.status < 500) {
      const body: unknown = await response
        .clone()
        .json()
        .catch(() => null);
      if (saysSuspended(body)) {
        told = true;
        onSuspended();
      }
    }
    return response;
  };
}

/**
 * Spec 089 research R3: the measure action fetches only http(s) addresses on public host names, so
 * it can never be pointed at an internal service. IP literals (any form the URL parser accepts),
 * single-label names, local suffixes, credentials and non-default ports are refused.
 */

const LOCAL_SUFFIXES = ['.localhost', '.local', '.internal', '.lan', '.home.arpa'];
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;

/** The parsed address when it may be fetched, otherwise null. */
export function publicUrl(input: string): URL | null {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username !== '' || url.password !== '' || url.port !== '') return null;
  const host = url.hostname;
  if (host.startsWith('[') || IPV4.test(host)) return null;
  if (!host.includes('.') || host === 'localhost') return null;
  if (LOCAL_SUFFIXES.some((suffix) => host.endsWith(suffix))) return null;
  return url;
}

/** How long one picture may take before it counts as broken. */
export const IMAGE_TIMEOUT_MS = 8000;

/**
 * Fetches each picture once, with no referrer, before the frame is written (the frame cannot run
 * scripts, so it cannot notice a broken picture itself). Resolves the addresses that failed.
 */
export function preloadImages(
  urls: readonly string[],
  { timeoutMs = IMAGE_TIMEOUT_MS }: { timeoutMs?: number } = {},
): Promise<Set<string>> {
  const failed = new Set<string>();
  return Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          const done = (ok: boolean) => {
            clearTimeout(timer);
            img.onload = null;
            img.onerror = null;
            if (!ok) failed.add(url);
            resolve();
          };
          const timer = setTimeout(() => done(false), timeoutMs);
          img.referrerPolicy = 'no-referrer';
          img.onload = () => done(true);
          img.onerror = () => done(false);
          img.src = url;
        }),
    ),
  ).then(() => failed);
}

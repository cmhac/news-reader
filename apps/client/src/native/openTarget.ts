/** Where an opened news or Bluesky item goes (spec 029, data-model "Open target"). */
export type OpenTarget = 'tab' | 'frame' | 'system' | 'none';

/** "native" covers the Android, iOS and desktop apps; "web" is the browser build. */
export type AppPlatform = 'web' | 'native';

export function openTarget(platform: AppPlatform, url: string | null | undefined): OpenTarget {
  let parsed: URL;
  try {
    parsed = new URL(url ?? '');
  } catch {
    return 'none';
  }
  if (platform === 'web') return 'tab';
  return parsed.protocol === 'https:' ? 'frame' : 'system';
}

import type { CapacitorConfig } from '@capacitor/cli';

/** One app identity for the Android, iOS and desktop shells (spec 027, clarify Q1). */
export const APP_ID = 'io.chrishacker.newsreader';
export const APP_NAME = 'News reader';
/** The shells load the bundled web build, never a remote address (clarify Q2). */
export const WEB_DIR = 'dist';

/**
 * The Capacitor configuration. Web view inspection is on for test and debug builds so tools can
 * drive the app, and off when NR_RELEASE=1 is set for a release build (FR-005). No
 * allowNavigation: outside sites open in the system browser, never inside the shell (FR-007).
 */
export function capacitorConfig(env: Record<string, string | undefined>): CapacitorConfig {
  const debugging = env.NR_RELEASE !== '1';
  return {
    appId: APP_ID,
    appName: APP_NAME,
    webDir: WEB_DIR,
    android: { webContentsDebuggingEnabled: debugging },
    ios: { webContentsDebuggingEnabled: debugging },
  };
}

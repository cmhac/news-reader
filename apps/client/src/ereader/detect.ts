/**
 * Recognising an e-reader (spec 087 R1). Browsers have no "e-ink screen" signal, so the app reads
 * the device model and compares it with known e-reader models, on the device only (FR-011).
 * Models are lower-cased Android Build.MODEL values from KOReader's device table
 * (koreader/android-luajit-launcher, DeviceInfo.kt).
 */
const EREADER_MODELS: RegExp[] = [
  // Onyx Boox
  /^poke\d\w*$/,
  /^poke_?pro$/,
  /^tagus_pokep$/,
  /^noteair\d?\w*$/,
  /^note(s|x2|pro|max|\d)?$/,
  /^mc_note\d$/,
  /^nova(\d|air|pro)\w*$/,
  /^nova$/,
  /^leaf\d?\w*$/,
  /^palma\d?\w*$/,
  /^page$/,
  /^go\d+\w*$/,
  /^gocolor\d\w*$/,
  /^tabultra\w*$/,
  /^tabxc$/,
  /^max(lumi|2pro|\d)?\w*$/,
  /^kon_tiki\d?$/,
  /^(darwin|faraday|galileo|livingstone|lomonosov|edison)\d*$/,
  /^jdread$/,
  // Tolino, PocketBook, Meebook, inkBOOK, Hisense, others
  /^tolino\b.*$/,
  /^pocketbook\b.*$/,
  /^pb\d{3}\w*$/,
  /^meebook\b.*$/,
  /^inkbook\w*$/,
  /^prime\w*hd$/,
  /^hitv205n$/,
  /^ainote$/,
];

/** True when the reported device model is a known e-reader. */
export function isEreaderModel(model: string | null | undefined): boolean {
  const m = (model ?? '').trim().toLowerCase();
  return m !== '' && EREADER_MODELS.some((re) => re.test(m));
}

/**
 * The model in an Android user agent ("Android 11; Poke5P Build/…"). Chrome sends "K" since
 * Chrome 110; the Android WebView (our app shell) still sends the real model.
 */
export function modelFromUserAgent(ua: string): string | null {
  const match = /Android [\d.]+; ([^;)]+?)(?: Build\/|;|\))/.exec(ua);
  return match?.[1]?.trim() ?? null;
}

interface UaData {
  getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string }>;
}

export interface DetectEnv {
  search: string;
  userAgent: string;
  userAgentData?: UaData;
  matchMedia?: (query: string) => { matches: boolean };
}

const browserEnv = (): DetectEnv => ({
  search: window.location.search,
  userAgent: navigator.userAgent,
  userAgentData: (navigator as Navigator & { userAgentData?: UaData }).userAgentData,
  matchMedia: typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : undefined,
});

/**
 * Whether this device looks like an e-reader. `?ereader=1|0` in the address decides for tests and
 * the demo. Then Chrome's model, the WebView's model, and last a screen that reports slow updates.
 */
export async function detectEreader(env: DetectEnv = browserEnv()): Promise<boolean> {
  const forced = new URLSearchParams(env.search).get('ereader');
  if (forced === '1') return true;
  if (forced === '0') return false;
  try {
    const values = await env.userAgentData?.getHighEntropyValues?.(['model']);
    if (isEreaderModel(values?.model)) return true;
  } catch {
    // The browser may refuse; the user agent and media query still count.
  }
  if (isEreaderModel(modelFromUserAgent(env.userAgent))) return true;
  return env.matchMedia?.('(update: slow)').matches ?? false;
}

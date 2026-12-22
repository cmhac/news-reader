/** Specs 097 and 114: the four text sizes, kept on each device (never sent to the server). */
export const TEXT_SIZE_KEY = 'nr.textSize';

export const TEXT_SIZES = [
  { key: 'small', label: 'Small', scale: 0.9 },
  { key: 'default', label: 'Default', scale: 1 },
  { key: 'large', label: 'Large', scale: 1.2 },
  { key: 'xlarge', label: 'Extra large', scale: 1.45 },
] as const;

export type TextSizeKey = (typeof TEXT_SIZES)[number]['key'];

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** A saved value, or Default for anything unknown, empty or missing. */
export function parseTextSize(value: string | null | undefined): TextSizeKey {
  return TEXT_SIZES.find((s) => s.key === value)?.key ?? 'default';
}

export const scaleOf = (key: TextSizeKey): number =>
  TEXT_SIZES.find((s) => s.key === key)?.scale ?? 1;

export function readTextSize(store: Store | null): TextSizeKey {
  try {
    return parseTextSize(store?.getItem(TEXT_SIZE_KEY));
  } catch {
    return 'default';
  }
}

export function writeTextSize(store: Store | null, key: TextSizeKey): void {
  try {
    store?.setItem(TEXT_SIZE_KEY, key);
  } catch {
    // Private browsing may refuse storage; the size still applies for this visit.
  }
}

/** Every --nr-text-* token (the app's own text) multiplies by this property. */
export function applyTextScale(root: HTMLElement, key: TextSizeKey): void {
  root.style.setProperty('--nr-text-scale', String(scaleOf(key)));
}

/** Spec 114: the size each newsletter was given, by sender (or issue); Default is not kept. */
export const LETTER_SIZES_KEY = 'nr.letterTextSizes';

function letterSizes(store: Store | null): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(LETTER_SIZES_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function readLetterSize(store: Store | null, newsletter: string): TextSizeKey {
  const saved = letterSizes(store)[newsletter];
  return parseTextSize(typeof saved === 'string' ? saved : null);
}

/** False when the device did not keep the choice. */
export function writeLetterSize(
  store: Store | null,
  newsletter: string,
  size: TextSizeKey,
): boolean {
  if (!store) return false;
  const sizes = letterSizes(store);
  if (size === 'default') delete sizes[newsletter];
  else sizes[newsletter] = size;
  try {
    store.setItem(LETTER_SIZES_KEY, JSON.stringify(sizes));
    return true;
  } catch {
    return false;
  }
}

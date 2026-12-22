import { useCallback, useSyncExternalStore } from 'react';
import { deviceStorage } from './displayMode';
import {
  LETTER_SIZES_KEY,
  TEXT_SIZES,
  readLetterSize,
  scaleOf,
  writeLetterSize,
  type TextSizeKey,
} from './textSize';

const listeners = new Set<() => void>();
/** Choices the device refused to store, so they still apply until the app closes. */
const unsaved = new Map<string, TextSizeKey>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === LETTER_SIZES_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
};

/** One newsletter's own text size (spec 114): the email only, never the app's text. */
export function useLetterTextSize(newsletter: string) {
  const key = useSyncExternalStore(
    subscribe,
    () => unsaved.get(newsletter) ?? readLetterSize(deviceStorage(), newsletter),
  );
  const chooseIndex = useCallback(
    (index: number) => {
      const step = TEXT_SIZES[Math.min(TEXT_SIZES.length - 1, Math.max(0, Math.round(index)))];
      const size = (step as (typeof TEXT_SIZES)[number]).key;
      if (writeLetterSize(deviceStorage(), newsletter, size)) unsaved.delete(newsletter);
      else unsaved.set(newsletter, size);
      listeners.forEach((l) => l());
    },
    [newsletter],
  );
  return { index: TEXT_SIZES.findIndex((s) => s.key === key), scale: scaleOf(key), chooseIndex };
}

import { useCallback, useSyncExternalStore } from 'react';
import { deviceStorage } from './displayMode';
import {
  TEXT_SIZES,
  TEXT_SIZE_KEY,
  applyTextScale,
  readTextSize,
  scaleOf,
  writeTextSize,
  type TextSizeKey,
} from './textSize';

/** The app's own text size: one value per device. Newsletters have their own (spec 114). */
let current: TextSizeKey = readTextSize(deviceStorage());
const listeners = new Set<() => void>();

const publish = (key: TextSizeKey) => {
  current = key;
  applyTextScale(document.documentElement, key);
  listeners.forEach((l) => l());
};

/** Applies the size saved on this device; called once at start, and again by tests. */
export function startTextSize(): void {
  publish(readTextSize(deviceStorage()));
}

/** Chooses a size: applies at once and remembers it on this device only. */
export function setTextSize(key: TextSizeKey): void {
  writeTextSize(deviceStorage(), key);
  publish(key);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === TEXT_SIZE_KEY) publish(readTextSize(deviceStorage()));
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
};

export interface TextSizeState {
  key: TextSizeKey;
  /** 0 to 3, the slider position. */
  index: number;
  scale: number;
  label: string;
  choose(key: TextSizeKey): void;
  chooseIndex(index: number): void;
}

export function useTextSize(): TextSizeState {
  const key = useSyncExternalStore(subscribe, () => current);
  const index = TEXT_SIZES.findIndex((s) => s.key === key);
  const chooseIndex = useCallback((i: number) => {
    const step = TEXT_SIZES[Math.min(TEXT_SIZES.length - 1, Math.max(0, Math.round(i)))];
    setTextSize((step as (typeof TEXT_SIZES)[number]).key);
  }, []);
  return {
    key,
    index,
    scale: scaleOf(key),
    label: (TEXT_SIZES[index] as (typeof TEXT_SIZES)[number]).label,
    choose: setTextSize,
    chooseIndex,
  };
}

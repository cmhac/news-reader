import { WIDE_QUERY } from '@news-reader/ui';
import { useEffect, useState } from 'react';

/** A screen whose short side is under this is a phone; from here up it is a tablet or a computer. */
const PHONE_SHORT_SIDE = 600;
/** Narrower than this is an upright phone, even when its keyboard leaves it wider than high. */
const SIDE_WIDTH = 480;

/**
 * A phone held sideways (spec 148). The screen's short side says it is a phone: the window's
 * height would also be short on a tablet with its keyboard open.
 */
export const isSideways = (): boolean =>
  Math.min(window.screen.width, window.screen.height) < PHONE_SHORT_SIDE &&
  window.innerWidth > window.innerHeight &&
  window.innerWidth >= SIDE_WIDTH;

/** True while a phone is held sideways: the app then has its compact layout (sideways.css). */
export function useSideways(): boolean {
  const [side, setSide] = useState(isSideways);
  useEffect(() => {
    const update = () => setSide(isSideways());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return side;
}

/** True when the window is 48rem wide or more, whatever the device. */
export function useWideWindow(): boolean {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(WIDE_QUERY);
    const update = () => setWide(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return wide;
}

/** True at desktop width (48rem and up): sidebar instead of bottom tabs, newsletter beside the
 * list. Never on a phone held sideways, which is wide enough but far too short (spec 148). */
export function useWide(): boolean {
  const wide = useWideWindow();
  const side = useSideways();
  return wide && !side;
}

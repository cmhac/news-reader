import { useEffect, useRef, useState } from 'react';
import type { DisplayState } from '../settings/useDisplayMode';
import { PopupBar } from '../pages/PopupBar';
import { detectEreader } from './detect';

export const SWITCH_TEXT = 'E-reader mode is on for this e-ink screen';
/** How long the bar stays (ms). */
export const SWITCH_BAR_MS = 8000;

/**
 * Spec 087 User Story 2: on the feed (so after setup), once per device, a recognised e-reader
 * switches this device to E-reader and says so with Undo.
 */
export function EreaderSwitch({
  display,
  detect = detectEreader,
}: {
  display: Pick<DisplayState, 'settled' | 'switchToEreader' | 'undoEreader'>;
  detect?: () => Promise<boolean>;
}) {
  const [shown, setShown] = useState(false);
  const tried = useRef(false);
  const { settled, switchToEreader } = display;

  useEffect(() => {
    if (!settled || tried.current) return;
    tried.current = true;
    let live = true;
    void detect().then((yes) => {
      if (live && yes && switchToEreader()) setShown(true);
    });
    return () => {
      live = false;
    };
  }, [settled, switchToEreader, detect]);

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(false), SWITCH_BAR_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
  return (
    <PopupBar
      text={SWITCH_TEXT}
      action={{
        label: 'Undo',
        onClick: () => {
          display.undoEreader();
          setShown(false);
        },
      }}
      onDismiss={() => setShown(false)}
    />
  );
}

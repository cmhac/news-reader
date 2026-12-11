import { useEffect, useState } from 'react';
import { frameMode, type FrameMode } from './newsletterHtml';

/**
 * The newsletter frame's mode, kept current (spec 041, FR-011): it changes when the app's mode on
 * the root changes (data-mode), or, when the app follows the device, when the device's scheme does.
 */
export function useFrameMode(): FrameMode {
  const root = document.documentElement;
  const [mode, setMode] = useState<FrameMode>(() => frameMode(root));
  useEffect(() => {
    const update = () => setMode(frameMode(root));
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ['data-mode'] });
    const media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    media?.addEventListener('change', update);
    return () => {
      observer.disconnect();
      media?.removeEventListener('change', update);
    };
  }, [root]);
  return mode;
}

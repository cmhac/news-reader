import type { Mode } from './tokens';

/** Reads ?mode=light|dark|eink (used by snapshot pages and layout checks); anything else is "follow the device". */
export const readMode = (search: string): Mode | null => {
  const m = new URLSearchParams(search).get('mode');
  return m === 'light' || m === 'dark' || m === 'eink' ? m : null;
};

/** Sets or clears data-mode on the root. An explicit mode always wins over the device setting. */
export const applyMode = (root: HTMLElement, mode: Mode | null): void => {
  if (mode) root.setAttribute('data-mode', mode);
  else root.removeAttribute('data-mode');
};

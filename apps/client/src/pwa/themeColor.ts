import type { Mode } from '@news-reader/ui';

/** Each mode's ground colour (design system tokens), as the window and status bar colour. */
export const GROUND: Readonly<Record<Mode, string>> = {
  light: '#f1f2ee',
  dark: '#000000',
  eink: '#ffffff',
};

const CHOSEN = 'meta[name="theme-color"][data-nr-mode]';

/**
 * Keeps the window colour on the chosen mode (spec 053 FR-004). With no chosen mode the two
 * device-scheme metas in index.html apply, so the chosen one is removed.
 */
export function syncThemeColor(doc: Document, mode: Mode | null): void {
  let meta = doc.head.querySelector<HTMLMetaElement>(CHOSEN);
  if (!mode) {
    meta?.remove();
    return;
  }
  if (!meta) {
    meta = doc.createElement('meta');
    meta.name = 'theme-color';
    meta.setAttribute('data-nr-mode', '');
    doc.head.appendChild(meta);
  }
  meta.content = GROUND[mode];
  meta.setAttribute('data-nr-mode', mode);
}

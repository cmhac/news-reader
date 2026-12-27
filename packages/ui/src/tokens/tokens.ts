/**
 * The one table of design token values (direction F "Kinds", approved by Chris, Dec 9 2026).
 * `tokens.css` is generated from this file; never edit the CSS by hand.
 */
export const MODES = ['light', 'dark', 'eink'] as const;
export type Mode = (typeof MODES)[number];
export type TokenSet = Readonly<Record<string, string>>;

/** A text size that also follows the reader's own text size step (spec 097); 1 when none is chosen. */
export const textRem = (size: string): string => `calc(${size} * var(--nr-text-scale, 1))`;

/** Values that do not change with the mode. Sizes are in rem so they follow the reader's text size. */
export const shared: TokenSet = {
  '--nr-font-serif': "'Literata Variable', Literata, Georgia, serif",
  '--nr-font-sans': "'Schibsted Grotesk Variable', 'Schibsted Grotesk', system-ui, sans-serif",
  '--nr-text-label': textRem('0.75rem'),
  '--nr-text-meta': textRem('0.8125rem'),
  '--nr-text-small': textRem('0.875rem'),
  '--nr-text-dek': textRem('0.9375rem'),
  '--nr-text-body': textRem('1rem'),
  '--nr-text-headline': textRem('1.1875rem'),
  '--nr-text-title': textRem('1.625rem'),
  '--nr-text-lead': textRem('1.75rem'),
  '--nr-leading-tight': '1.12',
  '--nr-leading-headline': '1.25',
  '--nr-leading-body': '1.45',
  '--nr-tracking-label': '0.07em',
  '--nr-tracking-tight': '-0.025em',
  '--nr-space-1': '0.25rem',
  '--nr-space-2': '0.5rem',
  '--nr-space-3': '0.75rem',
  '--nr-space-4': '1rem',
  '--nr-space-5': '1.25rem',
  '--nr-space-6': '1.5rem',
  '--nr-space-8': '2rem',
  '--nr-target': '2.75rem',
  '--nr-thumb': '5.25rem',
  '--nr-icon': '1.375rem',
  '--nr-icon-sidebar': '1.25rem',
  '--nr-gap-icon': '0.625rem',
  '--nr-sidebar-width': '13rem',
  /** One screen pixel: the step sizes round to so edges never fall between pixels (spec 078). */
  '--nr-pixel': '1px',
  /** A compact control no taller than a newsletter subject line (spec 033, issue #61). */
  '--nr-control-compact': '1.625rem',
};

const base = {
  '--nr-bar-width': '0.1875rem',
  '--nr-focus-width': '0.1875rem',
  '--nr-border-width': '0.0625rem',
  '--nr-motion': '0.12s',
};

export const modes: Readonly<Record<Mode, TokenSet>> = {
  light: {
    '--nr-color-ground': '#F1F2EE',
    '--nr-color-ink': '#141815',
    '--nr-color-ink2': '#454B46',
    '--nr-color-meta': '#5C645E',
    '--nr-color-line': '#C9CEC8',
    /* Item-type colours (spec 038): bar 3:1 and text 4.5:1 on the ground; tint = 18% over the ground. */
    '--nr-color-news': '#2543B8',
    '--nr-color-news-text': '#2543B8',
    '--nr-color-news-tint': '#CCD3E4',
    '--nr-color-newsletter': '#E36440',
    '--nr-color-newsletter-text': '#B34F32',
    '--nr-color-newsletter-tint': '#F2DAD0',
    '--nr-color-bluesky': '#52796F',
    '--nr-color-bluesky-text': '#4E7469',
    '--nr-color-bluesky-tint': '#D4DCD7',
    '--nr-image-fill': '#D9DDD6',
    '--nr-image-fill-read': '#E6E9E3',
    ...base,
  },
  dark: {
    '--nr-color-ground': '#000000',
    '--nr-color-ink': '#F2F2EF',
    '--nr-color-ink2': '#BEBEBA',
    '--nr-color-meta': '#9A9A96',
    '--nr-color-line': '#2A2A2A',
    '--nr-color-news': '#7F9BFF',
    '--nr-color-news-text': '#7F9BFF',
    '--nr-color-news-tint': '#171C2E',
    '--nr-color-newsletter': '#F96E46',
    '--nr-color-newsletter-text': '#F96E46',
    '--nr-color-newsletter-tint': '#2D140D',
    '--nr-color-bluesky': '#52796F',
    '--nr-color-bluesky-text': '#5A8277',
    '--nr-color-bluesky-tint': '#0F1614',
    '--nr-image-fill': '#1A1A1A',
    '--nr-image-fill-read': '#111111',
    ...base,
  },
  eink: {
    '--nr-color-ground': '#FFFFFF',
    '--nr-color-ink': '#000000',
    '--nr-color-ink2': '#000000',
    '--nr-color-meta': '#000000',
    '--nr-color-line': '#000000',
    '--nr-color-news': '#000000',
    '--nr-color-news-text': '#000000',
    '--nr-color-news-tint': '#FFFFFF',
    '--nr-color-newsletter': '#000000',
    '--nr-color-newsletter-text': '#000000',
    '--nr-color-newsletter-tint': '#FFFFFF',
    '--nr-color-bluesky': '#000000',
    '--nr-color-bluesky-text': '#000000',
    '--nr-color-bluesky-tint': '#FFFFFF',
    '--nr-image-fill':
      'repeating-linear-gradient(45deg, #000000 0 0.0625rem, #FFFFFF 0.0625rem 0.375rem)',
    '--nr-image-fill-read':
      'repeating-linear-gradient(45deg, #000000 0 0.0625rem, #FFFFFF 0.0625rem 0.5rem)',
    '--nr-bar-width': '0.25rem',
    '--nr-focus-width': '0.25rem',
    '--nr-border-width': '0.125rem',
    '--nr-motion': '0s',
  },
};

/** Ionic variables, set from the tokens so Ionic components share colour, type and spacing. */
export const ionic: TokenSet = {
  '--ion-background-color': 'var(--nr-color-ground)',
  '--ion-text-color': 'var(--nr-color-ink)',
  '--ion-toolbar-background': 'var(--nr-color-ground)',
  '--ion-toolbar-color': 'var(--nr-color-ink)',
  '--ion-item-background': 'var(--nr-color-ground)',
  '--ion-border-color': 'var(--nr-color-line)',
  '--ion-font-family': 'var(--nr-font-sans)',
};

/** Desktop breakpoint: the sidebar replaces the bottom tabs at this width (FR-019). Media queries cannot read CSS variables. */
export const WIDE_QUERY = '(min-width: 48rem)';

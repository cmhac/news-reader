import DOMPurify from 'dompurify';
import { darkenNewsletter } from './darkColors';
import { scaleNewsletterFonts } from './fontScale';

/** Nothing inside the frame may reach the network; only inline styles and data: pictures load. */
export const NEWSLETTER_CSP =
  "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:";

/** With images loaded, pictures (and nothing else) may come from the senders' servers. */
export const NEWSLETTER_CSP_IMAGES =
  "default-src 'none'; img-src data: https: http:; style-src 'unsafe-inline'; font-src data:";

export type ImageMode = 'hide' | 'load';

export interface PreparedNewsletter {
  html: string;
  /** Remote pictures in the email (tracking pixels not counted). */
  hiddenImages: number;
  /** Their addresses, once each, for checking them before the frame is written. */
  imageUrls: string[];
}

const REMOTE = /^(https?:)?\/\//i;
const CSS_URL = /url\(\s*(['"]?)(?!data:)[^)]*\1\s*\)/gi;

export type FrameMode = 'light' | 'dark' | 'eink';

/**
 * The frame's paper and ink per mode: white paper in light and e-ink, true black in dark (spec
 * 041), with links in ink rather than the retired accent. E-ink is pure black on white.
 */
const PALETTE: Record<
  FrameMode,
  { paper: string; ink: string; link: string; meta: string; box: string }
> = {
  light: { paper: '#fff', ink: '#141815', link: '#2543b8', meta: '#5c645e', box: '#9a9a96' },
  dark: { paper: '#000', ink: '#f2f2ef', link: '#f2f2ef', meta: '#9a9a96', box: '#9a9a96' },
  eink: { paper: '#fff', ink: '#000', link: '#000', meta: '#000', box: '#000' },
};

/**
 * Find in a newsletter (spec 109): the marks the app adds while the find bar is open. A match is
 * never shown by color alone: the current one also has an outline (light, dark) or inverts (e-ink),
 * and e-ink matches are underlined.
 */
const FIND_STYLE: Record<FrameMode, string> = {
  light:
    'mark.nr-find{background:#ffe98a !important;color:#000 !important;border-radius:2px}\nmark.nr-find.nr-find--current{background:#ffc933 !important;outline:2px solid #000;outline-offset:1px}',
  dark: 'mark.nr-find{background:rgba(255,214,10,.32) !important;color:inherit !important;border-radius:2px}\nmark.nr-find.nr-find--current{background:#ffd60a !important;color:#000 !important;outline:2px solid #fff;outline-offset:1px}',
  eink: 'mark.nr-find{background:none !important;color:inherit !important;text-decoration:underline !important;text-decoration-thickness:2px;text-underline-offset:3px}\nmark.nr-find.nr-find--current{background:#000 !important;color:#fff !important;text-decoration:none !important;outline:2px solid #000;outline-offset:1px}',
};

/** The widest a line of text gets on a phone held sideways (px at the normal size, spec 148). */
const SIDE_COLUMN = 640;

/** Our side margin inside the frame: 20 px, or 12 px on phones (spec 039). */
const frameStyle = (mode: FrameMode, narrow = false, textScale = 1, uiScale = 1) => {
  const c = PALETTE[mode];
  const sized = (scale: number) => (n: number) => `${Math.round(n * scale * 100) / 100}px`;
  /** The email's base size follows the newsletter; the app's additions follow the app (spec 114). */
  const email = sized(textScale);
  const px = sized(uiScale);
  return `
:root{color-scheme:${mode === 'dark' ? 'dark' : 'light'}}
body{margin:0;padding:4px 20px 20px;background:${c.paper};color:${c.ink};font:${email(15)}/1.55 'Schibsted Grotesk',system-ui,-apple-system,'Segoe UI',sans-serif;overflow-wrap:anywhere}
a{color:${c.link}}
img{max-width:100%;height:auto${mode === 'eink' ? ';filter:grayscale(1)' : ''}}${mode === 'dark' ? '\nimg,svg{filter:brightness(.9)}' : ''}
table{max-width:100%}
.nr-remote-image{display:flex;align-items:center;justify-content:center;min-height:96px;margin:8px 0;
border:1px dashed ${c.box};color:${c.meta};font:${px(13)}/1.4 system-ui,sans-serif;text-align:center}
.nr-letter-head{display:block !important;margin:12px 0 16px !important;padding:0 !important}
.nr-letter-head__date{display:block !important;margin:0 0 4px !important;color:${c.meta} !important;font:400 ${px(13)}/1.3 'Schibsted Grotesk',system-ui,sans-serif !important}
.nr-letter-head__subject{display:block !important;margin:0 !important;color:${c.ink} !important;font:700 ${px(22)}/1.2 'Schibsted Grotesk',system-ui,sans-serif !important}${narrow ? '\nbody{padding-left:12px;padding-right:12px}' : ''}
${FIND_STYLE[mode]}`;
};

/**
 * A phone held sideways (spec 148): the app puts `data-side` on the frame's root, so turning the
 * phone doesn't load the newsletter again. The sender joins the heading and text gets a column.
 */
const sideStyle = (textScale: number) => `
.nr-letter-head__sender{display:none !important}
html[data-side] .nr-letter-head__sender{display:inline !important}
html[data-side='column'] body{max-width:${Math.round(SIDE_COLUMN * textScale)}px !important;margin-inline:auto !important}`;

/**
 * E-reader pages (spec 087 R3): the letter is laid out in columns exactly one frame wide and the
 * app moves between them. The break rules split it like a book: never through a line, picture or
 * table row, headings stay with what follows, at least 2 lines on each side of a break. html's
 * block padding is each page's top and bottom margin; body's side padding repeats on every page.
 * `nr-measure` lays it out as one long page for a moment while the app measures blocks.
 */
export const PAGED_STYLE = `
html{height:100vh !important;margin:0 !important;padding:12px 0 !important;box-sizing:border-box !important;overflow:hidden !important;column-width:100vw !important;column-gap:0 !important;column-fill:auto !important}
html.nr-measure{height:auto !important;column-width:auto !important;columns:auto !important}
body{margin:0 !important;padding-top:0 !important;padding-bottom:0 !important;min-height:0 !important;height:auto !important;overflow:visible !important}
body *{max-width:100% !important}
img,svg,video{height:auto !important;max-height:calc(100vh - 32px) !important;object-fit:contain}
p,li,blockquote,td,th,dd,dt,div{orphans:2;widows:2}
h1,h2,h3,h4,h5,h6{break-after:avoid}
img,svg,figure,tr,blockquote,li,pre,.nr-remote-image,.nr-letter-head{break-inside:avoid}
.nr-spacer{height:auto !important;min-height:0 !important;padding-top:0 !important;padding-bottom:0 !important;margin-top:0 !important;margin-bottom:0 !important;font-size:0 !important;line-height:0 !important}`;

/** Holds something a reader sees: text, a picture or a hidden-picture box. */
const SEEN = 'img,svg,video,hr,.nr-remote-image';

/**
 * Empty spacer cells and blocks keep only their borders in E-reader, so an email's fixed-height
 * gaps never make a blank page (spec 087 FR-016).
 */
export function markSpacers(body: HTMLElement): number {
  let marked = 0;
  for (const el of Array.from(body.querySelectorAll('td,th,div,p,span,tr,table,center,font'))) {
    if (el.textContent.trim() !== '' || el.matches(SEEN) || el.querySelector(SEEN)) continue;
    el.classList.add('nr-spacer');
    el.removeAttribute('height');
    marked += 1;
  }
  return marked;
}

/** The mode the page shows: chosen with data-mode, or dark or light from the device. */
export function frameMode(root: HTMLElement): FrameMode {
  const mode = root.getAttribute('data-mode');
  if (mode === 'dark' || mode === 'eink') return mode;
  if (mode) return 'light';
  const dark =
    typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
  return dark ? 'dark' : 'light';
}

const pixelSized = (img: Element) => {
  const w = Number(img.getAttribute('width'));
  const h = Number(img.getAttribute('height'));
  return (w > 0 && w <= 2) || (h > 0 && h <= 2);
};

const absolute = (src: string) => (src.startsWith('//') ? `https:${src}` : src);

/** Cleans a stored email for the sandboxed frame; see prepareNewsletter. */
export function sanitizeNewsletter(html: string, options: PrepareOptions = {}): string {
  return prepareNewsletter(html, options).html;
}

export interface PrepareOptions {
  mode?: FrameMode;
  /** hide (default): remote pictures become boxes. load: they load from the sender's server. */
  images?: ImageMode;
  /** Pictures that did not load: shown as their alt text, or left out. */
  failed?: ReadonlySet<string>;
  /** Phones (spec 039): 12 px side margins instead of 20 px. */
  narrow?: boolean;
  /** Phones (spec 039): date and subject written first in the letter, so they scroll with it. The
   * sender shows only while the phone is sideways, where the bar has no room for it (spec 148). */
  head?: { sender?: string; date?: string; subject: string };
  /** E-reader (spec 087): laid out as pages the app turns. */
  paged?: boolean;
  /** This newsletter's text size (spec 114): 1 is as sent; the email's font sizes follow it. */
  textScale?: number;
  /** The app's text size, for what the app adds inside the frame (date, subject, picture box). */
  uiScale?: number;
}

/**
 * Cleans a stored email for the sandboxed frame: no scripts, handlers, frames, forms, meta or
 * base; remote pictures become a "Image hidden" box, or load when the reader chose so;
 * tracking pixels and remote CSS images are always dropped; every link opens in a new tab.
 */
export function prepareNewsletter(
  html: string,
  {
    mode = 'light',
    images = 'hide',
    failed = new Set(),
    narrow = false,
    head,
    paged = false,
    textScale = 1,
    uiScale = 1,
  }: PrepareOptions = {},
): PreparedNewsletter {
  const body = DOMPurify.sanitize(html, {
    FORCE_BODY: true,
    RETURN_DOM: true,
    FORBID_TAGS: [
      'iframe',
      'form',
      'input',
      'button',
      'select',
      'textarea',
      'meta',
      'base',
      'link',
    ],
    FORBID_ATTR: ['srcset'],
  }) as HTMLElement;
  const urls = new Set<string>();
  let hiddenImages = 0;
  for (const img of Array.from(body.querySelectorAll('img'))) {
    const src = img.getAttribute('src') ?? '';
    if (src.startsWith('data:')) continue;
    if (pixelSized(img) || !REMOTE.test(src)) {
      img.remove();
      continue;
    }
    hiddenImages += 1;
    const url = absolute(src);
    urls.add(url);
    if (images === 'load') {
      if (failed.has(url)) {
        const alt = img.getAttribute('alt');
        if (alt) {
          const span = body.ownerDocument.createElement('span');
          span.textContent = alt;
          img.replaceWith(span);
        } else {
          img.remove();
        }
        continue;
      }
      img.setAttribute('src', url);
      img.setAttribute('referrerpolicy', 'no-referrer');
      // Pages are counted once the pictures are in, so E-reader loads them all at once.
      if (!paged) img.setAttribute('loading', 'lazy');
      img.setAttribute('decoding', 'async');
      continue;
    }
    const box = body.ownerDocument.createElement('div');
    box.className = 'nr-remote-image';
    box.textContent = img.getAttribute('alt')
      ? `Image hidden: ${img.getAttribute('alt')}`
      : 'Image hidden';
    img.replaceWith(box);
  }
  for (const el of Array.from(body.querySelectorAll('[style]'))) {
    el.setAttribute('style', String(el.getAttribute('style')).replace(CSS_URL, 'none'));
  }
  for (const el of Array.from(body.querySelectorAll('[background]'))) {
    el.removeAttribute('background');
  }
  for (const style of Array.from(body.querySelectorAll('style'))) {
    style.textContent = `${style.textContent}`.replace(CSS_URL, 'none');
  }
  for (const a of Array.from(body.querySelectorAll('a[href]'))) {
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  }
  // Spec 041: in dark mode the email's own colors are rewritten for true black, before our head.
  if (mode === 'dark') darkenNewsletter(body);
  scaleNewsletterFonts(body, textScale);
  if (head) {
    // aria-hidden: the page has its own heading with the subject (spec 039, FR-012).
    const doc = body.ownerDocument;
    const header = doc.createElement('header');
    header.className = 'nr-letter-head';
    header.setAttribute('aria-hidden', 'true');
    const line = (cls: string, text: string) => {
      const p = doc.createElement('p');
      p.className = cls;
      p.textContent = text;
      header.append(p);
      return p;
    };
    if (head.date) {
      const date = line('nr-letter-head__date', head.date);
      if (head.sender) {
        const sender = doc.createElement('span');
        sender.className = 'nr-letter-head__sender';
        sender.textContent = `${head.sender} · `;
        date.prepend(sender);
      }
    }
    line('nr-letter-head__subject', head.subject);
    body.prepend(header);
  }
  if (paged) markSpacers(body);
  const csp = images === 'load' ? NEWSLETTER_CSP_IMAGES : NEWSLETTER_CSP;
  return {
    html: [
      '<!doctype html><html><head><meta charset="utf-8">',
      `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
      '<meta name="referrer" content="no-referrer">',
      '<base target="_blank">',
      `<style>${frameStyle(mode, narrow, textScale, uiScale)}${head ? sideStyle(textScale) : ''}${paged ? PAGED_STYLE : ''}</style>`,
      `</head><body>${body.innerHTML}</body></html>`,
    ].join(''),
    hiddenImages,
    imageUrls: [...urls],
  };
}

import DOMPurify from 'dompurify';

/** Nothing inside the frame may reach the network; only inline styles and data: pictures load. */
export const NEWSLETTER_CSP =
  "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:";

const REMOTE = /^(https?:)?\/\//i;
const CSS_URL = /url\(\s*(['"]?)(?!data:)[^)]*\1\s*\)/gi;

const FRAME_STYLE = `
body{margin:0;padding:16px;background:#fff;color:#141815;font:16px/1.5 Georgia,serif;overflow-wrap:anywhere}
img{max-width:100%;height:auto}
table{max-width:100%}
.nr-remote-image{display:flex;align-items:center;justify-content:center;min-height:96px;margin:8px 0;
border:1px dashed #9a9a96;color:#5c645e;font:13px/1.4 system-ui,sans-serif;text-align:center}`;

const pixelSized = (img: Element) => {
  const w = Number(img.getAttribute('width'));
  const h = Number(img.getAttribute('height'));
  return (w > 0 && w <= 2) || (h > 0 && h <= 2);
};

/**
 * Cleans a stored email for the sandboxed frame: no scripts, handlers, frames, forms, meta or
 * base; remote pictures become a "Remote image hidden" box; tracking pixels and remote CSS
 * images are dropped; every link opens in a new tab.
 */
export function sanitizeNewsletter(html: string): string {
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
  for (const img of Array.from(body.querySelectorAll('img'))) {
    const src = img.getAttribute('src') ?? '';
    if (src.startsWith('data:')) continue;
    if (pixelSized(img) || !REMOTE.test(src)) {
      img.remove();
      continue;
    }
    const box = body.ownerDocument.createElement('div');
    box.className = 'nr-remote-image';
    box.textContent = img.getAttribute('alt')
      ? `Remote image hidden: ${img.getAttribute('alt')}`
      : 'Remote image hidden';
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
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${NEWSLETTER_CSP}">`,
    '<base target="_blank">',
    `<style>${FRAME_STYLE}</style>`,
    `</head><body>${body.innerHTML}</body></html>`,
  ].join('');
}

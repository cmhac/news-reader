import { describe, expect, it } from 'vitest';
import {
  NEWSLETTER_CSP,
  NEWSLETTER_CSP_IMAGES,
  PAGED_STYLE,
  frameMode,
  markSpacers,
  prepareNewsletter,
  sanitizeNewsletter,
} from './newsletterHtml';
import { FIXTURES } from './fixtures/newsletters';

const body = (out: string) => new DOMParser().parseFromString(out, 'text/html');

describe('sanitizeNewsletter', () => {
  it('removes scripts, handlers, frames, forms, meta and base', () => {
    const out = sanitizeNewsletter(`<html><head><meta http-equiv="refresh" content="0;url=x">
      <base href="https://evil.test/"><script>alert(1)</script></head><body>
      <p onclick="steal()">Hi</p><iframe src="https://x.test"></iframe>
      <form action="https://x.test"><input name="q"><button>Go</button></form>
      <a href="javascript:alert(1)">bad</a></body></html>`);
    const doc = body(out);
    expect(out).not.toMatch(/alert|steal|onclick|evil|refresh|iframe|<form|<input/);
    expect(doc.querySelector('p')?.textContent).toBe('Hi');
    expect(doc.querySelector('a')?.getAttribute('href')).toBeNull();
  });

  it('replaces remote pictures with a box and drops tracking pixels and srcset', () => {
    const doc = body(
      sanitizeNewsletter(`<img src="https://i.test/a.jpg" alt="Hero" srcset="https://i.test/b.jpg 2x">
      <img src="//i.test/c.jpg"><img src="https://t.test/p.gif" width="1" height="1">
      <img src="https://t.test/q.gif" height="2"><img src="cid:inline"><img>
      <img src="data:image/png;base64,AAAA" alt="ok">`),
    );
    const boxes = Array.from(doc.querySelectorAll('.nr-remote-image')).map((b) => b.textContent);
    expect(boxes).toEqual(['Image hidden: Hero', 'Image hidden']);
    const imgs = Array.from(doc.querySelectorAll('img')).map((i) => i.getAttribute('alt'));
    expect(imgs).toEqual(['ok']);
    expect(doc.body.innerHTML).not.toContain('srcset');
  });

  it('drops remote CSS pictures but keeps data ones', () => {
    const out =
      sanitizeNewsletter(`<style>.a{background:url("https://t.test/x.png")} .b{background:url(data:image/png;base64,AA)}</style>
      <div style="background-image: url(https://t.test/y.png); color: red">x</div>
      <table background="https://t.test/z.png"><tr><td>y</td></tr></table>`);
    expect(out).not.toContain('t.test');
    expect(out).toContain('url(data:image/png;base64,AA)');
    expect(out).toContain('color: red');
  });

  it('opens every link in a new tab and adds the CSP and base target', () => {
    const out = sanitizeNewsletter('<a href="https://example.com/x">read</a>');
    const doc = body(out);
    const link = doc.querySelector('body a');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(
      doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content'),
    ).toBe(NEWSLETTER_CSP);
    expect(doc.querySelector('base')?.getAttribute('target')).toBe('_blank');
  });

  it('puts the email on white paper with a sans default, or black paper in dark mode', () => {
    const light = sanitizeNewsletter('<p>Hi</p>');
    expect(light).toContain('background:#fff;color:#141815');
    expect(light).toMatch(/font:15px\/1\.55 'Schibsted Grotesk',system-ui/);
    expect(light).not.toContain('Georgia');
    // Spec 041 (FR-002, FR-013): true black paper in dark mode, links in ink, not the accent.
    const dark = sanitizeNewsletter('<p>Hi</p>', { mode: 'dark' });
    expect(dark).toContain('background:#000;color:#f2f2ef');
    expect(dark).toContain('a{color:#f2f2ef}');
    const eink = sanitizeNewsletter('<p>Hi</p>', { mode: 'eink' });
    expect(eink).toContain('background:#fff;color:#000');
    expect(eink).toContain('a{color:#000}');
    expect(eink).toContain('border:1px dashed #000;color:#000');
    // Coordinator review (Dec 10): loaded pictures are grey in e-ink, colour elsewhere.
    expect(eink).toContain('img{max-width:100%;height:auto;filter:grayscale(1)}');
    expect(sanitizeNewsletter('<p>Hi</p>')).toContain('img{max-width:100%;height:auto}');
  });
});

describe('text size (spec 097)', () => {
  const email =
    '<p style="font-size:20px;line-height:28px">Hello</p><img src="data:image/png;base64,AAAA" width="300" style="width:300px">';
  const css = (out: string) => /<style>([\s\S]*?)<\/style>/.exec(out)?.[1] ?? '';

  it("is today's frame at scale 1 and when no scale is given", () => {
    expect(prepareNewsletter(email, { textScale: 1 }).html).toBe(prepareNewsletter(email).html);
    expect(css(prepareNewsletter(email).html)).toContain('font:15px/1.55');
  });

  it("scales the email with textScale and leaves the app's head alone (spec 114)", () => {
    const out = prepareNewsletter(email, {
      textScale: 1.45,
      head: { date: 'Dec 10', subject: 'Hi' },
    }).html;
    expect(css(out)).toContain('font:21.75px/1.55');
    expect(css(out)).toContain('font:400 13px/1.3');
    expect(css(out)).toContain('font:700 22px/1.2');
    const doc = body(out);
    expect(doc.querySelector('p:not([class])')?.getAttribute('style')).toBe(
      'font-size:29px;line-height:40.6px',
    );
  });

  it("scales the app's head with uiScale and leaves the email alone (spec 114)", () => {
    const out = prepareNewsletter(email, {
      uiScale: 1.45,
      head: { date: 'Dec 10', subject: 'Hi' },
    }).html;
    expect(css(out)).toContain('font:15px/1.55');
    expect(css(out)).toContain('font:400 18.85px/1.3');
    expect(css(out)).toContain('font:700 31.9px/1.2');
    expect(body(out).querySelector('p:not([class])')?.getAttribute('style')).toBe(
      body(prepareNewsletter(email).html).querySelector('p:not([class])')?.getAttribute('style'),
    );
  });

  it('carries the sender and a column for a phone held sideways, both off until then (spec 148)', () => {
    const head = { sender: 'The <b>Daily</b>', date: 'Dec 10', subject: 'Hi' };
    const out = prepareNewsletter(email, { head, textScale: 1.2 }).html;
    expect(body(out).querySelector('.nr-letter-head__date')?.textContent).toBe(
      'The <b>Daily</b> · Dec 10',
    );
    expect(css(out)).toContain('.nr-letter-head__sender{display:none !important}');
    expect(css(out)).toContain("html[data-side='column'] body{max-width:768px");
    const plain = prepareNewsletter(email, { head: { date: 'Dec 10', subject: 'Hi' } }).html;
    expect(body(plain).querySelector('.nr-letter-head__sender')).toBeNull();
    expect(css(prepareNewsletter(email).html)).not.toContain('data-side');
  });

  it('never resizes pictures', () => {
    const doc = body(prepareNewsletter(email, { textScale: 1.45 }).html);
    const img = doc.querySelector('img');
    expect(img?.getAttribute('width')).toBe('300');
    expect(img?.getAttribute('style')).toBe('width:300px');
  });

  it("sizes the app's hidden-picture box with the app size", () => {
    const out = prepareNewsletter('<img src="https://i.test/a.jpg">', { uiScale: 0.9 }).html;
    expect(css(out)).toContain('font:11.7px/1.4 system-ui');
  });
});

describe('frame color scheme (spec 034, issue #62)', () => {
  it('declares the frame mode as the color scheme, so its scroll bar matches', () => {
    expect(sanitizeNewsletter('<p>Hi</p>', { mode: 'dark' })).toContain(':root{color-scheme:dark}');
    expect(sanitizeNewsletter('<p>Hi</p>', { mode: 'light' })).toContain(
      ':root{color-scheme:light}',
    );
    expect(sanitizeNewsletter('<p>Hi</p>', { mode: 'eink' })).toContain(
      ':root{color-scheme:light}',
    );
  });
});

describe('frameMode', () => {
  const root = () => document.createElement('html');

  it('follows data-mode when it is set', () => {
    const r = root();
    for (const [set, want] of [
      ['dark', 'dark'],
      ['eink', 'eink'],
      ['light', 'light'],
      ['other', 'light'],
    ]) {
      r.setAttribute('data-mode', set!);
      expect(frameMode(r)).toBe(want);
    }
  });

  it('follows the device when no mode is chosen', () => {
    const was = globalThis.matchMedia;
    globalThis.matchMedia = ((q: string) => ({ matches: q.includes('dark') })) as typeof matchMedia;
    expect(frameMode(root())).toBe('dark');
    globalThis.matchMedia = (() => ({ matches: false })) as unknown as typeof matchMedia;
    expect(frameMode(root())).toBe('light');
    // @ts-expect-error some test environments have no matchMedia
    delete globalThis.matchMedia;
    expect(frameMode(root())).toBe('light');
    globalThis.matchMedia = was;
  });
});

describe('prepareNewsletter', () => {
  const email = [
    '<p>Hi</p>',
    '<img src="https://cdn.example.com/a.png" alt="Chart" width="600">',
    '<img src="//cdn.example.com/b.png">',
    '<img src="https://cdn.example.com/a.png">',
    '<img src="https://t.example.com/p.gif" width="1" height="1">',
    '<img src="data:image/png;base64,AAAA">',
    '<img src="https://cdn.example.com/c.png" srcset="https://cdn.example.com/c2.png 2x">',
    '<div style="background:url(https://t.example.com/bg.png)" background="https://t.example.com/x.png">x</div>',
    '<script>alert(1)</script><a href="https://example.com">link</a>',
  ].join('');

  it('hides remote pictures by default and counts them, pixels left out', () => {
    const out = prepareNewsletter(email);
    expect(out.hiddenImages).toBe(4);
    expect(out.imageUrls).toEqual([
      'https://cdn.example.com/a.png',
      'https://cdn.example.com/b.png',
      'https://cdn.example.com/c.png',
    ]);
    expect(out.html).toContain(NEWSLETTER_CSP);
    expect(out.html).toContain('Image hidden: Chart');
    expect(out.html).not.toContain('cdn.example.com');
  });

  it('loads remote pictures with no referrer when asked, still dropping trackers and scripts', () => {
    const out = prepareNewsletter(email, { images: 'load' });
    const doc = new DOMParser().parseFromString(out.html, 'text/html');
    expect(out.html).toContain(NEWSLETTER_CSP_IMAGES);
    expect(out.html).toContain('<meta name="referrer" content="no-referrer">');
    const imgs = Array.from(doc.querySelectorAll('img'));
    expect(imgs.map((i) => i.getAttribute('src'))).toEqual([
      'https://cdn.example.com/a.png',
      'https://cdn.example.com/b.png',
      'https://cdn.example.com/a.png',
      'data:image/png;base64,AAAA',
      'https://cdn.example.com/c.png',
    ]);
    expect(out.html).toContain(
      '<img src="https://cdn.example.com/b.png" referrerpolicy="no-referrer" loading="lazy"',
    );
    expect(out.html).not.toContain('srcset');
    expect(out.html).not.toContain('t.example.com');
    expect(out.html).not.toContain('<script');
    expect(doc.querySelector('a')?.getAttribute('target')).toBe('_blank');
    expect(out.html).not.toContain('Image hidden');
  });

  it('shows the alt text of a picture that failed, or leaves it out', () => {
    const failed = new Set(['https://cdn.example.com/a.png', 'https://cdn.example.com/b.png']);
    const out = prepareNewsletter(email, { images: 'load', failed });
    const doc = new DOMParser().parseFromString(out.html, 'text/html');
    expect(doc.querySelectorAll('img')).toHaveLength(2);
    expect(doc.body.textContent).toContain('Chart');
    expect(out.hiddenImages).toBe(4);
  });
});

describe('prepareNewsletter on phones (spec 039)', () => {
  it('keeps 20 px side padding by default and uses 12 px when narrow', () => {
    expect(sanitizeNewsletter('<p>Hi</p>')).toContain('padding:4px 20px 20px');
    expect(sanitizeNewsletter('<p>Hi</p>')).not.toContain('padding-left:12px');
    const narrow = sanitizeNewsletter('<p>Hi</p>', { narrow: true });
    expect(narrow).toContain('body{padding-left:12px;padding-right:12px}');
  });

  it('writes the date and subject first in the letter, hidden from screen readers', () => {
    const out = sanitizeNewsletter('<p>Body text</p>', {
      head: { date: 'December 10, 2026', subject: 'Weekend <events> & more' },
    });
    const doc = body(out);
    const head = doc.body.firstElementChild!;
    expect(head.tagName).toBe('HEADER');
    expect(head.className).toBe('nr-letter-head');
    expect(head.getAttribute('aria-hidden')).toBe('true');
    expect([...head.children].map((c) => c.textContent)).toEqual([
      'December 10, 2026',
      'Weekend <events> & more',
    ]);
    expect(head.querySelector('script, events')).toBeNull();
    expect(head.nextElementSibling?.textContent).toBe('Body text');
  });

  it('leaves the date out when it is not known', () => {
    const doc = body(sanitizeNewsletter('<p>x</p>', { head: { subject: 'Newsletter' } }));
    expect([...doc.querySelector('.nr-letter-head')!.children].map((c) => c.className)).toEqual([
      'nr-letter-head__subject',
    ]);
  });

  it('styles the header with the mode palette so the sender’s CSS cannot restyle it', () => {
    const light = sanitizeNewsletter('<p>x</p>', { head: { subject: 's' } });
    expect(light).toMatch(/\.nr-letter-head__date\{[^}]*color:#5c645e !important/);
    expect(light).toMatch(/\.nr-letter-head__subject\{[^}]*color:#141815 !important/);
    const dark = sanitizeNewsletter('<p>x</p>', { head: { subject: 's' }, mode: 'dark' });
    expect(dark).toMatch(/\.nr-letter-head__subject\{[^}]*color:#f2f2ef !important/);
    const eink = sanitizeNewsletter('<p>x</p>', { head: { subject: 's' }, mode: 'eink' });
    expect(eink).toMatch(/\.nr-letter-head__date\{[^}]*color:#000 !important/);
  });

  it('has no header unless asked', () => {
    expect(body(sanitizeNewsletter('<p>x</p>')).querySelector('.nr-letter-head')).toBeNull();
  });
});

describe('light and e-ink are unchanged by dark mode (spec 041, FR-009)', () => {
  // The snapshot was written from main's pipeline before spec 041 changed newsletterHtml.ts.
  it.each(Object.keys(FIXTURES))('%s cleans to the same light and e-ink output', (name) => {
    const html = FIXTURES[name] as string;
    for (const mode of ['light', 'eink'] as const) {
      for (const images of ['hide', 'load'] as const) {
        expect(prepareNewsletter(html, { mode, images }).html).toMatchSnapshot(`${mode}-${images}`);
      }
    }
  });
});

describe('dark mode rewrites the email colors (spec 041)', () => {
  const email = `<style>.x{color:#222222;background-color:#ffffff}</style>
    <table bgcolor="#ffffff"><tr><td style="color:#363737;border-top:1px solid #e6e6e6">Hi</td></tr></table>`;

  it('rewrites inline styles, style sheets and attributes in dark mode only', () => {
    const dark = prepareNewsletter(email, { mode: 'dark' }).html;
    expect(dark).not.toMatch(/#222222|#363737|#e6e6e6|bgcolor="#ffffff"/);
    expect(dark).toContain('bgcolor="#000000"');
    expect(dark).toContain('.x{color:#');
    const light = prepareNewsletter(email, { mode: 'light' }).html;
    expect(light).toContain('#363737');
    expect(light).toContain('bgcolor="#ffffff"');
  });

  it('keeps the frame color scheme, CSP and the app head, in the app colors', () => {
    const out = prepareNewsletter(email, {
      mode: 'dark',
      head: { date: 'December 10, 2026', subject: 'Subject' },
    }).html;
    const doc = body(out);
    expect(out).toContain(':root{color-scheme:dark}');
    expect(
      doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content'),
    ).toBe(NEWSLETTER_CSP);
    expect(doc.querySelector('.nr-letter-head__subject')?.textContent).toBe('Subject');
    expect(out).toContain(
      '.nr-letter-head__date{display:block !important;margin:0 0 4px !important;color:#9a9a96 !important',
    );
    expect(out).toContain(
      '.nr-letter-head__subject{display:block !important;margin:0 !important;color:#f2f2ef !important',
    );
    expect(out).toContain('border:1px dashed #9a9a96;color:#9a9a96');
  });

  it('loads images under the same CSP as before', () => {
    const out = prepareNewsletter('<img src="https://i.test/a.jpg">', {
      mode: 'dark',
      images: 'load',
    });
    expect(out.html).toContain(NEWSLETTER_CSP_IMAGES);
  });

  it('dims pictures to 90% in dark mode only (clarify Q1, FR-010)', () => {
    expect(sanitizeNewsletter('<p>Hi</p>', { mode: 'dark' })).toContain(
      'img,svg{filter:brightness(.9)}',
    );
    expect(sanitizeNewsletter('<p>Hi</p>', { mode: 'light' })).not.toContain('brightness');
    const eink = sanitizeNewsletter('<p>Hi</p>', { mode: 'eink' });
    expect(eink).not.toContain('brightness');
    expect(eink).toContain('filter:grayscale(1)');
  });
});

describe('E-reader pages (spec 087)', () => {
  const letter =
    '<h2>Top story</h2><p>First paragraph.</p>' +
    '<table><tr><td height="60">&nbsp;</td></tr><tr><td>Cell text</td></tr></table>' +
    '<div style="height:80px"></div><img src="https://example.com/a.png" alt="A">';

  it('adds the page layout and book-like break rules only when paged', () => {
    const paged = prepareNewsletter(letter, { mode: 'eink', paged: true, images: 'load' }).html;
    expect(paged).toContain(PAGED_STYLE);
    expect(PAGED_STYLE).toContain('column-width:100vw');
    expect(PAGED_STYLE).toContain('orphans:2;widows:2');
    expect(PAGED_STYLE).toContain('h1,h2,h3,h4,h5,h6{break-after:avoid}');
    expect(PAGED_STYLE).toMatch(/img,svg,figure,tr,[^{]*\{break-inside:avoid\}/);
    expect(PAGED_STYLE).toContain('max-height:calc(100vh - 32px)');
    const plain = prepareNewsletter(letter, { mode: 'eink', images: 'load' }).html;
    expect(plain).not.toContain('column-width');
  });

  it('loads every picture at once when paged, so pages are counted after they arrive', () => {
    const paged = body(prepareNewsletter(letter, { paged: true, images: 'load' }).html);
    expect(paged.querySelector('img')?.hasAttribute('loading')).toBe(false);
    const plain = body(prepareNewsletter(letter, { images: 'load' }).html);
    expect(plain.querySelector('img')?.getAttribute('loading')).toBe('lazy');
  });

  it('collapses empty spacers but keeps text, pictures and hidden-picture boxes', () => {
    const doc = body(prepareNewsletter(letter, { paged: true }).html);
    const spacers = [...doc.querySelectorAll('.nr-spacer')];
    expect(spacers.map((el) => el.tagName)).toEqual(['TR', 'TD', 'DIV']);
    expect(doc.querySelector('td.nr-spacer')?.hasAttribute('height')).toBe(false);
    expect(doc.querySelector('.nr-remote-image')?.classList.contains('nr-spacer')).toBe(false);
    expect(body(prepareNewsletter(letter).html).querySelector('.nr-spacer')).toBeNull();
  });

  it('counts what it marked', () => {
    const el = document.createElement('div');
    el.innerHTML = '<p></p><p>text</p><div><svg></svg></div><span class="nr-remote-image"></span>';
    expect(markSpacers(el)).toBe(1);
  });
});

describe('find marks in the frame (spec 109, FR-011)', () => {
  it('styles matches in every mode, with the current one more than a color change', () => {
    const light = sanitizeNewsletter('<p>Hi</p>', { mode: 'light' });
    expect(light).toContain('mark.nr-find{background:#ffe98a !important;color:#000 !important');
    expect(light).toContain(
      'mark.nr-find.nr-find--current{background:#ffc933 !important;outline:2px solid #000',
    );
    const dark = sanitizeNewsletter('<p>Hi</p>', { mode: 'dark' });
    expect(dark).toContain('mark.nr-find{background:rgba(255,214,10,.32) !important');
    expect(dark).toContain(
      'background:#ffd60a !important;color:#000 !important;outline:2px solid #fff',
    );
    const eink = sanitizeNewsletter('<p>Hi</p>', { mode: 'eink' });
    expect(eink).toContain('text-decoration:underline !important;text-decoration-thickness:2px');
    expect(eink).toContain(
      'background:#000 !important;color:#fff !important;text-decoration:none !important;outline:2px solid #000',
    );
  });
});

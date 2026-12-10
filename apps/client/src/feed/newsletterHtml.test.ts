import { describe, expect, it } from 'vitest';
import { NEWSLETTER_CSP, frameMode, sanitizeNewsletter } from './newsletterHtml';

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
    expect(boxes).toEqual(['Remote image hidden: Hero', 'Remote image hidden']);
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

  it('puts the email on white paper with a sans default, or near-black paper in dark mode', () => {
    const light = sanitizeNewsletter('<p>Hi</p>');
    expect(light).toContain('background:#fff;color:#141815');
    expect(light).toMatch(/font:15px\/1\.55 'Schibsted Grotesk',system-ui/);
    expect(light).not.toContain('Georgia');
    const dark = sanitizeNewsletter('<p>Hi</p>', { mode: 'dark' });
    expect(dark).toContain('background:#121212;color:#f2f2ef');
    expect(dark).toContain('a{color:#7f9bff}');
    const eink = sanitizeNewsletter('<p>Hi</p>', { mode: 'eink' });
    expect(eink).toContain('background:#fff;color:#000');
    expect(eink).toContain('a{color:#000}');
    expect(eink).toContain('border:1px dashed #000;color:#000');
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

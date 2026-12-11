import { describe, expect, it } from 'vitest';
import { contrast, parseColor, type Rgba } from './darkColors';
import { FIXTURES } from './fixtures/newsletters';
import { prepareNewsletter } from './newsletterHtml';

const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

/** The color an element's inline style or legacy attribute sets for a role, if readable and opaque. */
function own(el: Element, role: 'text' | 'background'): Rgba | undefined {
  const style = el.getAttribute('style') ?? '';
  const re =
    role === 'text'
      ? /(?:^|;)\s*color\s*:\s*([^;!]+)/i
      : /(?:^|;)\s*background(?:-color)?\s*:\s*([^;!]+)/i;
  const fromStyle = re.exec(style)?.[1]?.trim().split(/\s+/)[0];
  const value = fromStyle ?? el.getAttribute(role === 'text' ? 'color' : 'bgcolor') ?? undefined;
  const c = value ? parseColor(value) : undefined;
  return c && c.a === 1 ? c : undefined;
}

function backgroundOf(el: Element | null): Rgba {
  for (let e = el; e; e = e.parentElement) {
    const bg = own(e, 'background');
    if (bg) return bg;
  }
  return BLACK;
}

const dark = (html: string) =>
  new DOMParser().parseFromString(prepareNewsletter(html, { mode: 'dark' }).html, 'text/html');

describe('dark fixtures (spec 041)', () => {
  it.each(Object.keys(FIXTURES))(
    '%s: every text color reads at 4.5:1 on its background (SC-001)',
    (name) => {
      const doc = dark(FIXTURES[name] as string);
      const checked: string[] = [];
      for (const el of Array.from(doc.body.querySelectorAll('*'))) {
        const text = own(el, 'text');
        if (!text) continue;
        const ratio = contrast(text, backgroundOf(el));
        checked.push(el.tagName);
        expect(
          ratio,
          `${name} <${el.tagName.toLowerCase()} style="${el.getAttribute('style')}">`,
        ).toBeGreaterThanOrEqual(4.5);
      }
      expect(checked.length).toBeGreaterThan(0);
    },
  );

  it.each(['substack', 'mailchimp', 'tables-news'])(
    '%s: white and near-white areas are black (SC-002)',
    (name) => {
      const doc = dark(FIXTURES[name] as string);
      const areas = Array.from(doc.body.querySelectorAll('[bgcolor],[style*="background"]'))
        .map((el) => own(el, 'background'))
        .filter((c): c is Rgba => !!c);
      const original = new DOMParser().parseFromString(FIXTURES[name] as string, 'text/html');
      const whites = Array.from(original.body.querySelectorAll('[bgcolor],[style*="background"]'))
        .map((el) => own(el, 'background'))
        .filter((c): c is Rgba => !!c && Math.min(c.r, c.g, c.b) >= 0xf0).length;
      expect(whites).toBeGreaterThan(0);
      const black = areas.filter((c) => Math.max(c.r, c.g, c.b) <= 0x10).length;
      expect(black).toBeGreaterThanOrEqual(whites);
    },
  );

  it('the sender dark styles are rewritten too (clarify Q4)', () => {
    const out = prepareNewsletter(FIXTURES['tables-news'] as string, { mode: 'dark' }).html;
    // The sender's own dark block can no longer match, so its #1c1c1e grey never shows.
    expect(out).not.toMatch(/prefers-color-scheme\s*:\s*dark/);
    expect(out).toMatch(/\.wrapper\s*\{\s*background-color:\s*#000000/);
  });

  it('prepares a 100 KB letter quickly (SC-003 guard)', () => {
    const parts = Object.values(FIXTURES).map((h) => h.replace(/<\/?(html|head|body)[^>]*>/g, ''));
    let big = '';
    while (big.length < 100_000) big += parts.join('');
    const start = performance.now();
    prepareNewsletter(big, { mode: 'dark' });
    expect(performance.now() - start).toBeLessThan(500);
  });
});

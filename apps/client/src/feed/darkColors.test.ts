import { describe, expect, it } from 'vitest';
import {
  contrast,
  darkColor,
  darkenCss,
  darkenNewsletter,
  disableSenderDark,
  oklabLightness,
  parseColor,
  type Rgba,
} from './darkColors';

const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };
const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const rgb = (value: string): Rgba => {
  const c = parseColor(value);
  if (!c) throw new Error(`unparsed ${value}`);
  return c;
};
const hue = ({ r, g, b }: Rgba) => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return null;
  const d = max - min;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

describe('parseColor', () => {
  it.each([
    ['#fff', { r: 255, g: 255, b: 255, a: 1 }],
    ['#FFF8', { r: 255, g: 255, b: 255, a: 0x88 / 255 }],
    ['#1a73e8', { r: 26, g: 115, b: 232, a: 1 }],
    ['#1a73e880', { r: 26, g: 115, b: 232, a: 0x80 / 255 }],
    ['rgb(54, 55, 55)', { r: 54, g: 55, b: 55, a: 1 }],
    ['rgba(255,255,255,0.5)', { r: 255, g: 255, b: 255, a: 0.5 }],
    ['rgb(10 20 30 / 40%)', { r: 10, g: 20, b: 30, a: 0.4 }],
    ['rgb(100%, 0%, 50%)', { r: 255, g: 0, b: 128, a: 1 }],
    ['hsl(0, 100%, 50%)', { r: 255, g: 0, b: 0, a: 1 }],
    ['hsl(217 91% 60%)', { r: 60, g: 131, b: 246, a: 1 }],
    ['hsla(120deg, 100%, 25%, .5)', { r: 0, g: 128, b: 0, a: 0.5 }],
    ['hsl(90, 100%, 50%)', { r: 128, g: 255, b: 0, a: 1 }],
    ['hsl(270, 100%, 50%)', { r: 128, g: 0, b: 255, a: 1 }],
    ['hsl(330, 100%, 50%)', { r: 255, g: 0, b: 128, a: 1 }],
    ['hsl(-30, 100%, 50%)', { r: 255, g: 0, b: 128, a: 1 }],
    ['WhiteSmoke', { r: 245, g: 245, b: 245, a: 1 }],
    ['rebeccapurple', { r: 102, g: 51, b: 153, a: 1 }],
    ['transparent', { r: 0, g: 0, b: 0, a: 0 }],
  ])('reads %s', (value, want) => {
    const got = parseColor(value);
    expect(got).toBeDefined();
    expect(got?.r).toBeCloseTo(want.r, 0);
    expect(got?.g).toBeCloseTo(want.g, 0);
    expect(got?.b).toBeCloseTo(want.b, 0);
    expect(got?.a).toBeCloseTo(want.a, 2);
  });

  it.each([
    'var(--x)',
    'currentColor',
    'color-mix(in srgb, red, blue)',
    '#ggg',
    'rgb(1,2)',
    'nope',
    '',
  ])('leaves %s unread', (value) => expect(parseColor(value)).toBeUndefined());
});

describe('contrast', () => {
  it('is 21 for black on white, 1 for a color on itself, and symmetric', () => {
    expect(contrast(BLACK, WHITE)).toBeCloseTo(21, 5);
    expect(contrast(WHITE, BLACK)).toBeCloseTo(21, 5);
    expect(contrast(rgb('#1a73e8'), rgb('#1a73e8'))).toBeCloseTo(1, 5);
  });
});

describe('darkColor: backgrounds', () => {
  it('turns white and near-white neutrals into black', () => {
    expect(darkColor('#ffffff', 'background')).toBe('#000000');
    expect(darkColor('white', 'background')).toBe('#000000');
    for (const pale of ['#fafafa', '#f5f5f5', '#f2f2f2', '#eeeeee']) {
      const c = rgb(darkColor(pale, 'background'));
      expect(Math.max(c.r, c.g, c.b)).toBeLessThanOrEqual(0x10);
    }
  });

  it('keeps a faint hint of a pale color', () => {
    const tan = rgb(darkColor('#D4B48C', 'background'));
    expect(oklabLightness(tan)).toBeLessThan(0.3);
    expect(tan.r).toBeGreaterThan(tan.b);
  });

  it('keeps dark backgrounds dark', () => {
    const header = rgb(darkColor('#1b1b1b', 'background'));
    expect(oklabLightness(header)).toBeLessThanOrEqual(0.32);
    const navy = rgb(darkColor('#1e3a8a', 'background'));
    expect(oklabLightness(navy)).toBeLessThanOrEqual(0.5);
    const mid = rgb(darkColor('#777777', 'background'));
    expect(oklabLightness(mid)).toBeLessThanOrEqual(0.32 + 0.005); // 8-bit rounding;
  });

  it('keeps a strong color (a button) with light text on it readable', () => {
    const button = rgb(darkColor('#FF6719', 'background'));
    expect(oklabLightness(button)).toBeLessThanOrEqual(0.5 + 1e-3);
    expect(Math.abs((hue(button) ?? 0) - (hue(rgb('#FF6719')) ?? 0))).toBeLessThan(15);
    const text = rgb(darkColor('#ffffff', 'text'));
    expect(contrast(text, button)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps transparency', () => {
    expect(darkColor('rgba(255,255,255,0.5)', 'background')).toBe('rgba(0,0,0,0.5)');
    expect(darkColor('transparent', 'background')).toBe('transparent');
  });
});

describe('darkColor: text', () => {
  it.each(['#363737', '#000', '#222222', '#4a4a4a', '#757575', '#868787', 'rgb(54,55,55)'])(
    'makes dark text %s light enough for black (4.5:1)',
    (value) => {
      expect(contrast(rgb(darkColor(value, 'text')), BLACK)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('keeps the hue of colored text and links', () => {
    for (const value of ['#1a73e8', '#007C89', '#FF6719', '#2563EB', '#8B5E3C']) {
      const out = rgb(darkColor(value, 'text'));
      expect(contrast(out, BLACK)).toBeGreaterThanOrEqual(4.5);
      const diff = Math.abs((hue(out) ?? 0) - (hue(rgb(value)) ?? 0));
      expect(Math.min(diff, 360 - diff)).toBeLessThan(20);
    }
  });

  it('leaves light text light', () => {
    expect(darkColor('#ffffff', 'text')).toBe('#ffffff');
    const pale = rgb(darkColor('#e5e5e5', 'text'));
    expect(oklabLightness(pale)).toBeGreaterThanOrEqual(oklabLightness(rgb('#e5e5e5')) - 1e-3);
  });
});

describe('darkColor: lines', () => {
  it('turns light rules into a dark grey that shows on black, never brighter than text', () => {
    const rule = rgb(darkColor('#e6e6e6', 'line'));
    expect(oklabLightness(rule)).toBeGreaterThan(0.15);
    expect(oklabLightness(rule)).toBeLessThan(0.3);
    const dark = rgb(darkColor('#000000', 'line'));
    expect(oklabLightness(dark)).toBeGreaterThan(0.4);
    expect(oklabLightness(dark)).toBeLessThan(0.6);
  });
});

describe('darkColor: unknown input', () => {
  it('returns what it cannot read unchanged', () => {
    expect(darkColor('var(--x)', 'text')).toBe('var(--x)');
    expect(darkColor('currentColor', 'line')).toBe('currentColor');
  });
});

describe('darkenCss', () => {
  it('rewrites colors by property and keeps everything else', () => {
    const out = darkenCss(
      'color:#363737 !important; background-color:#fff; border:1px solid #e6e6e6; font:700 16px Georgia; padding:4px',
    );
    expect(out).toContain('!important');
    expect(out).toContain('background-color:#000000');
    expect(out).toContain('font:700 16px Georgia');
    expect(out).toContain('padding:4px');
    expect(out).toMatch(/border:1px solid #[0-9a-f]{6}/);
    expect(out).not.toContain('#363737');
    expect(out).not.toContain('#e6e6e6');
  });

  it('rewrites shorthands, sheets and media blocks, leaving selectors alone', () => {
    const out = darkenCss(
      '.white{background:#fff none no-repeat} @media (max-width:480px){#h{background-color:#D4B48C !important;color:#202020}} a.white{border-bottom:1px solid #1a73e8}',
    );
    expect(out).toContain('.white{background:#000000 none no-repeat}');
    expect(out).toContain('@media (max-width:480px){#h{background-color:');
    expect(out).toContain('a.white{border-bottom:1px solid #');
    expect(out).not.toMatch(/#202020|#D4B48C|#1a73e8/i);
  });

  it('rewrites rgba, hsl and named colors, and leaves var() names and currentColor', () => {
    const out = darkenCss(
      'background:rgba(255, 255, 255, 1); border-left:4px solid hsl(220, 13%, 91%); color:var(--t, #111); color:var(--red); outline-color:currentColor; color:Black',
    );
    expect(out).toContain('background:#000000');
    expect(out).not.toContain('hsl(220');
    // Visual QA (spec 041): a var() fallback is the color the email shows, so it is rewritten;
    // the variable's name is not, even when it reads like a color.
    expect(out).toContain(`var(--t, ${darkColor('#111', 'text')})`);
    expect(out).toContain('color:var(--red)');
    expect(out).toContain('outline-color:currentColor');
    expect(out).not.toMatch(/color:Black/);
  });

  it('rewrites text-decoration, fill, stroke, caret and column rule colors', () => {
    const out = darkenCss(
      'text-decoration-color:#000;fill:#000;stroke:#000;caret-color:#000;column-rule:1px solid #fff;outline:1px solid #fff',
    );
    expect(out).not.toMatch(/:#000(;|$)/);
    expect(out).not.toContain('#fff');
  });
});

describe('darkenNewsletter', () => {
  const doc = (html: string) => {
    const d = document.implementation.createHTMLDocument('t');
    d.body.innerHTML = html;
    return d.body;
  };

  it('rewrites style attributes, style elements and legacy attributes by role', () => {
    const body = doc(`<style>.a{color:#202020}</style>
      <table bgcolor="#FFFFFF" bordercolor="#CCCCCC"><tr><td style="background-color:#fafafa;color:#333">x</td></tr></table>
      <font color="#222222">f</font><div text="#202020" link="#007C89" vlink="#551A8B" alink="#FF0000">l</div>`);
    darkenNewsletter(body);
    expect(body.querySelector('style')?.textContent).not.toContain('#202020');
    expect(body.querySelector('table')?.getAttribute('bgcolor')).toBe('#000000');
    expect(body.querySelector('table')?.getAttribute('bordercolor')).not.toBe('#CCCCCC');
    expect(body.querySelector('td')?.getAttribute('style')).toContain('background-color:#0');
    expect(body.querySelector('font')?.getAttribute('color')).not.toBe('#222222');
    const div = body.querySelector('div');
    for (const attr of ['text', 'link', 'vlink', 'alink']) {
      expect(contrast(rgb(div?.getAttribute(attr) ?? ''), BLACK)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('leaves attributes it cannot read as they were', () => {
    const body = doc(
      '<table bgcolor="something"><tr><td><font color="var(--x)">x</font></td></tr></table>',
    );
    darkenNewsletter(body);
    expect(body.querySelector('table')?.getAttribute('bgcolor')).toBe('something');
    expect(body.querySelector('font')?.getAttribute('color')).toBe('var(--x)');
  });
});

describe('disableSenderDark', () => {
  it('stops a sender dark-mode block from matching, and leaves other media alone', () => {
    const css =
      '@media (prefers-color-scheme: dark){.a{background:#1c1c1e}} @media (PREFERS-COLOR-SCHEME:DARK){} @media (max-width:480px){}';
    const out = disableSenderDark(css);
    expect(out).not.toMatch(/prefers-color-scheme\s*:\s*dark/i);
    expect(out).toContain('@media (max-width:480px){}');
  });
});

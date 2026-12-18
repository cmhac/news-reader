import { describe, expect, it } from 'vitest';
import { scaleFontCss, scaleNewsletterFonts } from './fontScale';

const dom = (html: string) => {
  const body = document.createElement('div');
  body.innerHTML = html;
  return body;
};

describe('scaleFontCss (spec 097)', () => {
  it('multiplies px and pt font sizes and line heights', () => {
    expect(scaleFontCss('font-size:16px;line-height:24px', 1.5)).toBe(
      'font-size:24px;line-height:36px',
    );
    expect(scaleFontCss('font-size: 12pt', 2)).toBe('font-size: 24pt');
    expect(scaleFontCss('color:red; font-size:10px !important', 1.2)).toBe(
      'color:red; font-size:12px !important',
    );
  });

  it('scales the size and line height inside the font shorthand', () => {
    expect(scaleFontCss("font:700 20px/28px 'Georgia',serif", 1.45)).toBe(
      "font:700 29px/40.6px 'Georgia',serif",
    );
  });

  it('leaves relative sizes, unitless line heights, other properties and scale 1 alone', () => {
    const css =
      'font-size:1.2em;line-height:1.5;padding:20px;width:600px;font-size:larger;font-size:90%;font-size:1rem';
    expect(scaleFontCss(css, 1.45)).toBe(css);
    expect(scaleFontCss('font-size:16px', 1)).toBe('font-size:16px');
  });

  it('does not touch properties that merely end in font-size or line-height', () => {
    expect(scaleFontCss('-webkit-text-size-adjust:100%;max-font-size:9px', 2)).toBe(
      '-webkit-text-size-adjust:100%;max-font-size:9px',
    );
  });

  it('works on a whole style sheet', () => {
    expect(scaleFontCss('p{font-size:14px}h1{font:bold 30px/36px serif}', 0.9)).toBe(
      'p{font-size:12.6px}h1{font:bold 27px/32.4px serif}',
    );
  });
});

describe('scaleNewsletterFonts', () => {
  it('rewrites style attributes, style elements and font tags, and leaves pictures alone', () => {
    const root = dom(
      '<style>p{font-size:10px}</style><p style="font-size:20px">a</p><font size="4">b</font><font size="+1" style="color:red;">c</font><font size="x">d</font><img width="300" height="40" style="width:300px">',
    );
    scaleNewsletterFonts(root, 1.5);
    expect(root.querySelector('style')?.textContent).toBe('p{font-size:15px}');
    expect(root.querySelector('p')?.getAttribute('style')).toBe('font-size:30px');
    const fonts = Array.from(root.querySelectorAll('font'));
    expect(fonts[0]?.getAttribute('style')).toBe('font-size:27px');
    expect(fonts[0]?.hasAttribute('size')).toBe(false);
    expect(fonts[1]?.getAttribute('style')).toBe('color:red;font-size:27px');
    expect(fonts[2]?.getAttribute('size')).toBe('x');
    const img = root.querySelector('img');
    expect(img?.getAttribute('style')).toBe('width:300px');
    expect(img?.getAttribute('height')).toBe('40');
  });

  it('keeps font tag sizes inside 1 to 7', () => {
    const root = dom('<font size="9">a</font><font size="-9">b</font>');
    scaleNewsletterFonts(root, 2);
    const fonts = Array.from(root.querySelectorAll('font'));
    expect(fonts[0]?.getAttribute('style')).toBe('font-size:96px');
    expect(fonts[1]?.getAttribute('style')).toBe('font-size:20px');
  });

  it('does nothing at scale 1', () => {
    const root = dom('<p style="font-size:20px">a</p><font size="4">b</font>');
    const before = root.innerHTML;
    scaleNewsletterFonts(root, 1);
    expect(root.innerHTML).toBe(before);
  });
});

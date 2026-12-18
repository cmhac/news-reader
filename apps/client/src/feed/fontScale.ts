/**
 * Spec 097: the reader's text size inside a newsletter. The email's own absolute font sizes (px and
 * pt, and the old <font size> attribute) are multiplied at sanitize time, the same pass pattern as
 * the dark-mode color rewrite. Relative sizes (em, %, rem, keywords) inherit from the frame's
 * scaled base and need nothing. Pictures are never touched. Scale 1 changes nothing.
 */
const LENGTH = /(\d*\.?\d+)(px|pt)\b/gi;
const DECLARATION = /(^|[;{\s])(font-size|line-height|font)(\s*:\s*)([^;{}]+)/gi;

const round = (n: number) => String(Math.round(n * 100) / 100);

const lengths = (value: string, scale: number) =>
  value.replace(LENGTH, (_all, n: string, unit: string) => `${round(Number(n) * scale)}${unit}`);

/** Rewrites the absolute font sizes and line heights in declaration text (a style attribute or sheet). */
export function scaleFontCss(css: string, scale: number): string {
  if (scale === 1) return css;
  return css.replace(
    DECLARATION,
    (_all, lead: string, prop: string, colon: string, value: string) =>
      `${lead}${prop}${colon}${lengths(value, scale)}`,
  );
}

/** What <font size="1..7"> means in pixels, which is how old emails size their text. */
const FONT_TAG_PX = [10, 13, 16, 18, 24, 32, 48];

const fontTagPx = (size: string): number | null => {
  const text = size.trim();
  const n = Number(text);
  if (!Number.isFinite(n) || text === '') return null;
  const step = text.startsWith('+') || text.startsWith('-') ? 3 + n : n;
  const index = Math.min(7, Math.max(1, Math.round(step))) - 1;
  return FONT_TAG_PX[index] as number;
};

/** Rewrites, in place, every absolute font size an email sets under root. */
export function scaleNewsletterFonts(root: ParentNode, scale: number): void {
  if (scale === 1) return;
  for (const el of Array.from(root.querySelectorAll('[style]'))) {
    el.setAttribute('style', scaleFontCss(String(el.getAttribute('style')), scale));
  }
  for (const style of Array.from(root.querySelectorAll('style'))) {
    style.textContent = scaleFontCss(String(style.textContent), scale);
  }
  for (const el of Array.from(root.querySelectorAll('font[size]'))) {
    const px = fontTagPx(String(el.getAttribute('size')));
    if (px === null) continue;
    el.removeAttribute('size');
    const had = el.getAttribute('style');
    el.setAttribute(
      'style',
      `${had ? `${had.replace(/;?\s*$/, '')};` : ''}font-size:${round(px * scale)}px`,
    );
  }
}

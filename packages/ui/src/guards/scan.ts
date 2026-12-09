export interface RawValue {
  line: number;
  text: string;
  kind: 'colour' | 'size';
}

const COLOUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\(/;
const SIZE = /(?<![\w.-])-?\d*\.?\d+(?:px|rem|em|pt|vw|vh)\b/;

/** Finds hard-coded colours and sizes. Component code must use tokens (var(--nr-...)) instead. */
export const findRawValues = (source: string): RawValue[] =>
  source.split('\n').flatMap((text, i) => {
    const code = text.replace(/\/\*.*?\*\//g, '').replace(/^\s*(\/\/|\*).*$/, '');
    const out: RawValue[] = [];
    if (COLOUR.test(code)) out.push({ line: i + 1, text: text.trim(), kind: 'colour' });
    if (SIZE.test(code)) out.push({ line: i + 1, text: text.trim(), kind: 'size' });
    return out;
  });

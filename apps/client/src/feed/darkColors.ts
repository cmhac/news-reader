/**
 * Dark mode for newsletters (spec 041): rewrites the colors an email sets so it reads on true
 * black. Each color is mapped by its role (background, text or line) in OKLab, keeping its hue
 * (research R2). Runs while the letter is cleaned, so the frame never needs a script.
 */

export type ColorRole = 'background' | 'text' | 'line';
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

// The 148 CSS named colors (CSS Color 4), as 0xRRGGBB.
const NAMED: Record<string, number> = {
  aliceblue: 0xf0f8ff,
  antiquewhite: 0xfaebd7,
  aqua: 0x00ffff,
  aquamarine: 0x7fffd4,
  azure: 0xf0ffff,
  beige: 0xf5f5dc,
  bisque: 0xffe4c4,
  black: 0x000000,
  blanchedalmond: 0xffebcd,
  blue: 0x0000ff,
  blueviolet: 0x8a2be2,
  brown: 0xa52a2a,
  burlywood: 0xdeb887,
  cadetblue: 0x5f9ea0,
  chartreuse: 0x7fff00,
  chocolate: 0xd2691e,
  coral: 0xff7f50,
  cornflowerblue: 0x6495ed,
  cornsilk: 0xfff8dc,
  crimson: 0xdc143c,
  cyan: 0x00ffff,
  darkblue: 0x00008b,
  darkcyan: 0x008b8b,
  darkgoldenrod: 0xb8860b,
  darkgray: 0xa9a9a9,
  darkgreen: 0x006400,
  darkgrey: 0xa9a9a9,
  darkkhaki: 0xbdb76b,
  darkmagenta: 0x8b008b,
  darkolivegreen: 0x556b2f,
  darkorange: 0xff8c00,
  darkorchid: 0x9932cc,
  darkred: 0x8b0000,
  darksalmon: 0xe9967a,
  darkseagreen: 0x8fbc8f,
  darkslateblue: 0x483d8b,
  darkslategray: 0x2f4f4f,
  darkslategrey: 0x2f4f4f,
  darkturquoise: 0x00ced1,
  darkviolet: 0x9400d3,
  deeppink: 0xff1493,
  deepskyblue: 0x00bfff,
  dimgray: 0x696969,
  dimgrey: 0x696969,
  dodgerblue: 0x1e90ff,
  firebrick: 0xb22222,
  floralwhite: 0xfffaf0,
  forestgreen: 0x228b22,
  fuchsia: 0xff00ff,
  gainsboro: 0xdcdcdc,
  ghostwhite: 0xf8f8ff,
  gold: 0xffd700,
  goldenrod: 0xdaa520,
  gray: 0x808080,
  green: 0x008000,
  greenyellow: 0xadff2f,
  grey: 0x808080,
  honeydew: 0xf0fff0,
  hotpink: 0xff69b4,
  indianred: 0xcd5c5c,
  indigo: 0x4b0082,
  ivory: 0xfffff0,
  khaki: 0xf0e68c,
  lavender: 0xe6e6fa,
  lavenderblush: 0xfff0f5,
  lawngreen: 0x7cfc00,
  lemonchiffon: 0xfffacd,
  lightblue: 0xadd8e6,
  lightcoral: 0xf08080,
  lightcyan: 0xe0ffff,
  lightgoldenrodyellow: 0xfafad2,
  lightgray: 0xd3d3d3,
  lightgreen: 0x90ee90,
  lightgrey: 0xd3d3d3,
  lightpink: 0xffb6c1,
  lightsalmon: 0xffa07a,
  lightseagreen: 0x20b2aa,
  lightskyblue: 0x87cefa,
  lightslategray: 0x778899,
  lightslategrey: 0x778899,
  lightsteelblue: 0xb0c4de,
  lightyellow: 0xffffe0,
  lime: 0x00ff00,
  limegreen: 0x32cd32,
  linen: 0xfaf0e6,
  magenta: 0xff00ff,
  maroon: 0x800000,
  mediumaquamarine: 0x66cdaa,
  mediumblue: 0x0000cd,
  mediumorchid: 0xba55d3,
  mediumpurple: 0x9370db,
  mediumseagreen: 0x3cb371,
  mediumslateblue: 0x7b68ee,
  mediumspringgreen: 0x00fa9a,
  mediumturquoise: 0x48d1cc,
  mediumvioletred: 0xc71585,
  midnightblue: 0x191970,
  mintcream: 0xf5fffa,
  mistyrose: 0xffe4e1,
  moccasin: 0xffe4b5,
  navajowhite: 0xffdead,
  navy: 0x000080,
  oldlace: 0xfdf5e6,
  olive: 0x808000,
  olivedrab: 0x6b8e23,
  orange: 0xffa500,
  orangered: 0xff4500,
  orchid: 0xda70d6,
  palegoldenrod: 0xeee8aa,
  palegreen: 0x98fb98,
  paleturquoise: 0xafeeee,
  palevioletred: 0xdb7093,
  papayawhip: 0xffefd5,
  peachpuff: 0xffdab9,
  peru: 0xcd853f,
  pink: 0xffc0cb,
  plum: 0xdda0dd,
  powderblue: 0xb0e0e6,
  purple: 0x800080,
  rebeccapurple: 0x663399,
  red: 0xff0000,
  rosybrown: 0xbc8f8f,
  royalblue: 0x4169e1,
  saddlebrown: 0x8b4513,
  salmon: 0xfa8072,
  sandybrown: 0xf4a460,
  seagreen: 0x2e8b57,
  seashell: 0xfff5ee,
  sienna: 0xa0522d,
  silver: 0xc0c0c0,
  skyblue: 0x87ceeb,
  slateblue: 0x6a5acd,
  slategray: 0x708090,
  slategrey: 0x708090,
  snow: 0xfffafa,
  springgreen: 0x00ff7f,
  steelblue: 0x4682b4,
  tan: 0xd2b48c,
  teal: 0x008080,
  thistle: 0xd8bfd8,
  tomato: 0xff6347,
  turquoise: 0x40e0d0,
  violet: 0xee82ee,
  wheat: 0xf5deb3,
  white: 0xffffff,
  whitesmoke: 0xf5f5f5,
  yellow: 0xffff00,
  yellowgreen: 0x9acd32,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const channel = (v: string) =>
  v.endsWith('%') ? Math.round((parseFloat(v) / 100) * 255) : Math.round(Number(v));
const alpha = (v: string | undefined) =>
  v === undefined ? 1 : v.endsWith('%') ? parseFloat(v) / 100 : Number(v);
const NUM = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)`;
const ARGS = new RegExp(
  String.raw`^(${NUM}%?)(?:\s*,\s*|\s+)(${NUM}%?)(?:\s*,\s*|\s+)(${NUM}%?)(?:\s*[,/]\s*(${NUM}%?))?$`,
);

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, g, b] =
    hp < 1
      ? [c, x, 0]
      : hp < 2
        ? [x, c, 0]
        : hp < 3
          ? [0, c, x]
          : hp < 4
            ? [0, x, c]
            : hp < 5
              ? [x, 0, c]
              : [c, 0, x];
  const m = l - c / 2;
  return [r + m, g + m, b + m].map((v) => Math.round(v * 255)) as [number, number, number];
}

/** Parses a CSS color (hex, rgb[a], hsl[a], named, transparent); undefined when it cannot. */
export function parseColor(value: string): Rgba | undefined {
  const v = value.trim().toLowerCase();
  if (v === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (v in NAMED) {
    const n = NAMED[v] as number;
    return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(v);
  if (hex) {
    let h = hex[1] as string;
    if (h.length <= 4) h = [...h].map((x) => x + x).join('');
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
  }
  const fn = /^(rgba?|hsla?)\(\s*(.*?)\s*\)$/.exec(v);
  const args = fn ? ARGS.exec((fn[2] as string).replace(/deg\b/, '')) : null;
  if (!fn || !args) return undefined;
  const [, a1, a2, a3, a4] = args as unknown as [string, string, string, string, string?];
  const a = clamp(alpha(a4), 0, 1);
  if ((fn[1] as string).startsWith('rgb')) {
    return {
      r: clamp(channel(a1), 0, 255),
      g: clamp(channel(a2), 0, 255),
      b: clamp(channel(a3), 0, 255),
      a,
    };
  }
  const [r, g, b] = hslToRgb(
    parseFloat(a1),
    clamp(parseFloat(a2) / 100, 0, 1),
    clamp(parseFloat(a3) / 100, 0, 1),
  );
  return { r, g, b, a };
}

// sRGB <-> OKLab (Björn Ottosson's matrices).
const lin = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const gamma = (v: number) => {
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.round(clamp(c, 0, 1) * 255);
};
interface Lab {
  L: number;
  A: number;
  B: number;
}
function toLab({ r, g, b }: Rgba): Lab {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    A: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    B: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}
function fromLab({ L, A, B }: Lab, a: number): Rgba {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return {
    r: gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    a,
  };
}

/** OKLab lightness of a color, 0 (black) to 1 (white). */
export const oklabLightness = (c: Rgba) => toLab(c).L;

const luminance = ({ r, g, b }: Rgba) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

/** WCAG contrast ratio of two opaque colors. */
export function contrast(x: Rgba, y: Rgba): number {
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const format = ({ r, g, b, a }: Rgba) =>
  a < 1
    ? `rgba(${r},${g},${b},${Number(a.toFixed(3))})`
    : `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;

const scale = (lab: Lab, L: number, k: number): Lab => ({ L, A: lab.A * k, B: lab.B * k });

function mapRole(lab: Lab, role: ColorRole): Lab {
  if (role === 'text') {
    // Dark text turns light; light text stays at least 0.72 (about 7:1 on black). Hue kept.
    return { ...lab, L: lab.L < 0.6 ? 0.98 - lab.L * 0.35 : Math.max(lab.L, 0.72) };
  }
  if (role === 'line') {
    const L = lab.L > 0.6 ? 0.18 + (1 - lab.L) * 0.5 : 0.3 + (0.6 - lab.L) * 0.4;
    return scale(lab, L, 0.6);
  }
  if (Math.hypot(lab.A, lab.B) > 0.1) {
    // A strong color (button, badge) keeps its color, dark enough for light text on it.
    const L = Math.min(lab.L, 0.5);
    return scale(lab, L, Math.min(1, L / lab.L));
  }
  // Pale backgrounds go to black or near it with a faint hint of hue; dark ones stay dark.
  return lab.L > 0.6 ? scale(lab, (1 - lab.L) * 0.75, 0.6) : scale(lab, Math.min(lab.L, 0.32), 0.8);
}

/** The dark-mode replacement for one color in a role; input it cannot read comes back unchanged. */
export function darkColor(value: string, role: ColorRole): string {
  const c = parseColor(value);
  if (!c) return value;
  if (c.a === 0) return value;
  return format(fromLab(mapRole(toLab(c), role), c.a));
}

const ROLE_OF: [RegExp, ColorRole][] = [
  [/^background(-color)?$/, 'background'],
  [/^(color|text-decoration-color|caret-color|fill|stroke)$/, 'text'],
  [
    /^(border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|outline(-color)?|column-rule(-color)?)$/,
    'line',
  ],
];
const roleOf = (prop: string) => ROLE_OF.find(([re]) => re.test(prop))?.[1];

const COLOR_TOKEN = new RegExp(
  String.raw`#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\([^()]*\)|\b(?:${Object.keys(NAMED).join('|')})\b`,
  'gi',
);
const DECLARATION = /([a-z-]+)(\s*:\s*)([^;{}]+)/gi;

/** Rewrites every color in CSS declarations text (a style attribute or a style sheet). */
export function darkenCss(css: string): string {
  return css.replace(DECLARATION, (all, prop: string, colon: string, value: string) => {
    const role = roleOf(prop.toLowerCase());
    if (!role) return all;
    const parts = value.split(/(var\([^()]*(?:\([^()]*\)[^()]*)*\))/i);
    const out = parts
      .map((part, i) => {
        const dark = (text: string) => text.replace(COLOR_TOKEN, (c) => darkColor(c, role));
        if (!(i % 2)) return dark(part);
        // Inside var(), keep the variable's name and rewrite only the fallback after the comma.
        const comma = part.indexOf(',');
        return comma < 0 ? part : part.slice(0, comma) + dark(part.slice(comma));
      })
      .join('');
    return `${prop}${colon}${out}`;
  });
}

const ATTRS: [string, ColorRole][] = [
  ['bgcolor', 'background'],
  ['color', 'text'],
  ['text', 'text'],
  ['link', 'text'],
  ['vlink', 'text'],
  ['alink', 'text'],
  ['bordercolor', 'line'],
];

/**
 * Turns off a sender's own dark-mode rules (clarify Q4: ours always apply), so its dark greys
 * cannot override our true black: the media condition can no longer match.
 */
export const disableSenderDark = (css: string) =>
  css.replace(/prefers-color-scheme\s*:\s*dark/gi, 'prefers-color-scheme: nr-sender-dark-off');

/** Rewrites, in place, every color an email sets under root: styles, style elements, legacy attributes. */
export function darkenNewsletter(root: ParentNode): void {
  for (const el of Array.from(root.querySelectorAll('[style]'))) {
    el.setAttribute('style', darkenCss(el.getAttribute('style') as string));
  }
  for (const style of Array.from(root.querySelectorAll('style'))) {
    style.textContent = darkenCss(disableSenderDark(style.textContent as string));
  }
  for (const [attr, role] of ATTRS) {
    for (const el of Array.from(root.querySelectorAll(`[${attr}]`))) {
      el.setAttribute(attr, darkColor(el.getAttribute(attr) as string, role));
    }
  }
}

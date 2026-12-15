/**
 * Real pixel size from a picture's first bytes: PNG, GIF, JPEG, WebP. A TypeScript copy of the Gmail
 * worker's imagesize.py (spec 044 research R3) for spec 089; a shared fixture keeps the two in step
 * (services/gmail/newsletters/tests/fixtures/imagesize-cases.json). Pure: no imports, no I/O, so the
 * app and the Edge Function can both use it. Anything else (SVG, AVIF, broken or cut data) is null.
 */

export type Size = [width: number, height: number];

const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

const at = (data: Uint8Array, i: number): number => data[i] as number;
const be16 = (d: Uint8Array, i: number) => (at(d, i) << 8) | at(d, i + 1);
const le16 = (d: Uint8Array, i: number) => at(d, i) | (at(d, i + 1) << 8);
const be32 = (d: Uint8Array, i: number) => be16(d, i) * 65536 + be16(d, i + 2);
const le24 = (d: Uint8Array, i: number) => at(d, i) | (at(d, i + 1) << 8) | (at(d, i + 2) << 16);
const le32 = (d: Uint8Array, i: number) => le16(d, i) + le16(d, i + 2) * 65536;

function startsWith(data: Uint8Array, prefix: number[], offset = 0): boolean {
  return prefix.every((byte, i) => data[offset + i] === byte);
}

const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0));

function jpeg(data: Uint8Array): Size | null {
  let i = 2;
  while (i + 4 <= data.length) {
    if (at(data, i) !== 0xff) return null;
    const marker = at(data, i + 1);
    const length = be16(data, i + 2);
    if (length < 2) return null;
    if (SOF.has(marker)) {
      if (i + 9 > data.length) return null;
      return [be16(data, i + 7), be16(data, i + 5)];
    }
    i += 2 + length;
  }
  return null;
}

function webp(data: Uint8Array): Size | null {
  const chunk = data.subarray(20, 30);
  if (startsWith(data, ascii('VP8 '), 12)) {
    if (chunk.length >= 10 && startsWith(chunk, [0x9d, 0x01, 0x2a], 3)) {
      return [le16(chunk, 6) & 0x3fff, le16(chunk, 8) & 0x3fff];
    }
    return null;
  }
  if (startsWith(data, ascii('VP8L'), 12)) {
    if (chunk.length >= 5 && at(chunk, 0) === 0x2f) {
      const bits = le32(chunk, 1);
      return [(bits & 0x3fff) + 1, (Math.floor(bits / 16384) & 0x3fff) + 1];
    }
    return null;
  }
  if (startsWith(data, ascii('VP8X'), 12) && chunk.length >= 10) {
    return [le24(chunk, 4) + 1, le24(chunk, 7) + 1];
  }
  return null;
}

/** [width, height] in pixels, or null when the format is unknown or the header is cut. */
export function imageSize(data: Uint8Array): Size | null {
  let size: Size | null = null;
  if (
    startsWith(data, [0x89, ...ascii('PNG\r\n'), 0x1a, 0x0a]) &&
    data.length >= 24 &&
    startsWith(data, ascii('IHDR'), 12)
  ) {
    size = [be32(data, 16), be32(data, 20)];
  } else if (
    (startsWith(data, ascii('GIF87a')) || startsWith(data, ascii('GIF89a'))) &&
    data.length >= 10
  ) {
    size = [le16(data, 6), le16(data, 8)];
  } else if (startsWith(data, [0xff, 0xd8])) {
    size = jpeg(data);
  } else if (startsWith(data, ascii('RIFF')) && startsWith(data, ascii('WEBP'), 8)) {
    size = webp(data);
  }
  if (size === null || size[0] <= 0 || size[1] <= 0) return null;
  return size;
}

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { imageSize } from '../src/imageSize.ts';

interface Case {
  name: string;
  data: string;
  size: [number, number] | null;
}

const cases = JSON.parse(
  readFileSync(
    resolve(
      import.meta.dirname,
      '../../../services/gmail/newsletters/tests/fixtures/imagesize-cases.json',
    ),
    'utf8',
  ),
) as Case[];

describe('imageSize (shared with the Gmail worker)', () => {
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    expect(imageSize(Uint8Array.from(Buffer.from(c.data, 'base64')))).toEqual(c.size);
  });

  it('reads a WebP whose chunk is cut short as unknown', () => {
    const head = Buffer.from('RIFF\x00\x00\x00\x00WEBPVP8X\x0a\x00\x00\x00\x00', 'latin1');
    expect(imageSize(Uint8Array.from(head))).toBeNull();
  });
});

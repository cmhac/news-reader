import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Spec 053 FR-001 to FR-004: the app description browsers read to install the web app.
const pub = resolve(__dirname, '../../public');
const manifest = JSON.parse(readFileSync(resolve(pub, 'manifest.webmanifest'), 'utf8')) as {
  [key: string]: unknown;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
};
const html = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');

/** Width and height from a PNG's IHDR chunk. */
function pngSize(file: string): [number, number] {
  const bytes = readFileSync(file);
  expect(bytes.subarray(1, 4).toString('ascii')).toBe('PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

describe('web app manifest (spec 053)', () => {
  it('names the app and opens standalone at the root of its own site', () => {
    expect(manifest).toMatchObject({
      id: '/',
      name: 'News reader',
      short_name: 'News',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#000000',
      theme_color: '#000000',
    });
  });

  it('uses the landing page description', () => {
    const description = /<meta\s+name="description"\s+content="([^"]+)"/.exec(html)?.[1];
    expect(manifest.description).toBe(description);
  });

  it('lists icons that exist at their stated sizes, including a maskable one', () => {
    expect(manifest.icons.map((i) => `${i.sizes} ${i.purpose}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '512x512 maskable',
    ]);
    for (const icon of manifest.icons) {
      const [w, h] = pngSize(resolve(pub, `.${icon.src}`));
      expect(`${w}x${h}`).toBe(icon.sizes);
      expect(icon.type).toBe('image/png');
    }
  });

  it('links the manifest, home screen icon and favicon from the page head', () => {
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />');
    expect(html).toContain('<link rel="icon" type="image/png" href="/icons/favicon-32.png" />');
    expect(pngSize(resolve(pub, 'icons/apple-touch-icon.png'))).toEqual([180, 180]);
    expect(pngSize(resolve(pub, 'icons/favicon-32.png'))).toEqual([32, 32]);
    expect(html).toContain('<meta name="mobile-web-app-capable" content="yes" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="News" />');
  });

  it('colours the window by the device scheme before the app loads', () => {
    expect(html).toContain(
      '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f1f2ee" />',
    );
    expect(html).toContain(
      '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#000000" />',
    );
  });
});

describe('hosting headers (spec 053 FR-017)', () => {
  const vercel = JSON.parse(readFileSync(resolve(__dirname, '../../vercel.json'), 'utf8')) as {
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const header = (source: string, key: string) =>
    vercel.headers.find((h) => h.source === source)?.headers.find((h) => h.key === key)?.value;

  it('never lets browsers keep an old service worker or manifest', () => {
    expect(header('/sw.js', 'Cache-Control')).toBe('no-cache');
    expect(header('/manifest.webmanifest', 'Cache-Control')).toBe('no-cache');
    expect(header('/manifest.webmanifest', 'Content-Type')).toBe('application/manifest+json');
  });
});

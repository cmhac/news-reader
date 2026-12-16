import { describe, expect, it } from 'vitest';
import { publicUrl } from '../src/publicHost.ts';

describe('publicUrl', () => {
  it.each([
    ['https://cdn.example.com/a.png', 'https://cdn.example.com/a.png'],
    ['http://img.news.example.org/x.jpg?w=600', 'http://img.news.example.org/x.jpg?w=600'],
    ['HTTPS://CDN.Example.com/a.png', 'https://cdn.example.com/a.png'],
  ])('allows %s', (input, href) => {
    expect(publicUrl(input)?.href).toBe(href);
  });

  it.each([
    'not a url',
    'ftp://cdn.example.com/a.png',
    'data:image/png;base64,AAAA',
    'cid:part1@example',
    'https://127.0.0.1/a.png',
    'https://0x7f000001/a.png',
    'https://10.0.0.8/a.png',
    'https://[::1]/a.png',
    'https://[fd00::1]/a.png',
    'https://localhost/a.png',
    'https://api.localhost/a.png',
    'https://printer.local/a.png',
    'https://db.internal/a.png',
    'https://router.lan/a.png',
    'https://nas.home.arpa/a.png',
    'https://intranet/a.png',
    'https://user:pass@cdn.example.com/a.png',
    'https://cdn.example.com:8443/a.png',
  ])('refuses %s', (input) => {
    expect(publicUrl(input)).toBeNull();
  });

  it('allows the default ports written out', () => {
    expect(publicUrl('https://cdn.example.com:443/a.png')).not.toBeNull();
    expect(publicUrl('http://cdn.example.com:80/a.png')).not.toBeNull();
  });
});

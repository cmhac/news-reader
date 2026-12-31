import { describe, expect, it } from 'vitest';
import { buildCard, escapeHtml, renderPreviewPage, shorten } from './preview';

const PAGE = `<!doctype html><html><head><title>News reader</title><meta name="description" content="The app."><meta charset="UTF-8"></head><body><div id="root"></div></body></html>`;
const URL_ = 'https://app.test/shared/abc';

describe('escapeHtml', () => {
  it('escapes markup and quotes', () => {
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;',
    );
  });
});

describe('shorten', () => {
  it('collapses whitespace and strips control characters', () => {
    expect(shorten('  Hello \n\t world\u0000\u0007  ', 70)).toBe('Hello world');
  });
  it('leaves short text alone', () => {
    expect(shorten('Short', 70)).toBe('Short');
  });
  it('cuts at a word and adds an ellipsis', () => {
    const out = shorten('alpha beta gamma delta', 12);
    expect(out).toBe('alpha beta…');
    expect(out.length).toBeLessThanOrEqual(12);
  });
  it('cuts hard when there is no space to cut at', () => {
    expect(shorten('abcdefghijklmnop', 8)).toBe('abcdefg…');
  });
});

describe('buildCard', () => {
  it('uses the subject as title and the sender as description', () => {
    expect(
      buildCard({ sender_name: 'The Brief', subject: 'Monday news', image_url: null }),
    ).toEqual({
      title: 'Monday news',
      description: 'From The Brief',
      image: null,
    });
  });
  it('falls back to the sender name when the subject is empty', () => {
    const card = buildCard({ sender_name: 'The Brief', subject: '  ', image_url: null });
    expect(card.title).toBe('The Brief');
  });
  it('falls back to a generic sender when nothing is known', () => {
    const card = buildCard({ sender_name: null, subject: null, image_url: null });
    expect(card).toEqual({
      title: 'Newsletter',
      description: 'A shared newsletter',
      image: null,
    });
  });
  it('shortens long text to card limits', () => {
    const card = buildCard({
      sender_name: 'x '.repeat(200),
      subject: 'word '.repeat(50),
      image_url: null,
    });
    expect(card.title.length).toBeLessThanOrEqual(70);
    expect(card.description.length).toBeLessThanOrEqual(160);
  });
  it('keeps only http and https picture addresses', () => {
    const base = { sender_name: 'S', subject: 'T' };
    expect(buildCard({ ...base, image_url: 'https://img.test/a.png' }).image).toBe(
      'https://img.test/a.png',
    );
    expect(buildCard({ ...base, image_url: 'http://img.test/a.png' }).image).toBe(
      'http://img.test/a.png',
    );
    expect(buildCard({ ...base, image_url: 'javascript:alert(1)' }).image).toBeNull();
    expect(buildCard({ ...base, image_url: 'data:image/png;base64,AAA' }).image).toBeNull();
    expect(buildCard({ ...base, image_url: 'not a url' }).image).toBeNull();
    expect(buildCard({ ...base, image_url: null }).image).toBeNull();
  });
});

describe('renderPreviewPage', () => {
  it('replaces the title and description and adds the card tags', () => {
    const out = renderPreviewPage(
      PAGE,
      { title: 'Monday news', description: 'From The Brief', image: 'https://img.test/a.png' },
      URL_,
    );
    expect(out).toContain('<title>Monday news</title>');
    expect(out.match(/<title>/g)).toHaveLength(1);
    expect(out.match(/name="description"/g)).toHaveLength(1);
    expect(out).toContain('<meta name="description" content="From The Brief" />');
    expect(out).toContain('<meta property="og:title" content="Monday news" />');
    expect(out).toContain('<meta property="og:description" content="From The Brief" />');
    expect(out).toContain('<meta property="og:type" content="article" />');
    expect(out).toContain('<meta property="og:site_name" content="News reader" />');
    expect(out).toContain(`<meta property="og:url" content="${URL_}" />`);
    expect(out).toContain('<meta property="og:image" content="https://img.test/a.png" />');
    expect(out).toContain('<meta name="twitter:image" content="https://img.test/a.png" />');
    expect(out).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(out.indexOf('og:title')).toBeLessThan(out.indexOf('</head>'));
    expect(out).toContain('<div id="root"></div>');
  });
  it('uses a small card without a picture', () => {
    const out = renderPreviewPage(PAGE, { title: 'T', description: 'D', image: null }, URL_);
    expect(out).toContain('content="summary"');
    expect(out).not.toContain('og:image');
    expect(out).not.toContain('twitter:image');
  });
  it('escapes every inserted value', () => {
    const out = renderPreviewPage(
      PAGE,
      {
        title: '"><script>alert(1)</script>',
        description: `a'b&c`,
        image: 'https://img.test/a.png?x="y"',
      },
      'https://app.test/shared/"x',
    );
    expect(out).not.toContain('<script>alert');
    expect(out).toContain('&quot;&gt;&lt;script&gt;');
    expect(out).toContain('a&#39;b&amp;c');
    expect(out).toContain('x=&quot;y&quot;');
  });
  it('adds a title and description when the page has none', () => {
    const out = renderPreviewPage(
      '<html><head></head><body></body></html>',
      { title: 'T', description: 'D', image: null },
      URL_,
    );
    expect(out).toContain('<title>T</title>');
    expect(out).toContain('<meta name="description" content="D" />');
  });
  it('returns the page unchanged when it has no head', () => {
    const bare = '<p>nothing</p>';
    expect(renderPreviewPage(bare, { title: 'T', description: 'D', image: null }, URL_)).toBe(bare);
  });
  it('does not treat dollar signs in values as replacement patterns', () => {
    const out = renderPreviewPage(
      PAGE,
      { title: 'Save $& and $1', description: 'D', image: null },
      URL_,
    );
    expect(out).toContain('<title>Save $&amp; and $1</title>');
  });
});

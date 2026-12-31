/** Spec 145: the text and tags that make a shared newsletter link show a card in messaging apps. */

/** What the database gives for a live link (contracts/database.md). */
export interface PreviewRow {
  sender_name: string | null;
  subject: string | null;
  image_url: string | null;
}

export interface Card {
  title: string;
  description: string;
  image: string | null;
}

const TITLE_MAX = 70;
const DESCRIPTION_MAX = 160;
const SITE_NAME = 'News reader';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** One line, no control characters, cut at a word with an ellipsis when over the limit. */
export function shorten(text: string, max: number): string {
  const spaced = Array.from(text, (ch) =>
    ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? ' ' : ch,
  ).join('');
  const clean = spaced.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const room = clean.slice(0, max - 1);
  const space = room.lastIndexOf(' ');
  return `${(space > 0 ? room.slice(0, space) : room).trimEnd()}…`;
}

function allowedImage(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

export function buildCard(row: PreviewRow): Card {
  const sender = shorten(row.sender_name ?? '', DESCRIPTION_MAX - 5);
  const subject = shorten(row.subject ?? '', TITLE_MAX);
  return {
    title: subject || sender || 'Newsletter',
    description: sender ? `From ${sender}` : `A shared newsletter`,
    image: allowedImage(row.image_url),
  };
}

function meta(attr: 'name' | 'property', key: string, content: string): string {
  return `<meta ${attr}="${key}" content="${escapeHtml(content)}" />`;
}

/** Puts the card into the app's own page: replaces its title and description, adds the card tags. */
export function renderPreviewPage(page: string, card: Card, url: string): string {
  if (!/<\/head>/i.test(page)) return page;
  const withoutOld = page
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="description"[^>]*>/i, '');
  const tags = [
    `<title>${escapeHtml(card.title)}</title>`,
    meta('name', 'description', card.description),
    meta('property', 'og:type', 'article'),
    meta('property', 'og:site_name', SITE_NAME),
    meta('property', 'og:title', card.title),
    meta('property', 'og:description', card.description),
    meta('property', 'og:url', url),
    ...(card.image
      ? [meta('property', 'og:image', card.image), meta('name', 'twitter:image', card.image)]
      : []),
    meta('name', 'twitter:card', card.image ? 'summary_large_image' : 'summary'),
    meta('name', 'twitter:title', card.title),
    meta('name', 'twitter:description', card.description),
  ].join('\n    ');
  return withoutOld.replace(/<\/head>/i, () => `    ${tags}\n  </head>`);
}

/**
 * A letter's featured picture(s), as the Gmail worker's featured.py chooses them (spec 044, ported
 * for spec 089). Candidates are the remote pictures and the `cid:` pictures sent inside the email,
 * in reading order; the rule keeps pictures at least 300 x 150 with a shape between 1:2 and 3:1,
 * takes the largest area and makes a collage of up to 3 pictures of exactly that size. The shared
 * fixture services/gmail/newsletters/tests/fixtures/featured-cases.json keeps the two in step.
 */

export const MIN_WIDTH = 300;
export const MIN_HEIGHT = 150;
export const MAX_WIDE = 3;
export const MAX_TALL = 2;
export const MAX_PICTURES = 3;
export const MAX_REMOTE = 12;
const PIXEL = 2;
const HOPELESS_WIDTH = 100;
const HOPELESS_HEIGHT = 50;

export interface Candidate {
  url: string | null;
  contentId: string | null;
}

export interface Picture {
  url: string | null;
  imageId: string | null;
  width: number;
  height: number;
}

function declared(value: string | null): number | null {
  if (value === null) return null;
  let text = value.trim().toLowerCase();
  if (text.endsWith('px')) text = text.slice(0, -2);
  return /^\d+$/.test(text) ? Number(text) : null;
}

function hopeless(img: Element): boolean {
  const width = declared(img.getAttribute('width'));
  const height = declared(img.getAttribute('height'));
  if ((width !== null && width <= PIXEL) || (height !== null && height <= PIXEL)) return true;
  return (
    (width !== null && width < HOPELESS_WIDTH) || (height !== null && height < HOPELESS_HEIGHT)
  );
}

/** The letter's candidate pictures in reading order, each once. */
export function candidates(html: string, maxRemote = MAX_REMOTE): Candidate[] {
  if (!html.trim()) return [];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const found: Candidate[] = [];
  const seen = new Set<string>();
  let remote = 0;
  for (const img of Array.from(doc.querySelectorAll('img'))) {
    const src = (img.getAttribute('src') ?? '').trim();
    if (!src || hopeless(img)) continue;
    const lower = src.toLowerCase();
    let candidate: Candidate | null = null;
    if (lower.startsWith('cid:')) {
      const contentId = src
        .slice(4)
        .trim()
        .replace(/^[<>]+|[<>]+$/g, '');
      candidate = contentId ? { url: null, contentId } : null;
    } else if (/^(https?:\/\/|\/\/)/.test(lower)) {
      const url = src.startsWith('//') ? `https:${src}` : src;
      candidate = remote < maxRemote ? { url, contentId: null } : null;
    }
    if (candidate === null) continue;
    const key = `${candidate.url ?? ''}\n${candidate.contentId ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push(candidate);
    if (candidate.url !== null) remote += 1;
  }
  return found;
}

export function qualifies(width: number, height: number): boolean {
  return (
    width >= MIN_WIDTH &&
    height >= MIN_HEIGHT &&
    width <= MAX_WIDE * height &&
    height <= MAX_TALL * width
  );
}

/** The featured picture, or a collage of up to 3 exact ties, in reading order. */
export function choose(pictures: Picture[]): Picture[] {
  const kept: Picture[] = [];
  const seen = new Set<string>();
  for (const picture of pictures) {
    const key = picture.url ?? `image:${picture.imageId}`;
    if (seen.has(key) || !qualifies(picture.width, picture.height)) continue;
    seen.add(key);
    kept.push(picture);
  }
  if (kept.length === 0) return [];
  const best = kept.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));
  return kept
    .filter((p) => p.width === best.width && p.height === best.height)
    .slice(0, MAX_PICTURES);
}

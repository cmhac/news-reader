/**
 * Spec 089 research R3: measure a letter's featured-picture candidates for the reader's app, so the
 * device never contacts a sender's image server. A copy of the Gmail worker's measure.py rules: no
 * cookies, the worker's user agent, `Accept: image/*`, up to 3 redirects, at most 256 KB read per
 * picture, 5 s per picture, 10 s per letter, 4 at a time. Only public http(s) addresses are fetched,
 * and every redirect target is checked again. Returns sizes only, never picture bytes.
 */

import { imageSize, type Size } from './imageSize.ts';
import { publicUrl } from './publicHost.ts';

export const MAX_BYTES = 256 * 1024;
export const MAX_PER_LETTER = 12;
export const PARALLEL = 4;
export const MAX_REDIRECTS = 3;
export const PER_PICTURE_MS = 5_000;
export const PER_LETTER_MS = 10_000;

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

const ignore = (): undefined => undefined;

/** Stop reading a body we no longer need; a failure to stop changes nothing. */
function drop(body: ReadableStream<Uint8Array> | null): void {
  body?.cancel().catch(ignore);
}

export interface MeasureOptions {
  fetch: typeof fetch;
  userAgent: string;
  perPictureMs?: number;
  perLetterMs?: number;
}

async function readSize(response: Response): Promise<Size | null> {
  if (response.body === null) return null;
  const reader = response.body.getReader();
  let data = new Uint8Array(0);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return null;
      const joined = new Uint8Array(data.length + value.length);
      joined.set(data);
      joined.set(value, data.length);
      data = joined;
      const size = imageSize(data);
      if (size !== null) return size;
      if (data.length >= MAX_BYTES) return null;
    }
  } finally {
    reader.cancel().catch(ignore);
  }
}

async function one(
  address: string,
  options: MeasureOptions,
  signal: AbortSignal,
): Promise<Size | null> {
  let url = publicUrl(address);
  for (let hop = 0; url !== null && hop <= MAX_REDIRECTS; hop += 1) {
    const response = await options.fetch(url.href, {
      method: 'GET',
      redirect: 'manual',
      credentials: 'omit',
      headers: { 'User-Agent': options.userAgent, Accept: 'image/*' },
      signal,
    });
    if (REDIRECTS.has(response.status)) {
      const location = response.headers.get('location');
      drop(response.body);
      url = location === null ? null : publicUrl(new URL(location, url).href);
      continue;
    }
    if (response.status !== 200) {
      drop(response.body);
      return null;
    }
    return readSize(response);
  }
  return null;
}

async function guarded(
  address: string,
  options: MeasureOptions,
  letter: AbortSignal,
): Promise<Size | null> {
  const signal = AbortSignal.any([
    letter,
    AbortSignal.timeout(options.perPictureMs ?? PER_PICTURE_MS),
  ]);
  try {
    return await one(address, options, signal);
  } catch {
    return null;
  }
}

/** Sizes of the first 12 distinct pictures that answered in time; the rest are left out. */
export async function measure(
  urls: readonly string[],
  options: MeasureOptions,
): Promise<Record<string, Size>> {
  const chosen = [...new Set(urls)].slice(0, MAX_PER_LETTER);
  const sizes: Record<string, Size> = {};
  const letter = new AbortController();
  const deadline = setTimeout(() => letter.abort(), options.perLetterMs ?? PER_LETTER_MS);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < chosen.length && !letter.signal.aborted) {
      const address = chosen[next] as string;
      next += 1;
      const size = await guarded(address, options, letter.signal);
      if (size !== null && !letter.signal.aborted) sizes[address] = size;
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  clearTimeout(deadline);
  return sizes;
}

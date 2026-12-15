import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bodyHtml } from './body';
import { detectWithBody } from './detectBody';
import { candidates, choose, type Picture } from './featured';
import { parseMessage, type GmailFullMessage } from './parse';
import { choosePreview } from './preview';

// The worker's own tests write and check the same files (test_shared_fixtures.py), so the app's
// copy of the rules and the worker's can never drift apart (spec 089 research R4).
const fixture = <T>(name: string): T =>
  JSON.parse(
    readFileSync(
      resolve(__dirname, `../../../../../services/gmail/newsletters/tests/fixtures/${name}`),
      'utf8',
    ),
  ) as T;

interface ParseCase {
  name: string;
  message: GmailFullMessage;
  expect: Record<string, unknown>;
}

const toBase64 = (data: Uint8Array) => btoa(String.fromCharCode(...data));

describe('reading a full Gmail message, shared with the worker', () => {
  it.each(fixture<ParseCase[]>('parse-cases.json').map((c) => [c.name, c] as const))(
    '%s',
    (_name, c) => {
      const message = parseMessage(c.message);
      if (c.expect.unreadable) {
        expect(message).toBeNull();
        return;
      }
      const m = message!;
      const found = detectWithBody(m);
      expect({
        gmail_id: m.id,
        received_at: m.receivedAt.toISOString().replace('.000Z', 'Z'),
        from_address: m.fromAddress,
        from_name: m.fromName,
        subject: m.subject,
        snippet: m.snippet,
        text: m.text,
        html: m.html,
        attachments: m.attachments.map((a) => ({
          attachment_id: a.attachmentId,
          data: a.data ? toBase64(a.data) : null,
          content_type: a.contentType,
          content_id: a.contentId,
          size: a.size,
        })),
        is_candidate: found.isCandidate,
        detected_as: found.isCandidate ? found.detectedAs : null,
        rule: found.rule,
        body_html: bodyHtml(m),
        body_html_small: bodyHtml(m, 200),
        preview: choosePreview(m.html, m.text, m.subject, m.snippet),
      }).toEqual(c.expect);
    },
  );
});

interface PreviewCase {
  html: string;
  text: string;
  subject: string;
  snippet: string;
  expected: string | null;
}

describe('newsletter previews, shared with the worker', () => {
  it.each(fixture<PreviewCase[]>('preview-cases.json').map((c, i) => [i, c.subject, c] as const))(
    '%i %s',
    (_i, _subject, c) => {
      expect(choosePreview(c.html || null, c.text, c.subject, c.snippet)).toBe(c.expected);
    },
  );
});

interface FeaturedCase {
  name: string;
  html: string;
  sizes: Record<string, [number, number]>;
  candidates: string[];
  chosen: string[];
}

describe('featured pictures, shared with the worker', () => {
  it.each(fixture<FeaturedCase[]>('featured-cases.json').map((c) => [c.name, c] as const))(
    '%s',
    (_name, c) => {
      const found = candidates(c.html);
      const keys = found.map((f) => f.url ?? `cid:${f.contentId}`);
      expect(keys).toEqual(c.candidates);
      const measured: Picture[] = found.flatMap((f, i) => {
        const size = c.sizes[keys[i] as string];
        return size ? [{ url: f.url, imageId: f.contentId, width: size[0], height: size[1] }] : [];
      });
      expect(choose(measured).map((p) => p.url ?? `cid:${p.imageId}`)).toEqual(c.chosen);
    },
  );
});

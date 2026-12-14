import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  decodeWords,
  detect,
  parseAddress,
  readMetadata,
  type GmailMetadata,
  type HeaderMessage,
} from './detect';

interface Case {
  name: string;
  message: GmailMetadata;
  expect: Record<string, unknown>;
}

// The worker's own tests run the same file (services/gmail/newsletters/tests/test_nl_detect.py).
const cases = JSON.parse(
  readFileSync(
    resolve(
      __dirname,
      '../../../../../services/gmail/newsletters/tests/fixtures/detect-cases.json',
    ),
    'utf8',
  ),
) as Case[];

describe('header rules shared with the Gmail worker (spec 062)', () => {
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const message = readMetadata(c.message);
    if (c.expect.unreadable) {
      expect(message).toBeNull();
      return;
    }
    expect(message).not.toBeNull();
    const found = detect(message!);
    expect({
      from_address: message!.fromAddress,
      from_name: message!.fromName,
      subject: message!.subject,
      snippet: message!.snippet,
      received_at: message!.receivedAt.toISOString().replace('.000Z', 'Z'),
      is_candidate: found.isCandidate,
      detected_as: found.isCandidate ? found.detectedAs : null,
      rule: found.rule,
    }).toEqual(c.expect);
  });
});

describe('header reading', () => {
  it('decodes encoded words and joins adjacent ones', () => {
    expect(decodeWords('=?UTF-8?Q?a?= =?UTF-8?Q?b?= c')).toBe('ab c');
    expect(decodeWords('=?iso-8859-1?q?caf=E9?=')).toBe('café');
    expect(decodeWords('=?UTF-8?X?bad?=')).toBe('=?UTF-8?X?bad?=');
    expect(decodeWords('=?no-such-charset?Q?x?=')).toBe('=?no-such-charset?Q?x?=');
    expect(decodeWords('=?UTF-8?B?w6k=?=')).toBe('é');
    expect(decodeWords('=?UTF-8?B?***?=')).toBe('=?UTF-8?B?***?=');
  });

  it('reads the usual From forms', () => {
    expect(parseAddress('Ann <a@b.test>')).toEqual({ name: 'Ann', address: 'a@b.test' });
    expect(parseAddress('a@b.test (Ann)')).toEqual({ name: 'Ann', address: 'a@b.test' });
    expect(parseAddress('"A \\"B\\"" <a@b.test>')).toEqual({ name: 'A "B"', address: 'a@b.test' });
    expect(parseAddress('nobody')).toEqual({ name: '', address: 'nobody' });
  });

  it('refuses a message without a received time or payload', () => {
    expect(
      readMetadata({ id: 'x', payload: { headers: [] } } as unknown as GmailMetadata),
    ).toBeNull();
    expect(readMetadata({ id: 'x', internalDate: '1' } as unknown as GmailMetadata)).toBeNull();
    expect(
      readMetadata({
        id: 'x',
        internalDate: 'soon',
        payload: { headers: [{ name: 'From', value: 'a@b.test' }] },
      }),
    ).toBeNull();
    const bare = readMetadata({ id: 'x', internalDate: '1', payload: {} });
    expect(bare).toBeNull();
    const plain = readMetadata({
      id: 'x',
      internalDate: '1',
      payload: { headers: [{ name: 'From', value: 'A@B.test' }] },
    });
    expect(plain).toMatchObject({
      fromAddress: 'a@b.test',
      fromName: null,
      subject: '',
      snippet: '',
    });
    expect(detect({ ...(plain as HeaderMessage), subject: 'The Newsletter' })).toEqual({
      isCandidate: true,
      detectedAs: 'keyword',
      rule: 4,
    });
  });
});

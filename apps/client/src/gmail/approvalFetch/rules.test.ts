import { describe, expect, it } from 'vitest';
import { bodyHtml, NO_SUBJECT, titleOf, tooLargeHtml } from './body';
import { big, candidates, choose, type Picture } from './featured';
import { parseMessage, type ParsedMessage } from './parse';

const message = (over: Partial<ParsedMessage>): ParsedMessage => ({
  id: 'm1',
  receivedAt: new Date(0),
  fromAddress: 'a@b.test',
  fromName: null,
  subject: '',
  snippet: '',
  headers: new Map(),
  text: '',
  html: null,
  attachments: [],
  ...over,
});

describe('body and title (worker build.py)', () => {
  it('makes paragraphs from plain text, escaped, or an empty paragraph', () => {
    expect(bodyHtml(message({ text: 'A <b> & "q" it\'s\r\nnext\r\n\r\n\r\n  \r\n\r\nB' }))).toBe(
      '<p>A &lt;b&gt; &amp; &quot;q&quot; it&#x27;s<br>next</p><p>B</p>',
    );
    expect(bodyHtml(message({ text: '   ' }))).toBe('<p></p>');
  });

  it('replaces a body over the limit with a link to Gmail', () => {
    expect(bodyHtml(message({ html: 'é'.repeat(60) }), 100)).toBe(tooLargeHtml('m1'));
    expect(tooLargeHtml('m1')).toContain('href="https://mail.google.com/mail/u/0/#all/m1"');
  });

  it('keeps 3,000 characters of a subject, or says there is none', () => {
    expect(titleOf('')).toBe(NO_SUBJECT);
    expect(Array.from(titleOf('😀'.repeat(3100)))).toHaveLength(3000);
  });
});

describe('candidates (worker featured.py)', () => {
  it('skips pictures with no address and addresses it cannot use', () => {
    expect(
      candidates('<img><img src="ftp://x.test/a.png"><img src="https://x.test/a.png">'),
    ).toEqual([{ url: 'https://x.test/a.png', contentId: null }]);
  });
});

const pic = (url: string, width: number, height: number): Picture => ({
  url,
  imageId: null,
  width,
  height,
});

describe('big (worker featured.py, spec 111)', () => {
  it('needs 800 x 400 and a shape from 1:2 to 2:1', () => {
    expect(big(800, 400)).toBe(true);
    expect(big(1600, 800)).toBe(true);
    expect(big(800, 1600)).toBe(true);
    expect(big(799, 400)).toBe(false);
    expect(big(800, 399)).toBe(false);
    expect(big(1601, 800)).toBe(false);
    expect(big(1200, 400)).toBe(false);
    expect(big(900, 1801)).toBe(false);
  });
});

describe('choose (worker featured.py, spec 111)', () => {
  it('takes the first big picture, not the biggest', () => {
    const lead = pic('https://x.test/lead.jpg', 900, 500);
    expect(
      choose([
        pic('https://x.test/mast.png', 600, 90),
        lead,
        pic('https://x.test/b.jpg', 1800, 1200),
      ]),
    ).toEqual([lead]);
    const small = pic('https://x.test/s.jpg', 640, 480);
    expect(choose([small, small])).toEqual([small]); // the same picture counts once
    expect(choose([lead, lead])).toEqual([lead]);
  });

  it('skips a wide masthead, but the fallback may still take it', () => {
    const mast = pic('https://x.test/m.png', 1200, 400);
    const photo = pic('https://x.test/p.jpg', 1200, 630);
    expect(choose([mast, photo])).toEqual([photo]);
    expect(choose([mast])).toEqual([mast]);
  });

  it('falls back to the largest, with a collage of up to 3 exact ties', () => {
    const small = pic('https://x.test/s.jpg', 500, 250);
    const best = pic('https://x.test/b.jpg', 600, 400);
    expect(choose([small, best])).toEqual([best]);
    const ties = [0, 1, 2, 3].map((n) => pic(`https://x.test/${n}.jpg`, 640, 480));
    expect(choose(ties)).toEqual(ties.slice(0, 3));
    expect(choose([pic('https://x.test/i.png', 299, 200)])).toEqual([]);
  });

  it('never forms a collage around a big picture', () => {
    const ties = [0, 1, 2].map((n) => pic(`https://x.test/${n}.jpg`, 640, 480));
    const bigOne = pic('https://x.test/big.jpg', 900, 500);
    expect(choose([...ties, bigOne])).toEqual([bigOne]);
  });
});

describe('parseMessage', () => {
  it('cannot read a body that is not base64', () => {
    expect(
      parseMessage({
        id: 'x',
        internalDate: '1',
        payload: {
          headers: [{ name: 'From', value: 'a@b.test' }],
          mimeType: 'text/plain',
          body: { data: '!!!*' },
        },
      }),
    ).toBeNull();
  });

  it('needs a payload', () => {
    expect(parseMessage({ id: 'x', internalDate: '1' })).toBeNull();
  });

  it('reads parts with missing fields as the worker does', () => {
    const parsed = parseMessage({
      id: 'x',
      internalDate: '1',
      payload: {
        headers: [{ name: 'From', value: 'a@b.test' }],
        parts: [
          {},
          {
            mimeType: 'text/plain',
            headers: [{ name: 'Content-Type', value: 'text/plain' }],
            body: { data: 'aGk' },
          },
          { mimeType: 'image/png', body: { data: 'AAAA' } },
        ],
      },
    });
    expect(parsed?.text).toBe('hi');
    expect(parsed?.attachments).toEqual([
      {
        attachmentId: null,
        data: new Uint8Array([0, 0, 0]),
        contentType: 'image/png',
        contentId: null,
        size: 0,
      },
    ]);
  });
});

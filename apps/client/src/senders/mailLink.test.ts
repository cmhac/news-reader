import { describe, expect, it } from 'vitest';
import type { Connection } from '../auth/google';
import { mailLink, providerOf } from './mailLink';

const connection: Connection = {
  email: 'reader+news@example.com',
  connectedAt: '2026-12-08T12:00:00Z',
  needsReconnectSince: null,
};

const base = 'https://mail.google.com/mail/?authuser=reader%2Bnews%40example.com#search/';

describe('mailLink (contracts/mail-link.md)', () => {
  it('opens the newest message by its Message-ID in the connected account', () => {
    expect(
      mailLink({ address: 'a@b.test', latest_message_id: 'CAF=a+1 <x>@mail.test' }, connection),
    ).toEqual({
      service: 'Gmail',
      label: 'Open in Gmail',
      url: `${base}rfc822msgid%3ACAF%3Da%2B1%20%3Cx%3E%40mail.test`,
    });
  });

  it('falls back to all mail from the address without a reference', () => {
    expect(mailLink({ address: 'news@letters.test', latest_message_id: null }, connection)).toEqual(
      {
        service: 'Gmail',
        label: 'Open in Gmail',
        url: `${base}from%3Anews%40letters.test`,
      },
    );
  });

  it('knows Gmail as the only provider today', () => {
    expect(providerOf(connection)).toBe('gmail');
  });
});

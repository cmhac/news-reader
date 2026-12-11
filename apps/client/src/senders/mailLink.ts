import type { Connection } from '../auth/google';
import type { Sender } from '../data/sendersApi';

/** The mail services the app can open a sender's mail in. Only Gmail today (issue #51). */
export type MailProvider = 'gmail';

export interface MailLink {
  /** The service's name, such as "Gmail". */
  service: string;
  /** The button's text, such as "Open in Gmail". */
  label: string;
  url: string;
}

/** Which service the reader's mail connection is. Every connection is Gmail until another exists. */
export const providerOf = (_connection: Connection): MailProvider => 'gmail';

/**
 * Where "Open in …" sends the reader for one sender (spec 035 contracts/mail-link.md): the newest
 * message the app has seen from it, by its Message-ID, or else all mail from its address. To add a
 * provider, add a `MailProvider` value and a case here.
 */
export function mailLink(
  sender: Pick<Sender, 'address' | 'latest_message_id'>,
  connection: Connection,
): MailLink {
  switch (providerOf(connection)) {
    case 'gmail': {
      // authuser picks the connected account when the browser is signed in to several (research R2).
      const query = sender.latest_message_id
        ? `rfc822msgid:${sender.latest_message_id}`
        : `from:${sender.address}`;
      return {
        service: 'Gmail',
        label: 'Open in Gmail',
        url: `https://mail.google.com/mail/?authuser=${encodeURIComponent(connection.email)}#search/${encodeURIComponent(query)}`,
      };
    }
  }
}

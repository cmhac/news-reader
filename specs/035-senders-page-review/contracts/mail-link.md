# Contract: mail link (client)

`apps/client/src/senders/mailLink.ts`

```ts
export type MailProvider = 'gmail';
export interface MailLink { label: string; url: string }
export function providerOf(connection: Connection): MailProvider; // 'gmail' today
export function mailLink(
  sender: Pick<Sender, 'address' | 'latest_message_id'>,
  connection: Connection | null,
): MailLink | null;
```

| Case | Result |
| ---- | ------ |
| no connection | `null` |
| Gmail, `latest_message_id` set | label "Open in Gmail", url `https://mail.google.com/mail/?authuser=<encodeURIComponent(email)>#search/<encodeURIComponent('rfc822msgid:' + id)>` |
| Gmail, no reference | same, query `from:<address>` |

The screen opens `url` with `openLink(url)` (spec 033 `native/openLink.ts`). Adding a provider: a new `MailProvider` value, a case in `mailLink`, and `providerOf` reading it from the connection.

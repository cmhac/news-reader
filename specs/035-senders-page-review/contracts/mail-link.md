# Contract: mail link (client)

`apps/client/src/senders/mailLink.ts`

```ts
export type MailProvider = 'gmail';
export interface MailLink { service: string; label: string; url: string }
export function providerOf(connection: Connection): MailProvider; // 'gmail' today
export function mailLink(
  sender: Pick<Sender, 'address' | 'latest_message_id'>,
  connection: Connection,
): MailLink;
```

| Case | Result |
| ---- | ------ |
| Gmail, `latest_message_id` set | service "Gmail", label "Open in Gmail", url `https://mail.google.com/mail/?authuser=<encodeURIComponent(email)>#search/<encodeURIComponent('rfc822msgid:' + id)>` |
| Gmail, no reference | same, query `from:<address>` |

The screen only lists senders when Gmail is connected, so there is always a connection. The button shows the label; its accessible name adds the sender after a colon, hidden visually ("Open in Gmail for PBS"), so the visible text stays part of the name (axe label-content-name-mismatch). The screen opens `url` with `openLink(url)` (spec 033 `native/openLink.ts`). Adding a provider: a new `MailProvider` value, a case in `mailLink`, and `providerOf` reading it from the connection.

# Contract: Gmail sender search (app, on the device)

`searchGmailSenders(term, deps) -> {status: 'ok', senders: GmailSenderMatch[]} | {status: 'failed' | 'reconnect'}`

- Needs `term.trim().length >= 2`. It runs after a 400 ms pause or on Search (Enter), and a newer term cancels an older one.
- Token: `ApprovalServer.token()` (spec 089). A `not-connected` or `refused` result returns `reconnect`.
- Gmail: `users.messages.list` with `q = from:(<term>) newer_than:90d <OUT_OF_BOUNDS_QUERY>` and `maxResults = 50`, then `users.messages.get` with `format = metadata` and `metadataHeaders = From, Subject, Date`, paced by the existing helper.
- Grouping key: lower-cased address plus the spec 050 name key. Kept only if the name or address contains the term (case-insensitive). Senders already in the reader's list are dropped. Sorted newest first, at most 10.
- `GmailSenderMatch = {address, display_name, newest_at, subjects: string[] (<= 3, newest first)}`.
- Held only in React state. Never written to storage, the URL, logs or analytics. Cleared on unmount and when the search is cleared.

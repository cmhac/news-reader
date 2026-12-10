# Contract: senders data interface (client)

`apps/client/src/data/sendersApi.ts` defines `NewsletterApi`, implemented by `supabaseNewsletterApi(client)` and `demoNewsletterApi()`. The backend object carries it next to `feed` (`backend.senders`). All calls run as the signed-in reader; row-level security limits every row to the reader's own.

| Method | Request (PostgREST) | Returns | Errors |
| ------ | ------------------- | ------- | ------ |
| `list()` | `GET newsletter_senders?select=id,address,display_name,detected_as,status,first_seen_at,decided_at,always_load_remote_images` | `NewsletterSender[]` | `FeedError` (offline flag) |
| `waitingCount()` | `HEAD newsletter_senders?status=eq.pending` with exact count | `number` | `FeedError` |
| `decide(ids, status)` | `PATCH newsletter_senders?id=in.(…)` body `{status}` | `void` | `FeedError` |
| `rejectAllWaiting(ids)` | `PATCH newsletter_senders?id=in.(…)&status=eq.pending` body `{status:'rejected'}`, `select=id` | ids actually rejected | `FeedError` |
| `setAlwaysLoad(id, on)` | `PATCH newsletter_senders?id=eq.<id>` body `{always_load_remote_images:on}` | `void` | `FeedError` |
| `storedCounts(ids)` | `GET items?select=sender_id&sender_id=in.(…)` | `Record<senderId, number>` | `FeedError` |
| `sender(id)` | `GET newsletter_senders?id=eq.<id>&select=…` | `NewsletterSender \| null` | `FeedError` |

Undo of a waiting decision calls `decide(ids, 'pending')`.

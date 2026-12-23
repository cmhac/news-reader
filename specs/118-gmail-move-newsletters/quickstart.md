# Checking it works

## Locally

1. `supabase start`, then `supabase test db`: `43_gmail_move_newsletters` passes.
2. `uv run pytest services/gmail/newsletters`: includes the queue and clear-out against the local stack.
3. `pnpm --filter @news-reader/client test` and the Playwright file `tests/ui/gmail-move.spec.ts`.

## On dev, after the merge

Chris does this with his own Gmail.

1. In Gmail, note one newsletter from an approved sender that is in the inbox, and one other email.
2. In Settings › Gmail, turn on **Move newsletters out of my inbox**. It says moving starts within 10 minutes.
3. After the next Gmail check, the newsletter is under the News reader label and not in the inbox. The other email has not moved. In News reader the newsletter's read state has not changed.
4. Move that newsletter back to the inbox in Gmail and open it in News reader. After two more checks it is still in the inbox.
5. When a new newsletter arrives, it leaves the inbox at the next check.
6. Turn the switch off. The next newsletter stays in the inbox, labelled and marked read.

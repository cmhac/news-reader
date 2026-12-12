# Quickstart: Split newsletters that share one sender address

## Automated checks

- Worker: `uv run pytest services/gmail/newsletters` (fixtures only, no live mail). The NYT case: three messages from `nytdirect@nytimes.com` named "The New York Times", "Wirecutter" and "NYT Cooking" make three senders; approving one stores only its mail; the approval import files each message by its own name.
- Database: `supabase db reset --local && supabase test db` (test `23_sender_name_key`): the unique key, the generated key, the function's find-or-create, and that readers cannot call it.
- Contract: `pnpm gate contracts --check --base origin/main`.

## After deploy (dev)

The migration runs on merge. New mail from a shared address with a new name appears on Sources › Newsletter senders as its own waiting sender.

## Manual reset of an address whose mail was filed under one name (clarify Q1)

Mail already stored under the first-seen name stays there. To split it for one address, for example `nytdirect@nytimes.com`:

1. In the Supabase dashboard for dev, open Table editor › `newsletter_senders`, find your row with that address and delete it. Its stored emails, bodies and pictures are deleted with it.
2. Wait for the next Gmail sync (every 10 minutes). New mail from that address creates one waiting sender per name.
3. Approve the newsletters you want on Sources › Newsletter senders. The sync after each approval imports that newsletter's recent mail (the worker's look-back window), filed under its own name.

Older mail than the look-back window is not brought back; read state on deleted emails is lost.

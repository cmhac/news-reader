# Research: Gmail read state never sets read state in the app

## R1. Where the app copies Gmail read state today

- **Decision**: Remove the whole path: `GmailClient.list_changes` (history types `labelAdded`/`labelRemoved` for `UNREAD`), the `read`/`unread` fields of `HistoryChanges`, the `apply_read_states` call in `sync.py`, `GmailStore.apply_read_states`, and the SQL function `gmail_apply_read_states`.
- **Rationale**: Dev data (Dec 14-15) shows every unexpected read mark written in one transaction inside a Gmail worker run, which only `gmail_apply_read_states` does. Removing the function too means no later code can bring the behaviour back without a new migration (spec FR-004).
- **Alternatives considered**: A setting to turn the pull off (rejected: Chris wants it never, and settings add friction); keeping the function but not calling it (rejected: leaves a live path).

## R2. Arrival state of new newsletters

- **Decision**: No change needed beyond R1. Stored newsletters never get a read mark on insert; the only way Gmail state reached the app was R1's history pull, which also caught messages read in Gmail before the run that stored them.
- **Rationale**: `process_message` and the items insert never write `reader_item_state`; checked in `sync.py` and migrations.

## R3. The `news_reader.gmail_origin` flag in the queue trigger

- **Decision**: Keep it. After this change no worker code sets it, but it lets a hand-run data fix change read state without queueing a change to Gmail (used for the Dec 15 dev restore).
- **Alternatives considered**: Removing it (rejected: touches the app-to-Gmail trigger, which the spec keeps unchanged).

## R4. Offer wording

- **Decision**: Title stays "Keep Gmail in sync". Text: "Label your newsletters “News reader” in Gmail, and mark them read there when you read them here. Google asks once."
- **Rationale**: Describes exactly the remaining app-to-Gmail behaviour (label and read marking) with no claim about Gmail changing the app; similar length to today, so layout is unchanged.

## R5. Contract version

- **Decision**: No contract version change. Dropping a function changes no JSON Schema; the contracts gate only versions schemas. The migration still needs a database test (migration-tests gate).

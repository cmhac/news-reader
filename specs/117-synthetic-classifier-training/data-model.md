# Data model

No database tables. All objects are files.

## Recipe (`recipe.toml`)

| Field | Meaning |
| --- | --- |
| `seed` | drives every random choice code makes |
| `[models]` `writer`, `pair_writer`, `labeller`, `second_labeller` | Claude model names |
| `[prices.<model>]` `input`, `output` | dollars per million tokens |
| `[limits]` `dollars`, `rounds`, `tries`, `workers`, `batch` | spending limit, replacement rounds, tries per sender, requests at once, senders per saved batch |
| `[blocks]` `train`, `test`, `stages` | 10, 1, [2, 5, 10] |
| `[[topics]]` `id`, `name`, `group` | 20 topics |
| `[[types]]` `id`, `name`, `label`, `per_block`, `trial` | 14 sender types |
| `[[edges]]` `id`, `name`, `label`, `types` | 12 edge cases, with how many of each block's 5 go to which type |
| `[difficulty]` | share of easy, medium, hard |
| `[emails]` | shares of the four count ranges |
| `[rules]` | share of senders each detection rule should flag |
| `[styles.*]` | tones, lengths, formats, footers, address styles, months |

Validation: every table adds up to its block size, every edge type exists and has the same label, shares add to 1.

## Slot (in memory)

`id` (`train-0001`), `split`, `block`, `label`, `topic`, `type`, `difficulty`, `edge` (hard only), `emails` (1 to 10), `rule`, `pair` (pair id or none), plus the style draws. A slot is filled by exactly one accepted sender.

## Sender record (dataset line)

See [contracts/dataset-format.md](contracts/dataset-format.md).

## Attempt (run file line)

`slot`, `attempt`, `status` (`ok`, `failed`, `disagreed`), `reason`, `sender` (when written), `labels` (first, second), `cost`. A slot's state is the last attempt that passes the per-sender checks and is not dropped by the whole-set checks.

## Run state (`state.json`)

`run`, `mode` (`trial`, `full`, `retrain`), `recipe` (hash without limits), `status` (`running`, `stopped`, `finished`), `spent`, `reserved`, `batches`, `reason`.

`running` → `stopped` (limit or shortage) → `running` (next start) → `finished` (terminal).

## Real test list

See [contracts/test-list-format.md](contracts/test-list-format.md). `set` is `tuning` or `final`; all names on one address share a set.

## Report and release record

The report (`report.json`, `report.md`) stays with the run in private storage. The release record (`releases/<version>.json`) has the version, dataset fingerprint, code version, settings, synthetic scores by group and real-sender counts. It is built from a fixed list of fields, so it cannot carry a name or text.

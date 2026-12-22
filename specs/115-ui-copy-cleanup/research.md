# Research

## R1. How visual QA is enforced today

- **Finding**: a skill, `CLAUDE.md` and the constitution, a Claude Code Stop hook, and a first-stage CI check that warns on drafts and fails once ready. Its pre-push check was removed in spec 065, because it sat beside slow browser suites.
- **Decision**: copy the layers, and add the commit and pre-push checks, because this check reads text and takes under a second.

## R2. Finding interface text in code

- **Decision**: parse TypeScript with the compiler API. Text inside elements and in readable attributes is taken as interface text; other strings are taken when they read like words for a person. HTML templates, the web manifest, messages raised in migrations and two Python files have small readers of their own.
- **Rationale**: tried on main, it finds the entries in copy-decisions.md in 0.6 seconds.
- **Limits**: some internal strings look like text. The review marks them "not shown". A sentence assembled in an unusual way can be missed; the skill tells the author to add nothing that way.
- **Rejected**: moving all text to one messages file. It would make checking simple but touches every screen and is a different feature. A regular expression over source files gave too much noise.

## R3. What counts as a change

- **Decision**: compare the text on the branch with the text at the merge base, by content and not by position. Moving a line or editing code around it is not a change. During a merge of main, main's text is not the branch's.
- **Rejected**: a hash of the changed files, as visual QA uses. Any code edit would make the review out of date.

## R4. What the review holds

- **Decision**: `review.json` in the feature's `ui-copy/` folder: old text, new text, decision and exceptions with reasons for each changed line, and notes on what was checked. `review.md` is written from it for reading on the pull request. The gate fills in the lines and leaves decisions blank, so an agent has to go through them.
- **Rationale**: the exact text is in the review, so it is out of date the moment the text differs.

## R5. Where CI runs it

- **Decision**: a `copy` scope with its own short job, required by "CI summary". Interface text is in the app, email templates, the invitation function and two workers, so no existing job covers it. It also runs when a pull request is marked ready, when a missing review stops being a warning.

## R6. Keeping the rules from being loosened

- **Decision**: `tooling/ui-copy.yaml` (length, exemptions, which files) joins the protected files in `ci-guards`: a change needs Chris's approval line in the pull request, as the layout baseline does. The first version, in this feature, is what he approved in the spec.

## R7. Database messages

- **Finding**: the database raises lower-case messages without a period; the app adds the capital and the period.
- **Decision**: keep both as they are (spec assumption). New messages in later migrations are checked.

## R8. The count of newsletters to be deleted

- **Finding**: `storedCounts` counts every stored newsletter of a sender. Rejecting keeps saved ones (spec 100).
- **Decision**: also read the reader's saved item ids and leave those out. `reader_saved_items` is readable by its owner, so no database change is needed. The count is used in the reject dialog, its button, the notice and the line under an approved sender; the last one keeps the full count, because it describes what is stored.

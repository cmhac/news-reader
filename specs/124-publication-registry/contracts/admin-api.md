# Admin functions

All start with `require_admin()`. Refusals use the codes `adminApi.ts` already explains.

| Function | Does |
| --- | --- |
| `admin_sources()` | adds minimum, keep other sites and suggestion count |
| `admin_source_domains(source)` | rules, main first |
| `admin_add_domain(source, address, belongs, suggested)` | accepts a pasted address; refuses a duplicate and names the outlet that owns it |
| `admin_remove_domain(id)` | refuses the main domain |
| `admin_set_keep_other_sites(source, on)` | |
| `admin_domain_suggestions(source)` | address, posts, and all link posts in the same 30 days, for what is not added by itself |
| `admin_ignore_domain(source, address)` | |
| `admin_set_share_minimum(source, minimum)` | |
| `admin_shared_counts(source)` | stories and stories a day at 2, 3, 4, 5 and 10 over 7 days, without ones the outlet posted |
| `admin_shared_stories(source, minimum)` | at most 200, newest first: headline, address, people, first share, state |
| `admin_remove_shared_story(story)` | deletes the item, marks the story removed |
| `admin_shared_reading()` | since when reading has been needed, and the last success |
| `admin_run_shares(run)` | the pass's `shared_reads` row, or nothing |

None returns a mark, a picture code or anything about a person other than a count.

`apps/client/src/data/domainRules.ts` works out the domains in an account's recent posts for Add outlet. It shares its test cases with `rules.py` in one fixture file.

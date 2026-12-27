# Mockups: publication registry

All screens, with switches for phone or desktop and light, dark or e-ink: <https://claude.ai/artifact/567PaVWUFkmWNK9NuP9E8Z>. PNG copies are in `png/`, named `<mode>-<width>-<screen>.png` (light, dark, eink; phone 390 wide, desktop 1440 wide).

## How they were made

These are screenshots of the current app with the change drawn in, not separate drawings. A script loads the sample Admin from `main` at `5e84d684` (`pnpm dev:web`, `?demo=admin`), changes two sample outlets' names, and adds the new parts with the app's own classes. The script is in project files, `design-124/shoot124.cjs`.

After approval, on Dec 27, Chris took out the off, trial and on setting and asked for domains to be added automatically. The screens that changed were shot again from the finished app with its own sample data, by `design-124/shoot-built.cjs`: an outlet, a suggested domain, shared links, remove a story, add outlet and the outlets list.

Current screens checked: Outlets list, an outlet, Edit outlet, Add outlet, and one pass in Runs, at phone and desktop width.

All headlines and numbers are samples.

## Screens

| Screen | Images | What changed |
| --- | --- | --- |
| An outlet | `*-outlet.png` | New Domains and Shared links sections above Bluesky accounts. The Domain line leaves the facts list. |
| A suggested domain | `*-suggest.png` | `hcn.org` was added automatically. A doubtful one says how many posts used it, with Add domain and Ignore. |
| Add domain | `*-add-domain.png` | New form: a site or a section, belongs or left out |
| Add domain, refused | `*-add-domain-taken.png` | Names the outlet that already has it |
| Shared links | `*-shared.png` | New screen: how many people it takes, and what was added, with Remove on each story |
| Shared links, nothing yet | `*-shared-empty.png` | Empty state |
| Shared links, couldn't load | `*-failed.png` | The app's standard error and Try again |
| Remove a story | `*-remove-story.png` | Confirmation in the app's usual sheet |
| Add outlet | `*-add-outlet.png` | "Its posts also link to", with clear domains selected and doubtful ones not |
| Outlets list | `*-list.png` | Suggested domain flag, and one notice when reading fails |
| One pass in Runs | `*-run.png` | A Shared links card above the accounts |

Loading uses the app's existing placeholder, so it isn't drawn. The feed is not drawn because its cards don't change.

## Open questions

None.

## Status

Approved by Chris, Dec 27 2026. Changed the same day as he asked, and shown to him with the pull request.

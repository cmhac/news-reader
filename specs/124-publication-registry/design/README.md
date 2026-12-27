# Mockups: publication registry

All screens, with switches for phone or desktop and light, dark or e-ink: <https://claude.ai/artifact/567PaVWUFkmWNK9NuP9E8Z>. PNG copies are in `png/`, named `<mode>-<width>-<screen>.png` (light, dark, eink; phone 390 wide, desktop 1440 wide).

## How they were made

These are screenshots of the current app with the change drawn in, not separate drawings. A script loads the sample Admin from `main` at `5e84d684` (`pnpm dev:web`, `?demo=admin`), changes two sample outlets' names, and adds the new parts with the app's own classes. The script is in project files, `design-124/shoot124.cjs`.

Current screens checked: Outlets list, an outlet, Edit outlet, Add outlet, and one pass in Runs, at phone and desktop width.

Real data: story headlines, people counts, stories per day at each setting, and The Athletic's 99 of 99 links, all from public Bluesky posts read on Dec 27, 2026. The stories per day come from one day and leave out stories seen in the outlet's own posts, except some it posted through short links, so the real numbers will be a little lower. Everything else ("Added this week", the Runs numbers) is a sample.

## Screens

| Screen | Images | What changed |
| --- | --- | --- |
| An outlet | `*-outlet.png` | New Domains and Shared links sections above Bluesky accounts. The Domain line leaves the facts list. |
| A suggested domain | `*-suggest.png` | Says how many posts used it, with Add domain and Ignore |
| Add domain | `*-add-domain.png` | New form: a site or a section, belongs or left out |
| Add domain, refused | `*-add-domain-taken.png` | Names the outlet that already has it |
| Shared links, trial | `*-trial.png` | New screen: Off, Trial or On, people needed, and what would be added |
| Shared links, on | `*-on.png` | What was added, with Remove on each story |
| Shared links, off | `*-off.png` | Only the switch |
| Shared links, trial just started | `*-trial-empty.png` | Empty state |
| Shared links, couldn't load | `*-failed.png` | The app's standard error and Try again |
| Remove a story | `*-remove-story.png` | Confirmation in the app's usual sheet |
| Add outlet | `*-add-outlet.png` | "Its posts also link to", with nothing selected |
| Outlets list | `*-list.png` | Suggested domain flag, shared links state, and one notice when reading fails |
| One pass in Runs | `*-run.png` | A Shared links card above the accounts |

Loading uses the app's existing placeholder, so it isn't drawn. The feed is not drawn because its cards don't change.

## Open questions

- May a story that only strangers have shared show the picture from their posts? The spec says no picture for now.

## Status

Waiting for Chris's approval.

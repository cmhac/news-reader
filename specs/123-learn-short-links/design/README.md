# Mockups: skipped stories in Admin

Mockup page: https://claude.ai/artifact/DYrW3EPpomy6QFCCmK1w9w

**Checked against the current app** (`main` at 5e84d684, Dec 27, 2026): every picture is the running sample Admin (`pnpm dev:web`, `/admin/outlets?demo=admin`) with Grist and Longreads added to its sample data and the new text added from the app's own classes (`nr-admin-flag`, `nr-callout nr-admin-callout`, `nr-message`, `nr-admin-facts`, `nr-button`). Generator: project file `design-123/shoot123.cjs`.

Each screen has six files: `<name>-{phone,desktop}-{light,dark,eink}.png`.

| Screen | Name | What changed |
| --- | --- | --- |
| Outlets | `list` | An outlet joins Needs attention when more than half of its story links were skipped in the past 7 days, and it posted at least five. |
| A short-link service that couldn’t be confirmed | `shortlink` | Check again asks the service once more at the next read. Grist is the example, but it should never look like this once the feature is live. |
| After tapping Check again | `checking` | The warning goes away once its stories arrive. |
| Links to other sites | `othersites` | Longreads mostly recommends other publications’ stories. There is no Check again, because a check can’t help. |
| A learned service | `learned` | Short links is a new line in the outlet’s details. It appears only when there is something to list. |
| Add outlet: a new short-link service | `add-shortlink` | A note under Recent activity. |
| Add outlet: links to other sites | `add-othersites` | The same note, for an account that mostly links elsewhere |

There is no new empty or loading state. An outlet with nothing skipped looks as it does today.

## Wording

- Outlets list: **Most stories skipped**
- Unconfirmed service: 12 of 12 story links skipped this week. Couldn’t confirm that dlvr.it leads to grist.org. / **Check again**
- After Check again: Checking dlvr.it within 10 minutes
- If that can't be saved: Couldn’t save. Try again.
- Other sites: 6 of 6 story links skipped this week. Most go to other sites, such as newyorker.com.
- Outlet details: Short links
- Add outlet, new service: 38 of 40 story links use dlvr.it, which is new to News reader. It’s checked after you add the outlet.
- Add outlet, other sites: Most of its story links go to other sites, so they’ll be skipped

## Open questions

None.

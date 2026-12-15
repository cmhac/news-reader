# Design artifacts: admin section

Status: **Draft, waiting for Chris's approval.** The Users screens show the recommended answer to the open privacy question (account facts only).

Reference artifact: [Admin section (spec 078)](https://claude.ai/artifact/QKWsQrM5i4qVyg4agTnw34) (Design canvas). Drawn with the Kinds tokens and the helpers of the spec 023 and 024 boards (spec 024's administrator outlet screens are the starting point); the generator is `design-078/gen078.py` in the project files, rendered with `design-039/render.js`. PNG copies (2x) are in `png/`. Outlet names and handles are dev's catalogue; emails, counts, times and error text are samples.

| Screen | Artifact link | Image | What changed | Open questions |
| ------ | ------------- | ----- | ------------ | -------------- |
| Phone, light: Outlets, one outlet, handle moved, add outlet, add account (no proof), remove outlet, Runs, one pass, Errors, one error, Users (owner), make admin, Users (another admin), delete a reader, suspended reader at sign-in, Requests, empty and error text | [Admin section](https://claude.ai/artifact/QKWsQrM5i4qVyg4agTnw34) | [png/Phone-light.png](png/Phone-light.png) | Dec 15: first draft; Add outlet shows recent link cards and fills in the details (Chris: he adds outlets himself here) | None |
| Phone, dark: same 15 screens | [Admin section](https://claude.ai/artifact/QKWsQrM5i4qVyg4agTnw34) | [png/Phone-dark.png](png/Phone-dark.png) | Dec 15: first draft; Add outlet shows recent link cards and fills in the details (Chris: he adds outlets himself here) | None |
| Phone, e-ink: same 15 screens | [Admin section](https://claude.ai/artifact/QKWsQrM5i4qVyg4agTnw34) | [png/Phone-eink.png](png/Phone-eink.png) | Dec 15: first draft; Add outlet shows recent link cards and fills in the details (Chris: he adds outlets himself here) | None |
| Desktop, light: Outlets beside an open outlet, Runs beside an open pass, Users | [Admin section](https://claude.ai/artifact/QKWsQrM5i4qVyg4agTnw34) | [png/Desktop-light.png](png/Desktop-light.png) | Dec 15: first draft | None yet |
| Desktop, dark | [Admin section](https://claude.ai/artifact/QKWsQrM5i4qVyg4agTnw34) | [png/Desktop-dark.png](png/Desktop-dark.png) | Dec 15: first draft | None yet |
| Desktop, e-ink | [Admin section](https://claude.ai/artifact/QKWsQrM5i4qVyg4agTnw34) | [png/Desktop-eink.png](png/Desktop-eink.png) | Dec 15: first draft | None yet |

## What the boards show

- **Navigation**: administrators get a fourth tab (phone) or sidebar entry (computer), Admin, with a badge for waiting outlet requests. Readers keep Feed, Sources and Settings only.
- **Admin**: one title with a four-part switch, Outlets, Runs, Users, Requests, like the Senders switch.
- **Outlets**: outlets that need a look (an account failing 3+ times in a row, a moved handle, no active account) are listed first, then all outlets with a one-line health summary. An outlet opens on its own screen (beside the list on a computer) with its details, Edit and Pause outlet, each account's health and actions, Add account, and Remove outlet behind a type-the-name confirmation.
- **Runs**: passes of the last 7 days with a one-line summary of the latest pass; a pass opens to each account's result. Errors is a second list in Runs (grouped worker errors, read-only) whose items open to the message and stack trace.
- **Users**: each account's email, joined, last sign-in, outlets followed and Gmail state. Only the owner (first admin) sees Make admin and Remove admin, behind a confirmation; other admins see the list without them. Any admin can Suspend, Unsuspend or Delete (type the email) an account that is not an admin; admin and owner rows have no such buttons, and the owner's row has none at all. A suspended reader sees a plain notice at sign-in.
- **Requests**: the outlet-requests section moved from Sources unchanged.

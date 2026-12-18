# Design artifacts: invite-only sign-up

Status: **Approved by Chris (Dec 17, 2026) and built.** Invitation rows use the same bordered card as the account rows on Users (see the visual QA report).

Reference artifact: [Invite-only sign-up (spec 096)](https://claude.ai/artifact/Dpxcj3nHpPh4aSuAMin2zk) (Design canvas). Drawn with the Kinds tokens and the helpers of the spec 078 admin boards (which reuse spec 023 and 024); the generator is `design-096/gen096.py` in the project files, rendered with `design-039/render.js`. PNG copies (2x) are in `png/`. Every email address, date and count is a sample.

| Screen | Artifact link | Image | What changed | Open questions |
| ------ | ------------- | ----- | ------------ | -------------- |
| Phone, light: Users (owner) with invite-only switch, Invite and invitations; Invite sheet; Invite errors; Cancel invitation; turn off invite-only; Users (another admin); invitation email; sign-in from the email; wrong Google account; no invitation (email, Google); cancelled or expired invitation; Settings and setup Gmail refusal | [Invite-only sign-up](https://claude.ai/artifact/Dpxcj3nHpPh4aSuAMin2zk) | [png/Phone-light.png](png/Phone-light.png) | Dec 17: first draft | None |
| Phone, dark: same 14 screens | [Invite-only sign-up](https://claude.ai/artifact/Dpxcj3nHpPh4aSuAMin2zk) | [png/Phone-dark.png](png/Phone-dark.png) | Dec 17: first draft | None |
| Phone, e-ink: same 14 screens | [Invite-only sign-up](https://claude.ai/artifact/Dpxcj3nHpPh4aSuAMin2zk) | [png/Phone-eink.png](png/Phone-eink.png) | Dec 17: first draft | None |
| Desktop, light: Admin › Users with invitations; sign-in with no invitation | [Invite-only sign-up](https://claude.ai/artifact/Dpxcj3nHpPh4aSuAMin2zk) | [png/Desktop-light.png](png/Desktop-light.png) | Dec 17: first draft | None |
| Desktop, dark | [Invite-only sign-up](https://claude.ai/artifact/Dpxcj3nHpPh4aSuAMin2zk) | [png/Desktop-dark.png](png/Desktop-dark.png) | Dec 17: first draft | None |
| Desktop, e-ink | [Invite-only sign-up](https://claude.ai/artifact/Dpxcj3nHpPh4aSuAMin2zk) | [png/Desktop-eink.png](png/Desktop-eink.png) | Dec 17: first draft | None |

## What the boards show

- **Admin › Users**: an Invite button beside the title; an "Invite-only sign-up" row with a switch only the owner can change (other admins see On or Off); the Invitations group (waiting, failed send, expired, each with Resend and Cancel; accepted ones folded under "Show N accepted"); then the accounts as in spec 078.
- **Invite**: a small sheet with the address field and what the invitation allows; plain messages for an existing account, a duplicate, an expired invitation, a bad address, the email limit and a failed send (the invitation is still saved).
- **Invitation email**: from News reader, subject "You're invited to News reader", one Accept invitation button that opens the sign-in page with the address filled in, the address and the date it stops working. Drawn once, light, since mail apps don't follow the app's modes.
- **Sign-in**: "You're invited" with the address filled in when opened from the email; the invite-only notice when there's no invitation (email or Google), when the invitation was cancelled or expired, and when an invited person picked another Google account.
- **Gmail**: Settings and the setup's Gmail step refuse a Gmail account whose address isn't the reader's own, say nothing from it was kept, and offer Connect Gmail again (setup can still be skipped).

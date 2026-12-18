# Contract: client behaviour (spec 096)

- **Admin › Users** (`apps/client/src/pages/admin/UsersTab.tsx`):
  - An Invite button in the header.
  - The "Invite-only sign-up" row: a switch for the owner, plain On/Off text for other administrators. Turning it off asks first ("Open sign-up" or "Keep invite-only").
  - An "Invitations · N waiting" group (`admin/Invitations.tsx`) with waiting, failed-send and expired cards, each with Resend and Cancel on the card itself, styled like the account cards below (Cancel asks first with "Cancel invitation" or "Keep it"). Accepted invitations fold under "Show N accepted".
  - The accounts list is unchanged.
  - Invite sheet (`admin/InviteSheet.tsx`): an address field and Send invitation. Errors appear in the sheet, as in the mockup's text, and focus goes back to the field.
- **Sign-in** (`SignIn.tsx`, `SignInArea.tsx`, `@news-reader/ui` `SignInPanel`):
  - `?invite=<address>` changes the title to "You’re invited", adds the explanatory line, pre-fills the address, and remembers the address in `sessionStorage` across Google.
  - An `invite_only:` refusal, from the email request or from Google's return (web, or the native app link), shows one of the notices in research R6 (`auth/inviteOnly.ts`). An invited reader who types a different address in the sign-in email is told the invitation is for the invited address. No account is created and no email is sent.
- **Gmail** (`auth/google.ts` `saveConnection`, `SettingsGmail.tsx`, `setup/StepGmail.tsx`):
  - The picked address is tokeninfo's `email` for the returned access token (fallback: the Google identity's email), research R3.
  - A `not-own` result shows "Gmail has to be <own address>. You picked <other>…". The other Google identity is unlinked and the first pass is not run.
  - Connect Gmail passes the account's own address as Google's login hint, and keeps it for the tab: a refusal on the way back (Google tried to make a second account) is shown as the Gmail notice, not a sign-in notice.
  - In first-run setup the reader comes back to the Gmail step (step 3) with the notice and Not now.
- The demo app (`?demo=` modes) gets sample invitations, so recordings can show the screens without a backend.

# Contract: client behaviour (spec 096)

- **Admin › Users** (`apps/client/src/pages/admin/UsersTab.tsx`):
  - An Invite button in the header.
  - The "Invite-only sign-up" row: a switch for the owner, plain On/Off text for other administrators. Turning it off asks first ("Open sign-up" or "Keep invite-only").
  - An "Invitations · N waiting" group with waiting, failed-send and expired rows, each with Resend and Cancel (Cancel asks first). Accepted invitations fold under "Show N accepted".
  - The accounts list is unchanged.
  - Invite sheet: an address field and Send invitation. Errors appear in the sheet, as in the mockup's text.
- **Sign-in** (`SignIn.tsx`, `SignInArea.tsx`, `@news-reader/ui` `SignInPanel`):
  - `?invite=<address>` changes the title to "You’re invited", adds the explanatory line, pre-fills the address, and remembers the address in `sessionStorage` across Google.
  - An `invite_only:` refusal, from the email request or from Google's return, shows one of the three notices in research R6. No account is created and no email is sent.
- **Gmail** (`auth/google.ts` `saveConnection`, `SettingsGmail.tsx`, `setup/StepGmail.tsx`):
  - The picked address is tokeninfo's `email` for the returned access token (fallback: the Google identity's email), research R3.
  - A `not-own` result shows "Gmail has to be <own address>. You picked <other>…". The other Google identity is unlinked and the first pass is not run.
  - Connect Gmail passes the account's own address as Google's login hint.
- The demo app (`?demo=` modes) gets sample invitations, so recordings can show the screens without a backend.

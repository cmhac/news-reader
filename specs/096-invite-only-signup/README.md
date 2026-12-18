# Invite-only sign-up

## In short

Only people an administrator has invited can create an account, and each person can connect only the Gmail account with the address they were invited at.

## What problem this solves

Until now anyone who found the sign-in page could create an account, either by asking for a sign-in email or by choosing Google. The app is still a small private project, so who gets in needs to be a deliberate choice.

## What changes

An administrator types a person's email address in the app's admin area and sends an invitation. The person gets an email with a button to the sign-in page, their address already filled in, and signs up with that address by email or by Google. Anyone else who tries to sign up is told the app is invite-only for now, and nothing about them is kept. An invitation stops working 30 days after its email was sent; administrators can see waiting, expired and accepted invitations, send one again (which restarts the 30 days) or cancel it. People who already have accounts notice nothing. When a reader connects Gmail, the app accepts only the Gmail account whose address matches their own account. The owner can switch invite-only off later to open sign-up again.

## Where it fits

It builds on the admin area's Users page (`../078-admin-section/`), the existing sign-in by email and Google (`../015-google-sign-in-gmail-access/`, `../028-native-sign-in/`, `../053-pwa-install/`) and the Gmail step of first-run setup (`../062-new-user-onboarding/`). The server, not just the app, enforces both rules: Supabase's sign-in service refuses uninvited addresses, a small server function sends invitations through Resend, and the database refuses another person's Gmail.

## Status

Approved by Chris (Dec 17, 2026) and built; in review. Before it merges, Chris adds the email-sending key for invitations (GitHub secret `RESEND_API_KEY_DEV`).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Admin section](../078-admin-section/)
- [New user onboarding](../062-new-user-onboarding/)

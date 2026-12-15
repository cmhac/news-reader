# Admin section in the app

## In short

A new Admin area inside the news reader app, visible only to administrators, for running the service: managing news outlets and their Bluesky accounts, seeing what the ingest runs did, seeing who uses the app, and answering readers' outlet requests.

## What problem this solves

The news feed is built from outlets' Bluesky accounts. Until now the only way to add, pause, fix or remove an outlet was a command-line tool on Chris's own computer, and the only way to see why the feed looked stale was to read server logs or the database. A few account controls once lived on the Sources page, but they were taken out because readers should never see them. The person running the app needs these controls somewhere safe and easy to reach, including from a phone.

## What changes

Administrators get an Admin entry in the app's navigation with four tabs. Outlets lists every outlet with its accounts and their health, and lets them add, edit, pause, resume and remove outlets and accounts and fix handles that moved. Runs shows recent ingest passes, each account's result and the errors the workers recorded. Users lists who has an account (only basic account facts, never what anyone reads), lets the owner give or take away the admin role, and lets any administrator suspend or delete a reader's account. Requests holds readers' outlet requests, which leave the Sources page. Readers see no change apart from that, and the server refuses every admin action from anyone who is not an administrator.

## Where it fits

It builds on the outlet catalogue and Bluesky ingest (`../018-bluesky-news-ingest/`), the admin role and outlet requests from Sources and settings (`../024-sources-settings/`), and the command-line source tool (`../011-source-admin-seed/`). It finishes what `../071-remove-account-controls/` started when it removed account controls from Sources.

## Status

Draft, waiting for approval

## Links

- [Full specification](spec.md)
- [Mockups](design/README.md)
- [Bluesky news ingest](../018-bluesky-news-ingest/)
- [Sources and settings](../024-sources-settings/)
- [Remove account controls](../071-remove-account-controls/)

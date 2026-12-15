# Research: Remove the Gmail sync section from Settings

- **Decision**: Delete the whole block in both states. **Rationale**: Chris's note and the Q1/Q2 answers. **Alternatives**: keep a Turn on button (rejected in Q1), add an explanatory sentence (rejected in Q2).
- **Finding**: `canOfferSync`, `LABEL_NAME` and `turnOnSync` are still used by the feed notice (`gmail/SyncNotice.tsx`, `AppContext.tsx`, `useConnection.ts`), so only the Settings imports go; the sync code stays.
- **Finding**: `.nr-gmail-sync*` styles live in `pages/settings/settings.css` and are used only by `SettingsGmail`; they are removed with the block.
- **Finding**: `Settings` screens are also covered by `feed-pin-hide.spec.ts` and `useConnection.shell.test.tsx` mentions of "Gmail sync"; these will be checked for assertions on the removed text.

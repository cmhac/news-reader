# Contract: Open in Gmail on a preview

Module `apps/client/src/senders/gmailMessageLink.ts`.

```ts
/** The web address of one Gmail message in the connected account, or null when it cannot be built. */
gmailMessageLink(messageId: string, accountEmail: string | null | undefined): string | null

/** Whether this device shows preview links (clarify Q1 B): computers yes, phones and touch-only browsers no. */
showsPreviewLinks(kind?: ShellKind, touchOnly?: boolean): boolean
```

UI (`SenderPreviews.tsx`, waiting senders only):

- Each preview's third row: first line (ellipsis) then, when `showsPreviewLinks()` and the link is not null, `<a class="nr-preview__link" href=url target="_blank" rel="noopener noreferrer" aria-label="Open in Gmail: <subject>">Open in Gmail <icon/></a>`.
- Click: `preventDefault()`, then `openLink(url)`.
- Nothing else in a preview is interactive. Approved and Rejected rows unchanged.
- `useSenderPreviews(sender, load, accountEmail)` gains the connected account's address.

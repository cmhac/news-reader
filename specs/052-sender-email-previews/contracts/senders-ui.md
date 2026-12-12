# Contract: senders screen

- No row in any group shows an "Open in …" link.
- Waiting rows: a caret button first in the row, `aria-expanded`, accessible name "Recent emails from <name>", 44 px tall. Closed on load.
- Open panel (id linked by `aria-controls`): the line "Review some examples of recent emails from this sender", then one of
  - loading: a skeleton line with `role="status"` "Loading recent emails";
  - list: an `ol` named "Recent emails" with up to 5 `li`, each subject (or "(no subject)", up to 2 lines), relative time, snippet (one line);
  - empty: "No recent emails to show yet.";
  - error: "Recent emails did not load." and a "Try again" button.
- `NewsletterApi.previews(senderId): Promise<SenderPreview[]>` where `SenderPreview = { id, subject, snippet, received_at }`.
- Intro text per spec FR-009.

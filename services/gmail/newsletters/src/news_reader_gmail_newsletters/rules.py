"""Mail the app never reads (spec 091): Gmail's Spam, Trash and Sent, and the reader's own mail.

One rule for every Gmail path. The searches use `BASE_QUERY`; mail found through Gmail history
is checked against `OUT_OF_BOUNDS_LABELS` before its content is read. The client keeps the same
query (`apps/client/src/gmail/outOfBounds.ts`); both are pinned to
`tests/fixtures/out-of-bounds.json`.
"""

from __future__ import annotations

from collections.abc import Iterable

__all__ = ["BASE_QUERY", "OUT_OF_BOUNDS_LABELS", "in_bounds"]

OUT_OF_BOUNDS_LABELS = frozenset({"SPAM", "TRASH", "SENT"})
BASE_QUERY = "-in:spam -in:trash -in:sent -from:me"


def in_bounds(label_ids: Iterable[str]) -> bool:
    """True when none of the message's labels puts it out of bounds."""
    return OUT_OF_BOUNDS_LABELS.isdisjoint(label_ids)

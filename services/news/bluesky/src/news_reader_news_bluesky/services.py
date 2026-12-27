"""What is known about short-link services for each outlet, and what an answer means for the next
question (spec 123 FR-005, FR-006, research R3)."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, replace
from datetime import datetime, timedelta

from .shortlinks import Outcome

__all__ = ["MAX_LINKS", "OutletLink", "Services"]

MAX_LINKS = 3
LAST_TRY_AFTER = timedelta(hours=6)


@dataclass(frozen=True)
class OutletLink:
    """One row of `outlet_short_links`."""

    source_id: str
    host: str
    state: str = "checking"  # checking, confirmed, set_aside
    links: tuple[str, ...] = ()
    asked_at: datetime | None = None
    check_requested_at: datetime | None = None


class Services:
    def __init__(self, learned: Iterable[str] = (), rows: Iterable[OutletLink] = ()) -> None:
        self.learned = set(learned)
        self._rows = {(row.source_id, row.host): row for row in rows}
        self._failed: set[tuple[str, str]] = set()  # no second try in this pass

    def confirmed(self, source_id: str, host: str) -> bool:
        row = self._rows.get((source_id, host))
        return row is not None and row.state == "confirmed"

    def checking(self, source_id: str) -> list[OutletLink]:
        return [
            r for r in self._rows.values() if r.source_id == source_id and r.state == "checking"
        ]

    def known(self) -> list[OutletLink]:
        return list(self._rows.values())

    def requested(self) -> list[OutletLink]:
        return [r for r in self._rows.values() if r.check_requested_at is not None]

    def may_ask(self, source_id: str, host: str, link: str, now: datetime) -> bool:
        """At most three links, each once, one failure a pass. The last try waits six hours, so
        a short outage does not use up all three."""
        row = self._rows.get((source_id, host))
        if row is None:
            return True
        if row.state != "checking" or link in row.links or (source_id, host) in self._failed:
            return False
        last = len(row.links) == MAX_LINKS - 1
        return not (last and row.asked_at is not None and now - row.asked_at < LAST_TRY_AFTER)

    def confirm(self, source_id: str, host: str, link: str, now: datetime) -> None:
        self.learned.add(host)
        self._rows[(source_id, host)] = OutletLink(source_id, host, "confirmed", (link,), now)

    def unconfirmed(
        self, source_id: str, host: str, link: str, outcome: Outcome, now: datetime
    ) -> OutletLink:
        """Note an answer that did not lead to the outlet's site; the row to save."""
        row = self._rows.get((source_id, host)) or OutletLink(source_id, host)
        links = (*row.links, link)
        aside = outcome is Outcome.page or len(links) >= MAX_LINKS
        row = replace(
            row,
            state="set_aside" if aside else "checking",
            links=links,
            asked_at=now,
            check_requested_at=None,
        )
        self._rows[(source_id, host)] = row
        if outcome is Outcome.failed:
            self._failed.add((source_id, host))
        return row

    def answered(self, row: OutletLink) -> OutletLink:
        """A requested check had no link left to ask about: it waits for the next post."""
        row = replace(row, check_requested_at=None)
        self._rows[(row.source_id, row.host)] = row
        return row

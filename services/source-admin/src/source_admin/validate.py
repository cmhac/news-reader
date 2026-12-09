"""Validate a candidate feed URL: one fetch, parse, report. Stores nothing."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime

import httpx

from .fetch import fetch
from .parse import FeedParseError, parse_feed


@dataclass
class ValidationReport:
    url: str
    ok: bool = False
    error: str | None = None
    http_status: int | None = None
    kind_detected: str | None = None
    entries_total: int = 0
    entries_valid: int = 0
    newest: datetime | None = None
    oldest: datetime | None = None
    time_of_day_present: bool | None = None
    problems: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, object]:
        return {
            "url": self.url,
            "ok": self.ok,
            "error": self.error,
            "http_status": self.http_status,
            "kind_detected": self.kind_detected,
            "entries_total": self.entries_total,
            "entries_valid": self.entries_valid,
            "newest": self.newest.isoformat() if self.newest else None,
            "oldest": self.oldest.isoformat() if self.oldest else None,
            "time_of_day_present": self.time_of_day_present,
            "problems": self.problems,
        }

    def render(self) -> str:
        lines = [f"{'OK' if self.ok else 'FAILED'}  {self.url}"]
        if self.error:
            lines.append(f"  error: {self.error}")
        if self.kind_detected:
            lines.append(f"  kind: {self.kind_detected}")
            lines.append(f"  entries: {self.entries_valid} valid of {self.entries_total}")
        if self.newest and self.oldest:
            lines.append(f"  newest: {self.newest.isoformat()}  oldest: {self.oldest.isoformat()}")
        lines += [f"  warning: {p}" for p in self.problems]
        return "\n".join(lines)


def validate_feed(client: httpx.Client, url: str, kind: str | None = None) -> ValidationReport:
    report = ValidationReport(url=url)
    fetched = fetch(client, url)
    report.http_status = fetched.status
    if fetched.error:
        report.error = fetched.error
        return report
    try:
        parsed = parse_feed(fetched.content)
    except FeedParseError as exc:
        report.error = str(exc)
        return report
    report.kind_detected = parsed.kind
    report.entries_total = parsed.total
    report.entries_valid = len(parsed.entries)
    if kind and kind != parsed.kind:
        report.error = f"declared kind {kind!r} but the document is {parsed.kind!r}"
        return report
    if not parsed.entries:
        report.error = "no entry has a link, a title and a publication date"
        return report
    times = [e.published for e in parsed.entries]
    report.newest, report.oldest = max(times), min(times)
    report.time_of_day_present = all(e.has_time for e in parsed.entries)
    skipped = parsed.total - len(parsed.entries)
    if skipped:
        report.problems.append(f"{skipped} entries lack a link, title or date and were ignored")
    if not report.time_of_day_present:
        report.problems.append("some dates have no time of day")
    report.ok = True
    return report

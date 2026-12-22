"""The private test list of real senders (contracts/test-list-format.md). Never in git."""

from __future__ import annotations

import hashlib
import json
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from news_reader_newsletter_model.featurize import BODY_MAX, Email
from news_reader_newsletter_model.train import Sender

__all__ = ["PLANNED", "Labelled", "TestListError", "add_score", "dump", "mix", "parse", "times"]

FORMAT = "newsletter-test-list/1"
LOG_FORMAT = "newsletter-score-log/1"
EMAILS_MAX = 10
# (tuning, final) senders wanted for each answer.
PLANNED = {True: (40, 100), False: (60, 100)}


class TestListError(ValueError):
    """The list can't be used. The message never holds a sender."""

    __test__ = False


@dataclass(frozen=True)
class Labelled:
    address: str
    display_name: str
    newsletter: bool
    emails: tuple[Email, ...]


def mix(address: str) -> str:
    """A fixed shuffle: the same address always lands in the same place."""
    return hashlib.sha256(f"newsletter-test-list/{address.lower()}".encode()).hexdigest()


def _tuning_addresses(senders: Sequence[Labelled]) -> set[str]:
    """Addresses for the tuning set. With fewer senders than planned, both sets shrink alike."""
    want = {}
    for answer, (tuning, final) in PLANNED.items():
        have = sum(s.newsletter == answer for s in senders)
        want[answer] = min(tuning, round(have * tuning / (tuning + final)))
    chosen: set[str] = set()
    for address in sorted({s.address.lower() for s in senders}, key=mix):
        here = [s for s in senders if s.address.lower() == address]
        need = {a: sum(s.newsletter == a for s in here) for a in PLANNED}
        if all(want[a] >= need[a] for a in PLANNED):
            chosen.add(address)
            for a in PLANNED:
                want[a] -= need[a]
    return chosen


def dump(senders: Sequence[Labelled], skipped: int, created: str) -> bytes:
    tuning = _tuning_addresses(senders)
    rows = [
        {
            "address": s.address,
            "display_name": s.display_name,
            "newsletter": s.newsletter,
            "set": "tuning" if s.address.lower() in tuning else "final",
            "emails": [
                {"subject": e.subject, "snippet": e.snippet, "body": e.body[:BODY_MAX]}
                for e in s.emails[:EMAILS_MAX]
            ],
        }
        for s in senders
    ]
    data = {"format": FORMAT, "created": created, "skipped": skipped, "senders": rows}
    return (json.dumps(data, ensure_ascii=False, indent=1) + "\n").encode()


def parse(raw: bytes) -> dict[str, list[Sender]]:
    """The tuning and final sets."""
    out: dict[str, list[Sender]] = {"tuning": [], "final": []}
    try:
        data = json.loads(raw)
        if data["format"] != FORMAT:
            raise TestListError("not a newsletter test list")
        for number, row in enumerate(data["senders"], 1):
            name, address = str(row["display_name"]), str(row["address"])
            emails = tuple(
                Email(name, address, str(e["subject"]), str(e["snippet"]), str(e["body"]))
                for e in row["emails"]
            )
            if not emails or not isinstance(row["newsletter"], bool):
                raise TestListError(f"sender {number} is incomplete")
            out[row["set"]].append(Sender(address, name, row["newsletter"], emails))
    except TestListError:
        raise
    except (ValueError, KeyError, TypeError) as error:
        raise TestListError(f"unreadable test list: {type(error).__name__}") from None
    if {s.address.lower() for s in out["tuning"]} & {s.address.lower() for s in out["final"]}:
        raise TestListError("an address is in both sets")
    return out


def add_score(raw: bytes | None, run: str, version: str, at: str) -> bytes:
    """The score log with this run added once, however often the run restarts."""
    log: Mapping[str, Any] = json.loads(raw) if raw else {"format": LOG_FORMAT, "scores": []}
    scores = list(log["scores"])
    if all(s["run"] != run for s in scores):
        scores.append({"run": run, "version": version, "at": at})
    return (json.dumps({"format": LOG_FORMAT, "scores": scores}, indent=1) + "\n").encode()


def times(raw: bytes) -> int:
    return len(json.loads(raw)["scores"])

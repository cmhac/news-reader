"""Turn a Google Takeout mail export into the private test list (spec 117 FR-026).

Runs on the owner's computer and sends nothing anywhere. It finds senders with the app's own
rules and text extraction, then asks the owner about each. It never suggests an answer.
"""

from __future__ import annotations

import base64
import heapq
import json
import mailbox
import os
import re
from collections.abc import Callable, Iterable, Iterator, Sequence
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime, timedelta
from email.message import Message
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import Any

from news_reader_gmail_newsletters.classifier import email_of
from news_reader_gmail_newsletters.detect import detect
from news_reader_gmail_newsletters.message import MessageParseError, parse_message
from news_reader_newsletter_model.featurize import BODY_MAX, Email

from .testlist import EMAILS_MAX, PLANNED, Labelled, dump, mix

__all__ = ["Found", "Scan", "TakeoutError", "collect", "label", "refuse_repo", "save"]

SKIPPED_LABELS = frozenset({"spam", "trash", "sent", "draft", "drafts", "chat", "chats"})
# Takeout adds these. A reader's own label such as "Newsletters" must not trip the rules.
TAKEOUT_HEADERS = frozenset({"x-gmail-labels", "x-gm-thrid"})
SNIPPET = 200
SHOWN_SUBJECTS, SHOWN_TEXT = 5, 500
_CONTROL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2066-\u2069]")


class TakeoutError(ValueError):
    pass


@dataclass
class Found:
    """One sender the app would score: a name and address with its newest emails."""

    address: str
    display_name: str
    count: int = 0
    newest: list[tuple[datetime, int, Email]] = field(default_factory=list)

    @property
    def key(self) -> str:
        return f"{self.address}\t{' '.join(self.display_name.split()).casefold()}"

    @property
    def emails(self) -> tuple[Email, ...]:
        """Newest first."""
        return tuple(e for _, _, e in sorted(self.newest, key=lambda x: x[:2], reverse=True))


@dataclass
class Scan:
    messages: int = 0
    skipped: int = 0
    old: int = 0
    unreadable: int = 0
    unflagged: int = 0
    platform: set[str] = field(default_factory=set)
    senders: dict[str, Found] = field(default_factory=dict)


def refuse_repo(out: Path) -> None:
    """The list holds real mail, so it is never written inside a git working copy."""
    for folder in out.expanduser().absolute().resolve().parents:
        if (folder / ".git").exists():
            raise TakeoutError(
                f"{out} is inside the git repository {folder}. Choose another place."
            )


def _labels(message: Message) -> set[str]:
    from email.header import decode_header, make_header

    raw = str(make_header(decode_header(str(message.get("X-Gmail-Labels", "")))))
    return {part.strip().strip('"').lower() for part in raw.split(",")}


def _part(message: Message) -> dict[str, Any]:
    """One MIME part the way the Gmail API writes it."""
    out: dict[str, Any] = {
        "mimeType": message.get_content_type(),
        "filename": message.get_filename() or "",
        "headers": [
            {"name": k, "value": re.sub(r"\r?\n[ \t]+", " ", str(v))}
            for k, v in message.items()
            if k.lower() not in TAKEOUT_HEADERS
        ],
        "body": {},
    }
    if message.is_multipart():
        out["parts"] = [_part(p) for p in message.get_payload() if isinstance(p, Message)]
    else:
        data = message.get_payload(decode=True)
        if isinstance(data, bytes):
            out["body"] = {"data": base64.urlsafe_b64encode(data).decode(), "size": len(data)}
    return out


def _date(message: Message) -> datetime:
    try:
        when = parsedate_to_datetime(str(message.get("Date", "")))
    except ValueError:
        return datetime.fromtimestamp(0, UTC)
    return when if when.tzinfo else when.replace(tzinfo=UTC)


def read_exports(paths: Iterable[Path]) -> Iterator[Message]:
    for path in paths:
        if not path.is_file():
            raise TakeoutError(f"there is no file {path}")
        box = mailbox.mbox(path, create=False)
        try:
            yield from box
        finally:
            box.close()


def collect(messages: Iterable[Message], since: datetime) -> Scan:
    """Senders the app's rules 2 to 5 flag, each with up to 10 of its newest flagged emails."""
    scan = Scan()
    for message in messages:
        scan.messages += 1
        if _labels(message) & SKIPPED_LABELS:
            scan.skipped += 1
            continue
        when = _date(message)
        if when < since:
            scan.old += 1
            continue
        raw = {
            "id": str(scan.messages),
            "internalDate": str(int(when.timestamp() * 1000)),
            "payload": _part(message),
        }
        try:
            parsed = parse_message(raw)
        except MessageParseError:
            scan.unreadable += 1
            continue
        rule = detect(parsed).rule
        if rule == 0:
            scan.unflagged += 1
            continue
        found = Found(parsed.from_address, parsed.from_name or "")
        if rule == 1:
            scan.platform.add(found.key)
            continue
        email = email_of(parsed)
        # Takeout has no snippet, so the start of the text stands in for Gmail's.
        snippet = " ".join(email.body.split())[:SNIPPET]
        email = replace(email, snippet=snippet, body=email.body[:BODY_MAX])
        found = scan.senders.setdefault(found.key, found)
        found.count += 1
        heapq.heappush(found.newest, (when, scan.messages, email))
        if len(found.newest) > EMAILS_MAX:
            heapq.heappop(found.newest)
    return scan


def describe(scan: Scan) -> str:
    return "\n".join(
        [
            f"{scan.messages} emails read",
            f"{scan.skipped} skipped (Spam, Trash, Sent, Drafts, Chats)",
            f"{scan.old} too old",
            f"{scan.unreadable} unreadable",
            f"{len(scan.platform)} senders on newsletter platforms (the app never scores these)",
            f"{len(scan.senders)} senders to label",
        ]
    )


def _clean(text: str) -> str:
    """Mail can hold codes that move the cursor or hide text. None reach the terminal."""
    return _CONTROL.sub("", text)


def _show(found: Found) -> str:
    emails = found.emails
    subjects = [f"  - {e.subject}" for e in emails[:SHOWN_SUBJECTS]]
    text = " ".join(emails[0].body.split())[:SHOWN_TEXT]
    head = [f"{found.display_name or '(no name)'} <{found.address}>, {found.count} emails"]
    return _clean("\n".join([*head, *subjects, "", f"  {text}"]))


def _labels_file(out: Path) -> Path:
    return out.with_suffix(".labels.json")


def _write_private(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "wb") as handle:
        handle.write(data)


def label(
    scan: Scan, out: Path, ask: Callable[[str], str], show: Callable[[str], None]
) -> dict[str, str]:
    """Ask about each sender, saving every answer at once. Returns sender key to n, o or s."""
    saved = _labels_file(out)
    answers: dict[str, str] = json.loads(saved.read_bytes()) if saved.exists() else {}
    order = sorted(scan.senders.values(), key=lambda f: (mix(f.address), f.key))
    place = next((i for i, f in enumerate(order) if f.key not in answers), len(order))
    told = False
    while place < len(order):
        found = order[place]
        have = {a: sum(answers.get(f.key) == a for f in order) for a in "nos"}
        if not told and all(have["n" if k else "o"] >= sum(v) for k, v in PLANNED.items()):
            show("That is enough for the planned test. Press q to finish, or carry on.")
            told = True
        show(
            f"\n--- {place + 1} of {len(order)} · {have['n']} newsletters, {have['o']} others, "
            f"{have['s']} skipped\n{_show(found)}\n"
        )
        answer = ask("n newsletter, o not a newsletter, s skip, b back, q quit: ").strip().lower()
        if answer == "q":
            break
        if answer == "b":
            place = max(0, place - 1)
        elif answer in ("n", "o", "s"):
            answers[found.key] = answer
            _write_private(saved, json.dumps(answers, ensure_ascii=False, indent=1).encode())
            place += 1
        else:
            show("Please answer n, o, s, b or q.")
    return answers


def save(scan: Scan, answers: dict[str, str], out: Path, today: str) -> dict[str, int]:
    """Write the test list from the answers so far."""
    chosen: Sequence[Labelled] = [
        Labelled(f.address, f.display_name, answers[f.key] == "n", f.emails)
        for f in scan.senders.values()
        if answers.get(f.key) in ("n", "o")
    ]
    skipped = sum(answers.get(k) == "s" for k in scan.senders)
    _write_private(out, dump(chosen, skipped, today))
    news = sum(s.newsletter for s in chosen)
    return {"newsletters": news, "others": len(chosen) - news, "skipped": skipped}


def since_months(now: datetime, months: int) -> datetime:
    return now - timedelta(days=round(months * 365.25 / 12))

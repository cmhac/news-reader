"""Newsletter candidate rules (spec 016 FR-003, research D6; spec 020 address rule). Pure, no I/O.

Rules run in order and the first that fires sets ``detected_as``: 1 platform domain,
2 "newsletter" in the From address, 3 List-Id, 4 "newsletter" in name, subject or headers,
5 body markers.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from email.utils import parseaddr

from lxml import etree
from lxml import html as lxml_html

from .message import ParsedMessage

__all__ = ["BODY_MARKERS", "PLATFORM_DOMAINS", "Detection", "detect", "html_to_text"]

# One place to change the platform list; extending it is a reviewed code change.
PLATFORM_DOMAINS: dict[str, str] = {
    "substack.com": "substack",
    "beehiiv.com": "beehiiv",
    "ghost.io": "other",
    "buttondown.email": "other",
    "buttondown.com": "other",
    "convertkit.com": "other",
    "kit.com": "other",
    "mailchi.mp": "other",
    "substackcdn.com": "other",
}

BODY_MARKERS = (
    "newsletter",
    "view in browser",
    "view this email in your browser",
    "view online",
    "read online",
)

_WORD = re.compile(r"newsletter", re.IGNORECASE)


@dataclass(frozen=True)
class Detection:
    is_candidate: bool
    detected_as: str = "other"
    rule: int = 0


def html_to_text(html: str) -> str:
    try:
        document = lxml_html.fromstring(html)
    except (ValueError, etree.ParserError):
        return ""
    etree.strip_elements(document, "script", "style", with_tail=False)
    return " ".join(str(etree.tostring(document, method="text", encoding="unicode")).split())


def _domain_kind(address: str) -> str | None:
    domain = address.rsplit("@", 1)[-1].lower()
    for suffix, kind in PLATFORM_DOMAINS.items():
        if domain == suffix or domain.endswith("." + suffix):
            return kind
    return None


_IGNORED_HEADERS = frozenset({"list-unsubscribe", "list-unsubscribe-post"})


def detect(message: ParsedMessage) -> Detection:
    kind = _domain_kind(message.from_address)
    for header in ("return-path", "sender"):
        for value in message.headers.get(header, []):
            kind = kind or _domain_kind(parseaddr(value)[1])
    if kind is not None:
        return Detection(True, kind, 1)
    if _WORD.search(message.from_address):
        return Detection(True, "address", 2)
    if message.headers.get("list-id"):
        return Detection(True, "other", 3)
    header_text = " ".join(
        [message.from_name or "", message.subject]
        + [
            value
            for name, values in message.headers.items()
            if name not in _IGNORED_HEADERS
            for value in values
        ]
    )
    if _WORD.search(header_text):
        return Detection(True, "keyword", 4)
    body = (message.text + " " + (html_to_text(message.html) if message.html else "")).lower()
    if any(marker in body for marker in BODY_MARKERS):
        return Detection(True, "keyword", 5)
    return Detection(False)

"""A newsletter's feed preview (spec 060, research R2 to R6). Pure, no I/O.

Sources in order: the email's hidden preview line (preheader), the first real paragraph of the
body, Gmail's snippet. Each is cleaned of padding characters and web addresses and trimmed to
200 characters. Raise `PREVIEW_RULES_VERSION` whenever the rules change: the worker then
recomputes every stored newsletter's preview (FR-014).
"""

from __future__ import annotations

import html as html_text
import re

from lxml import etree
from lxml import html as lxml_html

__all__ = [
    "MAX_PREVIEW",
    "PREVIEW_RULES_VERSION",
    "choose_preview",
    "clean",
    "first_paragraph",
    "preheader",
    "trim",
]

PREVIEW_RULES_VERSION = 1
MAX_PREVIEW = 200
MIN_CHARS = 15  # FR-005
MIN_WORDS = 8  # FR-006
MAX_LINK_SHARE = 0.5  # FR-006
PREHEADER_SCAN = 400  # elements; hidden text further down is not a preview line (FR-002)

# Padding senders add after the preview line so inboxes don't pull in body text (research R4).
_PADDING = re.compile("[\u00a0\u00ad\u034f\u2007\u200b-\u200f\u2060\ufeff\u2800\u3164]")
_URL = re.compile(r"(?:https?://|www\.)[^\s)\]>]+", re.IGNORECASE)
_EMPTY_BRACKETS = re.compile(r"[\[(]\s*[\])]")
_HIDDEN = re.compile(
    r"display\s*:\s*none|max-height\s*:\s*0(?![.\d])|opacity\s*:\s*0(?![.\d])"
    r"|mso-hide\s*:\s*all|font-size\s*:\s*0(?![.\d])|visibility\s*:\s*hidden",
    re.IGNORECASE,
)
_PREVIEW_CLASS = re.compile(r"preheader|preview", re.IGNORECASE)
_TRAILING_DATE = re.compile(
    r"\s*\|\s*(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday),?\s+"
    r"[a-z]+\s+\d{1,2},\s+\d{4}\s*$",
    re.IGNORECASE,
)
_SKIP_TAGS = frozenset({"style", "script", "head", "title", "noscript"})
_BLOCKS = ("p", "td", "div", "li", "h1", "h2", "h3")
_BOILERPLATE = re.compile(
    r"^(?:view (?:this (?:post|email) )?(?:in|on the|online in your) (?:browser|web)"
    r"|view (?:in browser|online|image)|read (?:online|in browser)"
    r"|presented by|sponsored by|brought to you by|unsubscribe|subscribe|sign up"
    r"|upgrade|share|listen|caption:|get the app|©|copyright"
    r"|(?:manage|update) (?:your )?(?:preferences|subscription|email)"
    r"|you(?:'|’| a)re (?:receiving|in the free tier|getting this)|free preview|this email"
    r"|advertisement|thank you for reading|thanks for reading|give a year|save \d+%"
    r"|become a (?:member|supporter|paid subscriber)|follow us|mentioned in this edition"
    r"|by [A-Z][\w.'’-]*(?: [A-Z][\w.'’-]*)*(?:,| and| ·|$)"
    r"|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b"
    r"|(?:january|february|march|april|may|june|july|august|september|october|november"
    r"|december) \d{1,2}, \d{4}"
    r"|[🔒⏳⚡])",
    re.IGNORECASE,
)
_CREDIT = re.compile(
    r"\bfor the new york times\b|\bfood stylist:|\bphoto(?:graph)? by\b", re.IGNORECASE
)


def clean(value: str) -> str:
    """Entities decoded, padding removed, web addresses dropped, whitespace collapsed."""
    text = _PADDING.sub(" ", html_text.unescape(value))
    text = _EMPTY_BRACKETS.sub(" ", _URL.sub(" ", text))
    return " ".join(text.split())


def trim(value: str, limit: int = MAX_PREVIEW) -> str:
    """At most `limit` characters: a sentence end past half the limit, else a word, then "…"."""
    if len(value) <= limit:
        return value
    cut = value[:limit]
    end = max(cut.rfind(". "), cut.rfind("? "), cut.rfind("! "))
    if end >= limit // 2:
        return cut[: end + 1]
    space = cut.rfind(" ", 0, limit - 1)
    head = cut[:space] if space > 0 else cut[: limit - 1]
    return head.rstrip(" ,;:—-") + "…"


def _same(a: str, b: str) -> bool:
    return " ".join(a.lower().split()) == " ".join(b.lower().split())


def _usable(text: str, subject: str) -> bool:
    return len(text) >= MIN_CHARS and not _same(text, subject)


def _parse(html: str) -> etree._Element | None:
    try:
        return lxml_html.document_fromstring(html)
    except (ValueError, etree.ParserError):
        return None


def _hidden(element: etree._Element) -> bool:
    style = element.get("style") or ""
    return bool(_HIDDEN.search(style) or _PREVIEW_CLASS.search(element.get("class") or ""))


def _text(element: etree._Element) -> str:
    return str(etree.tostring(element, method="text", encoding="unicode", with_tail=False))


def _elements(document: etree._Element) -> list[etree._Element]:
    body = document.find("body")
    root = body if body is not None else document
    return [
        el
        for el in root.iter()
        if isinstance(el.tag, str) and el.tag not in _SKIP_TAGS and el is not root
    ]


def preheader(html: str, subject: str = "") -> str | None:
    """The first hidden or preview-classed element near the top with usable text (FR-002)."""
    document = _parse(html)
    if document is None:
        return None
    for element in _elements(document)[:PREHEADER_SCAN]:
        if not _hidden(element):
            continue
        text = _TRAILING_DATE.sub("", clean(_text(element)))
        if len(text) >= MIN_CHARS:
            return text if not _same(text, subject) else None
    return None


def _real(text: str, link_share: float, subject: str) -> bool:
    if len(text.split()) < MIN_WORDS or link_share >= MAX_LINK_SHARE:
        return False
    if _BOILERPLATE.search(text) or _CREDIT.search(text):
        return False
    lowered, topic = text.lower(), " ".join(subject.lower().split())
    return not (topic and lowered.startswith(topic) and len(text) < len(topic) + 20)


def _html_paragraphs(html: str) -> list[tuple[str, float]]:
    document = _parse(html)
    if document is None:
        return []
    found: list[tuple[str, float]] = []
    for element in _elements(document):
        if element.tag not in _BLOCKS or any(
            isinstance(child.tag, str) and child.tag in (*_BLOCKS, "table")
            for child in element.iterdescendants()
        ):
            continue
        if any(_hidden(node) for node in (element, *element.iterancestors())):
            continue
        raw = _text(element)
        if _URL.search(raw):
            continue
        text = clean(raw)
        if not text:
            continue
        links = sum(len(clean(_text(a))) for a in element.iter("a"))
        found.append((text, links / len(text)))
    return found


def first_paragraph(html: str | None, text: str, subject: str = "") -> str | None:
    """The first block of 8+ words that is not mostly links, a web address or boilerplate."""
    if html:
        candidates = _html_paragraphs(html)
    else:
        candidates = [
            (clean(block), 0.0)
            for block in re.split(r"\n\s*\n", text.replace("\r\n", "\n"))
            if not _URL.search(block)
        ]
    for candidate, share in candidates:
        if _real(candidate, share, subject):
            return candidate
    return None


def choose_preview(html: str | None, text: str, subject: str, snippet: str = "") -> str | None:
    """Preheader, else first real paragraph, else Gmail's snippet, else None (FR-001)."""
    choices = (
        preheader(html, subject) if html else None,
        first_paragraph(html, text, subject),
        _TRAILING_DATE.sub("", clean(snippet)),
    )
    for choice in choices:
        if choice and _usable(choice, subject):
            return trim(choice)
    return None

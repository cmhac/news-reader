"""Split a newsletter's HTML into sections (port of the spike's structural splitter, research R5).

A new section starts at a heading, a horizontal rule, a numbered or emoji story lead, or a short
bold lead line. Boilerplate lines are dropped, pieces under `min_words` are merged forward, and a
section is cut at `max_words`. The text never leaves the process.
"""

from __future__ import annotations

import re
from collections.abc import Iterator
from dataclasses import dataclass
from typing import cast

import lxml.html
from lxml.etree import ParserError, _Element
from lxml.html import HtmlElement

__all__ = ["Section", "split"]

_BOILER = re.compile(
    r"unsubscribe|view (this|it) in (your )?browser|manage (your )?(preferences|subscription)|"
    r"privacy policy|all rights reserved|update your preferences|forwarded this|sign up|"
    r"download the app|©|get your brand in front|advertis|sponsored|a message from",
    re.IGNORECASE,
)
_EMOJI = re.compile("^[\U0001f300-\U0001faff\u2600-\u27bf]")
_LEAD = re.compile(r"^(\d{1,2}[.)]\s+\S|1 big thing|scoop:)", re.IGNORECASE)
_SUBLABEL = re.compile(r"^[A-Z][\w'’ ]{1,28}:\s")
_BLOCK = {"h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "td", "div", "hr", "blockquote", "table"}
_SPACE = re.compile(r"\s+")


@dataclass(frozen=True)
class Section:
    index: int
    text: str
    anchor: str
    weight: float


def _clean(text: str) -> str:
    return _SPACE.sub(" ", text).strip()


def _text(el: _Element) -> str:
    return _clean("".join(cast("Iterator[str]", el.itertext())))


def _blocks(html: str) -> list[tuple[str, str, bool, bool]]:
    """(tag, text, bold lead, is heading) for each leaf-ish block, in document order."""
    try:
        root = lxml.html.document_fromstring(html)
    except (ParserError, ValueError):
        return []
    for bad in list(root.iter("script", "style", "head")):
        cast(HtmlElement, bad).drop_tree()
    out: list[tuple[str, str, bool, bool]] = []
    for el in root.iter():
        tag = el.tag if isinstance(el.tag, str) else ""
        if tag not in _BLOCK:
            continue
        if tag == "hr":
            out.append(("hr", "", False, False))
            continue
        nested = any(
            isinstance(c.tag, str) and c.tag in _BLOCK and _text(c) for c in el.iterdescendants()
        )
        if nested:
            continue
        text = _text(el)
        if not text:
            continue
        bold = el.find(".//strong")
        if bold is None:
            bold = el.find(".//b")
        lead = False
        if bold is not None:
            bold_text = _text(bold)
            lead = text.startswith(bold_text[:15]) and 2 <= len(bold_text.split()) <= 14
        out.append((tag, text, lead, tag.startswith("h")))
    return out


def split(html: str | None, min_words: int = 30, max_words: int = 380) -> list[Section]:
    pieces: list[tuple[str, str]] = []  # (anchor, text)
    current: list[str] = []
    anchor = ""

    def words() -> int:
        return len(" ".join(current).split())

    def flush() -> None:
        nonlocal anchor
        text = " ".join(current).strip()
        if text:
            pieces.append((anchor or text[:80], text))
        current.clear()
        anchor = ""

    for tag, text, bold, heading in _blocks(html or ""):
        count = len(text.split())
        if tag == "hr":
            flush()
            continue
        if _BOILER.search(text) and count < 60:
            continue
        start = (
            heading
            or bool(_LEAD.search(text))
            or bool(_EMOJI.search(text))
            or (bold and count >= 8 and not _SUBLABEL.search(text))
        )
        if start and words() >= min_words:
            flush()
        if count < 4 and not heading:
            continue
        if not current:
            anchor = text[:80]
        current.append(text)
        if words() >= max_words:
            flush()
    flush()
    merged: list[tuple[str, str]] = []
    for piece in pieces:
        if merged and len(merged[-1][1].split()) < min_words:
            merged[-1] = (merged[-1][0], merged[-1][1] + " " + piece[1])
        else:
            merged.append(piece)
    kept = [p for p in merged if len(p[1].split()) >= 25]
    total = sum(len(p[1].split()) for p in kept) or 1
    return [
        Section(i, text[:4000], anchor, len(text.split()) / total)
        for i, (anchor, text) in enumerate(kept)
    ]

"""Plain-text summaries and headlines. Never keeps markup or more than the contract allows."""

from __future__ import annotations

import html
import re
from typing import cast

import lxml.html

SUMMARY_LIMIT = 1000
TITLE_LIMIT = 3000
_SPACE = re.compile(r"\s+")
_MARKUP = re.compile(r"[<&]")


def trim(text: str, limit: int) -> str:
    """At most `limit` characters, cut at a word boundary with an ellipsis."""
    if len(text) <= limit:
        return text
    cut = text[: limit - 1]
    boundary = cut.rfind(" ")
    if boundary > limit // 2:
        cut = cut[:boundary]
    return cut.rstrip() + "\u2026"


def _to_text(raw: str) -> str:
    if not _MARKUP.search(raw):
        return _SPACE.sub(" ", raw).strip()
    root = cast(lxml.html.HtmlElement, lxml.html.fromstring(f"<div>{raw}</div>"))
    for node in list(root.iter("script", "style")):
        cast(lxml.html.HtmlElement, node).drop_tree()
    text = root.text_content()
    return _SPACE.sub(" ", html.unescape(text).replace("\xa0", " ")).strip()


def _clean(raw: str | None, limit: int) -> str | None:
    if raw is None:
        return None
    text = _to_text(raw)
    return trim(text, limit) if text else None


def plain_summary(raw: str | None) -> str | None:
    return _clean(raw, SUMMARY_LIMIT)


def plain_title(raw: str | None) -> str | None:
    return _clean(raw, TITLE_LIMIT)

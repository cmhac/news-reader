"""Headlines from strangers' link previews: what apps add is removed, so that people who shared the
same story agree (spec 124, research R8)."""

from __future__ import annotations

import re
import unicodedata

__all__ = ["clean_headline", "headline_key"]

_GIFT = re.compile(
    r"\s*[(\[]\s*(?:free\s+)?gift(?:ed)?\s+(?:article|link)\s*[)\]]\s*", re.IGNORECASE
)
_LAST_PART = re.compile(r"^(.+\S)\s+[|·•—–-]\s+(\S.*)$", re.DOTALL)
_QUOTES = str.maketrans({"‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-", "…": "..."})


def _plain(text: str) -> str:
    folded = unicodedata.normalize("NFKC", text.translate(_QUOTES)).casefold()
    return " ".join(folded.split())


def _outlet(name: str) -> str:
    return _plain(name).removeprefix("the ").removesuffix(".com")


def clean_headline(title: str, outlet: str) -> str:
    """The headline without "(Gift Article)" and without the outlet's name at its end."""
    text = " ".join(_GIFT.sub(" ", title).split())
    ending = _LAST_PART.match(text)
    if ending and _outlet(ending[2]) == _outlet(outlet):
        text = ending[1]
    return text


def headline_key(headline: str) -> str:
    """Two headlines with the same key are the same headline."""
    return _plain(headline)

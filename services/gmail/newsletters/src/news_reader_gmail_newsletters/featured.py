"""A letter's featured picture(s): candidates from its HTML and the rule (spec 044, research R1, R5).

Pure, no I/O. Candidates are the pictures the reading view would show (remote http(s) pictures)
plus pictures sent inside the email that the HTML shows through ``cid:``. The rule keeps pictures
at least MIN_WIDTH x MIN_HEIGHT with a shape between 1:MAX_TALL and MAX_WIDE:1, takes the largest
area, and makes a collage of up to MAX_PICTURES pictures of exactly that size, in reading order.
"""

from __future__ import annotations

from dataclasses import dataclass

from lxml import etree
from lxml import html as lxml_html

__all__ = [
    "MAX_PICTURES",
    "MAX_REMOTE",
    "MAX_TALL",
    "MAX_WIDE",
    "MIN_HEIGHT",
    "MIN_WIDTH",
    "Candidate",
    "Picture",
    "candidates",
    "choose",
    "qualifies",
]

# One place to tune the rule (clarified Dec 11, 2026).
MIN_WIDTH = 300
MIN_HEIGHT = 150
MAX_WIDE = 3  # width may be at most 3 x height
MAX_TALL = 2  # height may be at most 2 x width
MAX_PICTURES = 3
MAX_REMOTE = 12  # remote pictures measured per letter (research R4)

# Declared sizes that make a picture hopeless even at 3x scale: skipped without a request.
_PIXEL = 2
_HOPELESS_WIDTH = 100
_HOPELESS_HEIGHT = 50


@dataclass(frozen=True)
class Candidate:
    """A picture in the letter: a remote address, or the Content-ID of a picture in the email."""

    url: str | None
    content_id: str | None


@dataclass(frozen=True)
class Picture:
    """A measured candidate: a remote address or a stored email picture's id, and its real size."""

    url: str | None
    image_id: str | None
    width: int
    height: int


def _declared(value: str | None) -> int | None:
    if value is None:
        return None
    value = value.strip().lower().removesuffix("px")
    return int(value) if value.isdigit() else None


def _hopeless(img: etree._Element) -> bool:
    width, height = _declared(img.get("width")), _declared(img.get("height"))
    if (width is not None and width <= _PIXEL) or (height is not None and height <= _PIXEL):
        return True
    return (width is not None and width < _HOPELESS_WIDTH) or (
        height is not None and height < _HOPELESS_HEIGHT
    )


def candidates(html: str, *, max_remote: int = MAX_REMOTE) -> list[Candidate]:
    """The letter's candidate pictures in reading order, each once."""
    if not html.strip():
        return []
    root = lxml_html.document_fromstring(html)
    found: list[Candidate] = []
    seen: set[Candidate] = set()
    remote = 0
    for img in root.iter("img"):
        src = (img.get("src") or "").strip()
        if not src or _hopeless(img):
            continue
        lower = src.lower()
        if lower.startswith("cid:"):
            content_id = src[4:].strip().strip("<>")
            candidate = Candidate(None, content_id) if content_id else None
        elif lower.startswith(("http://", "https://", "//")):
            url = f"https:{src}" if src.startswith("//") else src
            candidate = Candidate(url, None) if remote < max_remote else None
        else:
            candidate = None
        if candidate is None or candidate in seen:
            continue
        seen.add(candidate)
        found.append(candidate)
        remote += candidate.url is not None
    return found


def qualifies(width: int, height: int) -> bool:
    return (
        width >= MIN_WIDTH
        and height >= MIN_HEIGHT
        and width <= MAX_WIDE * height
        and height <= MAX_TALL * width
    )


def choose(pictures: list[Picture]) -> list[Picture]:
    """The featured picture, or a collage of up to MAX_PICTURES exact ties, in reading order."""
    kept: list[Picture] = []
    seen: set[str] = set()
    for picture in pictures:
        key = picture.url or f"image:{picture.image_id}"
        if key in seen or not qualifies(picture.width, picture.height):
            continue
        seen.add(key)
        kept.append(picture)
    if not kept:
        return []
    best = max(kept, key=lambda p: p.width * p.height)
    return [p for p in kept if (p.width, p.height) == (best.width, best.height)][:MAX_PICTURES]

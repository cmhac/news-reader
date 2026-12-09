"""Read preview tags from the head of a page. Only metadata is kept, never article text."""

from __future__ import annotations

import re
from html import unescape
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

from .types import Preview

DESCRIPTION_LIMIT = 300
IMAGE_URL_LIMIT = 2000

_DESCRIPTION_KEYS = ("og:description", "twitter:description", "description")
_IMAGE_KEYS = ("og:image", "og:image:secure_url", "twitter:image", "twitter:image:src")
_TAG = re.compile(r"<[^>]*>")
_SPACE = re.compile(r"\s+")


class _Done(Exception):
    """Raised to stop parsing once the head has ended."""


class _HeadParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.meta: dict[str, str] = {}

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "body":
            raise _Done
        if tag != "meta":
            return
        values = {k.lower(): v for k, v in attrs if v is not None}
        key = (values.get("property") or values.get("name") or "").strip().lower()
        content = values.get("content")
        if key and content is not None:
            self.meta.setdefault(key, content)

    def handle_endtag(self, tag: str) -> None:
        if tag == "head":
            raise _Done


def clean_description(text: str, limit: int = DESCRIPTION_LIMIT) -> str | None:
    """Plain text, collapsed whitespace, cut at a word boundary with an ellipsis."""
    plain = _SPACE.sub(" ", _TAG.sub(" ", unescape(text))).strip()
    if not plain:
        return None
    if len(plain) <= limit:
        return plain
    cut = plain[: limit - 1]
    space = cut.rfind(" ")
    if space > 0:
        cut = cut[:space]
    return cut.rstrip(" ,;:.-") + "…"


def _image(value: str, page_url: str) -> str | None:
    url = urljoin(page_url, value.strip())
    if urlsplit(url).scheme not in ("http", "https") or len(url) > IMAGE_URL_LIMIT:
        return None
    if re.search(r"\s", url):
        return None
    return url


def extract_preview(html: str, page_url: str) -> Preview:
    parser = _HeadParser()
    try:
        parser.feed(html)
        parser.close()
    except _Done:
        pass
    description = None
    for key in _DESCRIPTION_KEYS:
        if key in parser.meta and (description := clean_description(parser.meta[key])):
            break
    image = None
    for key in _IMAGE_KEYS:
        if key in parser.meta and (image := _image(parser.meta[key], page_url)):
            break
    return Preview(description=description, image_url=image)

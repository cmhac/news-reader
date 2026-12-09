"""RSS 0.9x, 1.0 (RDF) and 2.0, and Atom. Reads only headline, summary, link, image and time."""

from __future__ import annotations

from datetime import UTC, datetime

from lxml import etree

from .errors import FailureClass
from .items import build_raw_item
from .links import normalise_link
from .parsed import ParseResult
from .xmlsafe import NotAFeed, kids, local, parse_xml, text_of

_XML_BASE = "{http://www.w3.org/XML/1998/namespace}base"
_IMAGE_EXT = (".jpg", ".jpeg", ".png", ".gif", ".webp")


def _first(element: etree._Element, *names: str) -> str | None:
    for name in names:
        for child in kids(element, name):
            text = text_of(child)
            if text:
                return text
    return None


def _atom_link(entry: etree._Element) -> str | None:
    for link in kids(entry, "link"):
        rel = link.get("rel")
        href = link.get("href")
        if href and rel in (None, "", "alternate"):
            return href
    return None


def _rss_link(entry: etree._Element) -> str | None:
    original = _first(entry, "origLink")
    if original:
        return original
    link = _first(entry, "link")
    if link:
        return link
    for guid in kids(entry, "guid"):
        text = text_of(guid)
        if text.lower().startswith(("http://", "https://")) and guid.get("isPermaLink") != "false":
            return text
    return None


def _image(entry: etree._Element) -> str | None:
    for child in entry:
        name = local(child).lower()
        url = child.get("url")
        if not url:
            continue
        kind = (child.get("type") or "").lower()
        if name == "thumbnail":
            return url
        if name == "content" and (
            child.get("medium") == "image"
            or kind.startswith("image/")
            or (not kind and url.lower().split("?")[0].endswith(_IMAGE_EXT))
        ):
            return url
        if name == "enclosure" and kind.startswith("image/"):
            return url
    return None


def parse_feed_bytes(
    body: bytes, feed_url: str, content_type: str | None = None, now: datetime | None = None
) -> ParseResult:
    moment = now or datetime.now(UTC)
    parsed = parse_xml(body, content_type)
    root = parsed.root
    kind = local(root).lower()
    base = feed_url
    if kind == "rss":
        entries = [e for channel in kids(root, "channel") for e in kids(channel, "item")]
    elif kind == "rdf":
        entries = kids(root, "item")
    elif kind == "feed":
        entries = kids(root, "entry")
        declared = root.get(_XML_BASE)
        if declared:
            base = normalise_link(declared, feed_url) or feed_url
    else:
        raise NotAFeed(FailureClass.NOT_A_FEED, f"root element {kind or 'unknown'} is not a feed")
    skipped = 0
    if parsed.partial and parsed.truncated and entries:
        entries = entries[:-1]
        skipped += 1
    items = []
    seen: set[str] = set()
    for entry in entries:
        atom = kind == "feed"
        raw = build_raw_item(
            title=_first(entry, "title"),
            href=_atom_link(entry) if atom else _rss_link(entry),
            base=base,
            summary=_first(entry, "summary") if atom else _first(entry, "description"),
            published=(
                _first(entry, "published", "updated") if atom else _first(entry, "pubDate", "date")
            ),
            image=_image(entry),
            now=moment,
        )
        if raw is None:
            skipped += 1
        elif raw.root.external_id not in seen:
            seen.add(raw.root.external_id)
            items.append(raw)
    return ParseResult(items=items, skipped=skipped, partial=parsed.partial)

"""Parse RSS, Atom and Google News sitemaps into minimal entries.

Only link, title and publication time are read. Article bodies and summaries are never
looked at, so they cannot be kept. XML is parsed with defusedxml (no entity expansion).
"""

from __future__ import annotations

import gzip
import zlib
from dataclasses import dataclass, field
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from xml.etree.ElementTree import Element

from defusedxml import DefusedXmlException
from defusedxml import ElementTree as SafeET

ATOM = "{http://www.w3.org/2005/Atom}"
SITEMAP = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
NEWS = "{http://www.google.com/schemas/sitemap-news/0.9}"
DC = "{http://purl.org/dc/elements/1.1/}"


class FeedParseError(Exception):
    """The document is not a parseable feed."""


@dataclass(frozen=True)
class Entry:
    link: str
    title: str
    published: datetime
    has_time: bool


@dataclass
class ParseResult:
    kind: str
    total: int = 0
    entries: list[Entry] = field(default_factory=list)


def parse_time(value: str | None) -> tuple[datetime, bool] | None:
    """Return (UTC datetime, has_time_of_day) or None when unparseable."""
    if not value or not value.strip():
        return None
    text = value.strip()
    try:
        parsed = parsedate_to_datetime(text)
        has_time = True
    except (TypeError, ValueError):
        try:
            parsed = datetime.fromisoformat(text)
        except ValueError:
            return None
        has_time = "T" in text or " " in text
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC), has_time


def _text(el: Element | None) -> str:
    return (el.text or "").strip() if el is not None else ""


def _entry(link: str, title: str, when: str | None) -> Entry | None:
    parsed = parse_time(when)
    if not link or not title or parsed is None:
        return None
    return Entry(link=link, title=title, published=parsed[0], has_time=parsed[1])


def _rss(root: Element) -> ParseResult:
    result = ParseResult("rss")
    for item in root.iter("item"):
        result.total += 1
        when = _text(item.find("pubDate")) or _text(item.find(f"{DC}date"))
        e = _entry(_text(item.find("link")), _text(item.find("title")), when)
        if e:
            result.entries.append(e)
    return result


def _atom_link(entry: Element) -> str:
    links = entry.findall(f"{ATOM}link")
    chosen = next((x for x in links if x.get("rel", "alternate") == "alternate"), None)
    return (chosen.get("href") or "").strip() if chosen is not None else ""


def _atom(root: Element) -> ParseResult:
    result = ParseResult("atom")
    for entry in root.iter(f"{ATOM}entry"):
        result.total += 1
        when = _text(entry.find(f"{ATOM}published")) or _text(entry.find(f"{ATOM}updated"))
        e = _entry(_atom_link(entry), _text(entry.find(f"{ATOM}title")), when)
        if e:
            result.entries.append(e)
    return result


def _sitemap(root: Element) -> ParseResult:
    result = ParseResult("sitemap")
    for url in root.iter(f"{SITEMAP}url"):
        result.total += 1
        news = url.find(f"{NEWS}news")
        when = _text(news.find(f"{NEWS}publication_date")) if news is not None else ""
        when = when or _text(url.find(f"{SITEMAP}lastmod"))
        title = _text(news.find(f"{NEWS}title")) if news is not None else ""
        e = _entry(_text(url.find(f"{SITEMAP}loc")), title, when)
        if e:
            result.entries.append(e)
    return result


def gunzip(content: bytes, max_bytes: int) -> bytes:
    """Decompress gzip content (sitemaps are often .xml.gz), within a size limit."""
    if content[:2] != b"\x1f\x8b":
        return content
    try:
        out = zlib.decompressobj(wbits=31).decompress(content, max_bytes + 1)
    except (zlib.error, gzip.BadGzipFile) as exc:
        raise FeedParseError(f"bad gzip data: {exc}") from exc
    if len(out) > max_bytes:
        raise FeedParseError("decompressed document is over the size limit")
    return out


def parse_feed(content: bytes, max_bytes: int = 5 * 1024 * 1024) -> ParseResult:
    """Detect the kind from the root element and return valid entries plus the total."""
    try:
        root = SafeET.fromstring(gunzip(content, max_bytes))
    except DefusedXmlException as exc:
        raise FeedParseError(f"unsafe XML refused: {exc}") from exc
    except SafeET.ParseError as exc:
        raise FeedParseError(f"not valid XML: {exc}") from exc
    if root.tag == "rss":
        return _rss(root)
    if root.tag == f"{ATOM}feed":
        return _atom(root)
    if root.tag == f"{SITEMAP}urlset":
        return _sitemap(root)
    raise FeedParseError(f"not an RSS, Atom or news sitemap document (root <{root.tag}>)")

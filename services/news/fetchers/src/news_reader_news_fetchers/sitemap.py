"""Google News sitemaps: link, headline, publication date and image from each url entry."""

from __future__ import annotations

from datetime import UTC, datetime

from .errors import FailureClass
from .items import build_raw_item
from .parsed import ParseResult
from .xmlsafe import NotAFeed, kids, local, parse_xml, text_of


def _text(element, *path: str) -> str | None:  # type: ignore[no-untyped-def]
    nodes = [element]
    for name in path:
        nodes = [c for n in nodes for c in kids(n, name)]
    for node in nodes:
        text = text_of(node)
        if text:
            return text
    return None


def parse_sitemap_bytes(
    body: bytes, feed_url: str, content_type: str | None = None, now: datetime | None = None
) -> ParseResult:
    moment = now or datetime.now(UTC)
    parsed = parse_xml(body, content_type)
    kind = local(parsed.root).lower()
    if kind == "sitemapindex":
        raise NotAFeed(
            FailureClass.NOT_A_FEED, "sitemap index is not supported, not a news sitemap"
        )
    if kind != "urlset":
        raise NotAFeed(
            FailureClass.NOT_A_FEED, f"root element {kind or 'unknown'} is not a sitemap"
        )
    entries = kids(parsed.root, "url")
    skipped = 0
    if parsed.partial and parsed.truncated and entries:
        entries = entries[:-1]
        skipped += 1
    items = []
    seen: set[str] = set()
    for entry in entries:
        raw = build_raw_item(
            title=_text(entry, "news", "title"),
            href=_text(entry, "loc"),
            base=feed_url,
            summary=None,
            published=_text(entry, "news", "publication_date") or _text(entry, "lastmod"),
            image=_text(entry, "image", "loc"),
            now=moment,
        )
        if raw is None:
            skipped += 1
        elif raw.root.external_id not in seen:
            seen.add(raw.root.external_id)
            items.append(raw)
    return ParseResult(items=items, skipped=skipped, partial=parsed.partial)

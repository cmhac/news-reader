"""Catalogue operations used by the CLI. Every one takes a Catalogue, so tests use the fake."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlparse

import httpx
from news_reader_contracts.generated.feed_kind_schema import FeedKind
from news_reader_contracts.generated.feed_schema import Feed
from news_reader_contracts.generated.source_schema import Source
from pydantic import ValidationError

from .catalogue import Catalogue, CatalogueError
from .seed import DEFAULT_INTERVAL, PLACEHOLDER_ID, SUPPORTED_KINDS
from .validate import validate_feed


class OpsError(Exception):
    """A command could not be carried out; the message says why and what to do."""


@dataclass
class OpResult:
    messages: list[str] = field(default_factory=list)


def _kind(value: str) -> FeedKind:
    if value not in SUPPORTED_KINDS:
        raise OpsError(f"feed kind {value!r} is not supported (use sitemap, rss or atom)")
    return FeedKind(value)


def parse_feed_arg(arg: str) -> tuple[str, str]:
    kind, sep, url = arg.partition("=")
    if not sep or not url:
        raise OpsError(f"feed {arg!r} must look like KIND=URL, for example sitemap=https://...")
    _kind(kind)
    return kind, url


def _check_feed(client: httpx.Client | None, kind: str, url: str, result: OpResult) -> None:
    if client is None:
        return
    report = validate_feed(client, url, kind)
    if not report.ok:
        raise OpsError(f"feed {url} did not validate: {report.error}")
    result.messages += [f"warning: {url}: {p}" for p in report.problems]


def _domain_warning(homepage: str, domain: str) -> str | None:
    host = urlparse(homepage).hostname or ""
    if host == domain or host.endswith(f".{domain}"):
        return None
    return f"warning: homepage host {host or homepage} is not {domain} or under it"


def _require(cat: Catalogue, slug: str) -> Source:
    source = cat.get_source(slug)
    if source is None:
        raise OpsError(f"no source with slug {slug!r}; run `source-admin list`")
    return source


def _build_feed(source_id: str, kind: str, url: str, interval: int = DEFAULT_INTERVAL) -> Feed:
    try:
        return Feed(
            source_id=source_id,
            kind=_kind(kind),
            url=url,
            active=True,
            poll_interval_seconds=interval,
        )
    except ValidationError as exc:
        raise OpsError(f"feed {url}: {exc.errors()[0]['msg']}") from exc


def add_source(
    cat: Catalogue,
    client: httpx.Client | None,
    *,
    slug: str,
    name: str,
    homepage: str,
    domain: str,
    paywalled: bool,
    feeds: list[tuple[str, str]],
    interval: int = DEFAULT_INTERVAL,
) -> OpResult:
    """Validate every feed, then create the source and its feeds, all or none."""
    result = OpResult()
    if not feeds:
        raise OpsError("add at least one feed with --feed KIND=URL")
    if cat.get_source(slug):
        raise OpsError(f"source {slug!r} already exists; use `feed add` to add feeds to it")
    urls = [u for _, u in feeds]
    if len(set(urls)) != len(urls):
        raise OpsError("the same feed URL was given twice")
    try:
        source = Source(
            slug=slug,
            name=name,
            homepage_url=homepage,
            domain=domain,
            paywalled=paywalled,
            active=True,
        )
    except ValidationError as exc:
        e = exc.errors()[0]
        raise OpsError(f"source {e['loc'][0]}: {e['msg']}") from exc
    drafts = [_build_feed(PLACEHOLDER_ID, kind, url, interval) for kind, url in feeds]
    warning = _domain_warning(homepage, domain)
    if warning:
        result.messages.append(warning)
    for kind, url in feeds:
        _check_feed(client, kind, url, result)
    kinds = [k for k, _ in feeds]
    if "sitemap" not in kinds:
        result.messages.append("note: no sitemap feed; a sitemap is preferred when one exists")
    elif kinds[0] != "sitemap":
        result.messages.append("note: list the sitemap first; it is the preferred feed")
    stored = cat.upsert_source(source)
    try:
        for d in drafts:
            cat.upsert_feed(d.model_copy(update={"source_id": stored.id}))
    except CatalogueError:
        cat.delete_source(stored.id or "")
        raise
    result.messages.append(f"added source {slug} with {len(drafts)} feed(s)")
    return result


def feed_health(f: Feed) -> dict[str, Any]:
    return {
        "kind": f.kind.value,
        "url": f.url,
        "active": True if f.active is None else f.active,
        "poll_interval_seconds": f.poll_interval_seconds,
        "last_success_at": f.last_success_at,
        "last_item_at": f.last_item_at,
        "consecutive_failures": f.consecutive_failures or 0,
        "next_poll_at": f.next_poll_at,
    }


def list_sources(
    cat: Catalogue, *, failing: bool = False, inactive: bool = False
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for s in cat.list_sources():
        active = True if s.active is None else s.active
        feeds = [feed_health(f) for f in cat.list_feeds(s.id or "")]
        if failing:
            bad = [f for f in feeds if f["consecutive_failures"] > 0]
            if bad:
                rows += [{"slug": s.slug, "name": s.name, **f} for f in bad]
            continue
        if inactive and active:
            continue
        rows.append(
            {
                "slug": s.slug,
                "name": s.name,
                "domain": s.domain,
                "paywalled": s.paywalled,
                "active": active,
                "feeds": len(feeds),
            }
        )
    if failing:
        rows.sort(key=lambda r: (-r["consecutive_failures"], r["slug"], r["url"]))
    return rows


def inspect_source(cat: Catalogue, slug: str) -> dict[str, Any]:
    s = _require(cat, slug)
    return {
        "slug": s.slug,
        "name": s.name,
        "homepage_url": s.homepage_url,
        "domain": s.domain,
        "paywalled": s.paywalled,
        "active": True if s.active is None else s.active,
        "feeds": [feed_health(f) for f in cat.list_feeds(s.id or "")],
    }


def edit_source(
    cat: Catalogue,
    slug: str,
    *,
    name: str | None = None,
    homepage: str | None = None,
    domain: str | None = None,
    paywalled: bool | None = None,
) -> OpResult:
    s = _require(cat, slug)
    result = OpResult()
    changes = {"name": name, "homepage_url": homepage, "domain": domain, "paywalled": paywalled}
    update = {k: v for k, v in changes.items() if v is not None}
    if not update:
        raise OpsError("nothing to change; pass --name, --homepage, --domain or --paywalled")
    try:
        edited = Source.model_validate({**s.model_dump(exclude_none=True), **update})
    except ValidationError as exc:
        e = exc.errors()[0]
        raise OpsError(f"source {e['loc'][0]}: {e['msg']}") from exc
    if domain and domain != s.domain:
        result.messages.append(f"warning: domain changed from {s.domain} to {domain}")
    warning = _domain_warning(edited.homepage_url, edited.domain)
    if warning:
        result.messages.append(warning)
    cat.upsert_source(edited)
    result.messages.append(f"updated source {slug}")
    return result


def set_active(cat: Catalogue, slug: str, active: bool, feed_url: str | None = None) -> OpResult:
    """Pause or resume a source (and all its feeds) or one feed. No data is deleted."""
    s = _require(cat, slug)
    feeds = cat.list_feeds(s.id or "")
    verb = "resumed" if active else "paused"
    if feed_url:
        target = next((f for f in feeds if f.url == feed_url), None)
        if target is None:
            raise OpsError(f"source {slug!r} has no feed {feed_url}")
        cat.upsert_feed(target.model_copy(update={"active": active}))
        return OpResult([f"{verb} feed {feed_url}"])
    cat.upsert_source(s.model_copy(update={"active": active}))
    for f in feeds:
        cat.upsert_feed(f.model_copy(update={"active": active}))
    return OpResult([f"{verb} source {slug} and its {len(feeds)} feed(s)"])


def feed_add(
    cat: Catalogue,
    client: httpx.Client | None,
    slug: str,
    kind: str,
    url: str,
    interval: int = DEFAULT_INTERVAL,
) -> OpResult:
    s = _require(cat, slug)
    if any(f.url == url for f in cat.list_feeds(s.id or "")):
        raise OpsError(f"source {slug!r} already has feed {url}")
    draft = _build_feed(s.id or "", kind, url, interval)
    result = OpResult()
    _check_feed(client, kind, url, result)
    cat.upsert_feed(draft)
    result.messages.append(f"added feed {url} to {slug}")
    return result


def feed_replace(
    cat: Catalogue,
    client: httpx.Client | None,
    slug: str,
    old_url: str,
    kind: str,
    new_url: str,
    interval: int | None = None,
) -> OpResult:
    s = _require(cat, slug)
    old = next((f for f in cat.list_feeds(s.id or "") if f.url == old_url), None)
    if old is None:
        raise OpsError(f"source {slug!r} has no feed {old_url}")
    keep = old.poll_interval_seconds or DEFAULT_INTERVAL
    draft = _build_feed(s.id or "", kind, new_url, interval or keep)
    result = OpResult()
    _check_feed(client, kind, new_url, result)
    cat.delete_feed(old.id or "")
    cat.upsert_feed(draft)
    result.messages.append(
        f"replaced {old_url} with {new_url}; poll state of the old feed is dropped"
    )
    return result


def feed_remove(cat: Catalogue, slug: str, url: str) -> OpResult:
    s = _require(cat, slug)
    target = next((f for f in cat.list_feeds(s.id or "") if f.url == url), None)
    if target is None:
        raise OpsError(f"source {slug!r} has no feed {url}")
    cat.delete_feed(target.id or "")
    return OpResult([f"removed feed {url} from {slug}"])


def remove_source(cat: Catalogue, slug: str, confirm_slug: str | None) -> OpResult:
    s = _require(cat, slug)
    feeds = len(cat.list_feeds(s.id or ""))
    items = cat.count_items(s.id or "")
    if confirm_slug != slug:
        raise OpsError(
            f"removing {slug!r} deletes its {feeds} feed(s) and {items} stored item(s) for good. "
            f"Pause it instead to keep them, or repeat with --confirm-slug {slug}"
        )
    cat.delete_source(s.id or "")
    return OpResult([f"removed source {slug}: {feeds} feed(s) and {items} item(s) deleted"])

"""The articles people link to in one trend (spec 141, research R3). The people who posted are told
apart in memory while one trend is read, and never stored, logged or returned."""

from __future__ import annotations

from collections import Counter
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any

from .dated import story_date
from .headline import clean_headline, headline_key
from .links import canonical, host_of, is_shortener, looks_short, site_of, storable
from .posts import IMAGE_HOST, MAX_DESCRIPTION, MAX_TITLE, card_of, cut, post_time
from .rules import Rules
from .store import Outlet
from .titles import unusable_title, without_link_line

__all__ = ["Article", "TrendLinks", "UnknownSite", "read_links", "short_addresses"]

OLDEST = timedelta(days=3)
SITE_TITLES = 10
_RECORD = "app.bsky.embed.record#view"
_RECORD_WITH_MEDIA = "app.bsky.embed.recordWithMedia#view"
_HIDDEN_WHEN_SIGNED_OUT = "!no-unauthenticated"


@dataclass(frozen=True)
class Article:
    source_id: str
    url: str
    title: str | None
    description: str | None
    image_url: str | None
    shared_at: datetime
    trusted: bool

    def row(self) -> dict[str, Any]:
        return {
            "source_id": self.source_id,
            "url": self.url,
            "title": self.title,
            "description": self.description,
            "image_url": self.image_url,
            "shared_at": self.shared_at.astimezone(UTC).isoformat(),
            "trusted": self.trusted,
        }


@dataclass
class UnknownSite:
    """A site no outlet has. `links` counts its different addresses in the trend."""

    host: str
    links: int = 0
    titles: list[str] = field(default_factory=list)


@dataclass
class TrendLinks:
    articles: list[Article] = field(default_factory=list)
    sites: dict[str, UnknownSite] = field(default_factory=dict)


@dataclass(frozen=True)
class _Share:
    person: str
    at: datetime
    link: str
    title: str
    description: str
    image: str | None
    shown: bool  # false when the person asked Bluesky to hide them from signed-out visitors


def _text(value: object, limit: int) -> str:
    whole = value.replace("\x00", " ") if isinstance(value, str) else ""
    return cut(" ".join(whole.encode("utf-8", "ignore").decode().split()), limit)


def _author(post: dict[str, Any]) -> tuple[str, bool] | None:
    author = post.get("author")
    did = author.get("did") if isinstance(author, dict) else None
    if not isinstance(author, dict) or not isinstance(did, str) or not did:
        return None
    labels = author.get("labels")
    hidden = any(
        isinstance(label, dict)
        and label.get("val") == _HIDDEN_WHEN_SIGNED_OUT
        and not label.get("neg")
        for label in (labels if isinstance(labels, list) else [])
    )
    return did, not hidden


def _quoted(embed: Any) -> dict[str, Any] | None:
    """The post that a post quotes."""
    if isinstance(embed, dict) and embed.get("$type") == _RECORD_WITH_MEDIA:
        embed = embed.get("record")
    elif not isinstance(embed, dict) or embed.get("$type") != _RECORD:
        return None
    record = embed.get("record") if isinstance(embed, dict) else None
    return record if isinstance(record, dict) else None


def _shares(entry: dict[str, Any], now: datetime) -> Iterable[_Share]:
    """Who shares which link in one entry: the post's author, and for a quoted link the author of
    the quoted post too."""
    post = entry.get("post")
    who = _author(post) if isinstance(post, dict) else None
    if not isinstance(post, dict) or who is None:
        return
    person, shown = who
    at = post_time(post, now)
    card = card_of(post.get("embed"))
    if card is not None:
        yield from _share(person, at, card, shown)
    quoted = _quoted(post.get("embed"))
    if quoted is None:
        return
    embeds = quoted.get("embeds")
    card = card_of(embeds[0]) if isinstance(embeds, list) and embeds else None
    writer = _author(quoted)
    if card is None or writer is None:
        return
    first = post_time({**quoted, "record": quoted.get("value")}, now)
    # The preview was written by the quoted person's app, so their wish decides if it is used.
    yield from _share(writer[0], first, card, writer[1])
    yield from _share(person, at, card, writer[1] and shown)


def _share(person: str, at: datetime, card: dict[str, Any], shown: bool) -> Iterable[_Share]:
    link = card.get("uri")
    if not isinstance(link, str) or not storable(link.strip()) or not link.strip().isprintable():
        return
    title, thumb = card.get("title"), card.get("thumb")
    yield _Share(
        person,
        at,
        link.strip(),
        _text(without_link_line(title) if isinstance(title, str) else None, MAX_TITLE),
        _text(card.get("description"), MAX_DESCRIPTION),
        thumb if isinstance(thumb, str) and host_of(thumb) == IMAGE_HOST else None,
        shown,
    )


def short_addresses(entries: Iterable[dict[str, Any]], services: Collection[str]) -> set[str]:
    """The short links in these posts, to look up where they are known to lead."""
    now = datetime.now(UTC)
    return {s.link for e in entries for s in _shares(e, now) if is_shortener(s.link, services)}


def read_links(
    entries: Iterable[dict[str, Any]],
    *,
    rules: Rules,
    outlets: Mapping[str, Outlet],
    accounts: Mapping[str, str],
    services: Collection[str],
    resolved: Mapping[str, str],
    platforms: Collection[str],
    now: datetime,
) -> TrendLinks:
    """The articles from active outlets, each once, and the sites that no outlet has. `accounts`
    says which outlet each listed Bluesky account belongs to."""
    held: dict[tuple[str, str], list[_Share]] = {}
    unknown: dict[str, dict[str, str]] = {}
    for share in (s for e in entries for s in _shares(e, now)):
        address = resolved.get(share.link, share.link)
        url = canonical(address)
        if url is None or not storable(url) or url.endswith("/"):
            continue  # a site's front page is not an article
        if is_shortener(address, services):
            continue
        day = story_date(url)
        if day is not None and day < (now - OLDEST).astimezone(UTC).date():
            continue
        owner = rules.owner(address)
        if owner is not None and owner in outlets and outlets[owner].active:
            held.setdefault((owner, url), []).append(share)
        elif not rules.covered(address) and not looks_short(address) and share.title:
            host = site_of(url)
            if host and not any(host == p or host.endswith("." + p) for p in platforms):
                unknown.setdefault(host, {}).setdefault(url, share.title)
    links = TrendLinks()
    for (source_id, url), shares in held.items():
        links.articles.append(_article(source_id, url, shares, outlets[source_id].name, accounts))
    for host, titles in unknown.items():
        links.sites[host] = UnknownSite(host, len(titles), list(titles.values())[:SITE_TITLES])
    return links


def _article(
    source_id: str, url: str, shares: list[_Share], outlet: str, accounts: Mapping[str, str]
) -> Article:
    """One article from everyone who shared it. The outlet's own preview wins, then the headline
    most people have, then the earliest."""
    shares.sort(key=lambda s: s.at)
    usable: list[tuple[_Share, str]] = []
    for share in shares:
        headline = clean_headline(share.title, outlet)
        if share.shown and headline and not unusable_title(headline):
            usable.append((share, headline))
    own = [pair for pair in usable if accounts.get(pair[0].person) == source_id]
    people = Counter(key for _, key in {(s.person, headline_key(t)) for s, t in usable})
    best = own or sorted(usable, key=lambda pair: -people[headline_key(pair[1])])
    title = best[0][1] if best else None
    agreed = [s for s, t in best if title and headline_key(t) == headline_key(title)]
    description = next(
        (s.description for s in agreed if s.description and s.description != title), None
    )
    return Article(
        source_id=source_id,
        url=url,
        title=title,
        description=description,
        image_url=next((s.image for s in agreed if s.image), None),
        shared_at=shares[0].at,
        trusted=title is not None and (bool(own) or len({s.person for s in shares}) >= 2),
    )

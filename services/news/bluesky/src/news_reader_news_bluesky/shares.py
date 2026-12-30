"""Stories that people share on Bluesky (spec 124, contracts/shared-reading.md). Reads every new
public post, keeps only links to active outlets, and counts the people who shared
each story. What is stored about a person is a keyed hash; no name, account or post is stored,
printed or put in an error."""

from __future__ import annotations

import hashlib
import hmac
import re
from collections.abc import Callable, Collection, Iterable, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any, Protocol

from news_reader_worker_core import StorageError

from .dated import story_date
from .headline import clean_headline, headline_key
from .links import canonical, service_of, storable
from .posts import MAX_DESCRIPTION, MAX_TITLE, cut, when
from .rules import Rules
from .services import OutletLink
from .store import NewsStore, Outlet
from .stream import StreamPost, StreamRead
from .titles import unusable_title, without_link_line

__all__ = ["Posts", "ShareReader", "SharesReport", "picture_address", "scrambled"]

READ_SECONDS = 120.0
PASS_SECONDS = 540.0  # the stage never runs past this point of the whole pass
REPEAT = timedelta(seconds=5)
LONGEST_LOOK_BACK = timedelta(hours=24)
GAP_AFTER = timedelta(minutes=5)
OLD_POST = timedelta(hours=24)
NEW_LINKS = 50  # short links followed in one pass
STORE_CHUNK = 50

_CID = re.compile(r"[a-z0-9]{10,100}")
_DID = re.compile(r"did:[a-z0-9]+:[A-Za-z0-9._:-]{1,200}")
_EXTERNAL = "app.bsky.embed.external"
_WITH_MEDIA = "app.bsky.embed.recordWithMedia"


class Posts(Protocol):
    async def read(
        self,
        since: datetime,
        until: datetime,
        seconds: float,
        on_post: Callable[[StreamPost], None],
    ) -> StreamRead: ...


class Follower(Protocol):
    async def resolve(self, url: str, learned: Collection[str] = ()) -> str | None: ...


@dataclass
class SharesReport:
    """What the stage did, as counts only."""

    started_at: datetime
    ok: bool = False
    posts_read: int = 0
    links_matched: int = 0
    stories_added: int = 0
    read_through: datetime | None = None
    gap: tuple[datetime, datetime] | None = None
    seconds: float = 0
    error: str | None = None

    def row(self, run_id: str | None, finished_at: datetime) -> dict[str, Any]:
        def iso(moment: datetime | None) -> str | None:
            return moment.astimezone(UTC).isoformat() if moment else None

        return {
            "worker_run_id": run_id,
            "started_at": iso(self.started_at),
            "finished_at": iso(finished_at),
            "ok": self.ok,
            "posts_read": self.posts_read,
            "links_matched": self.links_matched,
            "stories_added": self.stories_added,
            "read_through": iso(self.read_through),
            "gap_from": iso(self.gap[0]) if self.gap else None,
            "gap_to": iso(self.gap[1]) if self.gap else None,
            "error_message": self.error,
        }

    def line(self) -> str:
        text = (
            f"shared links: posts read {self.posts_read}, links matched {self.links_matched}, "
            f"stories added {self.stories_added}, seconds {round(self.seconds)}"
        )
        if self.gap:
            text += f", not read for {round((self.gap[1] - self.gap[0]).total_seconds() / 60)} min"
        return text if self.ok else f"{text}; failed: {self.error}"


@dataclass(frozen=True)
class _Share:
    did: str
    at: datetime
    link: str
    title: str
    description: str
    cid: str | None


@dataclass
class _Found:
    """What people shared, ready to store, and in memory only, whose preview had which picture."""

    rows: list[dict[str, Any]] = field(default_factory=list)
    pictures: dict[tuple[str, str, str], str] = field(default_factory=dict)


def scrambled(key: str, did: str) -> str:
    """The same account always gives the same mark, which can't be matched without the key."""
    return hmac.new(key.encode(), did.encode(), hashlib.sha256).hexdigest()


def picture_address(did: str, cid: str) -> str:
    """Bluesky's own copy of a preview picture. The address needs the account that posted it."""
    return f"https://cdn.bsky.app/img/feed_thumbnail/plain/{did}/{cid}"


def _text(value: object, limit: int) -> str:
    """One line the database accepts: no zero bytes and no broken characters."""
    if not isinstance(value, str):
        return ""
    whole = value.replace("\x00", " ").encode("utf-8", "ignore").decode()
    return cut(" ".join(whole.split()), limit)


def _title(value: object) -> str:
    return _text(without_link_line(value) if isinstance(value, str) else None, MAX_TITLE)


def _accepted(link: str) -> bool:
    return storable(link) and link.isprintable()


def _card(record: dict[str, Any]) -> dict[str, Any] | None:
    """The link preview of a post as its author's app wrote it."""
    embed = record.get("embed")
    if isinstance(embed, dict) and embed.get("$type") == _WITH_MEDIA:
        embed = embed.get("media")
    if not isinstance(embed, dict) or embed.get("$type") != _EXTERNAL:
        return None
    card = embed.get("external")
    return card if isinstance(card, dict) else None


def _picture(card: dict[str, Any]) -> str | None:
    thumb = card.get("thumb")
    ref = thumb.get("ref") if isinstance(thumb, dict) else None
    cid = ref.get("$link") if isinstance(ref, dict) else None
    return cid if isinstance(cid, str) and _CID.fullmatch(cid) else None


class ShareReader:
    def __init__(
        self,
        store: NewsStore,
        posts: Posts,
        follower: Follower,
        key: str,
        rules: Rules,
        outlets: Iterable[Outlet],
        kinds: dict[str, str],
        links: Iterable[OutletLink],
        now: Callable[[], datetime],
        left: Callable[[], float],
    ) -> None:
        self.store = store
        self.posts = posts
        self.follower = follower
        self.key = key
        self.rules = rules
        self.outlets = {o.id: o for o in outlets if o.active}
        self.now = now
        self.left = left
        self.services = self._services(kinds, links)
        self.listed: set[str] = set()

    @property
    def needed(self) -> bool:
        return bool(self.outlets)

    def _services(self, kinds: dict[str, str], links: Iterable[OutletLink]) -> set[str]:
        """The short-link services that may be asked: one outlet's own, unless that outlet is
        paused."""
        users: dict[str, set[str]] = {}
        for row in links:
            if row.state == "confirmed":
                users.setdefault(row.host, set()).add(row.source_id)
        return {
            host
            for host, kind in kinds.items()
            if kind == "own" and (host not in users or users[host] & set(self.outlets))
        }

    async def run(self, report: SharesReport) -> None:
        """Read, count, add. The position is the caller's to save, after everything else."""
        until = report.started_at
        last = await self.store.shared_read_through()
        since = last - REPEAT if last else until - LONGEST_LOOK_BACK
        oldest = until - LONGEST_LOOK_BACK
        if since < oldest:
            report.gap = (since, oldest)
            since = oldest
        self.listed = await self.store.listed_accounts()
        shares: list[_Share] = []

        def on_post(post: StreamPost) -> None:
            share = self._share(post)
            if share:
                shares.append(share)

        read = await self.posts.read(since, until, min(READ_SECONDS, self.left()), on_post)
        report.posts_read = read.posts_read
        if read.first_at and read.first_at - since > GAP_AFTER:
            report.gap = (report.gap[0] if report.gap else since, read.first_at)
        found = self._found(shares, await self._destinations(shares))
        report.links_matched = len(found.rows)
        for start in range(0, len(found.rows), STORE_CHUNK):
            await self._record(found.rows[start : start + STORE_CHUNK])
        report.stories_added = await self._add(found)
        report.read_through = read.read_through
        report.ok, report.error = read.error is None, read.error

    async def _record(self, rows: list[dict[str, Any]]) -> None:
        """Store a chunk. One row the database refuses must not stop the rest, or this pass and
        every later one would fail on it."""
        try:
            await self.store.record_shares(rows)
        except StorageError:
            refused = 0
            for row in rows:
                try:
                    await self.store.record_shares([row])
                except StorageError:
                    refused += 1
            if refused == len(rows):
                raise

    def _share(self, post: StreamPost) -> _Share | None:
        """A new post by someone else whose link preview may be an outlet's story."""
        record = post.record
        card = _card(record)
        if card is None or record.get("reply") is not None or post.did in self.listed:
            return None
        written = when(record.get("createdAt"))
        if written is not None and written < post.at - OLD_POST:
            return None  # an old post brought over from elsewhere
        link, title = card.get("uri"), _title(card.get("title"))
        if not isinstance(link, str) or not _accepted(link) or not title:
            return None
        if unusable_title(title):
            return None  # an address or a bot-check page's title is no headline (spec 140)
        if not _DID.fullmatch(post.did):
            return None
        if self.rules.owner(link) not in self.outlets and service_of(link) not in self.services:
            return None
        description = _text(card.get("description"), MAX_DESCRIPTION)
        return _Share(post.did, post.at, link, title, description, _picture(card))

    async def _destinations(self, shares: Sequence[_Share]) -> dict[str, str]:
        """Where the short links among the shares lead, from saved answers or the service."""
        short = [s.link for s in shares if self.rules.owner(s.link) not in self.outlets]
        wanted = list(dict.fromkeys(short))
        if not wanted:
            return {}
        known = await self.store.short_links(wanted)
        asked = 0
        for link in wanted:
            if link in known:
                continue
            if asked >= NEW_LINKS or self.left() <= 0:
                break
            asked += 1
            target = await self.follower.resolve(link, self.services)
            if target is not None and _accepted(target):
                known[link] = target
                await self.store.save_short_link(link, target)
        return known

    def _found(self, shares: Sequence[_Share], known: dict[str, str]) -> _Found:
        found = _Found()
        for share in shares:
            address = known.get(share.link, share.link)
            outlet = self.outlets.get(self.rules.owner(address) or "")
            url = canonical(address)
            day = story_date(address)
            if outlet is None or url is None or day is None:
                continue
            title = clean_headline(share.title, outlet.name)
            if not title:
                continue
            if share.cid:
                found.pictures.setdefault((outlet.id, url, share.cid), share.did)
            found.rows.append(
                {
                    "source_id": outlet.id,
                    "url": url,
                    "story_date": day.isoformat(),
                    "sharer": scrambled(self.key, share.did),
                    "shared_at": share.at.astimezone(UTC).isoformat(),
                    "title": title,
                    "title_key": headline_key(title)[:MAX_TITLE],
                    "description": share.description or None,
                    "cid": share.cid,
                }
            )
        return found

    async def _add(self, found: _Found) -> int:
        rows = []
        for story in await self.store.ready_stories():
            cids = [c for c in story.cids if (story.source_id, story.url, c) in found.pictures]
            image = None
            if cids:
                did = found.pictures[(story.source_id, story.url, cids[0])]
                image = picture_address(did, cids[0])
            rows.append({"story_id": story.id, "image_url": image})
        return await self.store.add_shared_stories(rows) if rows else 0


def failure(error: Exception) -> str:
    """What to record: the database's own words, else only the kind of error, since other
    messages may quote an address."""
    return str(error)[:2000] if isinstance(error, StorageError) else type(error).__name__

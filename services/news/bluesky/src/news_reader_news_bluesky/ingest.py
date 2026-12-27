"""One ingest pass: read each account's new posts, store one item per story, refresh counts
(research R6, R8, R10). Contacts only Bluesky's public API, known short-link services, the
database, at most ten unknown addresses that an outlet's own account linked to (spec 123), and
Bluesky's public post stream when an outlet uses shared links (spec 124)."""

from __future__ import annotations

import asyncio
import random
import time
from collections import Counter
from collections.abc import Awaitable, Callable, Collection, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any, Protocol, TypeVar

from news_reader_worker_core import (
    DbErrorHandler,
    DbRunLogger,
    RunStatus,
    RunSummary,
    Service,
    StorageError,
    WorkerSettings,
    next_poll_at,
    redact,
)

from .api import BlueskyError, RateLimited
from .links import (
    GENERAL_HOSTS,
    SHORTENER_HOSTS,
    canonical,
    host_of,
    is_shortener,
    looks_short,
    service_of,
    site_of,
    storable,
)
from .posts import Candidate, Skip, entry_time, parse_entry, parse_post
from .report import AccountReport, IngestReport
from .rules import Rules
from .services import Services
from .shares import PASS_SECONDS, Posts, ShareReader, SharesReport, failure
from .shortlinks import Answer
from .store import UNSEEN, Account, DryRunStore, NewsStore, Outlet, Pending
from .suggest import LinkCounts, general_sites, place_of

__all__ = ["HandleMismatch", "Options", "RepeatedFailure", "SelectionError", "run_ingest", "select"]

T = TypeVar("T")

OVERLAP = timedelta(minutes=30)
PENDING_LIFE = timedelta(hours=24)
HANDLE_CHECK_EVERY = timedelta(hours=24)
COUNTS_EVERY = timedelta(minutes=60)
READ_INTERVAL_SECONDS = 600
REPORT_AT_FAILURES = 6
REFRESH_LIMIT = 1000
REFRESH_CHUNK = 25
STORE_CHUNK = 50
WEEK = timedelta(days=7)
UNKNOWN_LIMIT = 10  # unknown addresses asked in one pass (spec 123 FR-008)
MONTH = timedelta(days=30)
FIRST_COUNT_POSTS = 300  # an account's posts counted once for suggestions (spec 124 R5)
FIRST_COUNTS = 5  # accounts counted that way in one pass
RECOVERY_LINKS = 60  # short links followed in one read of the past week (spec 123 R5)


class SelectionError(Exception):
    """`--sources` names something that cannot be read; the message lists the slugs."""


class HandleMismatch(Exception):
    """A listed handle now points at a different account than the one stored."""


class RepeatedFailure(Exception):
    """An account has failed six passes in a row."""


@dataclass(frozen=True)
class Options:
    sources: tuple[str, ...] = ()
    force: bool = False
    dry_run: bool = False
    budget: float = 420
    backfill_hours: int = 24
    refresh_hours: int = 48


class Bluesky(Protocol):
    async def author_feed(
        self, did: str, since: datetime, most: int | None = None
    ) -> list[dict[str, Any]]: ...
    async def get_posts(self, uris: Sequence[str]) -> dict[str, dict[str, Any]]: ...
    async def resolve_handle(self, handle: str) -> str | None: ...


class LinkResolver(Protocol):
    async def resolve(self, url: str, learned: Collection[str] = ()) -> str | None: ...
    async def ask(self, url: str, learned: Collection[str] = ()) -> Answer: ...


class _Learned(Exception):
    """A service was confirmed for the outlet, so its past week is read again at once."""


class _Later(Exception):
    """This link is left for the next pass: a limit was reached."""


@dataclass
class _Batch:
    """What one reading of an account's posts found, before anything about them is stored."""

    rows: list[dict[str, Any]] = field(default_factory=list)
    recovered: list[str] = field(default_factory=list)  # stories that may have a skip record
    skips: list[dict[str, Any]] = field(default_factory=list)
    waiting: list[tuple[str, str]] = field(default_factory=list)
    seen: int = 0
    skipped: Counter[str] = field(default_factory=Counter)
    hosts: Counter[str] = field(default_factory=Counter)
    links: LinkCounts = field(default_factory=LinkCounts)
    newest: datetime | None = None
    followed: int = 0
    unfinished: bool = False


def select(
    accounts: Sequence[Account], options: Options, now: datetime
) -> tuple[list[Account], int]:
    """The accounts this pass reads, and how many are left out because they are backing off."""
    chosen = list(accounts)
    if options.sources:
        known = {account.source_slug for account in accounts}
        missing = sorted(set(options.sources) - known)
        if missing:
            raise SelectionError("no readable account for: " + ", ".join(missing))
        chosen = [account for account in accounts if account.source_slug in options.sources]
    if options.force:
        return chosen, 0
    due = [a for a in chosen if a.next_read_at is None or a.next_read_at <= now]
    return due, len(chosen) - len(due)


class _Pass:
    def __init__(
        self,
        settings: WorkerSettings,
        options: Options,
        store: NewsStore,
        bluesky: Bluesky,
        resolver: LinkResolver,
        now: Callable[[], datetime],
        monotonic: Callable[[], float],
        sleep: Callable[[float], Awaitable[None]],
        rng: random.Random | None,
    ) -> None:
        self.options = options
        self.store = store
        self.bluesky = bluesky
        self.resolver = resolver
        self.now = now
        self.monotonic = monotonic
        self.sleep = sleep
        self.rng = rng
        self.started = monotonic()
        self.handler = DbErrorHandler(store, settings, now=now)
        self.report = IngestReport(dry_run=options.dry_run)
        self.links: dict[str, str | None] = {}
        self.services = Services()
        self.outlets: dict[str, Outlet] = {}
        self.rules = Rules([])
        self.kinds: dict[str, str] = {}
        self.general: frozenset[str] = frozenset()
        self.first_counts = 0
        self.week_read: set[str] = set()  # accounts whose past week was read in this pass
        self.asked = 0
        self.run_id: str | None = None

    def left(self) -> float:
        return self.options.budget - (self.monotonic() - self.started)

    async def _patient(self, call: Callable[[], Awaitable[T]]) -> T:
        """Make a Bluesky call; when asked to slow down for less time than is left, wait once."""
        try:
            return await call()
        except RateLimited as limit:
            if limit.retry_after is None or limit.retry_after >= self.left():
                raise
            await self.sleep(limit.retry_after)
            return await call()

    async def prepare(self) -> None:
        """The outlets' rules, what is known about short links, and no skip record older than a
        week."""
        self.kinds = await self.store.short_link_services()
        self.services = Services(self.kinds, await self.store.outlet_short_links())
        self.outlets = {outlet.id: outlet for outlet in await self.store.outlets()}
        self.rules = Rules(rule for outlet in self.outlets.values() for rule in outlet.rules)
        await self.store.purge_skipped(self.now() - WEEK)

    # outlets --------------------------------------------------------------------------------

    def _own(self, account: Account, url: str) -> bool:
        """The address belongs to the account's own outlet."""
        return self.rules.owner(url) == account.source_id

    def _home(self, account: Account, url: str) -> str | None:
        """The outlet a post's story is filed under; None when it isn't kept (spec 124 R3)."""
        owner = self.rules.owner(url)
        if owner == account.source_id:
            return owner
        if self.outlets[account.source_id].keep_other_sites:
            return None if self.rules.left_out(url, account.source_id) else account.source_id
        return owner if owner is not None and self.outlets[owner].active else None

    def _place(self, account: Account, url: str) -> tuple[str, str]:
        return place_of(url, account.source_id, self.rules, self.services.learned)

    # links ----------------------------------------------------------------------------------

    def _known(self, url: str) -> bool:
        return is_shortener(url, self.services.learned)

    async def _known_links(self, urls: Sequence[str]) -> None:
        unknown = sorted({url for url in urls if self._known(url) and url not in self.links})
        if unknown:
            self.links.update(await self.store.short_links(unknown))

    async def _destination(self, url: str) -> str | None:
        """Where a short link leads: from this pass, the saved answers, or the service."""
        if self.links.get(url) is None:
            await self._save_link(url, await self.resolver.resolve(url, self.services.learned))
        return self.links[url]

    async def _save_link(self, url: str, target: str | None) -> None:
        self.links[url] = target
        if target is not None:
            await self.store.save_short_link(url, target)

    async def _confirm(self, account: Account, link: str) -> bool:
        """Remember that the link's service leads to the outlet's site. True when posts may have
        been missed before, so the past week needs another read."""
        host = service_of(link)
        if host is None or self.services.confirmed(account.source_id, host):
            return False
        missed = host not in SHORTENER_HOSTS
        await self.store.learn_service(account.source_id, host, link, host in GENERAL_HOSTS, missed)
        self.services.confirm(account.source_id, host, link, self.now())
        if missed:
            self.report.services_learned.append(host)
        return missed

    def _may_ask(self, account: Account, link: str) -> bool:
        """Only a short-looking link to a site no outlet owns, within the limits (FR-001)."""
        host = service_of(link)
        return (
            host is not None
            and looks_short(link)
            and not self.rules.covered(link)
            and self.services.may_ask(account.source_id, host, link, self.now())
        )

    async def _ask(self, account: Account, link: str) -> bool:
        """Ask an unknown address where it leads. True when it is the outlet's own service."""
        if self.asked >= UNKNOWN_LIMIT or self.left() <= 0:
            raise _Later
        self.asked += 1
        answer = await self.resolver.ask(link, self.services.learned)
        target = answer.url
        if target is not None and self._own(account, target):
            await self._save_link(link, target)
            await self._confirm(account, link)
            return True
        if target is not None and not looks_short(target):
            await self._save_link(link, target)  # never asked twice, also once it is known
        host = service_of(link) or ""
        row = self.services.unconfirmed(account.source_id, host, link, answer.outcome, self.now())
        await self.store.save_outlet_link(row)
        if row.state == "set_aside":
            self.report.services_set_aside.append(host)
        return False

    async def _try_again(self, account: Account) -> bool:
        """Ask addresses still being checked about links skipped in the past week, also after an
        administrator's Check again. True when one is now confirmed."""
        for row in self.services.checking(account.source_id):
            for link in await self.store.skipped_links(account.id, row.host):
                if not self._may_ask(account, link):
                    continue
                try:
                    if await self._ask(account, link):
                        return True
                except _Later:
                    return False
        return False

    async def clear_requests(self, accounts: Sequence[Account]) -> None:
        """A requested check that found no link to ask about waits for the outlet's next post."""
        if self.asked >= UNKNOWN_LIMIT:
            return
        read = {account.source_id for account in accounts}
        for row in self.services.requested():
            if row.source_id in read:
                await self.store.save_outlet_link(self.services.answered(row))

    def _skip(
        self, account: Account, uri: str, link: str, site: str | None, reason: Skip, at: datetime
    ) -> list[dict[str, Any]]:
        """The week's record of a skipped link post: never its text, headline or image."""
        if site is None or not storable(link) or self.now() - at >= WEEK:
            return []
        return [
            {
                "uri": uri,
                "account_id": account.id,
                "url": link,
                "site": site[:253],
                "reason": str(reason),
                "posted_at": at.astimezone(UTC).isoformat(),
            }
        ]

    # storing --------------------------------------------------------------------------------

    def _row(self, account: Account, home: str, post: Candidate, url: str) -> dict[str, Any]:
        return {
            "source_id": home,
            "account_id": account.id,
            "author_did": post.author_did,
            "url": url,
            "title": post.title,
            "description": post.description,
            "image_url": post.image_url,
            "uri": post.uri,
            "posted_at": post.posted_at.astimezone(UTC).isoformat(),
            "text": post.text,
            "like_count": post.like_count,
            "repost_count": post.repost_count,
            "reply_count": post.reply_count,
            "quote_count": post.quote_count,
            "counts_read_at": self.now().astimezone(UTC).isoformat(),
        }

    async def _store(self, rows: list[dict[str, Any]], report: AccountReport) -> bool:
        """Store accepted posts oldest first. True when any item was created."""
        rows.sort(key=lambda row: (row["posted_at"], row["uri"]))
        created = False
        for start in range(0, len(rows), STORE_CHUNK):
            chunk = rows[start : start + STORE_CHUNK]
            try:
                stored = list(await self.store.ingest_posts(chunk))
            except StorageError:
                stored = []
                for row in chunk:  # find the row the database refused; the rest still go in
                    try:
                        stored += await self.store.ingest_posts([row])
                    except StorageError as error:
                        report.skipped[Skip.invalid_card] += 1
                        await self.handler.handle(Service.news, error)
            for result in stored:
                report.items_created += result.item_created
                report.items_updated += result.item_updated
                report.posts_recorded += result.post_created
                created = created or result.item_created
        return created

    # one account ----------------------------------------------------------------------------

    async def _handle_changed(self, account: Account) -> bool:
        at = self.now()
        checked = account.handle_checked_at
        if checked is not None and at - checked < HANDLE_CHECK_EVERY:
            return False
        try:
            did = await self.bluesky.resolve_handle(account.handle)
        except BlueskyError:
            return False  # the check could not be made; nothing changes and it is tried again
        if did is None:
            return False  # an unresolvable handle is not proof of a different account
        if did == account.did:
            await self.store.handle_checked(account.id, at)
            return False
        await self.store.handle_mismatch(account.id, at)
        await self.handler.handle(
            Service.news,
            HandleMismatch(f"{account.handle} now resolves to a different account"),
        )
        return True

    async def _retry_pending(
        self, account: Account, waiting: Sequence[Pending], report: AccountReport
    ) -> bool:
        """Try the account's waiting short links again. True when any item was created."""
        at = self.now()
        done: list[str] = []
        ready: dict[str, str] = {}
        skips: list[dict[str, Any]] = []
        links = {pending.uri: pending.short_url for pending in waiting}
        await self._known_links(list(links.values()))
        for pending in waiting:
            if at - pending.first_seen_at > PENDING_LIFE:
                done.append(pending.uri)
                report.skipped[Skip.unresolved_link] += 1
                self.report.pending_expired += 1
                skips += self._skip(
                    account,
                    pending.uri,
                    pending.short_url,
                    service_of(pending.short_url),
                    Skip.unresolved_link,
                    pending.first_seen_at,
                )
                continue
            self.report.pending_retried += 1
            target = await self._destination(pending.short_url)
            if target is None:
                await self.store.bump_pending(pending.uri, pending.attempts + 1)
            else:
                ready[pending.uri] = target
        rows: list[dict[str, Any]] = []
        counts = LinkCounts()
        if ready:
            uris = sorted(ready)
            posts = await self._patient(lambda: self.bluesky.get_posts(uris))
            for uri, target in ready.items():
                done.append(uri)
                found = posts.get(uri)
                parsed = parse_post(found, account.did, at) if found else None
                if not isinstance(parsed, Candidate):
                    continue
                home = self._home(account, target)
                report.posts_seen += 1
                counts.add(parsed.posted_at, self._place(account, target))
                if home is not None:
                    if self._own(account, target):
                        await self._confirm(account, links[uri])
                    rows.append(self._row(account, home, parsed, canonical(target) or target))
                    continue
                report.skipped[Skip.off_domain] += 1
                self.report.off_domain_hosts[host_of(target) or "unknown"] += 1
                skips += self._skip(
                    account, uri, links[uri], site_of(target), Skip.off_domain, parsed.posted_at
                )
        created = await self._store(rows, report)
        await self._count(account, counts)
        if rows:
            await self.store.delete_skipped([row["uri"] for row in rows])
        if skips:
            await self.store.record_skipped(skips)
        if done:
            await self.store.delete_pending(done)
        return created

    async def _address(self, account: Account, post: Candidate, batch: _Batch, week: bool) -> str:
        """Where the post's link leads, or the link itself when it is not followed. An empty
        text means a known service did not answer."""
        link = post.link
        if self._own(account, link):
            return link
        if self._known(link):
            if week and self.links.get(link) is None:
                if batch.followed >= RECOVERY_LINKS or self.left() <= 0:
                    raise _Later
                batch.followed += 1
            target = await self._destination(link)
            own = target is not None and self._own(account, target)
            if own and await self._confirm(account, link):
                raise _Learned
            return target or ""
        if self._may_ask(account, link) and await self._ask(account, link):
            raise _Learned
        return self.links.get(link) or link  # an unknown address may have led to another site

    async def _gather(
        self,
        account: Account,
        entries: Sequence[dict[str, Any]],
        since: datetime,
        held: set[str],
        week: bool,
    ) -> _Batch:
        """Decide every post since a time. Raises `_Learned` when it taught a new service."""
        at = self.now()
        batch = _Batch()
        fresh: dict[str, bool] = {}
        candidates: list[Candidate] = []
        for entry in entries:
            when = entry_time(entry, at)
            if when is None or when < since:
                continue
            batch.newest = when if batch.newest is None else max(batch.newest, when)
            is_new = account.read_through is None or when > account.read_through
            parsed = parse_entry(entry, account.did, at)
            if isinstance(parsed, Candidate):
                candidates.append(parsed)
                fresh[parsed.uri] = is_new
            elif is_new:
                batch.seen += 1
                batch.skipped[parsed] += 1
        stored = await self.store.stored_uris([c.uri for c in candidates]) if candidates else set()
        todo = [c for c in candidates if c.uri not in stored and c.uri not in held]
        await self._known_links([c.link for c in todo])
        for post in todo:
            # A post from before the last read was counted then.
            count = fresh[post.uri]
            try:
                address = await self._address(account, post, batch, week)
            except _Later:
                batch.unfinished = True
                continue
            if address and count:
                batch.links.add(post.posted_at, self._place(account, address))
            home = self._home(account, address) if address else None
            if not address:
                batch.waiting.append((post.uri, post.link))
                batch.seen += count or not week
            elif home is not None:
                batch.rows.append(self._row(account, home, post, canonical(address) or address))
                batch.seen += count or not week
                if not count:
                    batch.recovered.append(post.uri)
            else:
                site = site_of(address)
                batch.skips += self._skip(
                    account, post.uri, post.link, site, Skip.off_domain, post.posted_at
                )
                if count:
                    batch.seen += 1
                    batch.skipped[Skip.off_domain] += 1
                    batch.hosts[host_of(address) or "unknown"] += 1
        return batch

    async def _count(self, account: Account, counts: LinkCounts) -> None:
        """Add new link posts to the outlet's counts. An account whose past month isn't counted
        yet waits for that, so no post counts twice."""
        rows = counts.rows(account.source_id)
        if rows and account.links_counted_at is not None:
            await self.store.count_links(rows)

    async def first_count(self, account: Account) -> None:
        """Count the links in an account's past month once, so suggestions don't take weeks. Only
        saved answers are used for short links. A failure is tried again in the next pass. It
        waits until the past week has been read, since the count ends that reading."""
        if account.id not in self.week_read or account.links_counted_at is not None:
            return
        if self.first_counts >= FIRST_COUNTS:
            return
        if self.left() <= 0:
            return
        self.first_counts += 1
        at = self.now()
        try:
            entries = await self.bluesky.author_feed(account.did, at - MONTH, FIRST_COUNT_POSTS)
            posts = [parse_entry(entry, account.did, at) for entry in entries]
            links = [p for p in posts if isinstance(p, Candidate) and at - p.posted_at < MONTH]
            await self._known_links([post.link for post in links])
            counts = LinkCounts()
            for post in links:
                counts.add(
                    post.posted_at, self._place(account, self.links.get(post.link) or post.link)
                )
            await self.store.count_links(counts.rows(account.source_id))
            await self.store.links_counted(account.id, at)
        except BlueskyError:
            return
        except StorageError as error:
            await self.handler.handle(Service.news, error)

    async def add_domains(self) -> None:
        """Add the sites that are clearly an outlet's own (spec 124 FR-010). Their stories come
        with the next pass, which reads the outlet's past week again."""
        groups = general_sites()
        if not groups or self.left() <= 0:  # with no list of platforms nothing is clear
            return
        platforms = [site for group in groups.values() for site in group]
        try:
            self.report.domains_added = await self.store.add_clear_domains(
                platforms, groups["publishing"]
            )
        except StorageError as error:
            await self.handler.handle(Service.news, error)

    async def _read(
        self, account: Account, waiting: Sequence[Pending], report: AccountReport
    ) -> None:
        at = self.now()
        created = await self._retry_pending(account, waiting, report) if waiting else False
        held = {pending.uri for pending in waiting}
        last_week = at - WEEK
        if account.created_at is not None:
            last_week = max(last_week, account.created_at - timedelta(hours=24))
        since = at - timedelta(hours=self.options.backfill_hours)
        if account.read_through is not None:
            since = max(since, account.read_through - OVERLAP)
        # Before the first count no pass has used the domain rules yet, so the past week is read
        # again with them (spec 124 FR-037).
        week = account.reread_requested_at is not None or account.links_counted_at is None
        week = await self._try_again(account) or week
        while True:
            started, start = self.now(), min(since, last_week) if week else since
            entries = await self._patient(
                lambda start=start: self.bluesky.author_feed(account.did, start)  # type: ignore[misc]
            )
            try:
                batch = await self._gather(account, entries, start, held, week)
                break
            except _Learned:  # each time one more service is known, so this ends
                week = True
        report.posts_seen += batch.seen
        report.skipped.update(batch.skipped)
        self.report.off_domain_hosts.update(batch.hosts)
        for uri, link in batch.waiting:
            await self.store.add_pending(uri, account.id, link)
            self.report.pending_new += 1
        created = await self._store(batch.rows, report) or created
        await self._count(account, batch.links)
        if batch.skips:
            await self.store.record_skipped(batch.skips)
        if batch.recovered:
            await self.store.delete_skipped(batch.recovered)
        await self.store.account_read(
            account.id,
            at,
            batch.newest,
            at if created else None,
            avatar=own_avatar(entries, account.did),
        )
        if batch.unfinished:
            await self.store.request_reread(account.id, self.now())
        elif week:
            await self.store.reread_done(account.id, started)
            self.week_read.add(account.id)

    async def _failed(
        self, account: Account, report: AccountReport, retry_after: float | None
    ) -> None:
        failures = account.consecutive_failures + 1
        reported = account.failure_reported
        if failures >= REPORT_AT_FAILURES and not reported:
            reported = True
            await self.handler.handle(
                Service.news,
                RepeatedFailure(
                    f"{account.handle} has failed {failures} passes in a row: {report.error}"
                ),
            )
        at = self.now()
        next_read = next_poll_at(at, READ_INTERVAL_SECONDS, failures, retry_after, self.rng)
        await self.store.account_failed(account.id, failures, next_read, reported)

    async def account(self, account: Account, waiting: Sequence[Pending]) -> bool:
        """Read one account. False when Bluesky asked us to slow down for longer than is left."""
        report = AccountReport(account.handle, account.source_slug)
        self.report.accounts.append(report)
        started_at, started = self.now(), self.monotonic()
        go_on = True
        retry_after: float | None = None
        try:
            if await self._handle_changed(account):
                report.status = "handle_mismatch"
            else:
                await self._read(account, waiting, report)
        except RateLimited as limit:
            report.status, report.error, report.http_status = "error", str(limit), 429
            retry_after, go_on = limit.retry_after, False
            self.report.stopped_by_rate_limit = True
        except BlueskyError as error:
            report.status, report.error, report.http_status = "error", str(error), error.status
        except Exception as error:  # noqa: BLE001 - one account must never stop the pass
            report.status, report.error = "error", type(error).__name__
            await self.handler.handle(Service.news, error)
        try:
            if report.status == "error":
                await self._failed(account, report, retry_after)
            await self.store.insert_account_run(
                {
                    "account_id": account.id,
                    "worker_run_id": self.run_id,
                    "started_at": started_at.astimezone(UTC).isoformat(),
                    "finished_at": self.now().astimezone(UTC).isoformat(),
                    "status": report.status,
                    "http_status": report.http_status,
                    "posts_seen": report.posts_seen,
                    "items_created": report.items_created,
                    "items_updated": report.items_updated,
                    "posts_recorded": report.posts_recorded,
                    "skipped": {str(reason): count for reason, count in report.skipped.items()},
                    "latency_ms": max(0, round((self.monotonic() - started) * 1000)),
                    "error_message": report.error[:2000] if report.error else None,
                }
            )
        except StorageError as error:
            await self.handler.handle(Service.news, error)
        return go_on

    # shared links ---------------------------------------------------------------------------

    async def shares(self, stream: Posts, key: str | None) -> None:
        """Count and add stories people share. A failure is recorded with the reading and never
        changes the run's status or an account's result."""
        reader = ShareReader(
            self.store,
            stream,
            self.resolver,
            key or "",
            self.rules,
            self.outlets.values(),
            self.kinds,
            self.services.known(),
            self.now,
            lambda: PASS_SECONDS - (self.monotonic() - self.started),
        )
        if not reader.needed:
            return
        report = self.report.shares = SharesReport(self.now())
        started = self.monotonic()
        try:
            if not key:
                report.error = "SHARER_KEY is not set"
            elif reader.left() <= 0:
                report.error = "no time was left in this pass"
            else:
                await reader.run(report)
        except Exception as error:  # noqa: BLE001 - this stage must never fail the pass
            report.error = failure(error)
        report.seconds = self.monotonic() - started
        try:
            await self.store.save_shared_read(report.row(self.run_id, self.now()))
        except StorageError as error:  # the next pass starts where this one did
            report.ok, report.error = False, failure(error)

    # counts ---------------------------------------------------------------------------------

    async def refresh(self) -> None:
        at = self.now()
        stamp = at.astimezone(UTC).isoformat()
        if self.left() <= 0:
            self.report.stopped_by_budget = True
            return
        uris = await self.store.due_count_refresh(
            at - timedelta(hours=self.options.refresh_hours), at - COUNTS_EVERY, REFRESH_LIMIT
        )
        for start in range(0, len(uris), REFRESH_CHUNK):
            if self.left() <= 0:
                self.report.stopped_by_budget = True
                return
            chunk = uris[start : start + REFRESH_CHUNK]
            try:
                posts = await self.bluesky.get_posts(chunk)
                rows = [_counts(uri, posts.get(uri), stamp) for uri in chunk]
                self.report.counts_refreshed += await self.store.refresh_counts(rows)
            except RateLimited:
                self.report.counts_failed += len(uris) - start
                return
            except (BlueskyError, StorageError):
                self.report.counts_failed += len(chunk)


def own_avatar(entries: Sequence[dict[str, Any]], did: str) -> object:
    """The profile picture from the author view of the account's own posts (spec 038, R4).

    Reposts carry another account's author and are skipped. No avatar key means the account
    has no picture (None). With no post of its own in the entries the picture is UNSEEN.
    """
    for entry in entries:
        author = (entry.get("post") or {}).get("author") or {}
        if author.get("did") == did:
            return author.get("avatar")
    return UNSEEN


def _counts(uri: str, post: dict[str, Any] | None, stamp: str) -> dict[str, Any]:
    """A deleted post gets only a new read time, so it is not asked for again this hour."""
    row: dict[str, Any] = {"uri": uri, "counts_read_at": stamp}
    for column, key in (
        ("like_count", "likeCount"),
        ("repost_count", "repostCount"),
        ("reply_count", "replyCount"),
        ("quote_count", "quoteCount"),
    ):
        value = post.get(key) if post else None
        if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
            row[column] = value
    return row


async def run_ingest(
    settings: WorkerSettings,
    options: Options,
    *,
    store: NewsStore,
    bluesky: Bluesky,
    resolver: LinkResolver,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
    monotonic: Callable[[], float] = time.monotonic,
    sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    rng: random.Random | None = None,
    stream: Posts | None = None,
    sharer_key: str | None = None,
) -> IngestReport:
    """Run one pass and say what it did. Raises `SelectionError` before anything is read or
    written when `--sources` cannot be met. Every other failure ends in the report."""
    if options.dry_run:
        store = DryRunStore(store)
    work = _Pass(settings, options, store, bluesky, resolver, now, monotonic, sleep, rng)
    report = work.report
    logger = DbRunLogger(store)
    status = RunStatus.success
    run_id = None
    try:
        accounts, report.backing_off = select(await store.list_accounts(), options, now())
        run_id = await logger.start_run(Service.news, settings.instance)
        work.run_id = str(run_id)
        waiting: dict[str, list[Pending]] = {}
        for pending in await store.list_pending():
            waiting.setdefault(pending.account_id, []).append(pending)
        await work.prepare()
        for account in accounts:
            if work.left() <= 0:
                report.stopped_by_budget = True
                break
            if not await work.account(account, waiting.get(account.id, [])):
                break
        else:
            await work.clear_requests(accounts)
        if options.refresh_hours > 0 and not report.stopped_by_rate_limit:
            await work.refresh()
        if not report.stopped_by_rate_limit:
            for account in accounts:
                await work.first_count(account)
            await work.add_domains()
        if stream is not None and not options.sources:
            await work.shares(stream, sharer_key)
    except SelectionError:
        raise
    except Exception as error:  # noqa: BLE001 - a whole-pass failure ends in a closed, failed run
        status = RunStatus.error
        report.aborted = type(error).__name__
        await work.handler.handle(Service.news, error)
    if run_id is not None:
        try:
            await store.prune_shares()  # also after a failure: nothing about a person is kept long
        except StorageError as error:
            await work.handler.handle(Service.news, error)
        failed = [f"{a.handle}: {a.error or a.status}" for a in report.accounts if a.status != "ok"]
        text = "; ".join(([f"aborted: {report.aborted}"] if report.aborted else []) + failed)
        summary = RunSummary(
            items_seen=report.posts_seen,
            items_written=report.items_created,
            error_summary=redact(text, settings.secrets())[:2000] or None,
        )
        try:
            await logger.finish_run(run_id, status, summary)
        except StorageError as error:
            report.aborted = report.aborted or type(error).__name__
            await work.handler.handle(Service.news, error)
    return report

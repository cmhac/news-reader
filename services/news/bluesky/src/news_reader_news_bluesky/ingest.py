"""One ingest pass: read each account's new posts, store one item per story, refresh counts
(research R6, R8, R10). Contacts only Bluesky's public API, the listed shorteners and the
database."""

from __future__ import annotations

import asyncio
import random
import time
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass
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
from .links import canonical, host_of, is_shortener, on_domain
from .posts import Candidate, Skip, entry_time, parse_entry, parse_post
from .report import AccountReport, IngestReport
from .store import UNSEEN, Account, DryRunStore, NewsStore, Pending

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
    async def author_feed(self, did: str, since: datetime) -> list[dict[str, Any]]: ...
    async def get_posts(self, uris: Sequence[str]) -> dict[str, dict[str, Any]]: ...
    async def resolve_handle(self, handle: str) -> str | None: ...


class LinkResolver(Protocol):
    async def resolve(self, url: str) -> str | None: ...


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

    # links ----------------------------------------------------------------------------------

    async def _known_links(self, urls: Sequence[str]) -> None:
        unknown = sorted({url for url in urls if is_shortener(url) and url not in self.links})
        if unknown:
            self.links.update(await self.store.short_links(unknown))

    async def _destination(self, url: str) -> str | None:
        """Where a short link leads: from this pass, the saved answers, or the shortener."""
        if self.links.get(url) is None:
            target = await self.resolver.resolve(url)
            self.links[url] = target
            if target is not None:
                await self.store.save_short_link(url, target)
        return self.links[url]

    def _story(
        self, account: Account, address: str, report: AccountReport, count: bool
    ) -> str | None:
        """The canonical story link when the address is on the source's domain; else counted."""
        if on_domain(address, account.domain):
            return canonical(address)
        if count:
            report.posts_seen += 1
            report.skipped[Skip.off_domain] += 1
            self.report.off_domain_hosts[host_of(address) or "unknown"] += 1
        return None

    # storing --------------------------------------------------------------------------------

    def _row(self, account: Account, post: Candidate, url: str) -> dict[str, Any]:
        return {
            "source_id": account.source_id,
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
        report.posts_seen += len(rows)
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
        await self._known_links([p.short_url for p in waiting])
        for pending in waiting:
            if at - pending.first_seen_at > PENDING_LIFE:
                done.append(pending.uri)
                report.skipped[Skip.unresolved_link] += 1
                self.report.pending_expired += 1
                continue
            self.report.pending_retried += 1
            target = await self._destination(pending.short_url)
            if target is None:
                await self.store.bump_pending(pending.uri, pending.attempts + 1)
            else:
                ready[pending.uri] = target
        rows: list[dict[str, Any]] = []
        if ready:
            uris = sorted(ready)
            posts = await self._patient(lambda: self.bluesky.get_posts(uris))
            for uri, target in ready.items():
                done.append(uri)
                found = posts.get(uri)
                parsed = parse_post(found, account.did, at) if found else None
                if isinstance(parsed, Candidate):
                    url = self._story(account, target, report, True)
                    if url is not None:
                        rows.append(self._row(account, parsed, url))
        created = await self._store(rows, report)
        if done:
            await self.store.delete_pending(done)
        return created

    async def _read(
        self, account: Account, waiting: Sequence[Pending], report: AccountReport
    ) -> None:
        at = self.now()
        created = await self._retry_pending(account, waiting, report) if waiting else False
        rows: list[dict[str, Any]] = []
        held = {pending.uri for pending in waiting}
        since = at - timedelta(hours=self.options.backfill_hours)
        if account.read_through is not None:
            since = max(since, account.read_through - OVERLAP)
        entries = await self._patient(lambda: self.bluesky.author_feed(account.did, since))
        newest: datetime | None = None
        fresh: dict[str, bool] = {}
        candidates: list[Candidate] = []
        for entry in entries:
            when = entry_time(entry, at)
            if when is None or when < since:
                continue
            newest = when if newest is None else max(newest, when)
            is_new = account.read_through is None or when > account.read_through
            parsed = parse_entry(entry, account.did, at)
            if isinstance(parsed, Candidate):
                candidates.append(parsed)
                fresh[parsed.uri] = is_new
            elif is_new:
                report.posts_seen += 1
                report.skipped[parsed] += 1
        stored = await self.store.stored_uris([c.uri for c in candidates]) if candidates else set()
        todo = [c for c in candidates if c.uri not in stored and c.uri not in held]
        await self._known_links([c.link for c in todo])
        for post in todo:
            address = post.link
            if not on_domain(post.link, account.domain) and is_shortener(post.link):
                target = await self._destination(post.link)
                if target is None:
                    await self.store.add_pending(post.uri, account.id, post.link)
                    report.posts_seen += 1
                    self.report.pending_new += 1
                    continue
                address = target
            url = self._story(account, address, report, fresh[post.uri])
            if url is not None:
                rows.append(self._row(account, post, url))
        created = await self._store(rows, report) or created
        await self.store.account_read(
            account.id, at, newest, at if created else None, avatar=own_avatar(entries, account.did)
        )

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
        for account in accounts:
            if work.left() <= 0:
                report.stopped_by_budget = True
                break
            if not await work.account(account, waiting.get(account.id, [])):
                break
        if options.refresh_hours > 0 and not report.stopped_by_rate_limit:
            await work.refresh()
    except SelectionError:
        raise
    except Exception as error:  # noqa: BLE001 - a whole-pass failure ends in a closed, failed run
        status = RunStatus.error
        report.aborted = type(error).__name__
        await work.handler.handle(Service.news, error)
    if run_id is not None:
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

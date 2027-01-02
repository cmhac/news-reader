"""One pass of the trends job (spec 141, contracts/worker.md). It has its own command and its own
record, so nothing that goes wrong here touches the news."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, Protocol

from news_reader_worker_core import (
    DbErrorHandler,
    DbRunLogger,
    RunStatus,
    RunSummary,
    Service,
    StorageError,
    WorkerSettings,
    redact,
)

from .api import BlueskyError, RateLimited
from .found_sites import Entry, Profiles, WikidataError, check_site, pick
from .rules import Rules
from .store import Outlet
from .suggest import general_sites
from .trend_links import TrendLinks, UnknownSite, read_links, short_addresses
from .trend_store import TrendStore
from .trends import (
    ErrorKind,
    ListedTrend,
    TrendsError,
    error_kind,
    list_mark,
    outlet_words,
    parse_list,
    totals,
)

__all__ = ["TrendsReport", "run_trends"]

log = logging.getLogger("news_reader_news_bluesky")

PAGES = 2
PASS_SECONDS = 300.0
SITES_CHECKED = 30
SITES_ADDED = 3


class Bluesky(Profiles, Protocol):
    async def trends(self) -> dict[str, Any]: ...
    async def feed(self, uri: str, pages: int) -> list[dict[str, Any]]: ...


class Encyclopedia(Protocol):
    async def entries(self, hosts: Sequence[str]) -> dict[str, Entry]: ...


@dataclass
class TrendsReport:
    """What a pass did, as counts only."""

    listed: int = 0
    unread: int = 0
    articles: int = 0
    created: int = 0
    linked: int = 0
    sites: dict[str, int] = field(default_factory=dict)
    error: str | None = None
    kind: ErrorKind | None = None

    @property
    def aborted(self) -> bool:
        return self.error is not None

    def render(self) -> str:
        text = (
            f"trends: {self.listed} listed, {self.unread} not read, {self.articles} articles, "
            f"{self.created} new, {self.linked} in trends"
        )
        for state, count in sorted(self.sites.items()):
            text += f", {count} sites {state}"
        return f"{text}; failed: {self.error}" if self.error else text


@dataclass
class _Pass:
    store: TrendStore
    bluesky: Bluesky
    wikidata: Encyclopedia
    now: Callable[[], datetime]
    dry_run: bool
    report: TrendsReport
    mark: str | None = None
    unsaved: StorageError | None = None

    async def run(self) -> None:
        started = self.now()
        try:
            trends = parse_list(await self.bluesky.trends())
        except BlueskyError as error:
            raise TrendsError(f"The list of trends: {error}", error_kind(error)) from None
        self.mark = list_mark(trends)
        self.report.listed = len(trends)

        outlets = {o.id: o for o in await self.store.outlets()}
        rules = Rules(rule for o in outlets.values() for rule in o.rules)
        reads = await asyncio.gather(*(self._feed(t) for t in trends))
        read = [(t, e) for t, e in zip(trends, reads, strict=True) if e is not None]
        self.report.unread = len(trends) - len(read)

        services = set(await self.store.short_link_services())
        short = {link for _, e in read for link in short_addresses(e, services)}
        resolved = await self.store.short_links(sorted(short)) if short else {}
        accounts = await self.store.outlet_accounts()
        platforms = {host for hosts in general_sites().values() for host in hosts}
        found: list[tuple[ListedTrend, TrendLinks]] = [
            (
                trend,
                read_links(
                    entries,
                    rules=rules,
                    outlets=outlets,
                    accounts=accounts,
                    services=services,
                    resolved=resolved,
                    platforms=platforms,
                    now=started,
                ),
            )
            for trend, entries in read
        ]
        self.report.articles = sum(len(links.articles) for _, links in found)
        if not self.dry_run:
            try:
                stored = await self.store.record_trends(
                    [
                        {
                            "key": t.key,
                            "name": t.name,
                            "articles": [a.row() for a in links.articles],
                        }
                        for t, links in found
                    ],
                    started,
                )
                self.report.created, self.report.linked = stored.created, stored.linked
                await self.store.miss_trends([t.key for t in trends], started)
            finally:  # after the trends, so that their articles count
                await self._snapshots(trends, reads, accounts, started)
        if self.report.unread * 2 > len(trends):
            raise TrendsError(
                f"The posts of {self.report.unread} of {len(trends)} trends could not be read"
            )
        await self._sites([links for _, links in found], rules, outlets)
        if self.unsaved is not None:
            raise self.unsaved

    async def _snapshots(
        self,
        trends: Sequence[ListedTrend],
        reads: Sequence[list[dict[str, Any]] | None],
        accounts: dict[str, str],
        at: datetime,
    ) -> None:
        """Saves this check's numbers (spec 150). A failure is kept for the end of the pass, so
        that it never stops the cards."""
        rows = []
        for trend, entries in zip(trends, reads, strict=True):
            row: dict[str, Any] = {
                "key": trend.key,
                "name": trend.name,
                "post_count": trend.post_count,
            }
            if entries is not None:
                row |= totals(entries, at)
                row["outlet_words"] = outlet_words(entries, accounts)
            rows.append(row)
        try:
            await self.store.record_snapshots(rows, at)
        except StorageError as error:
            log.warning("the trends' numbers could not be saved: %s", type(error).__name__)
            self.unsaved = error

    async def _feed(self, trend: ListedTrend) -> list[dict[str, Any]] | None:
        """A trend's posts, or None. One feed that is gone is normal: trends come and go."""
        try:
            return await self.bluesky.feed(trend.feed, PAGES)
        except BlueskyError as error:
            log.warning("a trend's posts could not be read: %s", error)
            return None

    async def _sites(
        self, found: Sequence[TrendLinks], rules: Rules, outlets: dict[str, Outlet]
    ) -> None:
        """Finds out what the most linked unknown sites are. New outlets join a few at a time, so
        that reading their accounts for the first time never holds up the news."""
        sites: dict[str, UnknownSite] = {}
        for links in found:
            for host, one in links.sites.items():
                site = sites.setdefault(host, UnknownSite(host))
                site.links += one.links
                site.titles += one.titles
        if not sites:
            return
        room = min(SITES_ADDED, await self.store.site_room())
        if room == 0:
            return
        known = await self.store.known_sites(sorted(sites))
        chosen = pick(sites.values(), known, SITES_CHECKED)
        try:
            entries = await self.wikidata.entries([s.host for s in chosen])
        except WikidataError as error:
            raise TrendsError(str(error)) from None

        def owner_of(address: str) -> str | None:
            owner = rules.owner(address)
            return outlets[owner].name if owner else None

        for site in chosen:
            try:
                checked = await check_site(site, entries.get(site.host), self.bluesky, owner_of)
            except RateLimited:
                raise TrendsError("Bluesky asked us to slow down (429)") from None
            except BlueskyError as error:
                log.warning("a site's account could not be read: %s", error)
                self._count("not checked")
                continue
            if self.dry_run:
                both = checked.bluesky_verified and checked.wikidata_news and checked.english
                state = "confirmed" if both else "not confirmed"
            else:
                state = await self.store.record_site(checked.row())
            self._count(state)
            if state == "later" or self.report.sites.get("added", 0) >= room:
                return

    def _count(self, state: str) -> None:
        self.report.sites[state] = self.report.sites.get(state, 0) + 1


async def run_trends(
    settings: WorkerSettings,
    *,
    store: TrendStore,
    bluesky: Bluesky,
    wikidata: Encyclopedia,
    dry_run: bool = False,
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
    seconds: float = PASS_SECONDS,
) -> TrendsReport:
    """Never raises. A failed pass is recorded for Admin and for the administrators' alert."""
    report = TrendsReport()
    work = _Pass(store, bluesky, wikidata, now, dry_run, report)
    run_id = None
    failure: Exception | None = None
    handler = DbErrorHandler(store, settings)
    logger = DbRunLogger(store)
    try:
        if not dry_run:
            run_id = await logger.start_run(Service.trends, settings.instance)
        async with asyncio.timeout(seconds):
            await work.run()
    except TimeoutError:
        failure = TrendsError(f"The pass took longer than {round(seconds)} seconds")
    except Exception as error:  # noqa: BLE001 - one failed pass, one error record
        failure = error
    if failure is not None:
        report.kind = failure.kind if isinstance(failure, TrendsError) else "other"
        text = str(failure) if isinstance(failure, TrendsError) else type(failure).__name__
        report.error = redact(text, settings.secrets())
    if dry_run:
        return report

    try:
        verdict = await store.record_pass(
            failure is None, report.kind, report.error, work.mark, now()
        )
        if failure is None and verdict:
            failure = TrendsError(verdict)
            report.error, report.kind = verdict, "other"
    except StorageError as error:
        failure = failure or error
        report.error = report.error or type(error).__name__
    if failure is not None:
        await handler.handle(Service.trends, failure)
    if run_id is not None:
        summary = RunSummary(
            items_seen=report.articles,
            items_written=report.created,
            error_summary=(report.error or "")[:2000] or None,
        )
        status = RunStatus.success if failure is None else RunStatus.error
        try:
            await logger.finish_run(run_id, status, summary)
        except StorageError as error:
            report.error = report.error or type(error).__name__
    return report

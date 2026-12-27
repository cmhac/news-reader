"""Fakes for the Bluesky news ingest tests. No test touches a live service."""

from __future__ import annotations

import copy
import json
from collections import Counter
from collections.abc import Callable, Collection, Sequence
from dataclasses import dataclass, replace
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

from news_reader_news_bluesky.api import BlueskyError
from news_reader_news_bluesky.rules import Rule
from news_reader_news_bluesky.services import OutletLink
from news_reader_news_bluesky.shortlinks import Answer, Outcome
from news_reader_news_bluesky.store import (
    UNSEEN,
    Account,
    Outlet,
    Pending,
    ReadyStory,
    StoredPost,
    clean_avatar,
)
from news_reader_news_bluesky.stream import StreamPost, StreamRead
from news_reader_worker_core import (
    PipelineErrorRecord,
    RunStatus,
    RunSummary,
    Service,
    StorageError,
    WorkerSettings,
)

FIXTURES = Path(__file__).parent / "fixtures"
NOW = datetime(2026, 12, 9, 22, 0, tzinfo=UTC)
SECRET = "sb_secret_TESTKEY"


def load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text())


POSTS: dict[str, dict[str, Any]] = load("posts.json")
REDIRECTS: dict[str, list[list[Any]]] = load("redirects.json")
IDENTITY: dict[str, dict[str, Any]] = load("identity.json")


def entry(name: str) -> dict[str, Any]:
    """A recorded feed entry (a copy, safe to change)."""
    recorded = POSTS[name]
    return copy.deepcopy({k: v for k, v in recorded.items() if k in ("post", "reason", "reply")})


def did_of_fixture(name: str) -> str:
    author: str = POSTS[name]["post"]["author"]["did"]
    return author


def moved(item: dict[str, Any], *, minutes_ago: float, key: str | None = None) -> dict[str, Any]:
    """The entry with its times set relative to NOW and, optionally, a new record key."""
    changed = copy.deepcopy(item)
    stamp = (NOW - timedelta(minutes=minutes_ago)).isoformat().replace("+00:00", "Z")
    changed["post"]["indexedAt"] = stamp
    changed["post"]["record"]["createdAt"] = stamp
    if key:
        head = changed["post"]["uri"].rsplit("/", 1)[0]
        changed["post"]["uri"] = f"{head}/{key}"
    return changed


def settings(**changes: Any) -> WorkerSettings:
    base = WorkerSettings(
        supabase_url="https://db.test",
        service_key=SECRET,
        user_agent_name="NewsReaderBot/1.0",
        user_agent_contact="ops@reader.test",
        instance="test",
        fetch_timeout_seconds=20,
        routine_enabled=False,
        routine_url=None,
        routine_token=None,
    )
    return replace(base, **changes)


def account(name: str, slug: str, account_id: str | None = None, **changes: Any) -> Account:
    """An account row for the outlet that made the named recorded post."""
    recorded = POSTS[name]
    return replace(
        Account(
            id=account_id or f"acc-{slug}",
            source_id=f"src-{slug}",
            source_slug=slug,
            domain=recorded["source_domain"],
            did=recorded["post"]["author"]["did"],
            handle=recorded["account"],
        ),
        **changes,
    )


class Clock:
    def __init__(self, start: datetime = NOW) -> None:
        self.start = start
        self.elapsed = 0.0

    def now(self) -> datetime:
        return self.start + timedelta(seconds=self.elapsed)

    def monotonic(self) -> float:
        return self.elapsed

    async def sleep(self, seconds: float) -> None:
        self.elapsed += seconds


class FakeBluesky:
    def __init__(self, clock: Clock | None = None) -> None:
        self.feeds: dict[str, list[dict[str, Any]]] = {}
        self.posts: dict[str, dict[str, Any]] = {}
        self.handles: dict[str, str | None] = {}
        self.errors: dict[str, list[BaseException]] = {}
        self.calls: list[tuple[str, Any]] = []
        self.clock = clock
        self.cost = 0.0
        self.closed = False

    def fail(self, method: str, *errors: BaseException) -> None:
        self.errors.setdefault(method, []).extend(errors)

    def _enter(self, method: str, argument: Any) -> None:
        self.calls.append((method, argument))
        if self.clock:
            self.clock.elapsed += self.cost
        queue = self.errors.get(method)
        if queue:
            raise queue.pop(0)

    async def author_feed(
        self, did: str, since: datetime, most: int | None = None
    ) -> list[dict[str, Any]]:
        self._enter("author_feed" if most is None else "count_feed", (did, since))
        if did not in self.feeds:
            raise BlueskyError("400 from Bluesky", 400)
        return copy.deepcopy(self.feeds[did][:most])

    async def get_posts(self, uris: Sequence[str]) -> dict[str, dict[str, Any]]:
        self._enter("get_posts", list(uris))
        return {uri: copy.deepcopy(self.posts[uri]) for uri in uris if uri in self.posts}

    async def resolve_handle(self, handle: str) -> str | None:
        self._enter("resolve_handle", handle)
        return self.handles.get(handle)

    async def get_profile(self, actor: str) -> dict[str, Any]:
        self._enter("get_profile", actor)
        for recorded in IDENTITY.values():
            body = recorded.get("getProfile", {}).get("body", {})
            if actor in (body.get("did"), body.get("handle")):
                return copy.deepcopy(body)
        raise BlueskyError("400 from Bluesky", 400)

    async def aclose(self) -> None:
        self.closed = True


class FakeResolver:
    """Answers from the recorded redirect chains: the first address off the shortener list."""

    def __init__(self) -> None:
        self.answers: dict[str, str | None] = {}
        for url, chain in REDIRECTS.items():
            self.answers[url] = chain[-1][2]
        self.unknown: dict[str, Answer] = {}
        self.calls: list[str] = []
        self.asked: list[str] = []
        self.closed = False

    async def resolve(self, url: str, learned: Collection[str] = ()) -> str | None:
        self.calls.append(url)
        return self.answers.get(url) or self.unknown.get(url, Answer(Outcome.failed)).url

    async def ask(self, url: str, learned: Collection[str] = ()) -> Answer:
        self.asked.append(url)
        return self.unknown.get(url, Answer(Outcome.failed))

    async def aclose(self) -> None:
        self.closed = True


class FakeStream:
    """Posts by strangers. `error` stops the read after the posts given."""

    def __init__(self) -> None:
        self.posts: list[StreamPost] = []
        self.error: str | None = None
        self.boom: BaseException | None = None
        self.asked: list[tuple[datetime, datetime, float]] = []

    async def read(
        self,
        since: datetime,
        until: datetime,
        seconds: float,
        on_post: Callable[[StreamPost], None],
    ) -> StreamRead:
        self.asked.append((since, until, seconds))
        if self.boom:
            raise self.boom
        result = StreamRead(error=self.error, caught_up=self.error is None)
        for one in sorted(self.posts, key=lambda p: p.at):
            if one.at >= since:
                result.posts_read += 1
                result.first_at = result.first_at or one.at
                result.read_through = one.at
                on_post(one)
        return result


@dataclass
class Run:
    service: Service
    status: str = "running"
    summary: RunSummary | None = None


class FakeNewsStore:
    """An in-memory database that follows the rules of `ingest_news_posts` and
    `refresh_post_counts` (supabase/migrations, contracts/database.md)."""

    def __init__(self, clock: Clock | None = None, accounts: Sequence[Account] = ()) -> None:
        self.clock = clock or Clock()
        self.accounts: dict[str, Account] = {a.id: a for a in accounts}
        self.state: dict[str, dict[str, Any]] = {a.id: {} for a in accounts}
        self.items: dict[tuple[str, str], dict[str, Any]] = {}
        self.posts: dict[str, dict[str, Any]] = {}
        self.short: dict[str, str] = {}
        self.pending: dict[str, Pending] = {}
        self.services: dict[str, str] = {}
        self.outlet_links: dict[tuple[str, str], OutletLink] = {}
        self.skipped: dict[str, dict[str, Any]] = {}
        self.other_domains: list[str] = []
        self.rules: list[Rule] = []
        self.registry: dict[str, dict[str, Any]] = {}  # changes to an outlet, by source id
        self.link_counts: Counter[tuple[str, str, str, str]] = Counter()
        self.clear: list[Rule] = []  # what add_clear_domains finds clear next
        self.platforms: tuple[set[str], set[str]] = (set(), set())
        self.shares: list[dict[str, Any]] = []
        self.ready: list[ReadyStory] = []
        self.added: list[dict[str, Any]] = []
        self.shared_reads: list[dict[str, Any]] = []
        self.prunes = 0
        self.account_runs: list[dict[str, Any]] = []
        self.runs: dict[UUID, Run] = {}
        self.errors: list[PipelineErrorRecord] = []
        self.fail_on: set[str] = set()
        self.bad_urls: set[str] = set()
        self.writes: list[str] = []
        self.closed = False

    def _enter(self, operation: str, write: bool = False) -> None:
        if operation in self.fail_on:
            raise StorageError(f"{operation} failed")
        if write:
            self.writes.append(operation)

    async def list_accounts(self) -> list[Account]:
        self._enter("list_accounts")
        fields = (
            "read_through",
            "next_read_at",
            "handle_checked_at",
            "consecutive_failures",
            "reread_requested_at",
            "links_counted_at",
        )
        return [
            replace(
                a,
                **{k: v for k, v in self.state[a.id].items() if k in (*fields, "failure_reported")},
            )
            for a in self.accounts.values()
            if "handle_mismatch_since" not in self.state[a.id]
        ]

    async def stored_uris(self, uris: Sequence[str]) -> set[str]:
        self._enter("stored_uris")
        return {uri for uri in uris if uri in self.posts}

    async def existing_links(self, source_id: str, urls: Sequence[str]) -> set[str]:
        self._enter("existing_links")
        return {url for url in urls if (source_id, url) in self.items}

    async def short_links(self, urls: Sequence[str]) -> dict[str, str]:
        self._enter("short_links")
        return {url: self.short[url] for url in urls if url in self.short}

    async def save_short_link(self, url: str, resolved_url: str) -> None:
        self._enter("save_short_link", True)
        self.short.setdefault(url, resolved_url)

    async def list_pending(self) -> list[Pending]:
        self._enter("list_pending")
        return sorted(self.pending.values(), key=lambda p: p.first_seen_at)

    async def add_pending(self, uri: str, account_id: str, short_url: str) -> None:
        self._enter("add_pending", True)
        self.pending.setdefault(uri, Pending(uri, account_id, short_url, self.clock.now(), 1))

    async def bump_pending(self, uri: str, attempts: int) -> None:
        self._enter("bump_pending", True)
        self.pending[uri] = replace(self.pending[uri], attempts=attempts)

    async def delete_pending(self, uris: Sequence[str]) -> None:
        self._enter("delete_pending", True)
        for uri in uris:
            self.pending.pop(uri, None)

    async def outlets(self) -> list[Outlet]:
        self._enter("outlets")
        domains = {a.source_id: (a.source_slug, a.domain) for a in self.accounts.values()}
        domains |= {f"src-{d}": (d, d) for d in self.other_domains}
        return [
            Outlet(
                **{
                    "id": source_id,
                    "name": name,
                    "active": True,
                    "rules": (
                        Rule(source_id, domain),
                        *(r for r in self.rules if r.source_id == source_id),
                    ),
                    **self.registry.get(source_id, {}),
                }
            )
            for source_id, (name, domain) in domains.items()
        ]

    async def count_links(self, rows: Sequence[dict[str, Any]]) -> None:
        self._enter("count_links", True)
        for row in rows:
            key = (row["source_id"], row["day"], row["host"], row["section"])
            self.link_counts[key] += row["posts"]

    async def links_counted(self, account_id: str, at: datetime) -> None:
        self._enter("links_counted", True)
        self.state[account_id]["links_counted_at"] = at

    async def add_clear_domains(
        self, platforms: Sequence[str], publishing: Sequence[str]
    ) -> list[str]:
        """The rule itself is in the database: this adds what a test says is clear."""
        self._enter("add_clear_domains", True)
        self.platforms = (set(platforms), set(publishing))
        added, self.clear = self.clear, []
        for rule in added:
            self.rules.append(rule)
            for account_id, held in self.accounts.items():
                if held.source_id == rule.source_id:
                    self.state[account_id]["reread_requested_at"] = self.clock.now()
        return [f"{rule.host}{rule.section} ({rule.source_id})" for rule in added]

    async def listed_accounts(self) -> set[str]:
        self._enter("listed_accounts")
        return {a.did for a in self.accounts.values()}

    async def shared_read_through(self) -> datetime | None:
        self._enter("shared_read_through")
        times = [r["read_through"] for r in self.shared_reads if r["read_through"]]
        return datetime.fromisoformat(max(times)) if times else None

    async def record_shares(self, rows: Sequence[dict[str, Any]]) -> None:
        self._enter("record_shares", True)
        if any(row["url"] in self.bad_urls for row in rows):
            raise StorageError("a row breaks a table rule")
        self.shares.extend(rows)

    async def ready_stories(self) -> list[ReadyStory]:
        self._enter("ready_stories", True)
        return self.ready

    async def add_shared_stories(self, rows: Sequence[dict[str, Any]]) -> int:
        self._enter("add_shared_stories", True)
        self.added.extend(rows)
        return len(rows)

    async def save_shared_read(self, row: dict[str, Any]) -> None:
        self._enter("save_shared_read", True)
        self.shared_reads.append(row)

    async def prune_shares(self) -> None:
        self._enter("prune_shares", True)
        self.prunes += 1

    async def short_link_services(self) -> dict[str, str]:
        self._enter("short_link_services")
        return dict(self.services)

    async def outlet_short_links(self) -> list[OutletLink]:
        self._enter("outlet_short_links")
        return list(self.outlet_links.values())

    async def learn_service(
        self, source_id: str, host: str, link: str, general: bool, reread: bool
    ) -> None:
        self._enter("learn_service", True)
        self.services.setdefault(host, "general" if general else "own")
        self.outlet_links[(source_id, host)] = OutletLink(
            source_id, host, "confirmed", (link,), self.clock.now()
        )
        users = [r for r in self.outlet_links.values() if (r.host, r.state) == (host, "confirmed")]
        if len(users) >= 2:
            self.services[host] = "general"
        if reread:
            for one in self.accounts.values():
                if one.source_id == source_id:
                    self.state[one.id]["reread_requested_at"] = self.clock.now()

    async def save_outlet_link(self, row: OutletLink) -> None:
        self._enter("save_outlet_link", True)
        self.outlet_links[(row.source_id, row.host)] = row

    async def skipped_links(self, account_id: str, site: str) -> list[str]:
        self._enter("skipped_links")
        rows = [
            r for r in self.skipped.values() if (r["account_id"], r["site"]) == (account_id, site)
        ]
        return [r["url"] for r in sorted(rows, key=lambda r: r["posted_at"], reverse=True)]

    async def record_skipped(self, rows: Sequence[dict[str, Any]]) -> None:
        self._enter("record_skipped", True)
        self.skipped.update({row["uri"]: row for row in rows})

    async def delete_skipped(self, uris: Sequence[str]) -> None:
        self._enter("delete_skipped", True)
        for uri in uris:
            self.skipped.pop(uri, None)

    async def purge_skipped(self, before: datetime) -> None:
        self._enter("purge_skipped", True)
        for uri, row in list(self.skipped.items()):
            if datetime.fromisoformat(row["posted_at"]) < before:
                del self.skipped[uri]

    async def request_reread(self, account_id: str, at: datetime) -> None:
        self._enter("request_reread", True)
        self.state[account_id]["reread_requested_at"] = at

    async def reread_done(self, account_id: str, started: datetime) -> None:
        self._enter("reread_done", True)
        asked = self.state[account_id].get("reread_requested_at")
        if asked is None or asked <= started:
            self.state[account_id]["reread_requested_at"] = None

    async def ingest_posts(self, rows: Sequence[dict[str, Any]]) -> list[StoredPost]:
        self._enter("ingest_posts", True)
        if len(rows) > 50:
            raise StorageError("more than 50 rows")
        if any(row["url"] in self.bad_urls for row in rows):
            raise StorageError("a row breaks a table rule")  # the whole call fails, as in Postgres
        results: list[StoredPost] = []
        for row in sorted(rows, key=lambda r: (r["posted_at"], r["uri"])):
            posted = datetime.fromisoformat(row["posted_at"])
            key = (row["source_id"], row["url"])
            created = key not in self.items
            if created:
                self.items[key] = {
                    "id": str(uuid4()),
                    "url": row["url"],
                    "title": row["title"],
                    "description": row["description"],
                    "image_url": row["image_url"],
                    "published_at": None,
                    "first_seen_at": self.clock.now(),
                    "feed_time": min(posted, self.clock.now()),
                }
            item = self.items[key]
            post_created = row["uri"] not in self.posts
            if post_created:
                self.posts[row["uri"]] = {**row, "item_id": item["id"], "posted": posted}
            updated = False
            later = any(
                p["item_id"] == item["id"] and p["uri"] != row["uri"] and p["posted"] > posted
                for p in self.posts.values()
            )
            if not created and not later:
                new = (
                    row["title"],
                    row["description"] or item["description"],
                    row["image_url"] or item["image_url"],
                )
                updated = new != (item["title"], item["description"], item["image_url"])
                item["title"], item["description"], item["image_url"] = new
            results.append(StoredPost(row["uri"], item["id"], created, updated, post_created))
        return results

    async def account_read(
        self,
        account_id: str,
        at: datetime,
        read_through: datetime | None,
        last_item_at: datetime | None,
        avatar: object = UNSEEN,
    ) -> None:
        self._enter("account_read", True)
        state = self.state[account_id]
        if avatar is not UNSEEN:
            state["avatar_url"] = clean_avatar(avatar)
        state.update(consecutive_failures=0, failure_reported=False, next_read_at=None)
        state["last_success_at"] = at
        for column, value in (("read_through", read_through), ("last_item_at", last_item_at)):
            if value is not None and (state.get(column) is None or state[column] < value):
                state[column] = value

    async def account_failed(
        self,
        account_id: str,
        consecutive_failures: int,
        next_read_at: datetime,
        failure_reported: bool,
    ) -> None:
        self._enter("account_failed", True)
        self.state[account_id].update(
            consecutive_failures=consecutive_failures,
            next_read_at=next_read_at,
            failure_reported=failure_reported,
        )

    async def handle_checked(self, account_id: str, at: datetime) -> None:
        self._enter("handle_checked", True)
        self.state[account_id]["handle_checked_at"] = at

    async def handle_mismatch(self, account_id: str, at: datetime) -> None:
        self._enter("handle_mismatch", True)
        self.state[account_id]["handle_mismatch_since"] = at

    async def insert_account_run(self, row: dict[str, Any]) -> None:
        self._enter("insert_account_run", True)
        self.account_runs.append(row)

    async def due_count_refresh(
        self, posted_since: datetime, read_before: datetime, limit: int
    ) -> list[str]:
        self._enter("due_count_refresh")
        due = [
            p
            for p in self.posts.values()
            if p["posted"] >= posted_since
            and datetime.fromisoformat(p["counts_read_at"]) < read_before
        ]
        return [p["uri"] for p in sorted(due, key=lambda p: p["counts_read_at"])][:limit]

    async def refresh_counts(self, rows: Sequence[dict[str, Any]]) -> int:
        self._enter("refresh_counts", True)
        matched = 0
        for row in rows:
            if row["uri"] in self.posts:
                self.posts[row["uri"]].update(row)
                matched += 1
        return matched

    async def create_run(self, service: Service, instance: str) -> UUID:
        self._enter("create_run", True)
        run_id = uuid4()
        self.runs[run_id] = Run(service)
        return run_id

    async def finish_run(self, run_id: UUID, status: RunStatus, summary: RunSummary) -> None:
        self._enter("finish_run", True)
        self.runs[run_id].status, self.runs[run_id].summary = status.value, summary

    async def record_error(
        self,
        service: Service,
        fingerprint: str,
        error_type: str,
        top_frame: str,
        message: str,
        traceback: str,
    ) -> PipelineErrorRecord:
        self._enter("record_error", True)
        record = PipelineErrorRecord(
            fingerprint=fingerprint,
            service=service,
            error_type=error_type,
            top_frame=top_frame,
            message=message,
            traceback=traceback,
            occurrences=1,
        )
        self.errors.append(record)
        return record

    async def mark_fired(self, fingerprint: str, at: datetime) -> None:  # pragma: no cover
        raise AssertionError("the routine is off in tests")

    async def fires_in_last_hour(self, now: datetime) -> int:  # pragma: no cover
        raise AssertionError("the routine is off in tests")

    async def service_is_stale(self, service: Service, now: datetime) -> bool:  # pragma: no cover
        raise AssertionError("the routine is off in tests")

    async def close(self) -> None:
        self.closed = True


class World:
    """One fake Bluesky, shortener and database, and a clock, wired for `run_ingest`."""

    def __init__(self, *accounts: Account) -> None:
        self.clock = Clock()
        self.store = FakeNewsStore(self.clock, accounts)
        self.bluesky = FakeBluesky(self.clock)
        self.resolver = FakeResolver()
        self.stream = FakeStream()
        for one in accounts:
            self.bluesky.handles[one.handle] = one.did
            self.bluesky.feeds[one.did] = []

    def post(self, *entries: dict[str, Any]) -> None:
        """Put entries at the top of their author's feed and make them readable by address."""
        for item in entries:
            self.bluesky.posts[item["post"]["uri"]] = item["post"]
            owner = (
                item["reason"]["by"]["did"] if item.get("reason") else item["post"]["author"]["did"]
            )
            self.bluesky.feeds[owner].insert(0, item)

    def item(self, slug: str, url: str) -> dict[str, Any]:
        return self.store.items[(f"src-{slug}", url)]

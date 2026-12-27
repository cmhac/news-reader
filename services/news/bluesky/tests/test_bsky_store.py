"""Every database call the ingest makes (contracts/database.md), against a recording
PostgREST transport, and the dry-run wrapper."""

import json
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import httpx
import pytest
from bsky_fakes import NOW, SECRET, FakeNewsStore, account, settings
from news_reader_news_bluesky.rules import Rule
from news_reader_news_bluesky.services import OutletLink
from news_reader_news_bluesky.store import (
    UNSEEN,
    Account,
    DryRunStore,
    Outlet,
    Pending,
    PostgrestNewsStore,
    ReadyStory,
    StoredPost,
    clean_avatar,
    quoted_list,
)
from news_reader_worker_core import RunStatus, RunSummary, Service, StorageError

STAMP = "2026-12-09T22:00:00+00:00"


class Rest:
    def __init__(self, *answers: Any) -> None:
        self.answers = list(answers)
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        answer = self.answers.pop(0) if self.answers else None
        if isinstance(answer, httpx.Response):
            return answer
        return httpx.Response(200, json=answer) if answer is not None else httpx.Response(204)

    def seen(self, index: int = -1) -> tuple[str, str, dict[str, str], Any, str | None]:
        request = self.requests[index]
        body = json.loads(request.content) if request.content else None
        return (
            request.method,
            request.url.path,
            dict(request.url.params),
            body,
            request.headers.get("prefer"),
        )


def store(rest: Rest) -> PostgrestNewsStore:
    return PostgrestNewsStore(settings(), httpx.MockTransport(rest))


def row(n: int, **changes: Any) -> dict[str, Any]:
    return {
        "source_id": "s1",
        "url": f"https://example.com/{n}",
        "uri": f"at://did:plc:a/app.bsky.feed.post/{n}",
        "posted_at": (NOW - timedelta(minutes=n)).isoformat(),
        "title": f"Title {n}",
        **changes,
    }


async def test_list_accounts() -> None:
    rest = Rest(
        [
            {
                "id": "a1",
                "source_id": "s1",
                "did": "did:plc:a",
                "handle": "example.com",
                "read_through": "2026-12-09T20:00:00+00:00",
                "next_read_at": None,
                "handle_checked_at": "2026-12-09T01:00:00+00:00",
                "consecutive_failures": 2,
                "failure_reported": True,
                "sources": {"slug": "example", "domain": "example.com", "active": True},
            },
            {
                "id": "a2",
                "source_id": "s1",
                "did": "did:plc:b",
                "handle": "more.example.com",
                "sources": {"slug": "example", "domain": "example.com", "active": True},
            },
        ]
    )
    accounts = await store(rest).list_accounts()
    assert accounts[0] == Account(
        id="a1",
        source_id="s1",
        source_slug="example",
        domain="example.com",
        did="did:plc:a",
        handle="example.com",
        read_through=datetime(2026, 12, 9, 20, tzinfo=UTC),
        next_read_at=None,
        handle_checked_at=datetime(2026, 12, 9, 1, tzinfo=UTC),
        consecutive_failures=2,
        failure_reported=True,
    )
    assert (accounts[1].consecutive_failures, accounts[1].failure_reported) == (0, False)
    method, path, params, _, _ = rest.seen()
    assert (method, path) == ("GET", "/rest/v1/source_accounts")
    assert params["active"] == "is.true"
    assert params["sources.active"] == "is.true"
    assert params["handle_mismatch_since"] == "is.null"
    assert "sources!inner(slug,domain,active)" in params["select"]
    request = rest.requests[0]
    assert request.url.host == "db.test"
    assert request.headers["apikey"] == SECRET


async def test_account_read_never_lowers_a_point() -> None:
    rest = Rest()
    newest = NOW - timedelta(minutes=3)
    await store(rest).account_read("a1", NOW, newest, NOW)
    assert rest.seen(0) == (
        "PATCH",
        "/rest/v1/source_accounts",
        {"id": "eq.a1"},
        {
            "last_success_at": STAMP,
            "consecutive_failures": 0,
            "failure_reported": False,
            "next_read_at": None,
        },
        None,
    )
    stamp = newest.isoformat()
    assert rest.seen(1)[2] == {
        "id": "eq.a1",
        "or": f'(read_through.is.null,read_through.lt."{stamp}")',
    }
    assert rest.seen(1)[3] == {"read_through": stamp}
    assert rest.seen(2)[2]["or"] == f'(last_item_at.is.null,last_item_at.lt."{STAMP}")'
    quiet = Rest()
    await store(quiet).account_read("a1", NOW, None, None)
    assert len(quiet.requests) == 1


async def test_account_health_writes() -> None:
    rest = Rest()
    db = store(rest)
    later = NOW + timedelta(minutes=20)
    await db.account_failed("a1", 3, later, True)
    assert rest.seen()[3] == {
        "consecutive_failures": 3,
        "next_read_at": later.isoformat(),
        "failure_reported": True,
    }
    await db.handle_checked("a1", NOW)
    assert rest.seen()[2:4] == ({"id": "eq.a1"}, {"handle_checked_at": STAMP})
    await db.handle_mismatch("a1", NOW)
    assert rest.seen()[3] == {"handle_mismatch_since": STAMP}
    await db.insert_account_run({"account_id": "a1", "status": "ok"})
    assert rest.seen() == (
        "POST",
        "/rest/v1/account_runs",
        {},
        {"account_id": "a1", "status": "ok"},
        "return=minimal",
    )


async def test_lookups_are_chunked_by_50_and_quoted() -> None:
    uris = [f"at://did:plc:a/app.bsky.feed.post/{n}" for n in range(60)]
    rest = Rest([{"uri": uris[0]}], [{"uri": uris[55]}])
    assert await store(rest).stored_uris(uris) == {uris[0], uris[55]}
    assert len(rest.requests) == 2
    assert rest.seen(0)[1] == "/rest/v1/item_posts"
    assert rest.seen(0)[2]["uri"].count('"at://') == 50
    assert quoted_list(["a,b", 'c"d', "e\\f"]) == 'in.("a,b","c\\"d","e\\\\f")'

    rest = Rest([{"external_id": "https://example.com/1"}])
    found = await store(rest).existing_links(
        "s1", ["https://example.com/1", "https://example.com/2"]
    )
    assert found == {"https://example.com/1"}
    assert rest.seen()[2] == {
        "select": "external_id",
        "platform": "eq.news",
        "source_id": "eq.s1",
        "external_id": 'in.("https://example.com/1","https://example.com/2")',
    }

    rest = Rest([{"url": "https://bit.ly/a", "resolved_url": "https://example.com/a"}])
    assert await store(rest).short_links(["https://bit.ly/a"]) == {
        "https://bit.ly/a": "https://example.com/a"
    }
    assert rest.seen()[1] == "/rest/v1/short_links"
    assert await store(Rest()).stored_uris([]) == set()


async def test_ingest_posts_calls_the_function_in_chunks_of_50() -> None:
    answer = [
        {
            "post_uri": "at://did:plc:a/app.bsky.feed.post/0",
            "news_item_id": "i1",
            "item_created": True,
            "item_updated": False,
            "post_created": True,
        }
    ]
    rest = Rest(answer, [])
    rows = [row(n) for n in range(51)]
    stored = await store(rest).ingest_posts(rows)
    assert stored == [StoredPost("at://did:plc:a/app.bsky.feed.post/0", "i1", True, False, True)]
    assert rest.seen(0)[:2] == ("POST", "/rest/v1/rpc/ingest_news_posts")
    assert [len(rest.seen(n)[3]["rows"]) for n in (0, 1)] == [50, 1]


async def test_count_refresh_calls() -> None:
    rest = Rest([{"uri": "u1"}, {"uri": "u2"}], 2, httpx.Response(200, json=None))
    db = store(rest)
    since, before = NOW - timedelta(hours=48), NOW - timedelta(hours=1)
    assert await db.due_count_refresh(since, before, 1000) == ["u1", "u2"]
    assert rest.seen()[2] == {
        "select": "uri",
        "posted_at": f"gte.{since.isoformat()}",
        "counts_read_at": f"lt.{before.isoformat()}",
        "order": "counts_read_at.asc",
        "limit": "1000",
    }
    assert await db.refresh_counts([{"uri": "u1", "counts_read_at": STAMP}]) == 2
    assert rest.seen()[:2] == ("POST", "/rest/v1/rpc/refresh_post_counts")
    assert rest.seen()[3] == {"rows": [{"uri": "u1", "counts_read_at": STAMP}]}
    assert await db.refresh_counts([]) == 0


async def test_short_link_and_pending_writes() -> None:
    rest = Rest()
    db = store(rest)
    await db.save_short_link("https://bit.ly/a", "https://example.com/a")
    assert rest.seen() == (
        "POST",
        "/rest/v1/short_links",
        {"on_conflict": "url"},
        {"url": "https://bit.ly/a", "resolved_url": "https://example.com/a"},
        "resolution=ignore-duplicates,return=minimal",
    )
    await db.add_pending("at://x/p/1", "a1", "https://bit.ly/a")
    assert rest.seen() == (
        "POST",
        "/rest/v1/pending_posts",
        {"on_conflict": "uri"},
        {"uri": "at://x/p/1", "account_id": "a1", "short_url": "https://bit.ly/a"},
        "resolution=ignore-duplicates,return=minimal",
    )
    await db.bump_pending("at://x/p/1", 3)
    assert rest.seen()[:4] == (
        "PATCH",
        "/rest/v1/pending_posts",
        {"uri": 'in.("at://x/p/1")'},
        {"attempts": 3},
    )
    await db.delete_pending(["at://x/p/1", "at://x/p/2"])
    assert rest.seen()[:3] == (
        "DELETE",
        "/rest/v1/pending_posts",
        {"uri": 'in.("at://x/p/1","at://x/p/2")'},
    )
    rest = Rest(
        [
            {
                "uri": "at://x/p/1",
                "account_id": "a1",
                "short_url": "https://bit.ly/a",
                "first_seen_at": STAMP,
                "attempts": 2,
            }
        ]
    )
    assert await store(rest).list_pending() == [
        Pending("at://x/p/1", "a1", "https://bit.ly/a", NOW, 2)
    ]
    assert rest.seen()[2]["order"] == "first_seen_at.asc"


async def test_database_errors_are_typed_and_never_show_the_key() -> None:
    rest = Rest(httpx.Response(400, text=f"bad row; key {SECRET}"))
    with pytest.raises(StorageError) as failure:
        await store(rest).ingest_posts([row(1)])
    assert "400" in str(failure.value)
    assert SECRET not in str(failure.value)


# The dry-run wrapper ---------------------------------------------------------------------------


async def test_dry_run_reads_but_never_writes() -> None:
    inner = FakeNewsStore(accounts=[account("plain_card", "wapo")])
    inner.short["https://bit.ly/a"] = "https://example.com/a"
    inner.pending["u9"] = Pending("u9", "acc-wapo", "https://bit.ly/z", NOW, 1)
    await inner.ingest_posts(
        [
            {
                **row(1),
                "description": None,
                "image_url": None,
                "counts_read_at": (NOW - timedelta(hours=3)).isoformat(),
            }
        ]
    )
    inner.writes.clear()
    dry = DryRunStore(inner)
    assert [a.id for a in await dry.list_accounts()] == ["acc-wapo"]
    assert await dry.stored_uris([row(1)["uri"], "other"]) == {row(1)["uri"]}
    assert await dry.existing_links("s1", [row(1)["url"]]) == {row(1)["url"]}
    assert await dry.short_links(["https://bit.ly/a"]) == {
        "https://bit.ly/a": "https://example.com/a"
    }
    assert [p.uri for p in await dry.list_pending()] == ["u9"]
    assert await dry.due_count_refresh(NOW - timedelta(days=2), NOW - timedelta(hours=1), 10) == [
        row(1)["uri"]
    ]

    estimate = await dry.ingest_posts(
        [row(1, uri="again"), row(2), row(2, uri="twice", posted_at=NOW.isoformat())]
    )
    assert [(p.uri, p.item_created, p.item_updated, p.post_created) for p in estimate] == [
        (row(2)["uri"], True, False, True),
        ("again", False, True, True),
        ("twice", False, True, True),
    ]
    assert await dry.refresh_counts([{"uri": "u"}, {"uri": "v"}]) == 2
    await dry.save_short_link("https://bit.ly/b", "https://example.com/b")
    await dry.delete_skipped(["u1"])
    await dry.request_reread("acc-wapo", NOW)
    await dry.add_pending("u1", "acc-wapo", "https://bit.ly/c")
    await dry.bump_pending("u9", 2)
    await dry.delete_pending(["u9"])
    await dry.account_read("acc-wapo", NOW, NOW, NOW)
    await dry.account_failed("acc-wapo", 1, NOW, False)
    await dry.handle_checked("acc-wapo", NOW)
    await dry.handle_mismatch("acc-wapo", NOW)
    await dry.insert_account_run({"account_id": "acc-wapo"})
    run_id = await dry.create_run(Service.news, "test")
    assert isinstance(run_id, UUID)
    await dry.finish_run(
        run_id, RunStatus.success, RunSummary(items_seen=0, items_written=0, error_summary=None)
    )
    record = await dry.record_error(Service.news, "f" * 64, "Boom", "a.py:1", "message", "trace")
    assert (record.fingerprint, record.occurrences) == ("f" * 64, 1)
    await dry.mark_fired("f" * 64, NOW)
    assert await dry.fires_in_last_hour(NOW) == 0
    assert await dry.service_is_stale(Service.news, NOW) is False
    assert inner.writes == []
    assert len(inner.items) == 1
    assert len(inner.pending) == 1
    assert inner.runs == {}
    assert inner.errors == []
    await dry.close()
    assert inner.closed


async def test_account_read_stores_the_profile_picture_when_seen() -> None:
    """Spec 038 research R4: the picture rides on the success PATCH, only when a post was seen."""
    picture = "https://cdn.bsky.app/img/avatar/plain/did:plc:x/abc@jpeg"
    rest = Rest()
    await store(rest).account_read("a1", NOW, None, None, avatar=picture)
    assert rest.seen(0)[3]["avatar_url"] == picture
    gone = Rest()
    await store(gone).account_read("a1", NOW, None, None, avatar=None)
    assert gone.seen(0)[3]["avatar_url"] is None
    unseen = Rest()
    await store(unseen).account_read("a1", NOW, None, None)
    assert "avatar_url" not in unseen.seen(0)[3]


@pytest.mark.parametrize(
    "bad", ["http://cdn.bsky.app/a.jpg", "https://cdn.bsky.app/" + "a" * 2040, 42, ""]
)
async def test_account_read_drops_a_picture_address_the_table_would_refuse(bad: Any) -> None:
    rest = Rest()
    await store(rest).account_read("a1", NOW, None, None, avatar=bad)
    assert rest.seen(0)[3]["avatar_url"] is None


def test_clean_avatar() -> None:
    assert clean_avatar("https://cdn.bsky.app/a.jpg") == "https://cdn.bsky.app/a.jpg"
    assert clean_avatar(None) is None


def test_unseen_reads_as_its_name() -> None:
    assert repr(UNSEEN) == "UNSEEN"


# Short-link services (spec 123, contracts/database.md) -------------------------------------------


async def test_services_and_outlet_links_are_read() -> None:
    row = {"source_id": "s1", "host": "sho.test", "state": "checking"}
    rest = Rest(
        [{"host": "bit.ly", "kind": "general"}],
        [
            {**row, "links": ["https://sho.test/a"], "asked_at": STAMP, "check_requested_at": None},
            {**row, "links": [], "asked_at": None, "check_requested_at": STAMP},
        ],
        [{"url": "https://sho.test/a"}],
    )
    db = store(rest)
    when = datetime.fromisoformat(STAMP)
    assert await db.short_link_services() == {"bit.ly": "general"}
    assert await db.outlet_short_links() == [
        OutletLink("s1", "sho.test", "checking", ("https://sho.test/a",), when, None),
        OutletLink("s1", "sho.test", "checking", (), None, when),
    ]
    assert await db.skipped_links("a1", "sho.test") == ["https://sho.test/a"]
    assert [rest.seen(n)[:2] for n in range(3)] == [
        ("GET", "/rest/v1/short_link_services"),
        ("GET", "/rest/v1/outlet_short_links"),
        ("GET", "/rest/v1/skipped_links"),
    ]
    assert rest.seen(2)[2] == {
        "select": "url",
        "account_id": "eq.a1",
        "site": "eq.sho.test",
        "order": "posted_at.desc",
        "limit": "20",
    }


async def test_services_and_outlet_links_are_saved() -> None:
    rest = Rest()
    db = store(rest)
    await db.learn_service("s1", "sho.test", "https://sho.test/a", False, True)
    assert rest.seen()[1] == "/rest/v1/rpc/learn_short_link_service"
    assert rest.seen()[3] == {
        "p_source_id": "s1",
        "p_host": "sho.test",
        "p_link": "https://sho.test/a",
        "p_general": False,
        "p_reread": True,
    }
    for asked, sent in ((NOW, NOW.isoformat()), (None, None)):
        await db.save_outlet_link(OutletLink("s1", "sho.test", "set_aside", ("l",), asked, NOW))
        method, path, params, body, prefer = rest.seen()
        assert (method, path) == ("POST", "/rest/v1/outlet_short_links")
        assert params == {"on_conflict": "source_id,host"}
        assert prefer == "resolution=merge-duplicates,return=minimal"
        assert body == {
            "source_id": "s1",
            "host": "sho.test",
            "state": "set_aside",
            "links": ["l"],
            "asked_at": sent,
            "check_requested_at": None,
        }


async def test_skipped_links_are_kept_and_cleared() -> None:
    rest = Rest()
    db = store(rest)
    await db.record_skipped([])
    assert rest.requests == []
    await db.record_skipped([{"uri": "u1"}])
    assert rest.seen()[:4] == (
        "POST",
        "/rest/v1/skipped_links",
        {"on_conflict": "uri"},
        [{"uri": "u1"}],
    )
    await db.delete_skipped(["u1"])
    assert rest.seen()[:3] == ("DELETE", "/rest/v1/skipped_links", {"uri": quoted_list(["u1"])})
    await db.purge_skipped(NOW)
    assert rest.seen()[:3] == (
        "DELETE",
        "/rest/v1/skipped_links",
        {"posted_at": f"lt.{NOW.isoformat()}"},
    )


async def test_the_read_again_mark_is_set_and_cleared_only_if_it_is_older() -> None:
    rest = Rest()
    db = store(rest)
    await db.request_reread("a1", NOW)
    assert rest.seen()[2:4] == ({"id": "eq.a1"}, {"reread_requested_at": NOW.isoformat()})
    await db.reread_done("a1", NOW)
    assert rest.seen()[2:4] == (
        {"id": "eq.a1", "reread_requested_at": f"lte.{NOW.isoformat()}"},
        {"reread_requested_at": None},
    )


# Publication registry (spec 124, contracts/worker-database.md) ------------------------------------


async def test_outlets_are_read_with_their_rules_and_settings() -> None:
    rest = Rest(
        [
            {
                "id": "s1",
                "name": "The Athletic",
                "active": False,
                "source_domains": [
                    {"host": "nytimes.com", "section": "/athletic", "belongs": True}
                ],
                "source_settings": {"keep_other_sites": True},
            }
        ],
        [{"did": "did:plc:one"}],
        [{"read_through": STAMP}],
        [],
    )
    db = store(rest)
    rules = (Rule("s1", "nytimes.com", "/athletic"),)
    assert await db.outlets() == [Outlet("s1", "The Athletic", False, rules, True)]
    assert await db.listed_accounts() == {"did:plc:one"}
    assert await db.shared_read_through() == datetime.fromisoformat(STAMP)
    assert await db.shared_read_through() is None
    assert [rest.seen(n)[:2] for n in range(3)] == [
        ("GET", "/rest/v1/sources"),
        ("GET", "/rest/v1/source_accounts"),
        ("GET", "/rest/v1/shared_reads"),
    ]


async def test_shares_and_counts_are_saved() -> None:
    ready = {"story_id": "t1", "source_id": "s1", "url": "https://a.test/a", "cids": ["b", "c"]}
    created = [{"story_id": "t1", "item_created": True}, {"story_id": "t2", "item_created": False}]
    clear = [{"outlet": "hcn", "address": "hcn.org"}]
    rest = Rest(None, None, None, [ready], created, None, None, clear)
    db = store(rest)
    picture = {"story_id": "t1", "image_url": None}
    await db.count_links([{"posts": 1}])
    await db.links_counted("a1", datetime.fromisoformat(STAMP))
    await db.record_shares([{"url": "u"}])
    assert await db.ready_stories() == [ReadyStory("t1", "s1", "https://a.test/a", ("b", "c"))]
    assert await db.add_shared_stories([picture]) == 1
    await db.save_shared_read({"ok": True})
    await db.prune_shares()
    assert await db.add_clear_domains(["x.com"], ["substack.com"]) == ["hcn.org (hcn)"]
    assert [(rest.seen(n)[1], rest.seen(n)[3]) for n in range(8)] == [
        ("/rest/v1/rpc/count_source_links", {"rows": [{"posts": 1}]}),
        ("/rest/v1/source_accounts", {"links_counted_at": STAMP}),
        ("/rest/v1/rpc/record_shares", {"rows": [{"url": "u"}]}),
        ("/rest/v1/rpc/ready_stories", {}),
        ("/rest/v1/rpc/add_shared_stories", {"rows": [picture]}),
        ("/rest/v1/shared_reads", {"ok": True}),
        ("/rest/v1/rpc/prune_shares", {}),
        (
            "/rest/v1/rpc/add_clear_domains",
            {"p_platforms": ["x.com"], "p_publishing": ["substack.com"]},
        ),
    ]


async def test_a_dry_run_reads_the_registry_and_saves_nothing() -> None:
    inner = FakeNewsStore(accounts=[account("plain_card", "wapo")])
    dry = DryRunStore(inner)
    assert [o.id for o in await dry.outlets()] == ["src-wapo"]
    assert await dry.listed_accounts() == {account("plain_card", "wapo").did}
    assert await dry.shared_read_through() is None
    await dry.count_links([{}])
    await dry.links_counted("acc-wapo", NOW)
    assert await dry.add_clear_domains([], []) == []
    await dry.record_shares([{}])
    assert await dry.ready_stories() == []
    assert await dry.add_shared_stories([{}]) == 0
    await dry.save_shared_read({})
    await dry.prune_shares()
    assert inner.writes == []

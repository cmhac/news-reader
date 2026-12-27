"""One whole pass against the local Supabase stack and a fake Bluesky (spec FR-021, SC-005).

Skips when the stack is not running (`supabase start`). The database is real, with this branch's
migrations; Bluesky and the shorteners are the fakes that serve the recorded posts.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import random
import shutil
import subprocess
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest
from bsky_fakes import (
    NOW,
    POSTS,
    Clock,
    FakeBluesky,
    FakeResolver,
    FakeStream,
    entry,
    load,
    moved,
)
from news_reader_news_bluesky.ingest import Options, run_ingest
from news_reader_news_bluesky.links import canonical
from news_reader_news_bluesky.report import IngestReport
from news_reader_news_bluesky.rules import Rules
from news_reader_news_bluesky.shares import ShareReader, SharesReport
from news_reader_news_bluesky.shortlinks import Answer, Outcome
from news_reader_news_bluesky.store import PostgrestNewsStore
from news_reader_news_bluesky.stream import StreamPost
from news_reader_worker_core import WorkerSettings

pytestmark = pytest.mark.integration


def _local_status() -> dict[str, str] | None:
    if shutil.which("supabase") is None:
        return None
    try:
        out = subprocess.run(
            ["supabase", "status", "-o", "json"],
            capture_output=True,
            text=True,
            check=True,
            timeout=30,
        ).stdout
        status: dict[str, str] = json.loads(out)
    except (subprocess.SubprocessError, json.JSONDecodeError, OSError):
        return None
    return status


STATUS = _local_status()
needs_stack = pytest.mark.skipif(
    STATUS is None, reason="local Supabase stack is not running (supabase start)"
)
TAG = f"it-bsky-{os.getpid()}"
OUTLETS = {"wapo": "plain_card", "miami": "short_bit_ly"}


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def reader_token(secret: str, user_id: str) -> str:
    """A signed-in reader's token for the local stack, signed with the local stack's own secret."""
    head = _b64(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    claims = {"sub": user_id, "role": "authenticated", "aud": "authenticated", "exp": 4102444800}
    body = _b64(json.dumps(claims).encode())
    signature = hmac.new(secret.encode(), f"{head}.{body}".encode(), hashlib.sha256).digest()
    return f"{head}.{body}.{_b64(signature)}"


async def one(http: httpx.AsyncClient, table: str, row: dict[str, Any]) -> dict[str, Any]:
    response = await http.post(f"/{table}", json=row, headers={"Prefer": "return=representation"})
    response.raise_for_status()
    stored: dict[str, Any] = response.json()[0]
    return stored


async def rows(http: httpx.AsyncClient, table: str, **params: str) -> list[dict[str, Any]]:
    response = await http.get(f"/{table}", params=params)
    response.raise_for_status()
    found: list[dict[str, Any]] = response.json()
    return found


@needs_stack
async def test_a_whole_pass_against_the_local_database() -> None:
    assert STATUS is not None
    settings = WorkerSettings.from_env(
        {
            "SUPABASE_URL": STATUS["API_URL"],
            "SUPABASE_SECRET_KEY": STATUS["SECRET_KEY"],
            "POLLER_CONTACT": "https://example.org",
            "WORKER_INSTANCE": TAG,
        }
    )
    service = {"apikey": settings.service_key, "Authorization": f"Bearer {settings.service_key}"}
    clock = Clock()
    bluesky = FakeBluesky(clock)
    resolver = FakeResolver()
    reader_id = str(uuid.uuid4())

    async def pass_once() -> IngestReport:
        return await run_ingest(
            settings,
            Options(sources=tuple(f"{TAG}-{slug}" for slug in OUTLETS)),
            store=PostgrestNewsStore(settings),
            bluesky=bluesky,
            resolver=resolver,
            now=clock.now,
            monotonic=clock.monotonic,
            sleep=clock.sleep,
            rng=random.Random(1),
        )

    async with (
        httpx.AsyncClient(base_url=f"{settings.supabase_url}/rest/v1", headers=service) as http,
        httpx.AsyncClient(base_url=f"{STATUS['API_URL']}/auth/v1", headers=service) as auth,
    ):
        sources: dict[str, dict[str, Any]] = {}
        accounts: dict[str, dict[str, Any]] = {}
        try:
            for slug, fixture in OUTLETS.items():
                recorded = POSTS[fixture]
                did = recorded["post"]["author"]["did"]
                await http.delete("/source_accounts", params={"did": f"eq.{did}"})
                sources[slug] = await one(
                    http,
                    "sources",
                    {
                        "slug": f"{TAG}-{slug}",
                        "name": slug,
                        "homepage_url": f"https://{recorded['source_domain']}/",
                        "domain": recorded["source_domain"],
                        "paywalled": True,
                    },
                )
                accounts[slug] = await one(
                    http,
                    "source_accounts",
                    {
                        "source_id": sources[slug]["id"],
                        "did": did,
                        "handle": recorded["account"],
                        "evidence": "domain_handle",
                        "checked_at": clock.now().isoformat(),
                        "handle_checked_at": clock.now().isoformat(),
                    },
                )
                bluesky.handles[recorded["account"]] = did
                bluesky.feeds[did] = []
            for name, minutes in (
                ("photo_link_in_text", 40),
                ("card_no_subhead", 30),
                ("plain_card", 20),
                ("short_bit_ly", 10),
            ):
                item = moved(entry(name), minutes_ago=minutes)
                bluesky.posts[item["post"]["uri"]] = item["post"]
                bluesky.feeds[item["post"]["author"]["did"]].insert(0, item)

            first = await pass_once()
            assert not first.aborted
            assert sorted(
                (a.status, a.items_created, a.posts_recorded) for a in first.accounts
            ) == [
                ("ok", 1, 1),
                ("ok", 2, 2),
            ]

            wapo_id, miami_id = sources["wapo"]["id"], sources["miami"]["id"]
            stored = await rows(http, "items", source_id=f"in.({wapo_id},{miami_id})", select="*")
            assert len(stored) == 3 and {i["platform"] for i in stored} == {"news"}
            card = POSTS["plain_card"]["post"]["embed"]["external"]
            (plain,) = [i for i in stored if i["url"] == canonical(card["uri"])]
            assert (plain["title"], plain["description"], plain["image_url"]) == (
                card["title"],
                card["description"],
                card["thumb"],
            )
            assert plain["image_url"].startswith("https://cdn.bsky.app/")
            (short,) = [i for i in stored if i["source_id"] == miami_id]
            assert "miamiherald.com" in short["url"] and "bit.ly" not in short["url"]

            ids = ",".join(i["id"] for i in stored)
            posts = await rows(http, "item_posts", item_id=f"in.({ids})", select="*")
            assert len(posts) == 3
            assert {p["account_id"] for p in posts} == {a["id"] for a in accounts.values()}
            assert all(p["like_count"] >= 0 and p["counts_read_at"] for p in posts)

            account_ids = ",".join(a["id"] for a in accounts.values())
            runs = await rows(http, "account_runs", account_id=f"in.({account_ids})", select="*")
            assert len(runs) == 2 and {r["status"] for r in runs} == {"ok"}
            (worker_run,) = await rows(http, "worker_runs", instance=f"eq.{TAG}", select="*")
            assert worker_run["status"] == "success" and worker_run["items_written"] == 3
            cached = await rows(http, "short_links", select="*")
            assert any("miamiherald.com" in link["resolved_url"] for link in cached)
            state = await rows(http, "source_accounts", id=f"in.({account_ids})", select="*")
            assert all(s["read_through"] and s["last_success_at"] for s in state)
            assert all(s["consecutive_failures"] == 0 for s in state)

            second = await pass_once()
            assert not second.aborted
            assert [(a.items_created, a.posts_recorded) for a in second.accounts] == [
                (0, 0),
                (0, 0),
            ]
            again = await rows(http, "items", source_id=f"in.({wapo_id},{miami_id})", select="id")
            assert len(again) == 3
            assert len(await rows(http, "item_posts", item_id=f"in.({ids})", select="id")) == 3

            created = await auth.post(
                "/admin/users",
                json={"id": reader_id, "email": f"{TAG}@example.test", "email_confirm": True},
            )
            created.raise_for_status()
            # Spec 023: every reader sees every outlet's news, with no reader_sources rows.
            token = reader_token(STATUS["JWT_SECRET"], reader_id)
            async with httpx.AsyncClient(
                base_url=f"{settings.supabase_url}/rest/v1",
                headers={"apikey": STATUS["PUBLISHABLE_KEY"], "Authorization": f"Bearer {token}"},
            ) as reader:
                feed = await rows(
                    reader,
                    "feed_items",
                    source_id=f"eq.{wapo_id}",
                    select="feed_time,item",
                    order="feed_time.desc,id.desc",
                )
            assert [row["item"]["title"] for row in feed] == [
                card["title"],
                POSTS["card_no_subhead"]["post"]["embed"]["external"]["title"],
            ]
            assert all(row["item"]["source_id"] == wapo_id for row in feed)
        finally:
            await auth.delete(f"/admin/users/{reader_id}")
            for source in sources.values():
                await http.delete("/sources", params={"id": f"eq.{source['id']}"})
            await http.delete("/worker_runs", params={"instance": f"eq.{TAG}"})
            await http.delete("/short_links", params={"url": "like.*bit.ly*"})


@needs_stack
async def test_a_learned_service_brings_back_the_week_in_the_local_database() -> None:
    """Spec 123: one pass learns an unknown service, reads the week again and stores the older
    story at its own time. Links that lead elsewhere are recorded and set aside."""
    assert STATUS is not None
    settings = WorkerSettings.from_env(
        {
            "SUPABASE_URL": STATUS["API_URL"],
            "SUPABASE_SECRET_KEY": STATUS["SECRET_KEY"],
            "POLLER_CONTACT": "https://example.org",
            "WORKER_INSTANCE": f"{TAG}-learn",
        }
    )
    service = {"apikey": settings.service_key, "Authorization": f"Bearer {settings.service_key}"}
    # The database sets the read-again mark with its own clock, so this pass runs at the real time.
    clock = Clock(datetime.now(UTC).replace(second=0, microsecond=0) + timedelta(minutes=1))
    offset = (clock.start - NOW).total_seconds() / 60
    bluesky, resolver = FakeBluesky(clock), FakeResolver()
    did, domain = f"did:plc:{TAG}", f"{TAG}.test"
    sho, page = f"sho-{TAG}.test", f"page-{TAG}.test"

    async def pass_once() -> IngestReport:
        return await run_ingest(
            settings,
            Options(sources=(f"{TAG}-learn",)),
            store=PostgrestNewsStore(settings),
            bluesky=bluesky,
            resolver=resolver,
            now=clock.now,
            monotonic=clock.monotonic,
            sleep=clock.sleep,
            rng=random.Random(1),
        )

    async with httpx.AsyncClient(
        base_url=f"{settings.supabase_url}/rest/v1", headers=service
    ) as http:
        source = await one(
            http,
            "sources",
            {
                "slug": f"{TAG}-learn",
                "name": "Learn",
                "homepage_url": f"https://{domain}/",
                "domain": domain,
                "paywalled": False,
            },
        )
        try:
            made = await one(
                http,
                "source_accounts",
                {
                    "source_id": source["id"],
                    "did": did,
                    "handle": domain,
                    "evidence": "domain_handle",
                    "checked_at": clock.now().isoformat(),
                    "handle_checked_at": clock.now().isoformat(),
                    "created_at": (clock.now() - timedelta(days=30)).isoformat(),
                    "read_through": (clock.now() - timedelta(hours=1)).isoformat(),
                },
            )
            bluesky.handles[domain] = did
            bluesky.feeds[did] = []
            for key, link, minutes in (
                ("old", f"https://{sho}/old", 3 * 24 * 60),
                ("page", f"https://{page}/about", 30),
                ("new", f"https://{sho}/new", 10),
            ):
                item = moved(entry("plain_card"), minutes_ago=minutes - offset)
                item["post"]["author"]["did"] = did
                item["post"]["uri"] = f"at://{did}/app.bsky.feed.post/{key}"
                item["post"]["embed"]["external"]["uri"] = link
                bluesky.feeds[did].insert(0, item)
                resolver.unknown[link] = Answer(Outcome.led, f"https://{domain}/{key}")
            resolver.unknown[f"https://{page}/about"] = Answer(Outcome.page)

            report = await pass_once()
            assert report.aborted is None
            assert [(a.status, a.items_created) for a in report.accounts] == [("ok", 2)]
            stored = await rows(
                http, "items", source_id=f"eq.{source['id']}", select="url,feed_time"
            )
            times = {i["url"]: datetime.fromisoformat(i["feed_time"]) for i in stored}
            assert times == {
                f"https://{domain}/new": clock.start - timedelta(minutes=10),
                f"https://{domain}/old": clock.start - timedelta(days=3),
            }
            (kept,) = await rows(http, "short_link_services", host=f"eq.{sho}", select="*")
            assert kept["kind"] == "own"
            links = await rows(
                http, "outlet_short_links", source_id=f"eq.{source['id']}", select="host,state"
            )
            assert {row["host"]: row["state"] for row in links} == {
                sho: "confirmed",
                page: "set_aside",
            }
            (skipped,) = await rows(
                http, "skipped_links", account_id=f"eq.{made['id']}", select="url,site"
            )
            assert skipped == {"url": f"https://{page}/about", "site": page}
            (state,) = await rows(http, "source_accounts", id=f"eq.{made['id']}", select="*")
            assert state["reread_requested_at"] is None

            clock.elapsed += 600
            again = await pass_once()
            assert [(a.items_created, a.posts_recorded) for a in again.accounts] == [(0, 0)]
            assert len(resolver.asked) == 2
        finally:
            await http.delete("/sources", params={"id": f"eq.{source['id']}"})
            await http.delete("/short_link_services", params={"host": f"eq.{sho}"})
            await http.delete("/short_links", params={"url": f"like.*{sho}*"})
            await http.delete("/worker_runs", params={"instance": f"eq.{TAG}-learn"})


@needs_stack
async def test_a_story_shared_by_three_people_is_added_once_in_the_local_database() -> None:
    """Spec 124: the share stage alone. The third person adds the story, at the first one's time;
    a later pass and more people change nothing."""
    assert STATUS is not None
    settings = WorkerSettings.from_env(
        {
            "SUPABASE_URL": STATUS["API_URL"],
            "SUPABASE_SECRET_KEY": STATUS["SECRET_KEY"],
            "POLLER_CONTACT": "https://example.org",
        }
    )
    service = {"apikey": settings.service_key, "Authorization": f"Bearer {settings.service_key}"}
    clock = Clock(datetime.now(UTC).replace(microsecond=0))
    domain = f"{TAG}.test"
    link = f"https://www.{domain}/{clock.start:%Y/%m/%d}/storm"
    store = PostgrestNewsStore(settings)
    async with httpx.AsyncClient(
        base_url=f"{settings.supabase_url}/rest/v1", headers=service
    ) as http:
        source = await one(
            http,
            "sources",
            {
                "slug": f"{TAG}-shares",
                "name": "Example Times",
                "homepage_url": f"https://{domain}/",
                "domain": domain,
                "paywalled": False,
            },
        )
        try:
            await http.patch(
                "/source_settings",
                params={"source_id": f"eq.{source['id']}"},
                json={"shared_links": "on", "shared_since": clock.start.isoformat()},
            )

            async def share_stage(*people: str) -> SharesReport:
                stream = FakeStream()
                for n, person in enumerate(people):
                    record = load("shares.json")["link_card"]
                    record["createdAt"] = clock.now().isoformat()
                    record["embed"]["external"]["uri"] = link
                    at = clock.now() - timedelta(minutes=9 - n)
                    stream.posts.append(StreamPost(f"did:plc:{person}", at, record))
                outlets = [o for o in await store.outlets() if o.id == source["id"]]
                rules = Rules(rule for outlet in outlets for rule in outlet.rules)
                reader = ShareReader(
                    store,
                    stream,
                    FakeResolver(),
                    "k",
                    rules,
                    outlets,
                    {},
                    [],
                    clock.now,
                    lambda: 60,
                )
                report = SharesReport(clock.now())
                await reader.run(report)
                return report

            assert (await share_stage("ann", "bob", "ann")).stories_added == 0
            assert (await share_stage("cat")).stories_added == 1
            assert (await share_stage("dan", "eve")).stories_added == 0
            (item,) = await rows(
                http, "items", source_id=f"eq.{source['id']}", select="title,image_url,feed_time"
            )
            assert item["title"] == "Storm hits coast"
            assert item["image_url"].startswith(
                "https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:cat/"
            )
            first = datetime.fromisoformat(item["feed_time"])
            assert first == clock.start - timedelta(minutes=9)
            (story,) = await rows(http, "shared_stories", source_id=f"eq.{source['id']}")
            assert (story["people"], story["state"]) == (5, "added")
        finally:
            await store.close()
            await http.delete("/sources", params={"id": f"eq.{source['id']}"})

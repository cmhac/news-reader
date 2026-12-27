"""A whole pass with the real HTTP clients over one recording transport: every request goes to
Bluesky's public API, a short-link service, a short-looking address in an outlet's own post, or
the database, and nothing else (018 FR-012, FR-018, FR-047; 123 FR-003, FR-023). Stored fields hold only what the card and the post said (FR-022)."""

import copy
import json
from datetime import timedelta
from typing import Any
from uuid import uuid4

import httpx
from bsky_fakes import NOW, POSTS, REDIRECTS, SECRET, FakeStream, account, load, settings
from news_reader_news_bluesky.api import BlueskyClient, user_agent
from news_reader_news_bluesky.ingest import Options, run_ingest
from news_reader_news_bluesky.links import is_shortener
from news_reader_news_bluesky.shortlinks import Resolver
from news_reader_news_bluesky.store import PostgrestNewsStore
from news_reader_news_bluesky.stream import SERVERS, StreamPost
from test_bsky_ingest import recent

ALLOWED = {"public.api.bsky.app", "db.test"}


class Internet:
    def __init__(self) -> None:
        self.requests: list[httpx.Request] = []
        self.rows: list[dict[str, Any]] = []
        self.shared_links = "off"
        self.services: list[dict[str, str]] = []
        self.leads_to = "https://www.washingtonpost.com/learned"
        self.accounts = [account("plain_card", "wapo"), account("short_bit_ly", "miami-herald")]
        self.feeds = {
            self.accounts[0].did: [recent("plain_card", 20), recent("photo_link_in_text", 10)],
            self.accounts[1].did: [recent("short_bit_ly", 5)],
        }

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        host, path = request.url.host, request.url.path
        if host == "public.api.bsky.app":
            if path.endswith("resolveHandle"):
                handle = request.url.params["handle"]
                did = next(a.did for a in self.accounts if a.handle == handle)
                return httpx.Response(200, json={"did": did})
            return httpx.Response(200, json={"feed": self.feeds[request.url.params["actor"]]})
        if host == "sho.test":  # an unknown service in an outlet's own post
            return httpx.Response(301, headers={"location": self.leads_to})
        if is_shortener(str(request.url)):
            chain = {str(httpx.URL(hop[0])): hop for c in REDIRECTS.values() for hop in c}
            _, status, location = chain[str(request.url)]
            return httpx.Response(status, headers={"location": location})
        assert host == "db.test", f"request to a host that is not allowed: {host}"
        return self.database(request, path.removeprefix("/rest/v1"))

    def database(self, request: httpx.Request, path: str) -> httpx.Response:
        body: Any = json.loads(request.content) if request.content else None
        if path == "/source_accounts" and request.method == "GET":
            rows = [
                {
                    "id": a.id,
                    "source_id": a.source_id,
                    "did": a.did,
                    "handle": a.handle,
                    "sources": {"slug": a.source_slug, "domain": a.domain, "active": True},
                }
                for a in self.accounts
            ]
            return httpx.Response(200, json=rows)
        if path == "/sources":
            outlets: list[dict[str, Any]] = [
                {
                    "id": a.source_id,
                    "name": a.source_slug,
                    "active": True,
                    "source_domains": [{"host": a.domain, "section": "", "belongs": True}],
                    "source_settings": {
                        "keep_other_sites": False,
                        "shared_links": self.shared_links,
                    },
                }
                for a in self.accounts
            ]
            return httpx.Response(200, json=outlets)
        if path == "/short_link_services":
            return httpx.Response(200, json=self.services)
        if path in ("/rpc/ready_stories", "/rpc/add_shared_stories"):
            return httpx.Response(200, json=[])
        if path == "/worker_runs" and request.method == "POST":
            return httpx.Response(201, json=[{"id": str(uuid4())}])
        if path == "/rpc/ingest_news_posts":
            self.rows += body["rows"]
            answer = [
                {
                    "post_uri": row["uri"],
                    "news_item_id": str(uuid4()),
                    "item_created": True,
                    "item_updated": False,
                    "post_created": True,
                }
                for row in body["rows"]
            ]
            return httpx.Response(200, json=answer)
        if request.method == "GET":
            return httpx.Response(200, json=[])
        return httpx.Response(204)


async def test_a_pass_contacts_only_bluesky_the_shorteners_and_the_database() -> None:
    internet = Internet()
    transport = httpx.MockTransport(internet)
    config = settings()
    store = PostgrestNewsStore(config, transport)
    bluesky = BlueskyClient(user_agent(config), transport=transport)
    resolver = Resolver(user_agent(config), transport, spacing=0)
    report = await run_ingest(
        config, Options(), store=store, bluesky=bluesky, resolver=resolver, now=lambda: NOW
    )
    await resolver.aclose()
    await bluesky.aclose()
    await store.close()

    assert report.aborted is None
    assert [(a.status, a.items_created) for a in report.accounts] == [("ok", 1), ("ok", 1)]
    hosts = {r.url.host for r in internet.requests}
    assert hosts == {*ALLOWED, "bit.ly"}
    for request in internet.requests:
        assert request.url.host in ALLOWED or is_shortener(str(request.url))
        if request.url.host != "db.test":  # the database key goes to the database only
            assert SECRET not in str(request.headers)
    # no publisher and no image host was ever asked for anything
    assert not hosts & {"www.washingtonpost.com", "www.miamiherald.com", "cdn.bsky.app"}

    by_source = {row["source_id"]: row for row in internet.rows}
    card = POSTS["plain_card"]["post"]["embed"]["external"]
    stored = by_source["src-wapo"]
    assert set(stored) == {
        "source_id",
        "account_id",
        "author_did",
        "url",
        "title",
        "description",
        "image_url",
        "uri",
        "posted_at",
        "text",
        "like_count",
        "repost_count",
        "reply_count",
        "quote_count",
        "counts_read_at",
    }
    assert (stored["title"], stored["description"], stored["image_url"]) == (
        card["title"],
        card["description"],
        card["thumb"],
    )
    assert stored["text"] == POSTS["plain_card"]["post"]["record"]["text"]
    assert by_source["src-miami-herald"]["url"] == (
        "https://miamiherald.com/news/local/immigration/article318468759.html"
    )


async def test_a_dry_run_sends_only_reads_to_the_database() -> None:
    internet = Internet()
    transport = httpx.MockTransport(internet)
    config = settings()
    store = PostgrestNewsStore(config, transport)
    bluesky = BlueskyClient(user_agent(config), transport=transport)
    resolver = Resolver(user_agent(config), transport, spacing=0)
    report = await run_ingest(
        config,
        Options(dry_run=True),
        store=store,
        bluesky=bluesky,
        resolver=resolver,
        now=lambda: NOW,
    )
    await resolver.aclose()
    await bluesky.aclose()
    await store.close()
    assert [a.items_created for a in report.accounts] == [1, 1]
    database = [r for r in internet.requests if r.url.host == "db.test"]
    assert database
    assert {r.method for r in database} == {"GET"}
    assert internet.rows == []


async def test_an_unknown_short_link_is_the_only_new_address_contacted() -> None:
    """Of an outlet's posts, only the short-looking address is asked. The other sites, the page
    it leads to and the address in someone else's post are not, and it gets no key or cookie."""
    internet = Internet()
    own = internet.accounts[0].did
    posts = []
    for n, link in enumerate(
        (
            "https://sho.test/a",
            "https://partner.test/2026/12/a-long-story",
            "https://tracker.test/a?id=1",
            "https://10.0.0.1/a",
        )
    ):
        post = recent("plain_card", 20 + n)
        post["post"]["uri"] = f"at://{own}/app.bsky.feed.post/n{n}"
        post["post"]["embed"]["external"]["uri"] = link
        posts.append(post)
    other = recent("plain_card", 5)  # a repost of a stranger's post
    other["post"]["author"]["did"] = "did:plc:stranger"
    other["post"]["uri"] = "at://did:plc:stranger/app.bsky.feed.post/x"
    other["post"]["embed"]["external"]["uri"] = "https://stranger.test/a"
    other["reason"] = {"$type": "app.bsky.feed.defs#reasonRepost"}
    internet.feeds[own] = [*posts, other]
    transport = httpx.MockTransport(internet)
    config = settings()
    store = PostgrestNewsStore(config, transport)
    bluesky = BlueskyClient(user_agent(config), transport=transport)
    resolver = Resolver(user_agent(config), transport, spacing=0)
    await run_ingest(
        config, Options(), store=store, bluesky=bluesky, resolver=resolver, now=lambda: NOW
    )
    await resolver.aclose()
    await bluesky.aclose()
    await store.close()
    assert {r.url.host for r in internet.requests} == {*ALLOWED, "bit.ly", "sho.test"}
    asked = [r for r in internet.requests if r.url.host == "sho.test"]
    assert [str(r.url) for r in asked] == ["https://sho.test/a"]
    assert SECRET not in str(asked[0].headers)
    assert not {"cookie", "authorization", "apikey", "referer"} & set(asked[0].headers)
    assert "https://washingtonpost.com/learned" in {row["url"] for row in internet.rows}


async def test_shared_links_ask_only_an_outlets_own_service_and_store_no_person() -> None:
    """Strangers' posts: only a short link on one outlet's own service is asked. No publisher and
    no general service is, and nothing that names a person or quotes a post leaves the pass."""
    internet = Internet()
    internet.shared_links = "trial"
    internet.services = [
        {"host": "sho.test", "kind": "own"},
        {"host": "bit.ly", "kind": "general"},
    ]
    internet.leads_to = "https://www.washingtonpost.com/world/2026/12/09/learned/?u=someone"
    stream = FakeStream()
    links = (
        "https://www.washingtonpost.com/politics/2026/12/09/budget/?reader=stranger.example",
        "https://sho.test/a",
        "https://bit.ly/zzz",
        "https://stranger.test/2026/12/09/a",
    )
    for n, link in enumerate(links):
        record = copy.deepcopy(load("shares.json")["link_card"])
        record["createdAt"] = NOW.isoformat()
        record["text"] = "private words of stranger.example"
        record["embed"]["external"]["uri"] = link
        stream.posts.append(StreamPost(f"did:plc:stranger{n}", NOW - timedelta(minutes=2), record))
    transport = httpx.MockTransport(internet)
    config = settings()
    store = PostgrestNewsStore(config, transport)
    bluesky = BlueskyClient(user_agent(config), transport=transport)
    resolver = Resolver(user_agent(config), transport, spacing=0)
    report = await run_ingest(
        config,
        Options(),
        store=store,
        bluesky=bluesky,
        resolver=resolver,
        now=lambda: NOW,
        stream=stream,
        sharer_key="test-sharer-key",
    )
    await resolver.aclose()
    await bluesky.aclose()
    await store.close()
    assert {r.url.host for r in internet.requests} == {*ALLOWED, "sho.test", "bit.ly"}
    assert "https://bit.ly/zzz" not in {str(r.url) for r in internet.requests}
    sent = [r for r in internet.requests if r.url.host == "db.test"]
    (shares,) = [json.loads(r.content) for r in sent if r.url.path.endswith("/record_shares")]
    assert {row["url"] for row in shares["rows"]} == {
        "https://washingtonpost.com/politics/2026/12/09/budget",
        "https://washingtonpost.com/world/2026/12/09/learned",
    }
    written = " ".join(f"{r.url} {r.content.decode()}" for r in sent) + report.render()
    for private in ("did:plc:stranger", "stranger.example", "private words", "test-sharer-key"):
        assert private not in written
    assert "links matched 2" in report.render()
    assert set(SERVERS) == {
        "wss://jetstream.us-east.bsky.network",
        "wss://jetstream.us-west.bsky.network",
    }

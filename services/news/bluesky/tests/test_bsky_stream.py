"""Reading the public stream, against a stand-in server on this machine (spec 124, R1 and R2)."""

import json
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import parse_qs, urlsplit

from news_reader_news_bluesky.stream import PostStream, StreamPost
from websockets.asyncio.server import ServerConnection, serve
from websockets.typing import Subprotocol

START = datetime(2026, 12, 27, 15, 0, tzinfo=UTC)
Script = list[Any]


def event(minutes: float, did: str = "did:plc:one", operation: str = "create") -> str:
    payload: dict[str, Any] = {
        "did": did,
        "time": (START + timedelta(minutes=minutes)).isoformat().replace("+00:00", "Z"),
        "operation": operation,
        "collection": "app.bsky.feed.post",
    }
    if operation != "delete":
        payload["record"] = {"text": "hello"}
    return json.dumps({"$type": "message", "payload": payload})


class Server:
    """Sends its script to each reader, then hangs up or stays silent."""

    def __init__(self, script: Script, *, then: str = "close") -> None:
        self.script = script
        self.then = then
        self.cursors: list[int] = []
        self.agents: list[str] = []

    async def __call__(self, socket: ServerConnection) -> None:
        assert socket.request is not None
        self.cursors.append(int(parse_qs(urlsplit(socket.request.path).query)["cursor"][0]))
        self.agents.append(socket.request.headers["User-Agent"])
        for frame in self.script:
            await socket.send(frame)
        if self.then == "silent":
            await socket.wait_closed()


@asynccontextmanager
async def running(*servers: Server) -> AsyncIterator[list[str]]:
    open_servers = [
        await serve(s, "127.0.0.1", 0, subprotocols=[Subprotocol("xrpc.v1.json")]) for s in servers
    ]
    try:
        yield [f"ws://127.0.0.1:{next(iter(s.sockets)).getsockname()[1]}" for s in open_servers]
    finally:
        for server in open_servers:
            server.close()
            await server.wait_closed()


def micros(minutes: float) -> int:
    return int((START + timedelta(minutes=minutes)).timestamp() * 1_000_000)


def at(minutes: float) -> datetime:
    return START + timedelta(minutes=minutes)


async def test_reads_new_posts_up_to_now_and_stops() -> None:
    server = Server(
        [event(1), event(2, "did:plc:two"), event(3, operation="delete"), event(10), event(11)]
    )
    seen: list[StreamPost] = []
    async with running(server) as urls:
        read = await PostStream("NewsReader/1", urls).read(at(0), at(10), 5, seen.append)
    assert [(p.did, p.at) for p in seen] == [
        ("did:plc:one", at(1)),
        ("did:plc:two", at(2)),
        ("did:plc:one", at(10)),
    ]
    assert (read.posts_read, read.first_at, read.read_through) == (3, at(1), at(10))
    assert read.caught_up and read.error is None
    assert server.cursors == [micros(0)]
    assert server.agents == ["NewsReader/1"]


async def test_the_second_server_carries_on_where_the_first_stopped() -> None:
    first, second = Server([event(1), event(4)]), Server([event(4), event(9)])
    seen: list[StreamPost] = []
    async with running(first, second) as urls:
        read = await PostStream("x", urls).read(at(0), at(9), 5, seen.append)
    assert second.cursors == [micros(4)]
    assert read.caught_up and read.error is None
    assert read.posts_read == 4  # a post may come twice; whoever stores it ignores the repeat


async def test_what_was_read_is_kept_when_both_servers_fail() -> None:
    async with running(Server([event(1)]), Server(["not json"])) as urls:
        read = await PostStream("x", urls).read(at(0), at(9), 5, lambda _: None)
    assert not read.caught_up
    assert read.read_through == at(1)
    assert read.error == "ConnectionClosedOK"  # the first server again, with nothing new


async def test_a_reader_dropped_on_a_long_backlog_carries_on_with_both_servers_in_turn() -> None:
    first = Server([event(1), event(2)])
    second = Server([event(3)])
    async with running(first, second) as urls:

        def note(post: StreamPost) -> None:
            if post.at == at(3):
                first.script = [event(9)]

        read = await PostStream("x", urls).read(at(0), at(9), 5, note)
    assert first.cursors == [micros(0), micros(3)] and second.cursors == [micros(2)]
    assert read.caught_up and read.error is None


async def test_a_server_that_cannot_be_reached_is_an_error() -> None:
    read = await PostStream("x", ["ws://127.0.0.1:9"]).read(at(0), at(9), 5, lambda _: None)
    assert read.error is not None and read.read_through is None


async def test_silence_moves_on_to_the_next_server() -> None:
    quiet, second = Server([event(1)], then="silent"), Server([event(9)])
    async with running(quiet, second) as urls:
        read = await PostStream("x", urls, silence=0.05).read(at(0), at(9), 5, lambda _: None)
    assert read.caught_up and read.error is None


async def test_running_out_of_time_is_not_an_error() -> None:
    async with running(Server([event(1)], then="silent"), Server([event(9)])) as urls:
        read = await PostStream("x", urls).read(at(0), at(9), 0.2, lambda _: None)
    assert (read.caught_up, read.error, read.read_through) == (False, None, at(1))


async def test_time_that_ran_out_with_the_first_server_is_not_spent_on_the_second() -> None:
    ticks = iter([0.0, 0.0, 1.0, 99.0])
    clock: Callable[[], float] = lambda: next(ticks)
    second = Server([event(9)])
    async with running(Server([]), second) as urls:
        read = await PostStream("x", urls, monotonic=clock).read(at(0), at(9), 5, lambda _: None)
    assert read.error == "ConnectionClosedOK"
    assert second.cursors == []


async def test_events_without_a_time_or_a_record_are_passed_over() -> None:
    odd = json.dumps({"payload": {"did": "did:plc:one", "operation": "create"}})
    bare = json.loads(event(2))
    del bare["payload"]["record"]
    async with running(
        Server([odd, json.dumps(bare), event(3, operation="update"), event(9)])
    ) as u:
        seen: list[StreamPost] = []
        read = await PostStream("x", u).read(at(0), at(9), 5, seen.append)
    assert [p.at for p in seen] == [at(9)]
    assert read.posts_read == 1


async def test_time_that_runs_out_between_two_posts_keeps_the_first() -> None:
    ticks = iter([0.0, 0.0, 0.0, 9.0])
    clock: Callable[[], float] = lambda: next(ticks)
    async with running(Server([event(1), event(2)])) as urls:
        read = await PostStream("x", urls, monotonic=clock).read(at(0), at(9), 5, lambda _: None)
    assert (read.posts_read, read.caught_up, read.error) == (1, False, None)

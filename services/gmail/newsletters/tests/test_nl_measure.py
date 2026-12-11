"""Remote picture measuring: politeness and limits (research R4, T009)."""

from __future__ import annotations

import asyncio
import struct
import zlib

import httpx
from gmail_fakes import make_settings
from news_reader_gmail_newsletters.measure import (
    MAX_BYTES,
    RemoteMeasurer,
    user_agent,
)


def png(width: int, height: int) -> bytes:
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    chunk = b"IHDR" + ihdr
    return (
        b"\x89PNG\r\n\x1a\n"
        + struct.pack(">I", len(ihdr))
        + chunk
        + struct.pack(">I", zlib.crc32(chunk))
    )


def measurer(handler, **kw) -> RemoteMeasurer:  # type: ignore[no-untyped-def]
    return RemoteMeasurer(
        "Bot/1.0 (+ops@example.org)", transport=httpx.MockTransport(handler), **kw
    )


def test_user_agent_from_settings() -> None:
    settings = make_settings()
    agent = user_agent(settings)
    assert agent == (f"{settings.worker.user_agent_name} (+{settings.worker.user_agent_contact})")


async def test_measures_with_polite_headers() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, content=png(600, 300), headers={"set-cookie": "a=1"})

    m = measurer(handler)
    sizes = await m.measure(["https://a.example/1.png", "https://a.example/2.png"])
    await m.close()
    assert sizes == {
        "https://a.example/1.png": (600, 300),
        "https://a.example/2.png": (600, 300),
    }
    for request in seen:
        assert request.headers["user-agent"] == "Bot/1.0 (+ops@example.org)"
        assert "referer" not in request.headers
        assert "cookie" not in request.headers


async def test_errors_and_non_images_give_no_size() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/404":
            return httpx.Response(404, content=png(600, 300))
        if path == "/html":
            return httpx.Response(200, content=b"<html>hi</html>")
        if path == "/boom":
            raise httpx.ConnectError("down")
        return httpx.Response(200, content=png(500, 250))

    m = measurer(handler)
    sizes = await m.measure(
        [
            "https://a.example/404",
            "https://a.example/html",
            "https://a.example/boom",
            "https://a.example/ok",
        ]
    )
    await m.close()
    assert sizes == {"https://a.example/ok": (500, 250)}


async def test_reads_at_most_the_cap() -> None:
    streamed: list[int] = []

    class Body(httpx.AsyncByteStream):
        async def __aiter__(self):  # type: ignore[no-untyped-def]
            yield b"\x00" * 100
            for _ in range(100):
                streamed.append(1)
                yield b"\x00" * 16384

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, stream=Body())

    m = measurer(handler)
    sizes = await m.measure(["https://a.example/huge"])
    await m.close()
    assert sizes == {}
    assert len(streamed) * 16384 <= MAX_BYTES + 16384


async def test_follows_up_to_three_redirects() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        step = int(request.url.path.strip("/") or 0)
        if step < int(request.url.params.get("hops", "0")):
            hops = request.url.params["hops"]
            return httpx.Response(
                302, headers={"location": f"https://a.example/{step + 1}?hops={hops}"}
            )
        return httpx.Response(200, content=png(400, 200))

    m = measurer(handler)
    sizes = await m.measure(["https://a.example/0?hops=3", "https://a.example/0?hops=4"])
    await m.close()
    assert sizes == {"https://a.example/0?hops=3": (400, 200)}


async def test_limits_count_and_parallelism() -> None:
    running = 0
    peak = 0
    calls = 0

    async def handler(request: httpx.Request) -> httpx.Response:
        nonlocal running, peak, calls
        calls += 1
        running += 1
        peak = max(peak, running)
        await asyncio.sleep(0.01)
        running -= 1
        return httpx.Response(200, content=png(300, 150))

    m = measurer(handler)
    urls = [f"https://a.example/{n}.png" for n in range(20)]
    sizes = await m.measure(urls)
    await m.close()
    assert calls == 12
    assert peak <= 4
    assert list(sizes) == urls[:12]


async def test_slow_picture_and_letter_budget() -> None:
    async def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/slow":
            await asyncio.sleep(1)
        return httpx.Response(200, content=png(300, 150))

    m = measurer(handler, per_picture_seconds=0.05, per_letter_seconds=0.2)
    sizes = await m.measure(["https://a.example/slow", "https://a.example/fast"])
    assert sizes == {"https://a.example/fast": (300, 150)}

    async def stuck(request: httpx.Request) -> httpx.Response:
        await asyncio.sleep(5)
        return httpx.Response(200, content=png(300, 150))

    m2 = measurer(stuck, per_picture_seconds=10, per_letter_seconds=0.05)
    started = asyncio.get_running_loop().time()
    assert await m2.measure(["https://a.example/x"]) == {}
    assert asyncio.get_running_loop().time() - started < 1
    await m.close()
    await m2.close()


async def test_empty_list_makes_no_request() -> None:
    def handler(request: httpx.Request) -> httpx.Response:  # pragma: no cover
        raise AssertionError("no request expected")

    m = measurer(handler)
    assert await m.measure([]) == {}
    await m.close()

"""An HTTP transport that only ever connects to public addresses (spec 123 FR-007, research R1).

An outlet's link can name any host, and a host can point anywhere. The name is looked up here,
every address it gives must be public, and the connection goes to the address that was checked,
so a second lookup cannot give a different answer."""

from __future__ import annotations

import asyncio
import ipaddress
import socket
from collections.abc import Awaitable, Callable

import httpx

__all__ = ["PublicOnlyTransport", "Refused", "is_public"]

Lookup = Callable[[str, int], Awaitable[list[str]]]

PORTS = {"http": 80, "https": 443}
MAX_ADDRESSES = 3
# IPv6 ranges that carry an IPv4 address to somewhere else.
_CARRIERS = (
    ipaddress.ip_network("64:ff9b::/96"),
    ipaddress.ip_network("64:ff9b:1::/48"),
    ipaddress.ip_network("2002::/16"),
    ipaddress.ip_network("2001::/32"),
)


class Refused(httpx.ConnectError):
    """The address is private, reserved or on another port. Nothing was sent."""


def is_public(address: str) -> bool:
    """True for an address on the public internet. Unwraps IPv4 written inside IPv6."""
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return False
    if isinstance(ip, ipaddress.IPv6Address):
        if ip.ipv4_mapped is not None:
            return is_public(str(ip.ipv4_mapped))
        if any(ip in carrier for carrier in _CARRIERS):
            return False
    return ip.is_global and not ip.is_multicast


async def look_up(host: str, port: int) -> list[str]:
    found = await asyncio.get_running_loop().getaddrinfo(host, port, type=socket.SOCK_STREAM)
    # IPv4 first: not every host this runs on can reach IPv6.
    found.sort(key=lambda entry: entry[0] != socket.AF_INET)
    return list(dict.fromkeys(str(entry[4][0]) for entry in found))


class PublicOnlyTransport(httpx.AsyncBaseTransport):
    def __init__(
        self, inner: httpx.AsyncBaseTransport | None = None, lookup: Lookup = look_up
    ) -> None:
        # No connection is kept: two services can share an address, and a kept connection would
        # carry the other one's certificate.
        self._inner = inner or httpx.AsyncHTTPTransport(
            limits=httpx.Limits(max_keepalive_connections=0)
        )
        self._lookup = lookup

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        host = request.url.host
        standard = PORTS.get(request.url.scheme)
        port = request.url.port or standard
        if port is None or port not in PORTS.values():
            raise Refused("not a standard web port", request=request)
        try:
            addresses = await self._lookup(host, port)
        except (OSError, UnicodeError) as error:
            raise httpx.ConnectError("the name was not found", request=request) from error
        if not addresses or not all(is_public(address) for address in addresses):
            raise Refused("not a public address", request=request)
        failure: httpx.TransportError | None = None
        for address in addresses[:MAX_ADDRESSES]:
            pinned = httpx.Request(
                request.method,
                request.url.copy_with(host=address),
                headers=request.headers,  # already names the original host
                extensions={**request.extensions, "sni_hostname": host},
            )
            try:
                return await self._inner.handle_async_request(pinned)
            except (httpx.ConnectError, httpx.ConnectTimeout) as error:
                failure = error
        assert failure is not None
        raise failure

    async def aclose(self) -> None:
        await self._inner.aclose()

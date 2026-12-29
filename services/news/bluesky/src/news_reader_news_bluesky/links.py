"""Story links: canonical form, own-domain test, and which addresses are short links (spec 018
research R4; spec 123 research R3 and R4)."""

from __future__ import annotations

import re
from collections.abc import Collection
from urllib.parse import parse_qs, urlsplit

__all__ = [
    "GENERAL_HOSTS",
    "SHORTENER_HOSTS",
    "canonical",
    "host_of",
    "is_shortener",
    "looks_short",
    "on_domain",
    "service_of",
    "site_of",
    "storable",
]

# The starting set of short-link services. More are learned from outlets' own accounts (spec 123);
# `short_link_services` holds them all.
SHORTENER_HOSTS = frozenset(
    {
        "bit.ly",
        "nyti.ms",
        "on.wsj.com",
        "bloom.bg",
        "wapo.st",
        "trib.al",
        "buff.ly",
        "theatln.tc",
        "visitlink.me",
        "mrf.lu",
        "chicagotrib.net",
    }
)
_SHORTENER_PARENTS = ("visitlink.me",)

# Reviewed: services anyone can use. Any other learned service is one outlet's own until a second
# outlet uses it.
GENERAL_HOSTS = frozenset(
    {
        "bit.ly",
        "buff.ly",
        "cutt.ly",
        "dlvr.it",
        "ift.tt",
        "is.gd",
        "lnkd.in",
        "mrf.lu",
        "ow.ly",
        "rebrand.ly",
        "t.co",
        "tinyurl.com",
        "trib.al",
        "visitlink.me",
    }
)

# One short code after the host and nothing else. The longest code seen was 11 characters.
_SHORT_PATH = re.compile(r"/[^/\s]{1,15}")
_HOST_NAME = re.compile(r"[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z0-9-]*[a-z][a-z0-9-]*")
_STORABLE = re.compile(r"https?://\S+")


def host_of(url: str) -> str | None:
    """The lower-case host of a web address, without port or credentials; None when it has none."""
    try:
        parts = urlsplit(url.strip())
    except ValueError:
        return None
    if parts.scheme.lower() not in ("http", "https") or not parts.hostname:
        return None
    return parts.hostname.lower().rstrip(".") or None


def site_of(url: str) -> str | None:
    """The host without a leading `www.`: how a site is named and stored."""
    host = host_of(url)
    return host.removeprefix("www.") if host else None


def service_of(url: str) -> str | None:
    """The short-link service an address would belong to: its site, or the shared parent."""
    site = site_of(url)
    if site is None:
        return None
    return next((p for p in _SHORTENER_PARENTS if site.endswith("." + p)), site)


def is_shortener(url: str, learned: Collection[str] = ()) -> bool:
    """True when the address is on a known short-link service."""
    service = service_of(url)
    return service is not None and (service in SHORTENER_HOSTS or service in learned)


def storable(url: str) -> bool:
    """True when the database accepts the address (the `http_url` rule)."""
    return len(url) <= 2000 and _STORABLE.fullmatch(url) is not None


def looks_short(url: str) -> bool:
    """True when an unknown address may be asked where it leads (spec 123 FR-002): a named host
    on a standard port, one path part of at most 15 characters, and nothing after it."""
    if not storable(url) or "?" in url or "#" in url:
        return False
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError:
        return False
    host = host_of(url)
    return (
        host is not None
        and len(host) <= 253
        and _HOST_NAME.fullmatch(host) is not None
        and port in (None, 80, 443)
        and "@" not in parts.netloc
        and _SHORT_PATH.fullmatch(parts.path) is not None
    )


# ABC News keeps the story's number in the query: without it the address leads nowhere (spec 141).
_NUMBERED_HOSTS = frozenset({"abcnews.com", "abcnews.go.com"})


def canonical(url: str) -> str | None:
    """One form per story: https, lower-case host without `www.`, no query, fragment or
    trailing slash. None when the address is not a web address."""
    host = host_of(url)
    if host is None:
        return None
    host = host.removeprefix("www.")
    parts = urlsplit(url.strip())
    path = parts.path.rstrip("/")
    address = f"https://{host}{path or '/'}"
    if host in _NUMBERED_HOSTS:
        number = parse_qs(parts.query).get("id", [""])[0]
        if re.fullmatch(r"\d{1,20}", number):
            return f"{address}?id={number}"
    return address


def on_domain(url: str, domain: str) -> bool:
    """True when the address is on the source's domain or a subdomain of it."""
    host = host_of(url)
    base = domain.strip().lower().rstrip(".")
    if host is None or not base:
        return False
    base = base.removeprefix("www.")
    host = host.removeprefix("www.")
    return host == base or host.endswith("." + base)

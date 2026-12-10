"""Story links: canonical form, own-domain test and the link-shortener list (research R4)."""

from __future__ import annotations

from urllib.parse import urlsplit

__all__ = ["SHORTENER_HOSTS", "canonical", "host_of", "is_shortener", "on_domain"]

# Reviewed list (spec FR-013). A host that is not here is never followed.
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


def host_of(url: str) -> str | None:
    """The lower-case host of a web address, without port or credentials; None when it has none."""
    try:
        parts = urlsplit(url.strip())
    except ValueError:
        return None
    if parts.scheme.lower() not in ("http", "https") or not parts.hostname:
        return None
    return parts.hostname.lower().rstrip(".") or None


def is_shortener(url: str) -> bool:
    host = host_of(url)
    if host is None:
        return False
    return host in SHORTENER_HOSTS or any(host.endswith("." + p) for p in _SHORTENER_PARENTS)


def canonical(url: str) -> str | None:
    """One form per story: https, lower-case host without `www.`, no query, fragment or
    trailing slash. None when the address is not a web address."""
    host = host_of(url)
    if host is None:
        return None
    host = host.removeprefix("www.")
    path = urlsplit(url.strip()).path.rstrip("/")
    return f"https://{host}{path or '/'}"


def on_domain(url: str, domain: str) -> bool:
    """True when the address is on the source's domain or a subdomain of it."""
    host = host_of(url)
    base = domain.strip().lower().rstrip(".")
    if host is None or not base:
        return False
    base = base.removeprefix("www.")
    host = host.removeprefix("www.")
    return host == base or host.endswith("." + base)

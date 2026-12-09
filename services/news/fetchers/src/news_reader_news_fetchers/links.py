"""Link normalisation: the item identity is the normalised link (spec clarification)."""

from __future__ import annotations

import re
from urllib.parse import parse_qsl, quote, urlencode, urljoin, urlsplit, urlunsplit

MAX_LINK = 2000
_TRACKING = frozenset(
    {
        "fbclid",
        "gclid",
        "mc_cid",
        "mc_eid",
        "ref",
        "ref_src",
        "cmpid",
        "smid",
        "partner",
        "taid",
        "ocid",
    }
)
_DEFAULT_PORTS = {"http": 80, "https": 443}


def _is_tracking(name: str) -> bool:
    lowered = name.lower()
    return lowered.startswith("utm_") or lowered in _TRACKING


def normalise_link(href: str, base: str | None) -> str | None:
    """Absolute http(s) link without tracking parameters or fragment, or None when unusable."""
    text = re.sub(r"\s+", " ", href.strip())
    if not text or re.match(r"^[A-Za-z][\w+.-]*:///", text):
        return None
    try:
        joined = urljoin(base, text) if base else text
        parts = urlsplit(joined)
        host = parts.hostname
        port = parts.port
    except ValueError:
        return None
    scheme = parts.scheme.lower()
    if scheme not in _DEFAULT_PORTS or not host:
        return None
    netloc = host.lower()
    if ":" in netloc:  # IPv6 literal
        netloc = f"[{netloc}]"
    if port is not None and port != _DEFAULT_PORTS[scheme]:
        netloc = f"{netloc}:{port}"
    query = urlencode(
        [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if not _is_tracking(k)]
    )
    path = quote(parts.path or "/", safe="/%:@!$&'()*+,;=~-._")
    result = urlunsplit((scheme, netloc, path, query, ""))
    return result if len(result) <= MAX_LINK else None

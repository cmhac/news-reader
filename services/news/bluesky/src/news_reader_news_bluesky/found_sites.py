"""Is a site that people link to in trends a news outlet, and what is it called? Bluesky says who
runs its account and Wikidata says what it is (spec 141, research R6). No page of the site is
requested."""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Callable, Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any, Protocol
from urllib.parse import urlsplit

import httpx

from .api import BlueskyError, RateLimited
from .trend_links import UnknownSite

__all__ = [
    "CheckedSite",
    "Entry",
    "Wikidata",
    "WikidataError",
    "check_site",
    "english",
    "tidy_name",
]

WIKIDATA = "https://query.wikidata.org/sparql"
LANGUAGE_POSTS = 50
MAX_BYTES = 10 * 1024 * 1024
MAX_NAME = 200

_NEWS = re.compile(
    r"newspaper|magazine|news|broadcaster|television station|television channel|radio (station|network)"
    r"|specialty channel|cable channel|business channel|weekly|periodical",
    re.IGNORECASE,
)
_NOT_NAMED = re.compile(r"Q\d+")
_HOST = re.compile(r"[a-z0-9-]+(\.[a-z0-9-]+)+")
# Very common words of English, and of the other languages written in Latin letters that news sites
# on Bluesky use most. Words that English shares with them are in neither list.
_ENGLISH = frozenset(
    [
        "the",
        "of",
        "and",
        "to",
        "for",
        "with",
        "from",
        "after",
        "over",
        "says",
        "is",
        "are",
        "was",
        "were",
        "has",
        "have",
        "his",
        "her",
        "its",
        "their",
        "this",
        "that",
        "what",
        "why",
        "how",
        "who",
        "will",
        "new",
        "about",
        "into",
        "against",
        "by",
        "at",
        "it",
        "be",
        "not",
        "out",
        "up",
        "more",
        "than",
        "as",
        "but",
        "could",
        "would",
        "first",
        "year",
        "years",
        "people",
        "you",
        "your",
    ]
)
_OTHER = frozenset(
    [
        "der",
        "die",
        "das",
        "und",
        "von",
        "den",
        "dem",
        "ist",
        "nicht",
        "mit",
        "ein",
        "eine",
        "auf",
        "für",
        "el",
        "los",
        "las",
        "que",
        "por",
        "para",
        "una",
        "del",
        "con",
        "le",
        "les",
        "des",
        "et",
        "est",
        "dans",
        "une",
        "sur",
        "pour",
        "qui",
        "il",
        "di",
        "che",
        "della",
        "per",
        "non",
        "sono",
        "het",
        "een",
        "van",
        "niet",
        "voor",
        "och",
        "att",
        "som",
        "är",
        "på",
        "med",
        "na",
        "do",
        "da",
        "em",
        "os",
        "uma",
        "não",
        "się",
        "nie",
        "jest",
        "w",
        "z",
        "i",
        "og",
        "til",
        "af",
        "det",
    ]
)
_WORD = re.compile(r"[^\W\d_]+")


class WikidataError(Exception):
    """Wikidata could not be asked."""


class Profiles(Protocol):
    async def get_profile(self, actor: str) -> dict[str, Any]: ...
    async def recent_posts(self, did: str, limit: int) -> list[dict[str, Any]]: ...


@dataclass(frozen=True)
class Entry:
    """What Wikidata says about a site: its name if it is a news outlet, and the other sites its
    entries have."""

    name: str | None = None
    sites: frozenset[str] = frozenset()


@dataclass(frozen=True)
class CheckedSite:
    host: str
    name: str | None
    did: str | None  # the outlet's own account, kept only if the site becomes an outlet
    bluesky_verified: bool
    wikidata_news: bool
    english: bool
    clash: str | None = None

    def row(self) -> dict[str, Any]:
        return {
            "host": self.host,
            "name": self.name,
            "did": self.did,
            "bluesky_verified": self.bluesky_verified,
            "wikidata_news": self.wikidata_news,
            "english": self.english,
            "clash": self.clash,
        }


@dataclass
class _Item:
    label: str
    links: int = 0
    types: set[str] = field(default_factory=set)
    sites: set[str] = field(default_factory=set)


def _bare(url: str) -> str | None:
    host = urlsplit(url).hostname
    return host.removeprefix("www.") if host else None


class Wikidata:
    """Wikidata's public query service. It asks clients to say what they are."""

    def __init__(
        self, agent: str, timeout: float = 50.0, transport: httpx.AsyncBaseTransport | None = None
    ) -> None:
        self._client = httpx.AsyncClient(
            headers={"User-Agent": agent, "Accept": "application/sparql-results+json"},
            timeout=timeout,
            follow_redirects=False,
            transport=transport,
        )

    async def entries(self, hosts: Sequence[str]) -> dict[str, Entry]:
        """What Wikidata has for these sites, by official website. Sites it doesn't know are missing."""
        asked = [h for h in hosts if _HOST.fullmatch(h)]
        if not asked:
            return {}
        addresses = " ".join(
            f"<{scheme}://{www}{host}{end}>"
            for host in asked
            for scheme in ("http", "https")
            for www in ("", "www.")
            for end in ("", "/")
        )
        query = (
            "SELECT ?u ?i ?iLabel ?tLabel ?links ?site WHERE { VALUES ?u {" + addresses + "} "
            "?i p:P856/ps:P856 ?u . FILTER NOT EXISTS {?i wdt:P576 ?end} "
            "OPTIONAL {?i wdt:P31 ?t} OPTIONAL {?i wikibase:sitelinks ?links} "
            "OPTIONAL {?i p:P856/ps:P856 ?site} "
            'SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul" } }'
        )
        try:
            response = await self._client.post(WIKIDATA, data={"query": query, "format": "json"})
        except httpx.HTTPError as error:
            raise WikidataError(f"Wikidata failed: {type(error).__name__}") from None
        if response.is_error or len(response.content) > MAX_BYTES:
            raise WikidataError(f"{response.status_code} from Wikidata")
        try:
            rows = response.json()["results"]["bindings"]
            return self._read(rows)
        except (ValueError, KeyError, TypeError, AttributeError):
            raise WikidataError("Wikidata's answer has a shape News reader doesn't know") from None

    @staticmethod
    def _read(rows: Iterable[Mapping[str, Any]]) -> dict[str, Entry]:
        found: dict[str, dict[str, _Item]] = {}
        for row in rows:
            host = _bare(row["u"]["value"])
            if host is None:
                continue
            item = found.setdefault(host, {}).setdefault(
                row["i"]["value"], _Item(row["iLabel"]["value"])
            )
            item.links = int(row.get("links", {}).get("value", 0))
            if "tLabel" in row:
                item.types.add(row["tLabel"]["value"])
            if "site" in row and (site := _bare(row["site"]["value"])):
                item.sites.add(site)
        entries: dict[str, Entry] = {}
        for host, items in found.items():
            news = [
                i
                for i in items.values()
                if not _NOT_NAMED.fullmatch(i.label) and any(_NEWS.search(t) for t in i.types)
            ]
            best = max(news, key=lambda i: i.links, default=None)
            sites = frozenset(s for i in (news or items.values()) for s in i.sites if s != host)
            entries[host] = Entry(best.label[:MAX_NAME] if best else None, sites)
        return entries

    async def aclose(self) -> None:
        await self._client.aclose()


def tidy_name(name: object, host: str) -> str | None:
    """An account's display name as an outlet's name: without emoji, and without who writes there
    ("Liam @ GamingOnLinux")."""
    if not isinstance(name, str):
        return None
    text = name.split(" @ ")[-1]
    text = "".join(
        c
        for c in text
        if unicodedata.category(c) not in ("So", "Sk", "Cs", "Co", "Cn", "Cc", "Cf")
        and not "\ufe00" <= c <= "\ufe0f"
    )
    text = " ".join(text.split()).strip(" -|·•:,")
    if not text or text.lower() == host:
        return None
    return text[:MAX_NAME]


def _reads_english(texts: Iterable[str]) -> bool:
    """More common words of English than of other languages. Text in another alphabet has none."""
    words = [w.casefold() for text in texts for w in _WORD.findall(text)]
    return sum(w in _ENGLISH for w in words) > sum(w in _OTHER for w in words)


def _record(post: Mapping[str, Any]) -> Mapping[str, Any]:
    record = post.get("record")
    return record if isinstance(record, dict) else {}


def english(posts: Sequence[Mapping[str, Any]], titles: Sequence[str]) -> bool:
    """Four of five of the account's posts that name a language name English, and its posts and the
    headlines people link to read as English."""
    named: list[bool] = []
    for post in posts:
        langs = _record(post).get("langs")
        if isinstance(langs, list) and langs:
            named.append(any(isinstance(x, str) and x.lower().split("-")[0] == "en" for x in langs))
    texts = [str(_record(post).get("text") or "") for post in posts]
    return sum(named) * 5 >= len(named) * 4 and _reads_english([*titles, *texts])


async def check_site(
    site: UnknownSite,
    entry: Entry | None,
    bluesky: Profiles,
    owner_of: Callable[[str], str | None],
) -> CheckedSite:
    """What Bluesky and Wikidata say about a site. `owner_of` names the outlet that has an address:
    an outlet whose other site shares the Wikidata entry may be the same one."""
    try:
        profile = await bluesky.get_profile(site.host)
    except RateLimited:
        raise
    except BlueskyError as error:
        if error.status != 400:  # 400: no account has this handle
            raise
        profile = {}
    did = profile.get("did")
    verification = profile.get("verification")
    verified = (
        isinstance(did, str)
        and profile.get("handle") == site.host
        and isinstance(verification, dict)
        and verification.get("verifiedStatus") == "valid"
    )
    posts: list[dict[str, Any]] = []
    if verified and isinstance(did, str):
        posts = await bluesky.recent_posts(did, LANGUAGE_POSTS)
    known = entry or Entry()
    name = tidy_name(profile.get("displayName"), site.host) if verified else None
    clash = next((o for s in sorted(known.sites) if (o := owner_of(f"https://{s}/"))), None)
    return CheckedSite(
        host=site.host,
        name=name or known.name,
        did=did if verified and isinstance(did, str) else None,
        bluesky_verified=verified,
        wikidata_news=known.name is not None,
        english=english(posts, site.titles),
        clash=clash,
    )


def pick(sites: Iterable[UnknownSite], known: Collection[str], most: int) -> list[UnknownSite]:
    """The sites to check in this pass: the most linked ones that aren't settled."""
    left = [s for s in sites if s.host not in known]
    return sorted(left, key=lambda s: (-s.links, s.host))[:most]

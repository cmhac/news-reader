"""Check made-up senders one by one and as a whole set (spec 117 FR-011, FR-016 to FR-018)."""

from __future__ import annotations

import math
import re
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from news_reader_gmail_newsletters.detect import detect
from news_reader_newsletter_model.featurize import word_ngrams

from .grid import Slot, summary
from .recipe import LABELS
from .records import Record

__all__ = ["Giveaway", "clashes", "giveaways", "problem", "rule_of", "shortages"]

SIMILAR = 0.8
SLICE = 250  # emails compared with all the others at once
GIVEAWAY_SHARE, GIVEAWAY_RATIO, GIVEAWAY_MOST = 0.05, 20, 40
MIN_WORDS = 5

# Sites a made-up sender must not claim to be. Compared with the last two parts of its domain.
WELL_KNOWN = frozenset(
    [
        "abc.com",
        "adobe.com",
        "airbnb.com",
        "aljazeera.com",
        "amazon.com",
        "aol.com",
        "apnews.com",
        "apple.com",
        "arstechnica.com",
        "atlassian.com",
        "axios.com",
        "barnesandnoble.com",
        "bbc.com",
        "bestbuy.com",
        "bloomberg.com",
        "booking.com",
        "bostonglobe.com",
        "businessinsider.com",
        "buzzfeed.com",
        "cbsnews.com",
        "chicagotribune.com",
        "cnbc.com",
        "cnet.com",
        "cnn.com",
        "condenast.com",
        "costco.com",
        "craigslist.org",
        "dallasnews.com",
        "discord.com",
        "disney.com",
        "doordash.com",
        "dropbox.com",
        "ebay.com",
        "economist.com",
        "epicurious.com",
        "espn.com",
        "etsy.com",
        "eventbrite.com",
        "expedia.com",
        "facebook.com",
        "fastcompany.com",
        "forbes.com",
        "foxnews.com",
        "ft.com",
        "github.com",
        "glassdoor.com",
        "gmail.com",
        "goodreads.com",
        "google.com",
        "guardian.com",
        "harpers.org",
        "hbr.org",
        "homedepot.com",
        "hulu.com",
        "ikea.com",
        "indeed.com",
        "instagram.com",
        "kickstarter.com",
        "latimes.com",
        "linkedin.com",
        "lowes.com",
        "lyft.com",
        "macys.com",
        "medium.com",
        "meetup.com",
        "microsoft.com",
        "moma.org",
        "morningbrew.com",
        "msn.com",
        "nationalgeographic.com",
        "nature.com",
        "nbcnews.com",
        "netflix.com",
        "newsweek.com",
        "newyorker.com",
        "nike.com",
        "nordstrom.com",
        "notion.so",
        "npr.org",
        "nymag.com",
        "nypost.com",
        "nytimes.com",
        "outlook.com",
        "patagonia.com",
        "patreon.com",
        "paypal.com",
        "pbs.org",
        "pinterest.com",
        "politico.com",
        "propublica.org",
        "quora.com",
        "reddit.com",
        "redfin.com",
        "reuters.com",
        "rollingstone.com",
        "salesforce.com",
        "scientificamerican.com",
        "seattletimes.com",
        "sephora.com",
        "shopify.com",
        "si.edu",
        "slack.com",
        "slate.com",
        "smithsonianmag.com",
        "spotify.com",
        "squarespace.com",
        "startribune.com",
        "stripe.com",
        "target.com",
        "techcrunch.com",
        "telegraph.co.uk",
        "theatlantic.com",
        "theguardian.com",
        "theinformation.com",
        "theverge.com",
        "threads.net",
        "ticketmaster.com",
        "tiktok.com",
        "time.com",
        "tripadvisor.com",
        "twitter.com",
        "uber.com",
        "unicef.org",
        "usatoday.com",
        "venmo.com",
        "vice.com",
        "vogue.com",
        "vox.com",
        "walmart.com",
        "washingtonpost.com",
        "wayfair.com",
        "wikipedia.org",
        "williams-sonoma.com",
        "wired.com",
        "wsj.com",
        "x.com",
        "yahoo.com",
        "yelp.com",
        "youtube.com",
        "zillow.com",
        "zoom.us",
    ]
)
_LEFTOVER = re.compile(r"\{\{|\[link:|\[insert|lorem ipsum|\[your |\[name\]", re.IGNORECASE)


def rule_of(record: Record) -> int:
    """The detection rule that flags the sender: the first one, on its first email."""
    return detect(record.messages()[0]).rule


def problem(record: Record) -> str | None:
    """Why a sender can't be used on its own, or None."""
    site = ".".join(record.domain.split(".")[-2:])
    three = ".".join(record.domain.split(".")[-3:])
    if site in WELL_KNOWN or three in WELL_KNOWN:
        return "well-known site"
    if not record.display_name or not record.organization:
        return "no name"
    for mail in record.emails:
        if not mail.subject or len(mail.body.split()) < MIN_WORDS:
            return "empty email"
        if _LEFTOVER.search(mail.subject + mail.body):
            return "unfinished text"
    rules = {detect(m).rule for m in record.messages()}
    if 1 in rules:
        return "newsletter platform address"
    if 0 in rules:
        return "not flagged by the app's rules"
    return None


def _organization(record: Record) -> tuple[str, str]:
    root = ".".join(record.domain.split(".")[-2:])
    return root, re.sub(r"\W+", "", record.organization.lower())


def _similar(records: Sequence[Record]) -> list[tuple[int, int]]:
    """Pairs of senders (by place, earlier first) with emails that say nearly the same."""
    from scipy import sparse  # type: ignore[import-untyped]

    owner: list[int] = []
    rows, cols, vals = [], [], []
    index: dict[str, int] = {}
    for place, record in enumerate(records):
        for mail in record.emails:
            counts = Counter(t for t in word_ngrams(mail.body) if " " in t)
            norm = math.sqrt(sum(c * c for c in counts.values())) or 1.0
            for term, c in counts.items():
                rows.append(len(owner))
                cols.append(index.setdefault(term, len(index)))
                vals.append(c / norm)
            owner.append(place)
    x = sparse.csr_matrix((vals, (rows, cols)), shape=(len(owner), max(len(index), 1)))
    # Sliced, because most English emails share some word pair and the whole table is too big.
    found: set[tuple[int, int]] = set()
    for start in range(0, len(owner), SLICE):
        near = x[start : start + SLICE] @ x.T
        near.data[near.data < SIMILAR] = 0
        near.eliminate_zeros()
        close = near.tocoo()
        for a, b in zip(close.row.tolist(), close.col.tolist(), strict=True):
            if start + a < b:
                found.add((owner[start + a], owner[b]))
    return sorted(found)


def clashes(records: Sequence[Record]) -> dict[str, str]:
    """Senders to replace because of an earlier one: id to reason.

    ``records`` come in the order they were accepted, so a sender that is already in the set is
    kept and the newcomer goes.
    """
    out: dict[str, str] = {}
    seen: dict[str, str] = {}
    for r in records:
        unit = r.pair or r.id
        for key in _organization(r):
            if seen.setdefault(key, unit) != unit:
                out[r.id] = "organization already used"
    for a, b in _similar(records):
        if records[a].id not in out:
            out.setdefault(records[b].id, "nearly the same as another email")
    return out


@dataclass(frozen=True)
class Giveaway:
    """A word or word pair found almost only on one side."""

    term: str
    label: str
    senders: int
    other_side: int


def giveaways(records: Iterable[Record]) -> list[Giveaway]:
    seen: dict[str, Counter[str]] = {label: Counter() for label in LABELS}
    totals: Counter[str] = Counter()
    for r in records:
        totals[r.label] += 1
        text = " ".join(f"{m.subject} {m.body}" for m in r.emails)
        seen[r.label].update(set(word_ngrams(text)))
    out = []
    for label, against in (LABELS, LABELS[::-1]):
        for term, n in seen[label].items():
            m = seen[against][term]
            share, other = n / totals[label], m / max(totals[against], 1)
            if n > 1 and share >= GIVEAWAY_SHARE and share >= GIVEAWAY_RATIO * other:
                out.append(Giveaway(term, label, n, m))
    return sorted(out, key=lambda g: (-g.senders, g.term))[:GIVEAWAY_MOST]


def shortages(slots: Sequence[Slot], records: Mapping[str, Record]) -> dict[str, int]:
    """Groups that are short, and by how many. Empty when every count in the recipe is met."""
    filled = [s for s in slots if s.id in records and records[s.id].matches(s)]
    want, have = summary(list(slots)), summary(filled)
    out: dict[str, int] = {}
    for key in ("label", "topic", "type", "difficulty", "edge", "emails"):
        for name, n in want[key].items():
            missing = n - have[key].get(name, 0)
            if missing:
                out[f"{key} {name}"] = missing
    out.update(_rules_missing(slots, filled, records))
    return out


def _rules_missing(
    slots: Sequence[Slot], filled: Sequence[Slot], records: Mapping[str, Record]
) -> dict[str, int]:
    """Both labels need senders flagged by each rule from 2 to 5 (FR-011)."""
    seen: dict[str, set[int]] = defaultdict(set)
    for s in filled:
        seen[s.label].add(rule_of(records[s.id]))
    return {
        f"rule {rule} {label}": 1
        for label in sorted({s.label for s in slots})
        for rule in (2, 3, 4, 5)
        if rule not in seen[label]
    }


def lost(attempts: Iterable[Any], slots: Mapping[str, Slot]) -> dict[str, dict[str, int]]:
    """Blind-label disagreements by edge case or difficulty, with the number written (FR-015)."""
    out: dict[str, dict[str, int]] = defaultdict(lambda: {"written": 0, "disagreed": 0})
    for a in attempts:
        if a.record is not None:
            slot = slots[a.slot]
            group = out[slot.edge or f"{slot.difficulty} {slot.label}"]
            group["written"] += 1
            group["disagreed"] += a.status == "disagreed"
    return {k: dict(v) for k, v in sorted(out.items())}

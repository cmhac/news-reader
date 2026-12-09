"""The seed file: load, validate, plan, apply, export.

The file holds catalogue data plus review metadata (verification and notes) that is
not stored in the database. Every source and feed is checked against the generated
contract models; this module defines no copy of the contract's field rules.
"""

from __future__ import annotations

import datetime as dt
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import yaml
from news_reader_contracts.generated.feed_kind_schema import FeedKind
from news_reader_contracts.generated.feed_schema import Feed
from news_reader_contracts.generated.source_schema import Source
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .catalogue import Catalogue
from .validate import ValidationReport

DEFAULT_INTERVAL = 300
SUPPORTED_KINDS = ("sitemap", "rss", "atom")
PLACEHOLDER_ID = "00000000-0000-0000-0000-000000000000"
SEED_PATH = Path(__file__).resolve().parents[2] / "seed" / "sources.yaml"


class SeedError(Exception):
    """The seed file is invalid. `problems` lists every problem found."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__("; ".join(problems))
        self.problems = problems


class Verification(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["verified", "unverified"]
    checked_on: dt.date | None = None
    evidence: str = Field(min_length=1)


class SeedFeed(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: str
    url: str
    active: bool = True
    poll_interval_seconds: int = DEFAULT_INTERVAL
    verification: Verification
    notes: str | None = None


class SeedSource(BaseModel):
    model_config = ConfigDict(extra="forbid")
    slug: str
    name: str
    homepage_url: str
    domain: str
    paywalled: bool
    active: bool = True
    notes: str | None = None
    feeds: list[SeedFeed] = Field(min_length=1)


class SeedFile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: Literal[1]
    sources: list[SeedSource]


def to_source(s: SeedSource) -> Source:
    return Source(
        slug=s.slug,
        name=s.name,
        homepage_url=s.homepage_url,
        domain=s.domain,
        paywalled=s.paywalled,
        active=s.active,
    )


def to_feed(f: SeedFeed, source_id: str = PLACEHOLDER_ID) -> Feed:
    return Feed(
        source_id=source_id,
        kind=FeedKind(f.kind),
        url=f.url,
        active=f.active,
        poll_interval_seconds=f.poll_interval_seconds,
    )


def _fmt(where: str, err: ValidationError) -> list[str]:
    return [
        f"{where}: {'.'.join(str(p) for p in e['loc'])}: {e['msg']}".replace(": : ", ": ")
        for e in err.errors()
    ]


def parse_seed(text: str) -> SeedFile:
    """Parse and validate seed text. Raises SeedError listing every problem."""
    try:
        raw = yaml.safe_load(text)
    except yaml.YAMLError as exc:
        raise SeedError([f"not valid YAML: {exc}"]) from exc
    try:
        seed = SeedFile.model_validate(raw)
    except ValidationError as exc:
        raise SeedError(_fmt("seed", exc)) from exc
    problems: list[str] = []
    slugs: set[str] = set()
    for s in seed.sources:
        where = f"source {s.slug!r}"
        if s.slug in slugs:
            problems.append(f"{where}: duplicate slug")
        slugs.add(s.slug)
        try:
            to_source(s)
        except ValidationError as exc:
            problems += _fmt(where, exc)
        urls: set[str] = set()
        for f in s.feeds:
            fwhere = f"{where} feed {f.url!r}"
            if f.url in urls:
                problems.append(f"{fwhere}: duplicate feed URL for this source")
            urls.add(f.url)
            if f.kind not in SUPPORTED_KINDS:
                problems.append(
                    f"{fwhere}: kind {f.kind!r} is not supported (use sitemap, rss or atom)"
                )
            else:
                try:
                    to_feed(f)
                except ValidationError as exc:
                    problems += _fmt(fwhere, exc)
            v = f.verification
            if v.status == "verified" and v.checked_on is None:
                problems.append(f"{fwhere}: verified feeds need verification.checked_on")
    if problems:
        raise SeedError(problems)
    return seed


def load_seed(path: Path) -> SeedFile:
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as exc:
        raise SeedError([f"cannot read {path}: {exc.strerror}"]) from exc
    return parse_seed(text)


@dataclass(frozen=True)
class Change:
    action: Literal["add", "update", "unchanged"]
    what: Literal["source", "feed"]
    key: str


def _source_differs(a: Source, b: Source) -> bool:
    return any(
        getattr(a, k) != getattr(b, k)
        for k in ("name", "homepage_url", "domain", "paywalled", "active")
    )


def apply_import(seed: SeedFile, catalogue: Catalogue, *, dry_run: bool = False) -> list[Change]:
    """Upsert every source and feed. Never deletes, never touches poll state."""
    changes: list[Change] = []
    for s in seed.sources:
        wanted = to_source(s)
        existing = catalogue.get_source(s.slug)
        if existing is None:
            changes.append(Change("add", "source", s.slug))
        elif _source_differs(existing, wanted):
            changes.append(Change("update", "source", s.slug))
        else:
            changes.append(Change("unchanged", "source", s.slug))
        if existing is None:
            stored_id = PLACEHOLDER_ID if dry_run else (catalogue.upsert_source(wanted).id or "")
            current: dict[str, Feed] = {}
        else:
            if changes[-1].action == "update" and not dry_run:
                catalogue.upsert_source(wanted)
            stored_id = existing.id or ""
            current = {f.url: f for f in catalogue.list_feeds(stored_id)}
        for f in s.feeds:
            key = f"{s.slug} {f.url}"
            wanted_feed = to_feed(f, stored_id)
            old = current.get(f.url)
            if old is None:
                changes.append(Change("add", "feed", key))
            elif (old.kind, old.active, old.poll_interval_seconds) != (
                wanted_feed.kind,
                wanted_feed.active,
                wanted_feed.poll_interval_seconds,
            ):
                changes.append(Change("update", "feed", key))
            else:
                changes.append(Change("unchanged", "feed", key))
                continue
            if not dry_run:
                catalogue.upsert_feed(wanted_feed)
    return changes


def summarize(changes: list[Change]) -> str:
    lines = [f"{c.action:9} {c.what:6} {c.key}" for c in changes if c.action != "unchanged"]
    counts = {a: sum(1 for c in changes if c.action == a) for a in ("add", "update", "unchanged")}
    lines.append(
        f"added {counts['add']}, updated {counts['update']}, unchanged {counts['unchanged']}"
    )
    return "\n".join(lines)


def _rank(kind: str) -> int:
    return SUPPORTED_KINDS.index(kind) if kind in SUPPORTED_KINDS else len(SUPPORTED_KINDS)


def export_seed(catalogue: Catalogue, existing: SeedFile | None = None) -> SeedFile:
    """Build a seed from the catalogue, keeping review metadata and order from `existing`."""
    old_sources = {s.slug: s for s in existing.sources} if existing else {}
    order = {s.slug: i for i, s in enumerate(existing.sources)} if existing else {}
    sources: list[SeedSource] = []
    for src in sorted(
        catalogue.list_sources(), key=lambda s: (order.get(s.slug, len(order)), s.slug)
    ):
        previous = old_sources.get(src.slug)
        old_feeds = {f.url: f for f in previous.feeds} if previous else {}
        feed_order = {f.url: i for i, f in enumerate(previous.feeds)} if previous else {}
        feeds: list[SeedFeed] = []
        for f in sorted(
            catalogue.list_feeds(src.id or ""),
            key=lambda f: (feed_order.get(f.url, len(feed_order)), _rank(f.kind.value), f.url),
        ):
            kept = old_feeds.get(f.url)
            feeds.append(
                SeedFeed(
                    kind=f.kind.value,
                    url=f.url,
                    active=True if f.active is None else f.active,
                    poll_interval_seconds=f.poll_interval_seconds or DEFAULT_INTERVAL,
                    verification=kept.verification
                    if kept
                    else Verification(
                        status="unverified",
                        evidence="Added outside the seed file; not yet checked.",
                    ),
                    notes=kept.notes if kept else None,
                )
            )
        sources.append(
            SeedSource(
                slug=src.slug,
                name=src.name,
                homepage_url=src.homepage_url,
                domain=src.domain,
                paywalled=src.paywalled,
                active=True if src.active is None else src.active,
                notes=previous.notes if previous else None,
                feeds=feeds,
            )
        )
    return SeedFile(version=1, sources=sources)


def _feed_dict(f: SeedFeed) -> dict[str, Any]:
    out: dict[str, Any] = {"kind": f.kind, "url": f.url}
    if not f.active:
        out["active"] = False
    if f.poll_interval_seconds != DEFAULT_INTERVAL:
        out["poll_interval_seconds"] = f.poll_interval_seconds
    v: dict[str, Any] = {"status": f.verification.status}
    if f.verification.checked_on:
        v["checked_on"] = f.verification.checked_on.isoformat()
    v["evidence"] = f.verification.evidence
    out["verification"] = v
    if f.notes:
        out["notes"] = f.notes
    return out


def dump_seed(seed: SeedFile) -> str:
    sources: list[dict[str, Any]] = []
    for s in seed.sources:
        d: dict[str, Any] = {
            "slug": s.slug,
            "name": s.name,
            "homepage_url": s.homepage_url,
            "domain": s.domain,
            "paywalled": s.paywalled,
        }
        if not s.active:
            d["active"] = False
        if s.notes:
            d["notes"] = s.notes
        d["feeds"] = [_feed_dict(f) for f in s.feeds]
        sources.append(d)
    header = "# Reviewed seed list for the source catalogue. See specs/011-source-admin-seed.\n"
    body = yaml.safe_dump(
        {"version": 1, "sources": sources}, sort_keys=False, allow_unicode=True, width=100
    )
    return header + body


@dataclass(frozen=True)
class VerifyResult:
    slug: str
    url: str
    before: str
    after: str
    detail: str


def verify_seed(
    seed: SeedFile, check: Callable[[str, str], ValidationReport], today: dt.date
) -> tuple[SeedFile, list[VerifyResult]]:
    """Validate every feed in the seed. Returns the updated seed and one result per feed.

    The caller decides whether to write the updated seed; nothing is written here.
    """
    updated = seed.model_copy(deep=True)
    results: list[VerifyResult] = []
    for s in updated.sources:
        for f in s.feeds:
            report = check(f.kind, f.url)
            before = f.verification.status
            if report.ok:
                newest = report.newest.isoformat() if report.newest else "unknown"
                detail = (
                    f"source-admin check passed: {report.entries_valid} valid entries, "
                    f"newest {newest}"
                )
                f.verification = Verification(status="verified", checked_on=today, evidence=detail)
            else:
                detail = f"source-admin check failed: {report.error}"
                f.verification = Verification(
                    status="unverified", checked_on=None, evidence=f"{today.isoformat()} {detail}"
                )
            results.append(VerifyResult(s.slug, f.url, before, f.verification.status, detail))
    return updated, results

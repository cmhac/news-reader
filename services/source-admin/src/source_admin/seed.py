"""The seed file (version 2): load, validate, plan, apply, export, verify.

The file holds the starting sources and their Bluesky accounts plus review notes that are not
stored in the database. Every source and account is checked against the generated contract
models; this module defines no copy of the contract's field rules.
"""

from __future__ import annotations

import datetime as dt
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import yaml
from news_reader_contracts.generated.account_evidence_schema import AccountEvidence
from news_reader_contracts.generated.source_account_schema import SourceAccount
from news_reader_contracts.generated.source_schema import Source
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .catalogue import Catalogue
from .directory import Directory, DirectoryError, IdentityError

PLACEHOLDER_ID = "00000000-0000-0000-0000-000000000000"
SEED_PATH = Path(__file__).resolve().parents[2] / "seed" / "sources.yaml"


class SeedError(Exception):
    """The seed file is invalid. `problems` lists every problem found."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__("; ".join(problems))
        self.problems = problems


class SeedAccount(BaseModel):
    model_config = ConfigDict(extra="forbid")
    handle: str
    did: str
    evidence: Literal["domain_handle", "bluesky_verified", "unverified"]
    checked_on: dt.date
    active: bool = True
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
    accounts: list[SeedAccount] = Field(min_length=1)


class SeedFile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: Literal[2]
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


def checked_at(day: dt.date) -> str:
    return f"{day.isoformat()}T00:00:00Z"


def to_account(a: SeedAccount, source_id: str = PLACEHOLDER_ID) -> SourceAccount:
    return SourceAccount(
        source_id=source_id,
        did=a.did,
        handle=a.handle,
        active=a.active,
        evidence=AccountEvidence(a.evidence),
        checked_at=checked_at(a.checked_on),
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
    dids: set[str] = set()
    handles: set[str] = set()
    for s in seed.sources:
        where = f"source {s.slug!r}"
        if s.slug in slugs:
            problems.append(f"{where}: duplicate slug")
        slugs.add(s.slug)
        try:
            to_source(s)
        except ValidationError as exc:
            problems += _fmt(where, exc)
        for a in s.accounts:
            awhere = f"{where} account {a.handle!r}"
            if a.did in dids:
                problems.append(f"{awhere}: this account (DID) is listed twice")
            if a.handle in handles:
                problems.append(f"{awhere}: this handle is listed twice")
            dids.add(a.did)
            handles.add(a.handle)
            try:
                to_account(a)
            except ValidationError as exc:
                problems += _fmt(awhere, exc)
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
    what: Literal["source", "account"]
    key: str


def _source_differs(a: Source, b: Source) -> bool:
    return any(
        getattr(a, k) != getattr(b, k)
        for k in ("name", "homepage_url", "domain", "paywalled", "active")
    )


def apply_import(seed: SeedFile, catalogue: Catalogue, *, dry_run: bool = False) -> list[Change]:
    """Add and update every source and account. Never deletes, never touches reading health."""
    changes: list[Change] = []
    by_did = {a.did: a for a in catalogue.list_accounts()}
    for s in seed.sources:
        wanted = to_source(s)
        existing = catalogue.get_source(s.slug)
        if existing is None:
            changes.append(Change("add", "source", s.slug))
            stored_id = PLACEHOLDER_ID if dry_run else (catalogue.upsert_source(wanted).id or "")
        else:
            differs = _source_differs(existing, wanted)
            changes.append(Change("update" if differs else "unchanged", "source", s.slug))
            if differs and not dry_run:
                catalogue.upsert_source(wanted)
            stored_id = existing.id or ""
        for a in s.accounts:
            key = f"{s.slug} {a.handle}"
            new = to_account(a, stored_id)
            old = by_did.get(a.did)
            if old is None:
                changes.append(Change("add", "account", key))
                if not dry_run:
                    catalogue.insert_account(new)
                continue
            want = {
                "source_id": stored_id,
                "handle": new.handle,
                "active": new.active,
                "evidence": new.evidence,
            }
            have = {
                "source_id": old.source_id,
                "handle": old.handle,
                "active": True if old.active is None else old.active,
                "evidence": old.evidence,
            }
            if want == have:
                changes.append(Change("unchanged", "account", key))
                continue
            changes.append(Change("update", "account", key))
            if not dry_run:
                catalogue.update_account(old.id or "", {**want, "checked_at": new.checked_at})
    return changes


def summarize(changes: list[Change]) -> str:
    lines = [f"{c.action:9} {c.what:7} {c.key}" for c in changes if c.action != "unchanged"]
    counts = {a: sum(1 for c in changes if c.action == a) for a in ("add", "update", "unchanged")}
    lines.append(
        f"added {counts['add']}, updated {counts['update']}, unchanged {counts['unchanged']}"
    )
    return "\n".join(lines)


def export_seed(catalogue: Catalogue, existing: SeedFile | None = None) -> SeedFile:
    """Build a seed from the catalogue, keeping notes, check dates and order from `existing`.
    A source with no account is left out (the file lists accounts to read)."""
    old_sources = {s.slug: s for s in existing.sources} if existing else {}
    order = {s.slug: i for i, s in enumerate(existing.sources)} if existing else {}
    sources: list[SeedSource] = []
    for src in sorted(
        catalogue.list_sources(), key=lambda s: (order.get(s.slug, len(order)), s.slug)
    ):
        previous = old_sources.get(src.slug)
        kept = {a.did: a for a in previous.accounts} if previous else {}
        place = {a.did: i for i, a in enumerate(previous.accounts)} if previous else {}
        accounts = [
            SeedAccount(
                handle=a.handle,
                did=a.did,
                evidence=a.evidence.value,
                checked_on=dt.date.fromisoformat(a.checked_at[:10]),
                active=True if a.active is None else a.active,
                notes=kept[a.did].notes if a.did in kept else None,
            )
            for a in sorted(
                catalogue.list_accounts(src.id or ""),
                key=lambda a: (place.get(a.did, len(place)), a.handle),
            )
        ]
        if not accounts:
            continue
        sources.append(
            SeedSource(
                slug=src.slug,
                name=src.name,
                homepage_url=src.homepage_url,
                domain=src.domain,
                paywalled=src.paywalled,
                active=True if src.active is None else src.active,
                notes=previous.notes if previous else None,
                accounts=accounts,
            )
        )
    return SeedFile(version=2, sources=sources)


def _account_dict(a: SeedAccount) -> dict[str, Any]:
    out: dict[str, Any] = {
        "handle": a.handle,
        "did": a.did,
        "evidence": a.evidence,
        "checked_on": a.checked_on.isoformat(),
    }
    if not a.active:
        out["active"] = False
    if a.notes:
        out["notes"] = a.notes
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
        d["accounts"] = [_account_dict(a) for a in s.accounts]
        sources.append(d)
    header = (
        "# Reviewed starting list of sources and their official Bluesky accounts.\n"
        "# See specs/018-bluesky-news-ingest. Import adds and updates, never deletes.\n"
    )
    body = yaml.safe_dump(
        {"version": 2, "sources": sources}, sort_keys=False, allow_unicode=True, width=100
    )
    return header + body


@dataclass(frozen=True)
class VerifyResult:
    slug: str
    handle: str
    ok: bool
    detail: str


def verify_seed(
    seed: SeedFile, directory: Directory, today: dt.date
) -> tuple[SeedFile, list[VerifyResult]]:
    """Re-check every account against Bluesky. Returns the updated seed and one result per
    account. An account that passes gets today's date and the evidence found now; one that
    does not is left as it was. The caller decides whether to write the file."""
    updated = seed.model_copy(deep=True)
    results: list[VerifyResult] = []
    for s in updated.sources:
        for a in s.accounts:
            try:
                found = directory.look_up(a.handle, s.domain)
            except (IdentityError, DirectoryError) as exc:
                results.append(VerifyResult(s.slug, a.handle, False, str(exc)))
                continue
            if found.did != a.did:
                detail = "the handle now points at a different account than the one listed"
                results.append(VerifyResult(s.slug, a.handle, False, detail))
                continue
            a.evidence = found.evidence  # type: ignore[assignment]
            a.checked_on = today
            results.append(VerifyResult(s.slug, a.handle, True, found.evidence))
    return updated, results

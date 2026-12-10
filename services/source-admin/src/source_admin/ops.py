"""Catalogue operations used by the CLI. Every one takes a Catalogue, so tests use the fake."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlparse

from news_reader_contracts.generated.account_evidence_schema import AccountEvidence
from news_reader_contracts.generated.source_account_schema import SourceAccount
from news_reader_contracts.generated.source_schema import Source
from news_reader_news_bluesky.identity import normalize
from pydantic import ValidationError

from .catalogue import Catalogue, CatalogueError, now_iso
from .directory import Directory, DirectoryError, IdentityError
from .seed import PLACEHOLDER_ID

PROOF = {
    "domain_handle": "the handle is on the source's own domain",
    "bluesky_verified": "Bluesky shows a valid verification for the account",
}


class OpsError(Exception):
    """A command could not be carried out; the message says why and what to do."""


@dataclass
class OpResult:
    messages: list[str] = field(default_factory=list)
    problems: int = 0


def _domain_warning(homepage: str, domain: str) -> str | None:
    host = urlparse(homepage).hostname or ""
    if host == domain or host.endswith(f".{domain}"):
        return None
    return f"warning: homepage host {host or homepage} is not {domain} or under it"


def _require(cat: Catalogue, slug: str) -> Source:
    source = cat.get_source(slug)
    if source is None:
        raise OpsError(f"no source with slug {slug!r}; run `source-admin list`")
    return source


def _account(cat: Catalogue, handle: str) -> SourceAccount:
    name = normalize(handle)
    found = next((a for a in cat.list_accounts() if a.handle == name), None)
    if found is None:
        raise OpsError(f"no account with handle {name!r}; run `source-admin account list`")
    return found


def _new_source(slug: str, name: str, domain: str, homepage: str | None, paywalled: bool) -> Source:
    try:
        return Source(
            slug=slug,
            name=name,
            homepage_url=homepage or f"https://{domain}/",
            domain=domain,
            paywalled=paywalled,
            active=True,
        )
    except ValidationError as exc:
        e = exc.errors()[0]
        raise OpsError(f"source {e['loc'][0]}: {e['msg']}") from exc


def account_add(
    cat: Catalogue,
    directory: Directory,
    handle: str,
    slug: str,
    *,
    name: str | None = None,
    domain: str | None = None,
    homepage: str | None = None,
    paywalled: bool = False,
    confirm: Callable[[str], bool] = lambda _: False,
) -> OpResult:
    """Check the handle with Bluesky, then store the account; create the source first when it
    is new. All or nothing."""
    result = OpResult()
    source = cat.get_source(slug)
    draft: Source | None = None
    if source is None:
        if not name or not domain:
            raise OpsError(
                f"no source with slug {slug!r}; pass --name and --domain to create it with "
                "this account"
            )
        draft = _new_source(slug, name, domain, homepage, paywalled)
        warning = _domain_warning(draft.homepage_url, draft.domain)
        if warning:
            result.messages.append(warning)
    try:
        found = directory.look_up(handle, (source or draft).domain)  # type: ignore[union-attr]
    except (IdentityError, DirectoryError) as exc:
        raise OpsError(f"{exc}; nothing was added") from exc
    listed = next((a for a in cat.list_accounts() if a.did == found.did), None)
    if listed is not None:
        raise OpsError(f"that account is already listed as {listed.handle}; nothing was added")
    if found.evidence in PROOF:
        result.messages.append(f"proof: {PROOF[found.evidence]}")
    else:
        question = (
            f"No proof that {found.handle} is the outlet's official account (the handle is not "
            "on its domain and Bluesky shows no verification). Add it as unverified?"
        )
        if not confirm(question):
            raise OpsError("not confirmed; nothing was added (repeat with --yes to add it)")
        result.messages.append("no proof found; stored as unverified")
    stored = source or cat.upsert_source(draft)  # type: ignore[arg-type]
    try:
        cat.insert_account(
            SourceAccount(
                source_id=stored.id or PLACEHOLDER_ID,
                did=found.did,
                handle=found.handle,
                active=True,
                evidence=AccountEvidence(found.evidence),
                checked_at=now_iso(),
            )
        )
    except (CatalogueError, ValidationError) as exc:
        if source is None:
            cat.delete_source(stored.id or "")
        raise OpsError(f"could not store the account ({exc}); nothing was added") from exc
    made = f"created source {slug} and " if source is None else ""
    result.messages.append(f"{made}added account {found.handle} to {slug}")
    return result


def account_health(a: SourceAccount, slug: str) -> dict[str, Any]:
    return {
        "handle": a.handle,
        "source": slug,
        "active": True if a.active is None else a.active,
        "evidence": a.evidence.value,
        "checked": a.checked_at[:10],
        "last_success_at": a.last_success_at,
        "last_item_at": a.last_item_at,
        "consecutive_failures": a.consecutive_failures or 0,
        "handle_mismatch_since": a.handle_mismatch_since,
    }


def account_list(cat: Catalogue, slug: str | None = None) -> list[dict[str, Any]]:
    slugs = {s.id: s.slug for s in cat.list_sources()}
    only = _require(cat, slug).id if slug else None
    return [account_health(a, slugs.get(a.source_id, "?")) for a in cat.list_accounts(only)]


def account_set_active(cat: Catalogue, handle: str, active: bool) -> OpResult:
    account = _account(cat, handle)
    cat.update_account(account.id or "", {"active": active})
    return OpResult([f"{'resumed' if active else 'paused'} account {account.handle}"])


def account_remove(cat: Catalogue, handle: str) -> OpResult:
    account = _account(cat, handle)
    cat.delete_account(account.id or "")
    return OpResult([f"removed account {account.handle}; its items and post records stay"])


def account_check(
    cat: Catalogue, directory: Directory, handle: str | None = None, *, fix: bool = False
) -> OpResult:
    """Ask Bluesky where each handle points now. `fix` clears a mismatch that has gone away
    and follows an account that changed its handle to one that still has proof."""
    result = OpResult()
    domains = {s.id: s.domain for s in cat.list_sources()}
    accounts = [_account(cat, handle)] if handle else cat.list_accounts()
    for a in accounts:
        try:
            line = _check_one(cat, directory, a, domains.get(a.source_id, ""), fix)
        except (DirectoryError, IdentityError) as exc:
            line = f"problem  {a.handle}: {exc}"
        result.problems += line.startswith("problem")
        result.messages.append(line)
    return result


def _check_one(
    cat: Catalogue, directory: Directory, a: SourceAccount, domain: str, fix: bool
) -> str:
    did = directory.resolve(a.handle)
    if did == a.did:
        if a.handle_mismatch_since is None:
            return f"ok       {a.handle}"
        if not fix:
            return f"problem  {a.handle}: resolves correctly again; run with --fix to resume it"
        cat.update_account(a.id or "", {"handle_mismatch_since": None})
        return f"fixed    {a.handle}: the mismatch is cleared and reading resumes"
    what = "no longer resolves" if did is None else "now points at a different account"
    if not fix:
        return f"problem  {a.handle}: {what}"
    current = directory.handle_of(a.did)
    if current is None or current == a.handle:
        return f"problem  {a.handle}: {what}; remove it or add the right account"
    found = directory.look_up(current, domain)
    if found.did != a.did or found.evidence not in PROOF:
        return f"problem  {a.handle}: the account now uses {current}, which has no proof"
    cat.update_account(
        a.id or "",
        {
            "handle": current,
            "evidence": AccountEvidence(found.evidence),
            "checked_at": now_iso(),
            "handle_mismatch_since": None,
        },
    )
    return f"fixed    {a.handle}: the account now uses {current}; stored"


def list_sources(cat: Catalogue, *, inactive: bool = False) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for s in cat.list_sources():
        active = True if s.active is None else s.active
        if inactive and active:
            continue
        rows.append(
            {
                "slug": s.slug,
                "name": s.name,
                "domain": s.domain,
                "paywalled": s.paywalled,
                "active": active,
                "accounts": len(cat.list_accounts(s.id or "")),
            }
        )
    return rows


def inspect_source(cat: Catalogue, slug: str) -> dict[str, Any]:
    s = _require(cat, slug)
    return {
        "slug": s.slug,
        "name": s.name,
        "homepage_url": s.homepage_url,
        "domain": s.domain,
        "paywalled": s.paywalled,
        "active": True if s.active is None else s.active,
        "accounts": [account_health(a, s.slug) for a in cat.list_accounts(s.id or "")],
    }


def edit_source(
    cat: Catalogue,
    slug: str,
    *,
    name: str | None = None,
    homepage: str | None = None,
    domain: str | None = None,
    paywalled: bool | None = None,
) -> OpResult:
    s = _require(cat, slug)
    result = OpResult()
    changes = {"name": name, "homepage_url": homepage, "domain": domain, "paywalled": paywalled}
    update = {k: v for k, v in changes.items() if v is not None}
    if not update:
        raise OpsError("nothing to change; pass --name, --homepage, --domain or --paywalled")
    try:
        edited = Source.model_validate({**s.model_dump(exclude_none=True), **update})
    except ValidationError as exc:
        e = exc.errors()[0]
        raise OpsError(f"source {e['loc'][0]}: {e['msg']}") from exc
    if domain and domain != s.domain:
        result.messages.append(
            f"warning: domain changed from {s.domain} to {domain}; only links on the new "
            "domain become items from now on"
        )
    warning = _domain_warning(edited.homepage_url, edited.domain)
    if warning:
        result.messages.append(warning)
    cat.upsert_source(edited)
    result.messages.append(f"updated source {slug}")
    return result


def set_active(cat: Catalogue, slug: str, active: bool) -> OpResult:
    """Pause or resume a source: none of its accounts is read while it is paused."""
    s = _require(cat, slug)
    cat.upsert_source(s.model_copy(update={"active": active}))
    return OpResult([f"{'resumed' if active else 'paused'} source {slug}"])


def remove_source(cat: Catalogue, slug: str, confirm_slug: str | None) -> OpResult:
    s = _require(cat, slug)
    accounts = len(cat.list_accounts(s.id or ""))
    items = cat.count_items(s.id or "")
    if confirm_slug != slug:
        raise OpsError(
            f"removing {slug!r} deletes its {accounts} account(s) and {items} stored item(s) "
            f"with their post records for good. Pause it instead to keep them, or repeat with "
            f"--confirm-slug {slug}"
        )
    cat.delete_source(s.id or "")
    return OpResult([f"removed source {slug}: {accounts} account(s) and {items} item(s) deleted"])

"""What one pass did, per account, and its printed form (contracts/cli.md). Never prints a
secret, a full link or post text: only handles, slugs, hosts and counts."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field

from .shares import SharesReport

__all__ = ["AccountReport", "IngestReport"]


@dataclass
class AccountReport:
    handle: str
    source: str
    status: str = "ok"  # ok, error, handle_mismatch
    posts_seen: int = 0
    items_created: int = 0
    items_updated: int = 0
    posts_recorded: int = 0
    skipped: Counter[str] = field(default_factory=Counter)
    error: str | None = None
    http_status: int | None = None

    def line(self) -> str:
        head = f"account {self.handle} ({self.source})"
        if self.status == "handle_mismatch":
            return f"{head}: skipped: the handle now points at a different account"
        if self.status == "error":
            return f"{head}: failed: {self.error or 'error'}"
        text = (
            f"{head}: posts {self.posts_seen}, items new {self.items_created}, "
            f"updated {self.items_updated}, posts recorded {self.posts_recorded}"
        )
        if self.skipped:
            reasons = ", ".join(
                f"{reason.replace('_', ' ')} {count}"
                for reason, count in sorted(self.skipped.items())
            )
            text += f"; skipped: {reasons}"
        return text


@dataclass
class IngestReport:
    dry_run: bool = False
    accounts: list[AccountReport] = field(default_factory=list)
    backing_off: int = 0
    off_domain_hosts: Counter[str] = field(default_factory=Counter)
    pending_new: int = 0
    pending_retried: int = 0
    pending_expired: int = 0
    counts_refreshed: int = 0
    counts_failed: int = 0
    services_learned: list[str] = field(default_factory=list)
    services_set_aside: list[str] = field(default_factory=list)
    domains_added: list[str] = field(default_factory=list)
    shares: SharesReport | None = None
    stopped_by_budget: bool = False
    stopped_by_rate_limit: bool = False
    aborted: str | None = None

    @property
    def posts_seen(self) -> int:
        return sum(a.posts_seen for a in self.accounts)

    @property
    def items_created(self) -> int:
        return sum(a.items_created for a in self.accounts)

    def render(self) -> str:
        head = "ingest (dry run, nothing written)" if self.dry_run else "ingest"
        ok = sum(1 for a in self.accounts if a.status == "ok")
        lines = [
            (
                f"{head}: accounts read {len(self.accounts)}, ok {ok}, "
                f"failed {len(self.accounts) - ok}, skipped (backing off) {self.backing_off}"
            )
        ]
        lines += [account.line() for account in self.accounts]
        if self.off_domain_hosts:
            hosts = ", ".join(f"{h} {n}" for h, n in sorted(self.off_domain_hosts.items()))
            lines.append(f"{head}: off-domain hosts: {hosts}")
        lines.append(
            f"{head}: short links pending {self.pending_new}, retried {self.pending_retried}, "
            f"expired {self.pending_expired}"
        )
        if self.services_learned or self.services_set_aside:
            learned = ", ".join(sorted(set(self.services_learned))) or "none"
            aside = ", ".join(sorted(set(self.services_set_aside))) or "none"
            lines.append(f"{head}: short-link services learned {learned}; set aside {aside}")
        lines.append(
            f"{head}: counts refreshed {self.counts_refreshed}, failed {self.counts_failed}"
        )
        if self.domains_added:
            lines.append(f"{head}: domains added {', '.join(self.domains_added)}")
        if self.shares:
            lines.append(f"{head}: {self.shares.line()}")
        lines.append(f"{head}: stopped by budget: {'yes' if self.stopped_by_budget else 'no'}")
        if self.stopped_by_rate_limit:
            lines.append(f"{head}: stopped early: Bluesky asked us to slow down")
        if self.aborted:
            lines.append(f"ingest aborted: {self.aborted}")
        return "\n".join(lines)

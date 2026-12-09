"""List, approve and reject newsletter senders until the sender screens exist (FR-016)."""

from __future__ import annotations

from datetime import UTC, datetime

from .store import GmailStore, Sender

__all__ = ["decide", "format_sender", "list_senders"]


def format_sender(sender: Sender) -> str:
    name = f" ({sender.display_name})" if sender.display_name else ""
    return (
        f"{sender.id}  reader {sender.owner_id[:8]}  {sender.status:<8}  "
        f"{sender.detected_as:<8}  {sender.address}{name}"
    )


async def list_senders(storage: GmailStore, reader: str | None, status: str | None) -> list[str]:
    return [format_sender(s) for s in await storage.list_senders(reader, status)]


async def decide(storage: GmailStore, status: str, sender_ids: list[str]) -> list[str]:
    """Approve or reject senders. Returns the ids that did not exist."""
    missing: list[str] = []
    for sender_id in sender_ids:
        if not await storage.decide_sender(sender_id, status, datetime.now(UTC)):
            missing.append(sender_id)
    return missing

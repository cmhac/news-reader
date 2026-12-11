"""Gmail REST access over an injected transport (research D1). Writes only labels and the UNREAD
flag (spec 040); never deletes, trashes or archives."""

from __future__ import annotations

import base64
import logging
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Protocol

import httpx

from .pacing import COSTS, Pacer, PacingDeadline

__all__ = [
    "GmailAuthRefused",
    "GmailClient",
    "GmailErrorDetail",
    "GmailRequestError",
    "GoogleAccess",
    "GoogleUnavailable",
    "GrantRevoked",
    "HistoryChanges",
    "HistoryExpired",
    "decode_base64url",
]

log = logging.getLogger("news_reader_gmail_newsletters.gmail")

BASE_URL = "https://gmail.googleapis.com/gmail/v1/users/me"
_PAGE = 500
_MAX_IDS = 5000
_MAX_LINE = 500
# 403 reasons that mean "slow down" rather than "not allowed" (research D2).
RATE_REASONS = frozenset({"userRateLimitExceeded", "rateLimitExceeded", "dailyLimitExceeded"})
# Refusals that a short wait can clear: worth one wait and repeat per reader (spec 022 D5).
_RETRY_REASONS = frozenset({"userRateLimitExceeded", "rateLimitExceeded"})
_RETRY_WAIT_SECONDS = 60.0


@dataclass(frozen=True)
class GmailErrorDetail:
    """What Google said when it refused a request (data-model.md). Never tokens or mail content."""

    kind: str  # profile, list, history, message, attachment
    status: int  # HTTP status, 0 when the request never got an answer
    reason: str
    message: str

    def line(self) -> str:
        head = f"gmail {self.kind} {self.status}" + (f" {self.reason}" if self.reason else "")
        return f"{head}: {self.message}"[:_MAX_LINE]


def _kind(endpoint: str, method: str = "GET") -> str:
    if endpoint == "/profile":
        return "profile"
    if endpoint == "/labels":
        return "label_create" if method == "POST" else "labels"
    if endpoint == "/messages/batchModify":
        return "batch_modify"
    if endpoint.endswith("/modify"):
        return "modify"
    if endpoint == "/history":
        return "history"
    if endpoint == "/messages":
        return "list"
    return "attachment" if "/attachments/" in endpoint else "message"


def _detail(kind: str, response: httpx.Response) -> GmailErrorDetail:
    """Read Google's standard error body, or an excerpt of whatever came back (research D1)."""
    try:
        data = response.json()
    except ValueError:
        data = None
    error = data.get("error") if isinstance(data, dict) else None
    reason = message = ""
    if isinstance(error, dict):
        errors = error.get("errors")
        first = errors[0] if isinstance(errors, list) and errors else {}
        reason = str(first.get("reason") or "") if isinstance(first, dict) else ""
        reason = reason or str(error.get("status") or "")
        message = str(error.get("message") or "")
    else:
        message = " ".join(response.text.split())
    return GmailErrorDetail(kind, response.status_code, reason, message[:_MAX_LINE] or "no body")


class GoogleAccess(Protocol):
    """Turns a reader's stored credential into a short-lived access token (spec 015)."""

    async def access_token(self, owner_id: str) -> str: ...


class GrantRevoked(Exception):
    """Google refused the stored credential as revoked or expired."""


class GoogleUnavailable(Exception):
    """Google could not be reached, or asked us to slow down."""

    def __init__(
        self,
        message: str,
        retry_after_seconds: float | None = None,
        detail: GmailErrorDetail | None = None,
    ) -> None:
        super().__init__(message)
        self.retry_after_seconds = retry_after_seconds
        self.detail = detail


class HistoryExpired(Exception):
    """Gmail no longer has history from the stored position (HTTP 404)."""


class GmailRequestError(Exception):
    """Any other refusal. The text is Google's detail line, never content."""

    def __init__(self, detail: GmailErrorDetail) -> None:
        super().__init__(detail.line())
        self.detail = detail
        self.status = detail.status


class GmailAuthRefused(Exception):
    """Gmail answered 401: the access token was not accepted for this request."""

    def __init__(self, detail: GmailErrorDetail) -> None:
        super().__init__(detail.line())
        self.detail = detail


def _worth_one_wait(error: GoogleUnavailable) -> bool:
    detail = error.detail
    return detail is not None and (
        detail.status == 429 or (detail.status == 403 and detail.reason in _RETRY_REASONS)
    )


@dataclass
class HistoryChanges:
    """What changed since a history position (spec 040 research R10)."""

    added: list[str]  # new message ids, oldest first
    read: list[str]  # messages whose final UNREAD change was a removal
    unread: list[str]  # messages whose final UNREAD change was an addition
    latest: str


def decode_base64url(data: str) -> bytes:
    return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))


class GmailClient:
    def __init__(
        self,
        token: str,
        transport: httpx.AsyncBaseTransport | None = None,
        timeout: float = 30,
        pacer: Pacer | None = None,
    ) -> None:
        self._pacer = pacer
        self._retried = False
        self._client = httpx.AsyncClient(
            base_url=BASE_URL,
            headers={"Authorization": f"Bearer {token}"},
            timeout=timeout,
            transport=transport,
        )

    async def close(self) -> None:
        await self._client.aclose()

    @property
    def units_spent(self) -> int:
        return self._pacer.units_spent if self._pacer else 0

    @property
    def seconds_waited(self) -> float:
        return self._pacer.seconds_waited if self._pacer else 0.0

    async def _get(self, endpoint: str, params: Mapping[str, str] | None = None) -> Any:
        return await self._call("GET", endpoint, params, None)

    async def _post(self, endpoint: str, body: Mapping[str, Any]) -> Any:
        return await self._call("POST", endpoint, None, body)

    async def _call(
        self,
        method: str,
        endpoint: str,
        params: Mapping[str, str] | None,
        body: Mapping[str, Any] | None,
    ) -> Any:
        try:
            return await self._paced(method, endpoint, params, body)
        except GoogleUnavailable as error:
            if self._pacer is None or self._retried or not _worth_one_wait(error):
                raise
            self._retried = True
            wait = max(_RETRY_WAIT_SECONDS, error.retry_after_seconds or 0)
            log.warning("gmail asked to slow down, waiting %.0fs once: %s", wait, error)
            try:
                await self._pacer.pause(wait)
            except PacingDeadline:
                raise error from None
            return await self._paced(method, endpoint, params, body)

    async def _paced(
        self,
        method: str,
        endpoint: str,
        params: Mapping[str, str] | None,
        body: Mapping[str, Any] | None,
    ) -> Any:
        kind = _kind(endpoint, method)
        if self._pacer is not None:
            await self._pacer.charge(COSTS[kind])
        try:
            response = await self._client.request(method, endpoint, params=params, json=body)
        except httpx.HTTPError as error:
            failed = GmailErrorDetail(kind, 0, "", f"request failed: {type(error).__name__}")
            raise GoogleUnavailable(failed.line(), detail=failed) from None
        status = response.status_code
        if status < 400:
            return response.json() if response.content else None
        if status == 404 and endpoint == "/history":
            raise HistoryExpired(endpoint)
        detail = _detail(kind, response)
        if status == 429 or status >= 500 or (status == 403 and detail.reason in RATE_REASONS):
            retry = response.headers.get("Retry-After", "")
            raise GoogleUnavailable(
                detail.line(), float(retry) if retry.isdigit() else None, detail
            )
        if status == 401:
            raise GmailAuthRefused(detail)
        raise GmailRequestError(detail)

    async def profile(self) -> dict[str, str]:
        data = await self._get("/profile")
        return {"email": data["emailAddress"], "history_id": str(data["historyId"])}

    async def list_messages(self, query: str) -> list[str]:
        """Message ids matching the query, newest first as Gmail returns them."""
        ids: list[str] = []
        page: str | None = None
        while len(ids) < _MAX_IDS:
            params = {"q": query, "maxResults": str(_PAGE)}
            if page:
                params["pageToken"] = page
            data = await self._get("/messages", params)
            ids.extend(item["id"] for item in data.get("messages", []))
            page = data.get("nextPageToken")
            if not page:
                break
        return ids

    async def list_history(self, start_history_id: str) -> tuple[list[str], str]:
        """Ids of messages added since the position, oldest first, and the newest position."""
        changes = await self._history(start_history_id, ("messageAdded",))
        return changes.added, changes.latest

    async def list_changes(self, start_history_id: str) -> HistoryChanges:
        """New messages and read-state changes since the position (spec 040)."""
        return await self._history(start_history_id, ("messageAdded", "labelAdded", "labelRemoved"))

    async def _history(self, start_history_id: str, types: tuple[str, ...]) -> HistoryChanges:
        ids: list[str] = []
        state: dict[str, bool] = {}  # message id -> read, last change wins
        latest = start_history_id
        page: str | None = None
        while True:
            params: dict[str, str | list[str]] = {
                "startHistoryId": start_history_id,
                "historyTypes": list(types),
                "maxResults": str(_PAGE),
            }
            if page:
                params["pageToken"] = page
            data = await self._get("/history", httpx.QueryParams(params))
            latest = str(data.get("historyId", latest))
            for record in data.get("history", []):
                ids.extend(added["message"]["id"] for added in record.get("messagesAdded", []))
                for key, now_read in (("labelsRemoved", True), ("labelsAdded", False)):
                    for change in record.get(key, []):
                        if "UNREAD" in change.get("labelIds", []):
                            message_id = change["message"]["id"]
                            state.pop(message_id, None)  # keep history order for the last change
                            state[message_id] = now_read
            page = data.get("nextPageToken")
            if not page:
                break
        read = [m for m, is_read in state.items() if is_read][:_MAX_IDS]
        unread = [m for m, is_read in state.items() if not is_read][:_MAX_IDS]
        return HistoryChanges(list(dict.fromkeys(ids)), read, unread, latest)

    async def get_message(self, message_id: str) -> dict[str, Any] | None:
        """The full message, or None when it is gone (deleted since it was listed)."""
        try:
            return dict(await self._get(f"/messages/{message_id}", {"format": "full"}))
        except GmailRequestError as error:
            if error.status == 404:
                return None
            raise

    async def get_attachment(self, message_id: str, attachment_id: str) -> bytes:
        data = await self._get(f"/messages/{message_id}/attachments/{attachment_id}")
        return decode_base64url(data["data"])

    # writes (spec 040): labels and the UNREAD flag only -----------------------------------------

    async def list_labels(self) -> list[dict[str, str]]:
        data = await self._get("/labels")
        return [
            {"id": str(label["id"]), "name": str(label.get("name", ""))}
            for label in data.get("labels", [])
        ]

    async def create_label(self, name: str) -> str:
        data = await self._post(
            "/labels",
            {"name": name, "labelListVisibility": "labelShow", "messageListVisibility": "show"},
        )
        return str(data["id"])

    async def modify(self, message_id: str, add: list[str], remove: list[str]) -> None:
        await self._post(
            f"/messages/{message_id}/modify", {"addLabelIds": add, "removeLabelIds": remove}
        )

    async def batch_modify(self, message_ids: list[str], add: list[str], remove: list[str]) -> None:
        await self._post(
            "/messages/batchModify",
            {"ids": message_ids, "addLabelIds": add, "removeLabelIds": remove},
        )

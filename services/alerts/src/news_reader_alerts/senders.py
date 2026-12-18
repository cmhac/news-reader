"""Sending one alert to one device: Web Push (VAPID) and Firebase Cloud Messaging HTTP v1
(research R1, R4, R5; contracts/push-payload.md)."""

from __future__ import annotations

import asyncio
import enum
import time
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Any, Final, Protocol

import httpx

from .message import TAG, TITLE, body, payload, payload_bytes
from .store import Device

__all__ = [
    "FCM_SCOPE",
    "TTL_SECONDS",
    "FcmSender",
    "Outcome",
    "Result",
    "Sender",
    "WebPushSender",
    "google_token",
    "pywebpush_send",
]

TTL_SECONDS: Final = 6 * 60 * 60
FCM_SCOPE: Final = "https://www.googleapis.com/auth/firebase.messaging"
GONE_STATUS: Final = frozenset({404, 410})


class Outcome(enum.Enum):
    SENT = "sent"
    GONE = "gone"  # the address no longer works: stop sending to it
    RETRY = "retry"  # a passing problem: try again on the next run


@dataclass(frozen=True)
class Result:
    outcome: Outcome
    detail: str = ""


class Sender(Protocol):
    async def send(self, device: Device, count: int, badge: bool) -> Result: ...


# --- Web Push ---------------------------------------------------------------------------------

WebPushCall = Callable[..., Any]


def pywebpush_send(**kwargs: Any) -> int:
    """Calls pywebpush and returns the push service's status code (no exception for 4xx/5xx)."""
    from pywebpush import WebPushException, webpush  # type: ignore[import-untyped]

    try:
        response = webpush(**kwargs)
    except WebPushException as error:
        return int(getattr(error.response, "status_code", 0) or 0)
    return int(getattr(response, "status_code", 201))


class WebPushSender:
    def __init__(self, private_key: str, subject: str, call: Callable[..., int] = pywebpush_send):
        self._key = private_key
        self._subject = subject
        self._call = call

    async def send(self, device: Device, count: int, badge: bool) -> Result:
        try:
            status = await asyncio.to_thread(
                self._call,
                subscription_info={
                    "endpoint": device.endpoint,
                    "keys": {"p256dh": device.p256dh or "", "auth": device.auth or ""},
                },
                data=payload_bytes(count, badge),
                vapid_private_key=self._key,
                vapid_claims={"sub": self._subject},
                ttl=TTL_SECONDS,
                headers={"Urgency": "normal", "Topic": TAG},
                timeout=20,
            )
        except Exception as error:  # noqa: BLE001 - network or encryption trouble: next run
            return Result(Outcome.RETRY, type(error).__name__)
        if 200 <= status < 300:
            return Result(Outcome.SENT)
        if status in GONE_STATUS:
            return Result(Outcome.GONE, f"web push {status}")
        return Result(Outcome.RETRY, f"web push {status}")


# --- Firebase Cloud Messaging -----------------------------------------------------------------


def google_token(account: Mapping[str, Any]) -> tuple[str, float]:
    """A short-lived access token for FCM from the service account, and when it expires."""
    from google.auth.transport.requests import Request
    from google.oauth2 import service_account

    credentials = service_account.Credentials.from_service_account_info(  # type: ignore[no-untyped-call]
        dict(account), scopes=[FCM_SCOPE]
    )
    credentials.refresh(Request())
    expiry = credentials.expiry.timestamp() if credentials.expiry else time.time() + 300
    return str(credentials.token), expiry


def fcm_message(token: str, count: int, badge: bool) -> dict[str, Any]:
    data = {
        key: str(value).lower() if isinstance(value, bool) else str(value)
        for key, value in payload(count, badge).items()
    }
    notification: dict[str, Any] = {"tag": TAG}
    if badge:
        notification["notification_count"] = count
    return {
        "message": {
            "token": token,
            "notification": {"title": TITLE, "body": body(count)},
            "data": data,
            "android": {
                "priority": "NORMAL",
                "ttl": f"{TTL_SECONDS}s",
                "notification": notification,
            },
        }
    }


class FcmSender:
    def __init__(
        self,
        account: Mapping[str, Any],
        client: httpx.AsyncClient,
        token: Callable[[Mapping[str, Any]], tuple[str, float]] = google_token,
        clock: Callable[[], float] = time.time,
    ) -> None:
        self._account = account
        self._client = client
        self._token_source = token
        self._clock = clock
        self._token: tuple[str, float] | None = None
        self._url = f"https://fcm.googleapis.com/v1/projects/{account['project_id']}/messages:send"

    async def _access_token(self) -> str:
        if self._token is None or self._token[1] - 60 <= self._clock():
            self._token = await asyncio.to_thread(self._token_source, self._account)
        return self._token[0]

    async def send(self, device: Device, count: int, badge: bool) -> Result:
        try:
            token = await self._access_token()
            response = await self._client.post(
                self._url,
                json=fcm_message(device.endpoint, count, badge),
                headers={"Authorization": f"Bearer {token}"},
            )
        except Exception as error:  # noqa: BLE001 - auth or network trouble: next run
            return Result(Outcome.RETRY, type(error).__name__)
        if response.is_success:
            return Result(Outcome.SENT)
        if response.status_code == 404 or _bad_token(response):
            return Result(Outcome.GONE, f"fcm {response.status_code}")
        return Result(Outcome.RETRY, f"fcm {response.status_code}")


def _bad_token(response: httpx.Response) -> bool:
    """FCM answers 400 INVALID_ARGUMENT for a token that is not a registration token."""
    if response.status_code != 400:
        return False
    try:
        error = response.json().get("error", {})
    except ValueError:
        return False
    return error.get("status") == "INVALID_ARGUMENT" and "registration token" in str(
        error.get("message", "")
    )

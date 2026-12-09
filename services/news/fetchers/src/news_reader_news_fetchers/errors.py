"""Failure classes and messages that never carry secrets, headers or response bodies."""

from __future__ import annotations

import re
from enum import Enum
from urllib.parse import urlsplit

MAX_MESSAGE = 2000


class FailureClass(str, Enum):
    TIMEOUT = "timeout"
    CONNECTION = "connection"
    BLOCKED = "blocked"
    RATE_LIMITED = "rate_limited"
    SERVER_ERROR = "server_error"
    NOT_FOUND = "not_found"
    NOT_A_FEED = "not_a_feed"
    PARSE_ERROR = "parse_error"


_LABEL = {
    FailureClass.TIMEOUT: "timed out",
    FailureClass.CONNECTION: "connection failed",
    FailureClass.BLOCKED: "blocked",
    FailureClass.RATE_LIMITED: "rate limited",
    FailureClass.SERVER_ERROR: "server error",
    FailureClass.NOT_FOUND: "not found",
    FailureClass.NOT_A_FEED: "not a feed",
    FailureClass.PARSE_ERROR: "could not be parsed",
}
_URL = re.compile(r"https?://\S+")


def host_of(url: str) -> str:
    try:
        return urlsplit(url).hostname or "unknown host"
    except ValueError:
        return "unknown host"


def safe_text(text: str) -> str:
    """Replace every URL in `text` by its host so credentials, tokens and queries never leak."""
    return _URL.sub(lambda m: host_of(m.group(0)), text)[:MAX_MESSAGE]


def safe_message(
    failure_class: FailureClass, url: str, status: int | None = None, detail: str | None = None
) -> str:
    parts = [f"{host_of(url)} {_LABEL[failure_class]}"]
    if status is not None:
        parts.append(f"(HTTP {status})")
    message = " ".join(parts)
    if detail:
        message += f": {safe_text(detail)}"
    return message[:MAX_MESSAGE]


class FetchFailure(Exception):
    """A fetch that failed in a known way. The message is already safe to log and store."""

    def __init__(
        self,
        failure_class: FailureClass,
        message: str,
        http_status: int | None = None,
        final_url: str | None = None,
    ) -> None:
        super().__init__(message)
        self.failure_class = failure_class
        self.message = message
        self.http_status = http_status
        self.final_url = final_url

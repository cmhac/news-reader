"""Gmail message JSON to a parsed message (research D7)."""

from __future__ import annotations

import html as html_text
from dataclasses import dataclass, field
from datetime import UTC, datetime
from email.header import decode_header, make_header
from email.utils import parseaddr
from typing import Any

from .gmail import decode_base64url

__all__ = ["Attachment", "MessageParseError", "ParsedMessage", "parse_message"]


class MessageParseError(ValueError):
    """The message could not be read. The text never holds mail content."""


@dataclass(frozen=True)
class Attachment:
    attachment_id: str | None
    data: bytes | None
    content_type: str
    content_id: str | None
    size: int


@dataclass(frozen=True)
class ParsedMessage:
    gmail_id: str
    received_at: datetime
    from_address: str
    from_name: str | None
    subject: str
    headers: dict[str, list[str]] = field(repr=False)
    text: str = field(repr=False)
    html: str | None = field(repr=False)
    attachments: list[Attachment] = field(default_factory=list, repr=False)
    message_id: str | None = None
    # Gmail's short plain-text excerpt, unescaped, one line, at most 200 characters (spec 052).
    snippet: str = ""


MAX_MESSAGE_ID = 998  # RFC 5322 line limit


def _message_id(headers: dict[str, list[str]]) -> str | None:
    """The Message-ID header without angle brackets (spec 035), or None if missing or unusable."""
    value = (headers.get("message-id") or [""])[0].strip().strip("<>").strip()
    return value if 0 < len(value) <= MAX_MESSAGE_ID else None


MAX_SNIPPET = 200


def _snippet(raw: dict[str, Any]) -> str:
    """Gmail's `snippet` as plain text: entities decoded, whitespace collapsed, cut to 200."""
    value = html_text.unescape(str(raw.get("snippet") or ""))
    return " ".join(value.split())[:MAX_SNIPPET]


def _decode_header(value: str) -> str:
    try:
        return str(make_header(decode_header(value)))
    except (ValueError, LookupError):
        return value


def _charset(part: dict[str, Any]) -> str:
    for header in part.get("headers", []):
        if header["name"].lower() == "content-type" and "charset=" in header["value"].lower():
            tail = header["value"].lower().split("charset=", 1)[1]
            return str(tail.split(";")[0].strip(' "'))
    return "utf-8"


def _text(part: dict[str, Any]) -> str:
    raw = decode_base64url(part["body"]["data"])
    try:
        return raw.decode(_charset(part), errors="replace")
    except LookupError:
        return raw.decode("utf-8", errors="replace")


def _part_header(part: dict[str, Any], name: str) -> str | None:
    for header in part.get("headers", []):
        if header["name"].lower() == name:
            return str(header["value"])
    return None


def _walk(part: dict[str, Any]) -> list[dict[str, Any]]:
    found = [part]
    for child in part.get("parts", []):
        found.extend(_walk(child))
    return found


def parse_message(raw: dict[str, Any]) -> ParsedMessage:
    try:
        payload = raw["payload"]
        headers: dict[str, list[str]] = {}
        for header in payload.get("headers", []):
            headers.setdefault(header["name"].lower(), []).append(_decode_header(header["value"]))
        name, address = parseaddr((headers.get("from") or [""])[0])
        if "@" not in address:
            raise MessageParseError("message has no sender address")
        received = datetime.fromtimestamp(int(raw["internalDate"]) / 1000, UTC)
        text = ""
        html: str | None = None
        attachments: list[Attachment] = []
        for part in _walk(payload):
            mime = str(part.get("mimeType", ""))
            body = part.get("body", {})
            disposition = (_part_header(part, "content-disposition") or "").lower()
            content_id = _part_header(part, "content-id")
            is_attachment = bool(part.get("filename")) or content_id is not None
            if mime.startswith("image/") and (body.get("attachmentId") or body.get("data")):
                attachments.append(
                    Attachment(
                        body.get("attachmentId"),
                        decode_base64url(body["data"]) if body.get("data") else None,
                        mime,
                        content_id.strip("<> ") if content_id else None,
                        int(body.get("size", 0)),
                    )
                )
            elif (
                mime == "text/plain"
                and body.get("data")
                and not text
                and "attachment" not in disposition
            ):
                text = _text(part)
            elif mime == "text/html" and body.get("data") and html is None and not is_attachment:
                html = _text(part)
        return ParsedMessage(
            gmail_id=str(raw["id"]),
            received_at=received,
            from_address=address.lower(),
            from_name=_decode_header(name).strip() or None,
            subject=(headers.get("subject") or [""])[0].strip(),
            headers=headers,
            text=text,
            html=html,
            attachments=attachments,
            message_id=_message_id(headers),
            snippet=_snippet(raw),
        )
    except MessageParseError:
        raise
    except (KeyError, ValueError, TypeError) as error:
        raise MessageParseError(f"message could not be parsed: {type(error).__name__}") from None

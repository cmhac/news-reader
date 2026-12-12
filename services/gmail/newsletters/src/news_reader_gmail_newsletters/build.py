"""A parsed message to a raw newsletter item and its body (research D7, D8)."""

from __future__ import annotations

from datetime import UTC, datetime
from html import escape

from news_reader_contracts.generated.raw_item_schema import RawItem

from .message import ParsedMessage
from .preview import choose_preview

__all__ = ["body_html", "build_raw", "gmail_link", "plain_description", "too_large_html"]

NO_SUBJECT = "(no subject)"


def gmail_link(gmail_id: str) -> str:
    return f"https://mail.google.com/mail/u/0/#all/{gmail_id}"


def _stamp(moment: datetime) -> str:
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def plain_description(message: ParsedMessage) -> str | None:
    """The feed preview: preheader, first real paragraph, then Gmail's snippet (spec 060)."""
    return choose_preview(message.html, message.text, message.subject, message.snippet)


TOO_LARGE_NOTE = "<p>This email is too large to show here."


def too_large_html(gmail_id: str) -> str:
    link = escape(gmail_link(gmail_id), quote=True)
    return f'{TOO_LARGE_NOTE} <a href="{link}">Open it in Gmail</a>.</p>'


def body_html(message: ParsedMessage, max_bytes: int) -> str:
    if message.html is not None:
        html = message.html
    else:
        paragraphs = [p for p in message.text.replace("\r\n", "\n").split("\n\n") if p.strip()]
        html = "".join(f"<p>{escape(p.strip()).replace(chr(10), '<br>')}</p>" for p in paragraphs)
        html = html or "<p></p>"
    if len(html.encode("utf-8")) > max_bytes:
        return too_large_html(message.gmail_id)
    return html


def build_raw(message: ParsedMessage, html: str) -> RawItem:
    title = message.subject[:3000] or NO_SUBJECT
    return RawItem.model_validate(
        {
            "platform": "newsletter",
            "external_id": message.gmail_id,
            "url": gmail_link(message.gmail_id),
            "title": title,
            "description": plain_description(message),
            "published_at": _stamp(message.received_at),
            "sender_address": message.from_address,
            "html": html,
        }
    )

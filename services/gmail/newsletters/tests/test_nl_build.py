from __future__ import annotations

from datetime import UTC, datetime

from gmail_fakes import make_raw
from news_reader_gmail_newsletters.build import (
    body_html,
    build_raw,
    gmail_link,
    plain_description,
    too_large_html,
)
from news_reader_gmail_newsletters.message import parse_message
from news_reader_worker_core import ItemContext, to_item


def msg(**kwargs: object):  # type: ignore[no-untyped-def]
    return parse_message(make_raw("abc123", **kwargs))  # type: ignore[arg-type]


def test_item_fields_and_conversion() -> None:
    body = "Body text here, long enough to be a real first paragraph."
    m = msg(subject="Hello", text=body, html=f"<p>{body}</p>")
    raw = build_raw(m, body_html(m, 1000))
    item = to_item(
        raw,
        ItemContext(
            now=datetime(2026, 12, 9, 12, tzinfo=UTC),
            owner_id="11111111-1111-4111-8111-111111111111",
            sender_id="33333333-3333-4333-8333-333333333333",
        ),
    )
    root = item.root
    assert root.platform == "newsletter"
    assert root.external_id == "abc123"
    assert root.title == "Hello"
    assert root.description == "Body text here, long enough to be a real first paragraph."
    assert str(root.url) == gmail_link("abc123") == "https://mail.google.com/mail/u/0/#all/abc123"


def test_empty_subject_and_long_subject() -> None:
    m = msg(subject="")
    assert build_raw(m, "<p>x</p>").root.title == "(no subject)"
    m = msg(subject="x" * 5000)
    assert len(build_raw(m, "<p>x</p>").root.title) == 3000


def test_description_uses_the_preview_rules() -> None:
    text = "View this post on the web at https://example.com/p\n\nThe first real paragraph of it."
    html = (
        '<div style="display:none">The teaser the editors wrote</div>'
        "<p>The first real paragraph of the plain email body.</p>"
    )
    assert plain_description(msg(text=text, html=html)) == "The teaser the editors wrote"
    assert plain_description(msg(text="  a  b\n\nc  ")) is None
    long = plain_description(msg(text=None, html=f"<p>{'word ' * 200}</p>"))
    assert long is not None and len(long) <= 200 and long.endswith("word…")
    assert build_raw(msg(text=None), "<p>x</p>").root.description is None


def test_plain_text_becomes_escaped_paragraphs() -> None:
    html = body_html(msg(text="One <b>\nline\r\n\r\nTwo & more"), 10_000)
    assert html == "<p>One &lt;b&gt;<br>line</p><p>Two &amp; more</p>"
    assert body_html(msg(text="   "), 10_000) == "<p></p>"


def test_html_is_kept_as_received_and_too_large_is_replaced() -> None:
    big = "<p>" + "x" * 5000 + "</p>"
    assert body_html(msg(html=big), 10_000) == big
    replaced = body_html(msg(html=big), 100)
    assert replaced == too_large_html("abc123")
    assert 'href="https://mail.google.com/mail/u/0/#all/abc123"' in replaced
    assert body_html(msg(text="y" * 200, html=None), 50) == too_large_html("abc123")

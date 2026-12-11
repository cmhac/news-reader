from __future__ import annotations

import pytest
from gmail_fakes import b64, image_part, make_raw, ms
from news_reader_gmail_newsletters.message import MessageParseError, parse_message


def test_headers_text_html_and_time() -> None:
    raw = make_raw(
        "m1",
        sender="=?utf-8?B?RMOpbGljaWE=?= <Hello@News.Example.com>",
        subject="=?utf-8?Q?Caf=C3=A9_news?=",
        text="plain",
        html="<p>rich</p>",
        headers={"List-Id": "<a.b>", "X-Thing": "1"},
        when_ms=ms(2),
    )
    m = parse_message(raw)
    assert m.gmail_id == "m1"
    assert m.from_address == "hello@news.example.com"
    assert m.from_name == "Délicia"
    assert m.subject == "Café news"
    assert m.text == "plain" and m.html == "<p>rich</p>"
    assert m.headers["list-id"] == ["<a.b>"]
    assert m.received_at.year == 2026


def test_first_text_part_wins_and_attachments_are_not_body() -> None:
    raw = make_raw("m1", text="first")
    raw["payload"]["parts"].append(
        {"mimeType": "text/plain", "body": {"data": b64("second"), "size": 6}}
    )
    raw["payload"]["parts"].append(
        {
            "mimeType": "text/html",
            "filename": "doc.html",
            "headers": [{"name": "Content-Disposition", "value": "attachment"}],
            "body": {"data": b64("<p>attached</p>"), "size": 15},
        }
    )
    m = parse_message(raw)
    assert m.text == "first"
    assert m.html is None


def test_attachment_disposition_text_is_skipped() -> None:
    raw = make_raw("m1", text=None)
    raw["payload"]["parts"].append(
        {
            "mimeType": "text/plain",
            "headers": [{"name": "Content-Disposition", "value": "attachment; filename=a.txt"}],
            "body": {"data": b64("file"), "size": 4},
        }
    )
    assert parse_message(raw).text == ""


def test_images_by_attachment_id_and_inline_data() -> None:
    raw = make_raw(
        "m1",
        images=[
            image_part("logo", attachment_id="a1", size=7),
            image_part(None, attachment_id=None, data=b"png", size=3),
        ],
    )
    first, second = parse_message(raw).attachments
    assert (first.attachment_id, first.content_id, first.data, first.size) == (
        "a1",
        "logo",
        None,
        7,
    )
    assert (second.attachment_id, second.content_id, second.data) == (None, None, b"png")


def test_unknown_charset_falls_back_and_bad_header_stays_raw() -> None:
    raw = make_raw("m1", text=None)
    raw["payload"]["parts"].append(
        {
            "mimeType": "text/plain",
            "headers": [{"name": "Content-Type", "value": 'text/plain; charset="nope-1"'}],
            "body": {"data": b64("héllo"), "size": 5},
        }
    )
    raw["payload"]["headers"].append({"name": "X-Bad", "value": "=?bogus-charset?q?x?="})
    m = parse_message(raw)
    assert m.text == "héllo"
    assert m.headers["x-bad"]


@pytest.mark.parametrize(
    "mutate",
    [
        lambda r: r["payload"]["headers"].clear(),
        lambda r: r.pop("internalDate"),
        lambda r: r.pop("payload"),
        lambda r: r.update(internalDate="soon"),
    ],
)
def test_broken_messages_raise_without_content(mutate: object) -> None:
    raw = make_raw("m1", subject="secret subject")
    mutate(raw)  # type: ignore[operator]
    with pytest.raises(MessageParseError) as raised:
        parse_message(raw)
    assert "secret" not in str(raised.value)


def test_message_without_text_or_html_is_empty() -> None:
    m = parse_message(make_raw("m1", text=None))
    assert m.text == "" and m.html is None


def test_repr_hides_content() -> None:
    assert "secret" not in repr(parse_message(make_raw("m1", text="secret body")))


def test_content_type_without_a_charset_defaults_to_utf8() -> None:
    raw = make_raw("m1", text=None)
    raw["payload"]["parts"].append(
        {
            "mimeType": "text/plain",
            "headers": [{"name": "Content-Type", "value": "text/plain"}],
            "body": {"data": b64("plain"), "size": 5},
        }
    )
    assert parse_message(raw).text == "plain"


@pytest.mark.parametrize(
    ("header", "expected"),
    [
        ("<CAF=abc+1@mail.example.com>", "CAF=abc+1@mail.example.com"),
        ("  <spaced@example.com>  ", "spaced@example.com"),
        ("bare@example.com", "bare@example.com"),
        ("<>", None),
        ("   ", None),
        ("<" + "x" * 999 + ">", None),
        ("<" + "x" * 998 + ">", "x" * 998),
    ],
)
def test_message_id_header(header: str, expected: str | None) -> None:
    assert parse_message(make_raw("m1", headers={"Message-ID": header})).message_id == expected


def test_message_without_message_id() -> None:
    assert parse_message(make_raw("m1")).message_id is None

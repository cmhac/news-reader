from __future__ import annotations

import pytest
from news_reader_news_fetchers.errors import FailureClass
from news_reader_news_fetchers.xmlsafe import NotAFeed, kids, local, parse_xml, text_of

RSS = "<rss><channel><item><title>{}</title></item></channel></rss>"


def title_of(parsed: object) -> str:
    root = parsed.root  # type: ignore[attr-defined]
    item = kids(kids(root, "channel")[0], "item")[0]
    return text_of(kids(item, "title")[0])


def test_utf8_plain() -> None:
    parsed = parse_xml(RSS.format("Café").encode(), None)
    assert title_of(parsed) == "Café"
    assert not parsed.partial and not parsed.truncated


def test_utf8_body_declared_latin1() -> None:
    body = ('<?xml version="1.0" encoding="ISO-8859-1"?>' + RSS.format("Café ’")).encode()
    assert title_of(parse_xml(body, None)) == "Café ’"


def test_latin1_body_declared_latin1() -> None:
    body = ('<?xml version="1.0" encoding="ISO-8859-1"?>' + RSS.format("Café")).encode("latin-1")
    assert title_of(parse_xml(body, None)) == "Café"


def test_latin1_body_declared_by_header() -> None:
    body = RSS.format("Café").encode("latin-1")
    assert title_of(parse_xml(body, "application/rss+xml; charset=ISO-8859-1")) == "Café"


def test_cp1252_fallback() -> None:
    body = RSS.format("it’s").encode("cp1252")
    assert title_of(parse_xml(body, None)) == "it’s"


def test_unknown_declared_encoding_falls_back() -> None:
    body = ('<?xml version="1.0" encoding="x-bogus"?>' + RSS.format("Café")).encode("latin-1")
    assert title_of(parse_xml(body, "text/xml; charset=also-bogus")) == "Café"


def test_utf16_with_bom() -> None:
    body = ('<?xml version="1.0" encoding="UTF-16"?>' + RSS.format("Hi")).encode("utf-16")
    assert title_of(parse_xml(body, None)) == "Hi"


def test_utf8_bom() -> None:
    assert title_of(parse_xml(b"\xef\xbb\xbf" + RSS.format("Hi").encode(), None)) == "Hi"


def test_truncated_document_is_partial() -> None:
    body = b"<rss><channel><item><title>One</title></item><item><title>Tw"
    parsed = parse_xml(body, None)
    assert parsed.partial and parsed.truncated
    assert local(parsed.root) == "rss"
    assert len(kids(kids(parsed.root, "channel")[0], "item")) == 2


def test_bad_character_is_partial_but_not_truncated() -> None:
    body = b"<rss><channel><item><title>A &bogus; B</title></item></channel></rss>"
    parsed = parse_xml(body, None)
    assert parsed.partial and not parsed.truncated


def test_external_entity_is_not_expanded() -> None:
    body = (
        b'<?xml version="1.0"?><!DOCTYPE r [<!ENTITY x SYSTEM "file:///etc/passwd">]>'
        b"<rss><channel><item><title>a &x; b</title></item></channel></rss>"
    )
    text = title_of(parse_xml(body, None))
    assert "root:" not in text


def test_entity_bomb_is_not_expanded() -> None:
    bomb = (
        b'<?xml version="1.0"?><!DOCTYPE r [<!ENTITY a "aaaaaaaaaa">'
        b'<!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">'
        b'<!ENTITY c "&b;&b;&b;&b;&b;&b;&b;&b;&b;&b;">'
        b'<!ENTITY d "&c;&c;&c;&c;&c;&c;&c;&c;&c;&c;">]>'
        b"<rss><channel><item><title>&d;</title></item></channel></rss>"
    )
    assert len(title_of(parse_xml(bomb, None))) < 100


@pytest.mark.parametrize(
    "body",
    [b"", b"   ", b"plain text, not xml", b"{}"],
)
def test_not_xml(body: bytes) -> None:
    with pytest.raises(NotAFeed) as info:
        parse_xml(body, None)
    assert info.value.failure_class is FailureClass.NOT_A_FEED


def test_html_page_is_not_a_feed() -> None:
    with pytest.raises(NotAFeed) as info:
        parse_xml(b"<!DOCTYPE html><html><body>Hello</body></html>", "text/html")
    assert info.value.failure_class is FailureClass.NOT_A_FEED


@pytest.mark.parametrize(
    "marker", ["Just a moment...", "Enable JavaScript and cookies", "Access Denied", "captcha"]
)
def test_bot_check_page_is_blocked(marker: str) -> None:
    body = f"<!DOCTYPE html><html><head><title>{marker}</title></head><body>x</body></html>"
    with pytest.raises(NotAFeed) as info:
        parse_xml(body.encode(), "text/html")
    assert info.value.failure_class is FailureClass.BLOCKED


def test_unrecoverable_xml_is_parse_error() -> None:
    with pytest.raises(NotAFeed) as info:
        parse_xml(b"<<<<>>>>", None)
    assert info.value.failure_class is FailureClass.PARSE_ERROR


def test_helpers_skip_comments_and_join_text() -> None:
    parsed = parse_xml(b"<a><!-- c --><b>x<i>y</i></b><b>z</b></a>", None)
    assert [text_of(b) for b in kids(parsed.root, "B")] == ["xy", "z"]
    assert kids(parsed.root, "missing") == []


def test_content_type_without_charset_is_ignored() -> None:
    body = RSS.format("Caf\u00e9").encode("latin-1")
    assert title_of(parse_xml(body, "application/xml")) == "Caf\u00e9"

"""Decode and parse feed XML tolerantly and safely (no entity expansion, no network)."""

from __future__ import annotations

import codecs
import re
from dataclasses import dataclass

from lxml import etree

from .errors import FailureClass

_DECL = re.compile(
    rb"^\s*<\?xml[^>]*?encoding\s*=\s*[\"']([A-Za-z0-9._-]+)[\"'][^>]*\?>", re.IGNORECASE
)
_DECL_ANY = re.compile(r"^\s*<\?xml[^>]*\?>")
_CHARSET = re.compile(r"charset\s*=\s*[\"']?([A-Za-z0-9._-]+)", re.IGNORECASE)
_HTML = re.compile(r"^\s*(<!doctype\s+html|<html)", re.IGNORECASE)
_BOT = re.compile(
    r"just a moment|enable javascript|access denied|captcha|attention required|are you a robot",
    re.IGNORECASE,
)


class NotAFeed(Exception):
    def __init__(self, failure_class: FailureClass, detail: str) -> None:
        super().__init__(detail)
        self.failure_class = failure_class
        self.detail = detail


@dataclass(frozen=True)
class ParsedXml:
    root: etree._Element
    partial: bool
    truncated: bool


def _declared(body: bytes, content_type: str | None) -> list[str]:
    names: list[str] = []
    m = _DECL.match(body)
    if m:
        names.append(m.group(1).decode("ascii"))
    if content_type:
        c = _CHARSET.search(content_type)
        if c:
            names.append(c.group(1))
    return names


def _decode(body: bytes, content_type: str | None) -> str:
    if body.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)):
        return body.decode("utf-16", errors="replace")
    if body.startswith(codecs.BOM_UTF8):
        return body[len(codecs.BOM_UTF8) :].decode("utf-8", errors="replace")
    try:  # Valid UTF-8 with non-ASCII bytes is UTF-8 whatever the headers claim.
        return body.decode("utf-8")
    except UnicodeDecodeError:
        pass
    for name in _declared(body, content_type):
        try:
            return body.decode(name)
        except (LookupError, UnicodeDecodeError):
            continue
    return body.decode("cp1252", errors="replace")


def local(element: etree._Element) -> str:
    tag = element.tag
    return etree.QName(tag).localname if isinstance(tag, str) else ""


def kids(element: etree._Element, name: str) -> list[etree._Element]:
    """Direct children with this local name, ignoring namespaces and comments."""
    wanted = name.lower()
    return [c for c in element if local(c).lower() == wanted]


def text_of(element: etree._Element) -> str:
    return "".join(str(part) for part in element.itertext()).strip()


def parse_xml(body: bytes, content_type: str | None) -> ParsedXml:
    text = _decode(body, content_type).lstrip("﻿")
    stripped = text.strip()
    if not stripped:
        raise NotAFeed(FailureClass.NOT_A_FEED, "empty body")
    if _HTML.match(stripped):
        if _BOT.search(stripped):
            raise NotAFeed(FailureClass.BLOCKED, "bot-check page served instead of a feed")
        raise NotAFeed(FailureClass.NOT_A_FEED, "HTML page served instead of a feed")
    if not stripped.startswith("<"):
        raise NotAFeed(FailureClass.NOT_A_FEED, "body is not XML")
    data = _DECL_ANY.sub("", text, count=1).encode("utf-8")
    parser = etree.XMLParser(
        recover=True,
        resolve_entities=False,
        no_network=True,
        load_dtd=False,
        huge_tree=False,
        remove_comments=True,
    )
    try:
        root = etree.fromstring(data, parser)
    except etree.XMLSyntaxError:  # pragma: no cover - recover=True makes lxml return None instead
        root = None
    if root is None or not isinstance(root.tag, str):
        raise NotAFeed(FailureClass.PARSE_ERROR, "XML could not be parsed")
    name = re.escape(local(root))
    closed = re.search(rf"</(?:[\w.-]+:)?{name}\s*>\s*$", stripped) is not None
    return ParsedXml(root=root, partial=bool(parser.error_log), truncated=not closed)
